// Wave Q | Scans today's ai_budget_usage vs ai_tenant_budgets and fires
// in-app notifications to workspace owners/admins when usage crosses
// 80% or 100% of the daily credit limit. Dedup via ai_budget_alerts
// (unique on tenant_id, tool_slug, usage_date, threshold_pct).
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";

const THRESHOLDS = [80, 100] as const;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authDenied = authenticateCronRequest(req);
  if (authDenied) return authDenied;
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const today = new Date().toISOString().slice(0, 10);
  const result = { scanned: 0, fired: 0, deduped: 0, errors: 0 as number };

  try {
    const { data: budgets, error: bErr } = await admin
      .from("ai_tenant_budgets")
      .select("tenant_id, tool_slug, daily_credit_limit, is_active")
      .eq("is_active", true);
    if (bErr) throw bErr;

    for (const b of budgets ?? []) {
      result.scanned++;
      const slug = b.tool_slug ?? "*";
      const { data: usage } = await admin
        .from("ai_budget_usage")
        .select("credits_used")
        .eq("tenant_id", b.tenant_id)
        .eq("tool_slug", slug)
        .eq("usage_date", today)
        .maybeSingle();
      const used = usage?.credits_used ?? 0;
      const limit = b.daily_credit_limit ?? 0;
      if (limit <= 0) continue;
      const pct = Math.floor((used / limit) * 100);

      for (const threshold of THRESHOLDS) {
        if (pct < threshold) continue;

        // Dedup: insert alert row; unique violation => already fired today.
        const { error: dedupErr } = await admin
          .from("ai_budget_alerts")
          .insert({
            tenant_id: b.tenant_id,
            tool_slug: slug,
            usage_date: today,
            threshold_pct: threshold,
            credits_used: used,
            daily_credit_limit: limit,
          });
        if (dedupErr) {
          if ((dedupErr as { code?: string }).code === "23505") {
            result.deduped++;
            continue;
          }
          result.errors++;
          continue;
        }

        // Fan out in-app notifications to workspace owners + admins.
        const { data: recipients } = await admin
          .from("workspace_members")
          .select("user_id")
          .eq("workspace_id", b.tenant_id)
          .eq("status", "active")
          .in("role", ["owner", "admin"])
          .not("user_id", "is", null);

        const title = threshold >= 100
          ? `AI budget exhausted for ${slug === "*" ? "tenant" : slug}`
          : `AI budget at ${threshold}% for ${slug === "*" ? "tenant" : slug}`;
        const body = `Used ${used} of ${limit} credits today.`;

        for (const r of recipients ?? []) {
          if (!r.user_id) continue;
          const { error: nErr } = await admin.from("notifications").insert({
            user_id: r.user_id,
            type: "ai_budget_alert",
            title,
            body,
            link: "/admin/ai/budgets",
            payload: {
              tenant_id: b.tenant_id,
              tool_slug: slug,
              threshold_pct: threshold,
              credits_used: used,
              daily_credit_limit: limit,
              usage_date: today,
            },
          });
          if (nErr) result.errors++;
        }
        result.fired++;
      }
    }

    return new Response(JSON.stringify({ ok: true, ...result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: String(err), ...result }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
