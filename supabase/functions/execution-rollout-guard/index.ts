// Auto-rollback guard for the Execution Engine rollout.
// Called on a cron (or manually). Reads recent execution metrics for each
// per-tool feature flag, compares them against SLO thresholds sourced from
// ops/slo/execution.yml, and rolls the flag back to 0% when breached.
//
// Trigger: GET/POST /functions/v1/execution-rollout-guard
// Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { loggerFromRequest } from "../_shared/logger.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// SLO thresholds — mirror ops/slo/execution.yml.
const SLO = {
  errorRateMax: 0.05,
  deadLetterRateMax: 0.001,
  minSample: 50, // require some traffic before rolling back
  windowMinutes: 15, // recent window
};

const PER_TOOL_PREFIX = "execution_engine.tool.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const log = loggerFromRequest(req, "execution-rollout-guard");
  const sb = createClient(url, serviceKey);

  try {
    const since = new Date(Date.now() - SLO.windowMinutes * 60_000).toISOString();

    const { data: flags, error: fErr } = await sb
      .from("feature_flags")
      .select("id, slug, is_enabled, rollout_percentage")
      .like("slug", `${PER_TOOL_PREFIX}%`)
      .is("deleted_at", null)
      .gt("rollout_percentage", 0);
    if (fErr) throw fErr;

    const decisions: Array<Record<string, unknown>> = [];

    for (const flag of flags ?? []) {
      const toolSlug = flag.slug.slice(PER_TOOL_PREFIX.length);
      const { data: rows, error: eErr } = await sb
        .from("tool_executions")
        .select("status")
        .eq("tool_slug", toolSlug)
        .gte("created_at", since)
        .limit(2000);
      if (eErr) {
        log.warn("metrics_fetch_failed", { tool: toolSlug, error: String(eErr) });
        continue;
      }

      const terminal = (rows ?? []).filter((r: any) =>
        ["succeeded", "failed", "canceled", "dead_lettered", "timed_out"].includes(r.status),
      );
      const failed = terminal.filter((r: any) => ["failed", "timed_out"].includes(r.status)).length;
      const dlq = terminal.filter((r: any) => r.status === "dead_lettered").length;
      const errorRate = terminal.length ? failed / terminal.length : 0;
      const dlqRate = terminal.length ? dlq / terminal.length : 0;

      const eligible = terminal.length >= SLO.minSample;
      const breached =
        eligible && (errorRate > SLO.errorRateMax || dlqRate > SLO.deadLetterRateMax);

      const decision = {
        tool: toolSlug,
        flag_slug: flag.slug,
        rollout_percentage: flag.rollout_percentage,
        sample: terminal.length,
        error_rate: round(errorRate),
        dead_letter_rate: round(dlqRate),
        breached,
        action: "none" as "none" | "rollback",
      };

      if (breached) {
        const previous = flag.rollout_percentage ?? 0;
        const { error: uErr } = await sb
          .from("feature_flags")
          .update({ rollout_percentage: 0, updated_at: new Date().toISOString() })
          .eq("id", flag.id);
        if (uErr) {
          log.error("rollback_failed", { tool: toolSlug, error: String(uErr) });
        } else {
          await sb.from("execution_rollout_rollbacks").insert({
            flag_slug: flag.slug,
            previous_percentage: previous,
            new_percentage: 0,
            reason:
              errorRate > SLO.errorRateMax
                ? `error_rate ${errorRate.toFixed(4)} > ${SLO.errorRateMax}`
                : `dead_letter_rate ${dlqRate.toFixed(4)} > ${SLO.deadLetterRateMax}`,
            metrics: {
              sample: terminal.length,
              error_rate: errorRate,
              dead_letter_rate: dlqRate,
              window_minutes: SLO.windowMinutes,
            },
          });
          decision.action = "rollback";
          log.warn("rollback_triggered", decision);
        }
      }

      decisions.push(decision);
    }

    return new Response(
      JSON.stringify({
        service: "execution-rollout-guard",
        checked_at: new Date().toISOString(),
        window_minutes: SLO.windowMinutes,
        slo: SLO,
        decisions,
      }),
      { headers: { ...corsHeaders, "content-type": "application/json", ...log.headers() } },
    );
  } catch (e) {
    log.error("guard_failed", { error: String(e) });
    return new Response(
      JSON.stringify({ service: "execution-rollout-guard", status: "error", error: String(e) }),
      { status: 500, headers: { ...corsHeaders, "content-type": "application/json", ...log.headers() } },
    );
  }
});

function round(n: number, d = 4): number {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
}
