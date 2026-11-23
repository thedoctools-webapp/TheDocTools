// Phase 7 | Webhook Platform | maintenance cron.
// Recomputes endpoint health (rolling 1h window), auto-suspends chronically
// failing endpoints, releases locks left by crashed workers, and applies log
// retention. Emits `webhook.endpoint.unhealthy` platform events so operators
// and customers can subscribe to their own endpoint degradation.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { publishWebhookEvent } from "../_shared/webhooks/publish.ts";
import { requirePlatformAdminOrCronRequest } from "../_shared/authz.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = await requirePlatformAdminOrCronRequest(req);
  if (authDenied) return authDenied;

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: health, error: healthErr } = await supabase.rpc("wh_recompute_endpoint_health");
  if (healthErr) return json({ ok: false, stage: "health", error: healthErr.message }, 500);

  const { data: cleaned, error: cleanErr } = await supabase.rpc("wh_cleanup");
  if (cleanErr) return json({ ok: false, stage: "cleanup", error: cleanErr.message }, 500);

  // Notify on newly unhealthy endpoints (last 15 minutes of state change).
  const { data: unhealthy } = await supabase
    .from("wh_endpoint_health")
    .select("subscription_id, org_id, state, success_rate, consecutive_failures")
    .in("state", ["unhealthy", "suspended"])
    .gt("updated_at", new Date(Date.now() - 15 * 60_000).toISOString())
    .limit(50);

  for (const row of unhealthy ?? []) {
    await publishWebhookEvent({
      eventType: "webhook.endpoint.unhealthy",
      orgId: row.org_id,
      resourceId: row.subscription_id,
      data: {
        subscription_id: row.subscription_id,
        state: row.state,
        success_rate: row.success_rate,
        consecutive_failures: row.consecutive_failures,
      },
      dedupKey: `wh-unhealthy:${row.subscription_id}:${new Date().toISOString().slice(0, 13)}`,
    });
  }

  const h = Array.isArray(health) ? health[0] : health;
  const c = Array.isArray(cleaned) ? cleaned[0] : cleaned;
  console.log(JSON.stringify({
    severity: "INFO", event: "webhook.maintenance.tick",
    evaluated: h?.evaluated, suspended: h?.suspended,
    attempts_deleted: c?.attempts_deleted, deliveries_deleted: c?.deliveries_deleted,
    unhealthy_notified: (unhealthy ?? []).length,
  }));

  return json({ ok: true, health: h, cleanup: c, unhealthy_notified: (unhealthy ?? []).length });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
