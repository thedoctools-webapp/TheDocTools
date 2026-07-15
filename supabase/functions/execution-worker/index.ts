// Wave 4 | Execution Worker
// Invoked by pg_cron every N seconds. Claims a batch of pending jobs across
// priority lanes, dispatches each based on tool_slug, and reports success or
// failure back through mark_execution_job_success / _failure RPCs (which
// handle backoff, dead-lettering, and event emission).
//
// Client-side tools (browser processing) are auto-succeeded here as a signal
// that the queue accepted the job — the browser reports the real result via
// a separate PATCH from src/lib/execution/client.ts.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const lovableKey = Deno.env.get("LOVABLE_API_KEY");

const WORKER_ID = `worker-${crypto.randomUUID().slice(0, 8)}`;
const BATCH = 5;
const LEASE_SECONDS = 60;

const SERVER_ONLY = new Set(["ai-summarize"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // Only allow service_role or the cron pump secret
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.includes(serviceKey) && auth !== `Bearer ${Deno.env.get("PUMP_INVOKE_SECRET") ?? ""}`) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }

  const sb = createClient(url, serviceKey);
  // Reclaim expired leases so crashed workers don't strand jobs
  await sb.rpc("reclaim_stale_execution_jobs");

  const { data: jobs, error } = await sb.rpc("claim_execution_jobs", {
    _worker_id: WORKER_ID,
    _batch: BATCH,
    _lease_seconds: LEASE_SECONDS,
  });
  if (error) {
    console.error("[execution-worker] claim failed", error);
    return json({ error: error.message }, 500);
  }

  const results: unknown[] = [];
  for (const job of jobs ?? []) {
    try {
      await sb.from("tool_executions").update({
        status: "running",
        started_at: new Date().toISOString(),
      }).eq("id", job.execution_id);
      await sb.from("execution_events").insert({
        execution_id: job.execution_id,
        event_type: "execution.running",
        payload: { worker_id: WORKER_ID, attempt: job.attempt },
      });

      const slug = job.payload?.tool_slug as string;
      let resultRef: string | null = null;

      if (SERVER_ONLY.has(slug)) {
        resultRef = await dispatchServerTool(slug, job.payload?.params ?? {});
      } else {
        // Client-side tool: worker just acknowledges. The browser posts the
        // real artifact via /v1/executions/:id/artifacts (Wave 5 endpoint).
        resultRef = null;
      }

      await sb.rpc("mark_execution_job_success", {
        _job_id: job.id,
        _result_ref: resultRef,
      });
      results.push({ id: job.id, status: "succeeded" });
    } catch (e) {
      const err = { code: "worker_error", message: e instanceof Error ? e.message : String(e) };
      await sb.rpc("mark_execution_job_failure", {
        _job_id: job.id,
        _error: err,
        _max_attempts: 5,
      });
      results.push({ id: job.id, status: "failed", error: err });
    }
  }

  return json({ worker: WORKER_ID, claimed: jobs?.length ?? 0, results });
});

async function dispatchServerTool(slug: string, params: Record<string, unknown>): Promise<string | null> {
  if (slug === "ai-summarize") {
    if (!lovableKey) throw new Error("LOVABLE_API_KEY not configured");
    const style = (params.style as string) ?? "bullet";
    const text = String(params.text ?? "");
    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "authorization": `Bearer ${lovableKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: `Summarize the user's text in ${style} form. Be concise.` },
          { role: "user", content: text.slice(0, 200_000) },
        ],
      }),
    });
    if (!r.ok) throw new Error(`AI gateway ${r.status}: ${await r.text()}`);
    const data = await r.json();
    return data?.choices?.[0]?.message?.content ?? null;
  }
  throw new Error(`Unknown server tool: ${slug}`);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
