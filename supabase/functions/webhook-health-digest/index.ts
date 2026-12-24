// Wave AC | Weekly webhook health digest.
// Aggregates admin_alert_webhook_deliveries per webhook over the past 7 days
// and enqueues an in-app notification for every admin summarizing delivery
// success rate, dead-letter counts, and currently disabled webhooks.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { readAllRows } from "../_shared/read-all.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const denied = requireCronAuth(req, "webhook-health-digest", corsHeaders);
  if (denied) return denied;


  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: hooks } = await supabase
      .from("admin_alert_webhooks")
      .select("id, name, enabled, disabled_reason, consecutive_dead");

    // Every delivery of the week is read in pages; a failed read stops the digest.
    const deliveries = await readAllRows<{ webhook_id: string | null; status: string }>(
      "admin_alert_webhook_deliveries",
      (lo, hi) => supabase
        .from("admin_alert_webhook_deliveries")
        .select("webhook_id, status")
        .gte("created_at", since)
        .order("created_at", { ascending: true }).order("id", { ascending: true })
        .range(lo, hi) as any);

    const stats = new Map<string, { ok: number; failed: number; dead: number; total: number }>();
    for (const d of deliveries ?? []) {
      if (!d.webhook_id) continue;
      const s = stats.get(d.webhook_id) ?? { ok: 0, failed: 0, dead: 0, total: 0 };
      s.total++;
      if (d.status === "ok") s.ok++;
      else if (d.status === "dead") s.dead++;
      else if (d.status === "failed") s.failed++;
      stats.set(d.webhook_id, s);
    }

    const perHook = (hooks ?? []).map((h) => {
      const s = stats.get(h.id) ?? { ok: 0, failed: 0, dead: 0, total: 0 };
      const rate = s.total ? Math.round((s.ok / s.total) * 100) : null;
      return { ...h, ...s, success_rate: rate };
    });

    const totalDeliveries = perHook.reduce((a, b) => a + b.total, 0);
    if (perHook.length === 0 && totalDeliveries === 0) {
      return json({ ok: true, dispatched: 0, reason: "no_activity" });
    }

    const disabled = perHook.filter((h) => !h.enabled);
    const unhealthy = perHook
      .filter((h) => h.total > 0 && (h.success_rate ?? 100) < 90)
      .sort((a, b) => (a.success_rate ?? 0) - (b.success_rate ?? 0));

    const topLines = perHook
      .filter((h) => h.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5)
      .map((h, i) =>
        `${i + 1}. ${h.name} - ${h.total} sent | ${h.success_rate ?? 0}% ok | ${h.dead} dead`,
      )
      .join("\n") || "(no deliveries this week)";

    const body = [
      `${totalDeliveries} deliveries across ${perHook.length} webhooks.`,
      disabled.length ? `${disabled.length} disabled: ${disabled.map((d) => d.name).join(", ")}` : null,
      unhealthy.length ? `${unhealthy.length} unhealthy (<90% success).` : null,
      "",
      "Top by volume:",
      topLines,
    ].filter(Boolean).join("\n");

    const { data: admins } = await supabase
      .from("user_roles").select("user_id").eq("role", "admin");

    const adminRows = (admins ?? []).map((a: { user_id: string }) => ({
      user_id: a.user_id,
      type: "webhook_health_weekly_digest",
      title: `Weekly webhook health: ${totalDeliveries} deliveries, ${disabled.length} disabled`,
      body,
      link: "/admin/alerts/webhooks",
      payload: {
        window_days: 7,
        webhooks: perHook.length,
        deliveries: totalDeliveries,
        disabled: disabled.length,
        unhealthy: unhealthy.length,
        per_hook: perHook,
      },
    }));

    if (adminRows.length) {
      const { error: insErr } = await supabase.from("notifications").insert(adminRows);
      if (insErr) throw insErr;
    }

    return json({
      ok: true,
      dispatched: adminRows.length,
      webhooks: perHook.length,
      deliveries: totalDeliveries,
      disabled: disabled.length,
      unhealthy: unhealthy.length,
    });
  } catch (e) {
    console.error("webhook-health-digest failed", e);
    return json({ ok: false, error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
