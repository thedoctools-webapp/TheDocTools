// Phase 4 | Log drain. Accepts batched structured logs from the browser and
// admin dashboards, scrubs sensitive keys, writes to public.service_logs.
// Rate-limited per-IP so a runaway client cannot flood the table.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";

interface LogEntry {
  level?: "debug" | "info" | "warn" | "error" | "critical";
  name?: string;
  message?: string;
  correlation_id?: string;
  meta?: Record<string, unknown>;
}

const SENSITIVE = /pass(word)?|secret|token|api[_-]?key|authorization|cookie/i;
function scrub(v: unknown, depth = 0): unknown {
  if (depth > 6 || v == null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.slice(0, 50).map((x) => scrub(x, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    out[k] = SENSITIVE.test(k) ? "[redacted]" : scrub(val, depth + 1);
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const ip = ipFromRequest(req);
    if (!(await rateLimit(`log-drain:${ip}`, 120, 60))) {
      return json({ ok: false, error: "rate_limited" }, 429);
    }

    const body = await req.json().catch(() => ({}));
    const entries: LogEntry[] = Array.isArray(body?.entries) ? body.entries : [];
    if (entries.length === 0 || entries.length > 50) {
      return json({ ok: false, error: "invalid_batch" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const rows = entries
      .filter((e) => e.message || e.name)
      .slice(0, 50)
      .map((e) => ({
        name: (e.name ?? "client_log").slice(0, 120),
        level: e.level ?? "info",
        message: (e.message ?? "").slice(0, 1000),
        meta: scrub({
          correlation_id: e.correlation_id ?? null,
          ip,
          ua: req.headers.get("user-agent")?.slice(0, 300) ?? null,
          ...(e.meta ?? {}),
        }) as Record<string, unknown>,
      }));

    if (rows.length) await supabase.from("service_logs").insert(rows);

    // Fan out to an external observability sink (Better Stack / Datadog /
    // Grafana Loki HTTP push / generic webhook). Failures are logged but
    // never surfaced — the primary write already succeeded.
    const sink = Deno.env.get("LOG_DRAIN_WEBHOOK_URL");
    if (sink && rows.length) {
      const authToken = Deno.env.get("LOG_DRAIN_WEBHOOK_TOKEN");
      try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 2000);
        await fetch(sink, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(authToken ? { authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify({ source: "doctools.log-drain", batch: rows }),
          signal: controller.signal,
        }).finally(() => clearTimeout(t));
      } catch (err) {
        console.warn("log-drain forward failed", (err as Error).message);
      }
    }

    return json({ ok: true, ingested: rows.length });
  } catch (e) {
    console.error("log-drain error", e);
    return json({ ok: false, error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
