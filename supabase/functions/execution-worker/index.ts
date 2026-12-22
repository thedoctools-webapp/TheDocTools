// Wave 4 | Execution Worker (Wave 6 additions: per-tool retry policy + result cache)
// Invoked by pg_cron every N seconds. Claims a batch of pending jobs across
// priority lanes, dispatches each based on tool_slug, and reports success or
// failure back through mark_execution_job_success / _failure RPCs.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { getToolSchema, buildCacheKey } from "../_shared/execution/registry.ts";
import { emitStage, withStage } from "../_shared/execution/progress.ts";
import { refundAiCredits, spendAiCredits } from "../_shared/ai-credits.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const lovableKey = Deno.env.get("LOVABLE_API_KEY");

const WORKER_ID = `worker-${crypto.randomUUID().slice(0, 8)}`;
const BATCH = 5;
const LEASE_SECONDS = 60;

const SERVER_ONLY = new Set(["ai-summarize"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const auth = req.headers.get("authorization") ?? "";
  if (!auth.includes(serviceKey) && auth !== `Bearer ${Deno.env.get("PUMP_INVOKE_SECRET") ?? ""}`) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }

  const sb = createClient(url, serviceKey);
  await sb.rpc("reclaim_stale_execution_jobs");

  const { data: jobs, error } = await sb.rpc("claim_execution_jobs", {
    _worker_id: WORKER_ID, _batch: BATCH, _lease_seconds: LEASE_SECONDS,
  });
  if (error) {
    log("error", "claim_failed", { message: error.message });
    return json({ error: error.message }, 500);
  }

  const results: unknown[] = [];
  for (const job of jobs ?? []) {
    const corrLog = { worker_id: WORKER_ID, job_id: job.id, execution_id: job.execution_id, attempt: job.attempt };
    try {
      await sb.from("tool_executions").update({
        status: "running", started_at: new Date().toISOString(),
      }).eq("id", job.execution_id);
      await sb.from("execution_events").insert({
        execution_id: job.execution_id, event_type: "execution.running",
        payload: { worker_id: WORKER_ID, attempt: job.attempt },
      });

      const slug = job.payload?.tool_slug as string;
      const params = (job.payload?.params ?? {}) as Record<string, unknown>;
      const schema = getToolSchema(slug);
      let resultRef: string | null = null;
      let resultData: unknown = null;

      await withStage(sb, { executionId: job.execution_id, stage: "validate", pct: 10 }, async () => {
        // Validation happened at enqueue time; this stage records the checkpoint.
      });

      if (SERVER_ONLY.has(slug)) {
        // An AI tool's credits are taken before the paid call and handed back if it fails.
        const cost = schema?.aiCredits?.cost ?? 0;
        let charge: { userId: string; amount: number; reason: string; refId: string } | null = null;
        if (cost > 0) {
          const { data: owner } = await sb
            .from("tool_executions").select("user_id").eq("id", job.execution_id).maybeSingle();
          if (!owner?.user_id) throw new Error("credits_unavailable: run has no owner");
          const wanted = { userId: owner.user_id as string, amount: cost, reason: `execution:${slug}`, refId: job.execution_id as string };
          const spent = await spendAiCredits(sb, wanted);
          if (spent !== "ok") throw new Error(spent === "insufficient" ? "insufficient_credits" : "credits_unavailable");
          charge = wanted;
        }
        let out: { resultRef: string | null; data: unknown };
        try {
          out = await withStage(
            sb,
            { executionId: job.execution_id, stage: "process", pct: 60, message: `Running ${slug}` },
            () => dispatchServerTool(slug, params),
          );
        } catch (runError) {
          if (charge) await refundAiCredits(sb, { ...charge, reason: `execution_refund:${slug}` });
          throw runError;
        }
        resultRef = out.resultRef;
        resultData = out.data;
      } else {
        // Client-side tool: worker acknowledges only.
        resultRef = null;
      }

      await emitStage(sb, {
        executionId: job.execution_id,
        stage: "finalize",
        pct: 100,
        status: "succeeded",
      });

      await sb.rpc("mark_execution_job_success", { _job_id: job.id, _result_ref: resultRef });

      // Wave 6: cache write on success for cacheable tools
      if (schema?.cache?.enabled && resultData !== null) {
        try {
          const { data: exec } = await sb
            .from("tool_executions")
            .select("tenant_id, tool_version")
            .eq("id", job.execution_id).maybeSingle();
          const built = await buildCacheKey(
            slug, exec?.tool_version ?? schema.version, params,
            exec?.tenant_id ?? null, schema.cache.scope,
          );
          await sb.rpc("execution_cache_put", {
            _cache_key: built.cacheKey,
            _tool_slug: slug,
            _tool_version: exec?.tool_version ?? schema.version,
            _input_hash: built.inputHash,
            _params_hash: built.paramsHash,
            _tenant_id: exec?.tenant_id ?? null,
            _result: resultData as any,
            _result_ref: resultRef,
            _ttl_seconds: schema.cache.ttlSeconds,
          });
        } catch (cacheErr) {
          log("warn", "cache_write_failed", { ...corrLog, error: String(cacheErr) });
        }
      }

      // Wave 2: enqueue in-app notification on completion
      await notify(sb, job.execution_id, "execution_completed", slug);

      log("info", "job_succeeded", corrLog);
      results.push({ id: job.id, status: "succeeded" });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const code = classifyError(message);
      const err = { code, message };
      const maxAttempts = getToolSchema(job.payload?.tool_slug as string)?.retry?.maxAttempts ?? 5;
      await sb.rpc("mark_execution_job_failure", { _job_id: job.id, _error: err, _max_attempts: maxAttempts });
      // Wave 2: notify on terminal failure only (when attempts exhausted)
      try {
        const { data: j } = await sb.from("execution_jobs").select("status, attempts").eq("id", job.id).maybeSingle();
        if (j && (j.status === "dead_lettered" || j.attempts >= maxAttempts)) {
          await notify(sb, job.execution_id, "execution_failed", job.payload?.tool_slug as string, { code, message });
        }
      } catch { /* non-fatal */ }
      log("error", "job_failed", { ...corrLog, code, message });
      results.push({ id: job.id, status: "failed", error: err });
    }
  }

  return json({ worker: WORKER_ID, claimed: jobs?.length ?? 0, results });
});

async function dispatchServerTool(slug: string, params: Record<string, unknown>): Promise<{ resultRef: string | null; data: unknown }> {
  if (slug === "ai-summarize") {
    if (!lovableKey) throw new Error("LOVABLE_API_KEY not configured");
    const style = (params.style as string) ?? "bullet";
    const text = String(params.text ?? "");
    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "authorization": `Bearer ${lovableKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: `Summarize the user's text in ${style} form. Be concise.` },
          { role: "user", content: text.slice(0, 200_000) },
        ],
      }),
    });
    if (!r.ok) {
      const body = await r.text();
      const code = r.status >= 500 ? "upstream_5xx" : r.status === 429 ? "rate_limited" : "upstream_4xx";
      const e = new Error(`AI gateway ${r.status}: ${body}`);
      (e as any).code = code;
      throw e;
    }
    const data = await r.json();
    const content = data?.choices?.[0]?.message?.content ?? null;
    return { resultRef: content, data: { text: content, style, model: "google/gemini-2.5-flash" } };
  }
  throw new Error(`Unknown server tool: ${slug}`);
}

function classifyError(msg: string): string {
  if (/timeout/i.test(msg)) return "timeout";
  if (/5\d\d/.test(msg)) return "upstream_5xx";
  if (/429|rate/i.test(msg)) return "rate_limited";
  if (/network|fetch/i.test(msg)) return "network_error";
  return "worker_error";
}

function log(level: "info" | "warn" | "error", event: string, fields: Record<string, unknown>) {
  const line = JSON.stringify({ level, event, service: "execution-worker", ts: new Date().toISOString(), ...fields });
  if (level === "error") console.error(line); else if (level === "warn") console.warn(line); else console.log(line);
}

async function notify(sb: any, executionId: string, templateSlug: string, toolSlug: string, extra: Record<string, unknown> = {}) {
  try {
    const { data: exec } = await sb
      .from("tool_executions")
      .select("user_id, tool_slug, status, correlation_id")
      .eq("id", executionId).maybeSingle();
    if (!exec?.user_id) return;
    await sb.from("notification_dispatch_jobs").insert({
      user_id: exec.user_id,
      template_slug: templateSlug,
      channel: "inapp",
      recipient: exec.user_id,
      variables: { execution_id: executionId, tool_slug: toolSlug ?? exec.tool_slug, status: exec.status, ...extra },
    });
    await sb.from("outbox_events").insert({
      topic: `execution.${templateSlug.replace("execution_", "")}`,
      aggregate_type: "tool_execution",
      aggregate_id: executionId,
      payload: { execution_id: executionId, tool_slug: toolSlug ?? exec.tool_slug, user_id: exec.user_id, ...extra },
    });
  } catch (_) { /* non-fatal */ }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
