// Wave L | Cron-triggered AI agent scheduler.
//
// Invoked every minute by pg_cron via pg_net. Finds schedules whose
// next_run_at is in the past, invokes ai-agent-run for each with the
// stored input_template, and advances next_run_at using a small
// interval parser (supports "@every Nm/h/d" and simple 5-field cron
// approximations). Failures are recorded on the schedule row.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireCronAuth } from "../_shared/cronAuth.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

interface Schedule {
  id: string;
  agent_slug: string;
  cron_expression: string;
  input_template: string;
  tenant_id: string | null;
  next_run_at: string;
  created_by: string | null;
}

/**
 * Very small interval evaluator. Supports:
 *   "@every 5m" | "@every 2h" | "@every 1d"
 *   "* * * * *" style — treated as 1 minute (Postgres pg_cron is the
 *     real cron; this function fires every minute and consumes anything
 *     that is due, so a coarse fallback is fine).
 */
function advance(now: Date, expr: string): Date {
  const trimmed = expr.trim();
  const every = /^@every\s+(\d+)([smhd])$/i.exec(trimmed);
  if (every) {
    const n = Number(every[1]);
    const unit = every[2].toLowerCase();
    const ms = unit === "s" ? n * 1000
      : unit === "m" ? n * 60_000
      : unit === "h" ? n * 3_600_000
      : n * 86_400_000;
    return new Date(now.getTime() + ms);
  }
  // Default fallback: next minute.
  return new Date(now.getTime() + 60_000);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const denied = requireCronAuth(req, "ai-agent-scheduler", corsHeaders);
  if (denied) return denied;


  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const now = new Date();

  const { data: due, error } = await admin
    .from("ai_agent_schedules")
    .select("id, agent_slug, cron_expression, input_template, tenant_id, next_run_at, created_by")
    .eq("is_active", true)
    .lte("next_run_at", now.toISOString())
    .limit(25);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const results: Array<Record<string, unknown>> = [];

  for (const s of (due ?? []) as Schedule[]) {
    let lastStatus = "invoked";
    let runId: string | null = null;
    try {
      if (!s.created_by) {
        lastStatus = "skipped_no_creator";
      } else {
        const resp = await fetch(`${SUPABASE_URL}/functions/v1/ai-agent-run`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-internal-invoker": SERVICE_ROLE,
          },
          body: JSON.stringify({
            agent_slug: s.agent_slug,
            input: s.input_template,
            tenant_id: s.tenant_id,
            user_id: s.created_by,
            metadata: { scheduled: true, schedule_id: s.id },
          }),
        });
        const payload = await resp.json().catch(() => ({}));
        runId = (payload && (payload.run_id ?? null)) as string | null;
        lastStatus = resp.ok || resp.status === 202 ? "invoked" : `error_${resp.status}`;
      }
    } catch (e) {
      lastStatus = `error:${e instanceof Error ? e.message : String(e)}`;
    }

    const nextAt = advance(now, s.cron_expression);
    await admin.from("ai_agent_schedules").update({
      last_run_at: now.toISOString(),
      last_run_id: runId,
      last_status: lastStatus,
      next_run_at: nextAt.toISOString(),
    }).eq("id", s.id);

    results.push({ id: s.id, agent_slug: s.agent_slug, status: lastStatus, run_id: runId });
  }

  return new Response(JSON.stringify({ ran: results.length, results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
