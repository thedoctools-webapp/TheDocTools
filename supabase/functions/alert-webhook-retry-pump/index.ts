// Wave Y | Retry pump for failed admin alert webhook deliveries.
// Picks failed rows whose next_retry_at is due, re-POSTs to the webhook,
// and either marks them ok or reschedules with exponential backoff. After
// max_attempts the row is dead-lettered (status='dead').
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { safeFetch } from "../_shared/ssrf.ts";

const BACKOFF_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 60 * 60_000, 6 * 60 * 60_000];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = authenticateCronRequest(req);
  if (authDenied) return authDenied;
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const nowIso = new Date().toISOString();
  const { data: due, error } = await supabase
    .from("admin_alert_webhook_deliveries")
    .select("id, webhook_id, payload, attempt, max_attempts")
    .eq("status", "failed")
    .not("next_retry_at", "is", null)
    .lte("next_retry_at", nowIso)
    .limit(25);

  if (error) return json({ ok: false, error: error.message }, 500);

  let retried = 0, recovered = 0, dead = 0;

  for (const row of due ?? []) {
    if (!row.payload || !row.webhook_id) continue;
    const { data: hook } = await supabase
      .from("admin_alert_webhooks")
      .select("url, kind, secret_header, secret_value, enabled")
      .eq("id", row.webhook_id)
      .maybeSingle();
    if (!hook || !hook.enabled) {
      await supabase.from("admin_alert_webhook_deliveries")
        .update({ status: "dead", next_retry_at: null })
        .eq("id", row.id);
      dead++;
      continue;
    }

    retried++;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 2500);
    const startedAt = Date.now();
    let status = "ok";
    let responseStatus: number | null = null;
    let errorMsg: string | null = null;
    try {
      const res = await safeFetch(hook.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(hook.secret_header && hook.secret_value
            ? { [hook.secret_header]: hook.secret_value }
            : {}),
        },
        body: JSON.stringify(row.payload),
        signal: controller.signal,
      }).finally(() => clearTimeout(t));
      responseStatus = res.status;
      if (!res.ok) { status = "failed"; errorMsg = `HTTP ${res.status}`; }
    } catch (err) {
      status = "failed";
      errorMsg = (err as Error).message;
    }

    const attempt = (row.attempt ?? 1) + 1;
    const max = row.max_attempts ?? 5;

    if (status === "ok") {
      recovered++;
      await supabase.from("admin_alert_webhook_deliveries").update({
        status: "ok",
        response_status: responseStatus,
        error: null,
        duration_ms: Date.now() - startedAt,
        attempt,
        last_attempt_at: new Date().toISOString(),
        next_retry_at: null,
      }).eq("id", row.id);
      // Wave AB: recovery resets the consecutive-dead streak.
      await supabase.from("admin_alert_webhooks")
        .update({ consecutive_dead: 0 })
        .eq("id", row.webhook_id);
    } else if (attempt >= max) {
      dead++;
      await supabase.from("admin_alert_webhook_deliveries").update({
        status: "dead",
        response_status: responseStatus,
        error: errorMsg,
        duration_ms: Date.now() - startedAt,
        attempt,
        last_attempt_at: new Date().toISOString(),
        next_retry_at: null,
      }).eq("id", row.id);
      // Wave AB: bump streak; auto-disable webhook if threshold reached.
      const { data: hookRow } = await supabase
        .from("admin_alert_webhooks")
        .select("consecutive_dead, auto_disable_threshold, name")
        .eq("id", row.webhook_id)
        .maybeSingle();
      const streak = (hookRow?.consecutive_dead ?? 0) + 1;
      const threshold = hookRow?.auto_disable_threshold ?? 5;
      const shouldDisable = threshold > 0 && streak >= threshold;
      await supabase.from("admin_alert_webhooks").update({
        consecutive_dead: streak,
        ...(shouldDisable
          ? {
              enabled: false,
              disabled_at: new Date().toISOString(),
              disabled_reason: `Auto-disabled after ${streak} consecutive dead deliveries`,
            }
          : {}),
      }).eq("id", row.webhook_id);
      if (shouldDisable) {
        // Notify admins via notifications table.
        const { data: admins } = await supabase
          .from("user_roles").select("user_id").eq("role", "admin");
        for (const a of admins ?? []) {
          await supabase.from("notifications").insert({
            user_id: a.user_id,
            kind: "webhook_auto_disabled",
            title: `Webhook auto-disabled: ${hookRow?.name ?? row.webhook_id}`,
            body: `Reached ${streak} consecutive dead deliveries. Review at /admin/alerts/webhooks.`,
            data: { webhook_id: row.webhook_id, streak },
          });
        }
      }
    } else {
      const backoff = BACKOFF_MS[Math.min(attempt - 1, BACKOFF_MS.length - 1)];
      await supabase.from("admin_alert_webhook_deliveries").update({
        status: "failed",
        response_status: responseStatus,
        error: errorMsg,
        duration_ms: Date.now() - startedAt,
        attempt,
        last_attempt_at: new Date().toISOString(),
        next_retry_at: new Date(Date.now() + backoff).toISOString(),
      }).eq("id", row.id);
    }
  }

  return json({ ok: true, retried, recovered, dead });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
