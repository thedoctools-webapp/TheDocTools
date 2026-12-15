// Wave 4: Execution engine health endpoint.
// GET /functions/v1/execution-health
// Returns live queue depth, oldest pending job age, error rate (24h),
// dead-letter rate (24h), and cache-hit ratio (24h). Used by the admin
// console gauges and external status page.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { loggerFromRequest } from "../_shared/logger.ts";
import { requirePlatformAdminRequest } from "../_shared/authz.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  // Read by the admin console only; the figures come from users' private run records.
  const denied = await requirePlatformAdminRequest(req);
  if (denied) return denied;
  const log = loggerFromRequest(req, "execution-health");
  const start = performance.now();
  const sb = createClient(url, serviceKey);

  try {
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();

    const [queueRes, oldestRes, execsRes] = await Promise.all([
      sb.from("execution_jobs").select("id", { count: "exact", head: true }).eq("status", "pending"),
      sb.from("execution_jobs").select("created_at").eq("status", "pending")
        .order("created_at", { ascending: true }).limit(1).maybeSingle(),
      sb.from("tool_executions").select("status, metadata").gte("created_at", since).limit(5000),
    ]);

    const queueDepth = queueRes.count ?? 0;
    const oldestAgeSec = oldestRes.data
      ? Math.max(0, Math.floor((Date.now() - new Date(oldestRes.data.created_at).getTime()) / 1000))
      : 0;

    const rows = execsRes.data ?? [];
    const terminal = rows.filter((r: any) => ["succeeded", "failed", "canceled", "dead_lettered", "timed_out"].includes(r.status));
    const success = terminal.filter((r: any) => r.status === "succeeded").length;
    const failed = terminal.filter((r: any) => ["failed", "timed_out"].includes(r.status)).length;
    const dlq = terminal.filter((r: any) => r.status === "dead_lettered").length;
    const cacheHits = rows.filter((r: any) => (r.metadata as any)?.cache_hit === true).length;

    const errorRate = terminal.length ? failed / terminal.length : 0;
    const dlqRate = terminal.length ? dlq / terminal.length : 0;
    const cacheHitRatio = rows.length ? cacheHits / rows.length : 0;
    const availability = terminal.length ? success / terminal.length : 1;

    // Simple health verdict — mirrors SLO thresholds in ops/slo/execution.yml
    const status =
      oldestAgeSec > 60 || errorRate > 0.05 || dlqRate > 0.001
        ? "degraded"
        : queueDepth > 500 || oldestAgeSec > 30
          ? "warn"
          : "ok";

    const body = {
      service: "execution-engine",
      status,
      version: "1.0.0",
      time: new Date().toISOString(),
      metrics: {
        queue_depth: queueDepth,
        oldest_pending_age_seconds: oldestAgeSec,
        sample_size_24h: rows.length,
        availability_24h: round(availability, 4),
        error_rate_24h: round(errorRate, 4),
        dead_letter_rate_24h: round(dlqRate, 4),
        cache_hit_ratio_24h: round(cacheHitRatio, 4),
      },
      slo_targets: {
        availability: 0.999,
        error_rate_max: 0.05,
        dead_letter_rate_max: 0.001,
        cache_hit_ratio_min: 0.30,
        queue_pending_over_30s_max: 0,
      },
    };
    log.info("health_ok", { status, queue_depth: queueDepth, oldest_pending_age_seconds: oldestAgeSec, duration_ms: Math.round(performance.now() - start) });
    return new Response(JSON.stringify(body), {
      headers: { ...corsHeaders, "content-type": "application/json", ...log.headers() },
    });
  } catch (e) {
    log.error("health_failed", { error: String(e) });
    return new Response(JSON.stringify({ service: "execution-engine", status: "error", error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "content-type": "application/json", ...log.headers() },
    });
  }
});

function round(n: number, d = 4): number {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
}
