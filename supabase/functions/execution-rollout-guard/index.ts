// Auto-rollback + auto-ramp guard for the Execution Engine rollout.
// Runs on cron. For each per-tool feature flag:
//   - Rollback to 0% if SLO breached (error rate / DLQ rate).
//   - Ramp up to the next tier (10 -> 25 -> 50 -> 75 -> 100) when the current
//     tier has been healthy for a sustained window with enough sample.
//
// Trigger: GET/POST /functions/v1/execution-rollout-guard
// Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { loggerFromRequest } from "../_shared/logger.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// SLO thresholds — mirror ops/slo/execution.yml.
const SLO = {
  errorRateMax: 0.05,
  deadLetterRateMax: 0.001,
  minSample: 50,
  windowMinutes: 15,
};

// Auto-ramp policy.
const RAMP = {
  tiers: [0, 10, 25, 50, 75, 100],
  // Require a healthy soak at the current tier before promoting.
  soakMinutes: 30,
  // Require this many terminal executions in the soak window.
  minSample: 100,
  // Extra safety margin: never promote if error rate exceeds this
  // (stricter than the rollback threshold).
  errorRateMax: 0.02,
  deadLetterRateMax: 0.0005,
};

const PER_TOOL_PREFIX = "execution_engine.tool.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = authenticateCronRequest(req);
  if (authDenied) return authDenied;
  const log = loggerFromRequest(req, "execution-rollout-guard");
  const sb = createClient(url, serviceKey);

  // The scheduler stops waiting for an answer after 5 seconds, and a cold start
  // plus the database reads take about 4. Scheduled calls are therefore
  // acknowledged at once and the check runs to completion in the background;
  // its outcome is written to the function log. `?wait=1` keeps the full answer.
  if (new URL(req.url).searchParams.get("wait") !== "1") {
    const work = runGuard(sb, log).then(async (res) => {
      const body = await res.json().catch(() => ({}));
      log.info("guard_done", {
        status: res.status,
        flags: Array.isArray(body.decisions) ? body.decisions.length : 0,
        actions: Array.isArray(body.decisions)
          ? body.decisions.filter((d: { action?: string }) => d.action !== "none").length
          : 0,
      });
    }).catch((e) => log.error("guard_failed", { error: String(e) }));
    const runtime = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
    if (runtime?.waitUntil) {
      runtime.waitUntil(work);
      return new Response(
        JSON.stringify({ service: "execution-rollout-guard", accepted: true }),
        { status: 202, headers: { ...corsHeaders, "content-type": "application/json", ...log.headers() } },
      );
    }
    await work;
    return new Response(
      JSON.stringify({ service: "execution-rollout-guard", accepted: true, completed: true }),
      { headers: { ...corsHeaders, "content-type": "application/json", ...log.headers() } },
    );
  }
  return await runGuard(sb, log);
});

// deno-lint-ignore no-explicit-any
async function runGuard(sb: any, log: ReturnType<typeof loggerFromRequest>): Promise<Response> {
  try {
    const rollbackSince = new Date(Date.now() - SLO.windowMinutes * 60_000).toISOString();
    const rampSince = new Date(Date.now() - RAMP.soakMinutes * 60_000).toISOString();

    const { data: flags, error: fErr } = await sb
      .from("feature_flags")
      .select("id, slug, is_enabled, rollout_percentage, updated_at")
      .like("slug", `${PER_TOOL_PREFIX}%`)
      .is("deleted_at", null);
    if (fErr) throw fErr;

    const decisions: Array<Record<string, unknown>> = [];

    for (const flag of flags ?? []) {
      const toolSlug = flag.slug.slice(PER_TOOL_PREFIX.length);
      const current = flag.rollout_percentage ?? 0;

      // Compute rollback metrics (short window).
      const rollbackStats = await metrics(sb, toolSlug, rollbackSince);
      const rollbackEligible = rollbackStats.terminal >= SLO.minSample;
      const breached =
        current > 0 &&
        rollbackEligible &&
        (rollbackStats.errorRate > SLO.errorRateMax ||
          rollbackStats.dlqRate > SLO.deadLetterRateMax);

      const decision: Record<string, unknown> = {
        tool: toolSlug,
        flag_slug: flag.slug,
        rollout_percentage: current,
        sample: rollbackStats.terminal,
        error_rate: round(rollbackStats.errorRate),
        dead_letter_rate: round(rollbackStats.dlqRate),
        action: "none",
      };

      if (breached) {
        const { error: uErr } = await sb
          .from("feature_flags")
          .update({ rollout_percentage: 0, updated_at: new Date().toISOString() })
          .eq("id", flag.id);
        if (uErr) {
          log.error("rollback_failed", { tool: toolSlug, error: String(uErr) });
        } else {
          await sb.from("execution_rollout_rollbacks").insert({
            flag_slug: flag.slug,
            previous_percentage: current,
            new_percentage: 0,
            reason:
              rollbackStats.errorRate > SLO.errorRateMax
                ? `error_rate ${rollbackStats.errorRate.toFixed(4)} > ${SLO.errorRateMax}`
                : `dead_letter_rate ${rollbackStats.dlqRate.toFixed(4)} > ${SLO.deadLetterRateMax}`,
            metrics: {
              sample: rollbackStats.terminal,
              error_rate: rollbackStats.errorRate,
              dead_letter_rate: rollbackStats.dlqRate,
              window_minutes: SLO.windowMinutes,
            },
          });
          decision.action = "rollback";
          decision.new_percentage = 0;
          log.warn("rollback_triggered", decision);
        }
        decisions.push(decision);
        continue;
      }

      // Auto-ramp: only if healthy, above 0%, below 100%, and soak elapsed.
      const soakElapsed =
        new Date(flag.updated_at ?? 0).getTime() <= Date.now() - RAMP.soakMinutes * 60_000;

      if (current > 0 && current < 100 && soakElapsed) {
        const rampStats = await metrics(sb, toolSlug, rampSince);
        const healthy =
          rampStats.terminal >= RAMP.minSample &&
          rampStats.errorRate <= RAMP.errorRateMax &&
          rampStats.dlqRate <= RAMP.deadLetterRateMax;

        decision.ramp_sample = rampStats.terminal;
        decision.ramp_error_rate = round(rampStats.errorRate);

        if (healthy) {
          const next = nextTier(current);
          if (next > current) {
            const { error: uErr } = await sb
              .from("feature_flags")
              .update({ rollout_percentage: next, updated_at: new Date().toISOString() })
              .eq("id", flag.id);
            if (uErr) {
              log.error("ramp_failed", { tool: toolSlug, error: String(uErr) });
            } else {
              await sb.from("execution_rollout_rollbacks").insert({
                flag_slug: flag.slug,
                previous_percentage: current,
                new_percentage: next,
                reason: `auto_ramp healthy soak ${RAMP.soakMinutes}m sample=${rampStats.terminal}`,
                metrics: {
                  sample: rampStats.terminal,
                  error_rate: rampStats.errorRate,
                  dead_letter_rate: rampStats.dlqRate,
                  soak_minutes: RAMP.soakMinutes,
                  direction: "ramp_up",
                },
              });
              decision.action = "ramp_up";
              decision.new_percentage = next;
              log.info("ramp_triggered", decision);
            }
          }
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
        ramp: RAMP,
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
}

async function metrics(sb: any, toolSlug: string, since: string) {
  const { data: rows } = await sb
    .from("tool_executions")
    .select("status")
    .eq("tool_slug", toolSlug)
    .gte("created_at", since)
    .limit(5000);
  const terminalStatuses = ["succeeded", "failed", "canceled", "dead_lettered", "timed_out"];
  const terminal = (rows ?? []).filter((r: any) => terminalStatuses.includes(r.status));
  const failed = terminal.filter((r: any) => ["failed", "timed_out"].includes(r.status)).length;
  const dlq = terminal.filter((r: any) => r.status === "dead_lettered").length;
  return {
    terminal: terminal.length,
    errorRate: terminal.length ? failed / terminal.length : 0,
    dlqRate: terminal.length ? dlq / terminal.length : 0,
  };
}

function nextTier(current: number): number {
  for (const t of RAMP.tiers) if (t > current) return t;
  return 100;
}

function round(n: number, d = 4): number {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
}
