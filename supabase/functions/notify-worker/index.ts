// notify-worker: drains public.notif_queue and delivers via provider
// abstraction with failover, retry/backoff, rate limits, and DLQ handling.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { orderProviders, sendViaProvider, type ProviderRow } from "../_shared/notify/providers.ts";
import { DEFAULT_RETRY, isRetryable, nextDelayMs, type FailureClass } from "../_shared/notify/retry.ts";
import { redact } from "../_shared/notify/security.ts";

const WORKER = `notify-worker-${crypto.randomUUID().slice(0, 8)}`;

async function rateLimitOk(
  admin: ReturnType<typeof createClient>,
  scope: string,
  key: string,
  limit: number,
  windowSeconds = 60,
): Promise<boolean> {
  const windowStart = new Date(Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000).toISOString();
  const { data: row } = await admin
    .from("notif_rate_counters")
    .select("id,count")
    .eq("scope", scope)
    .eq("scope_key", key)
    .eq("window_start", windowStart)
    .eq("window_seconds", windowSeconds)
    .maybeSingle();
  const current = (row?.count as number) ?? 0;
  if (current >= limit) return false;
  if (row) {
    await admin.from("notif_rate_counters").update({ count: current + 1 }).eq("id", row.id);
  } else {
    await admin
      .from("notif_rate_counters")
      .insert({ scope, scope_key: key, window_start: windowStart, window_seconds: windowSeconds, count: 1, limit_value: limit });
  }
  return true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = authenticateCronRequest(req);
  if (authDenied) return authDenied;
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    let limit = 25;
    try {
      const body = await req.json();
      if (typeof body?.limit === "number") limit = Math.min(100, Math.max(1, body.limit));
    } catch { /* no body */ }

    const { data: jobs, error } = await admin.rpc("claim_notif_jobs", { _limit: limit, _worker: WORKER });
    if (error) throw error;

    const { data: providerRows } = await admin.from("notif_providers").select("*").eq("enabled", true);
    const providers = (providerRows ?? []) as unknown as ProviderRow[];

    const stats = { claimed: (jobs ?? []).length, sent: 0, failed: 0, retried: 0, dead: 0, throttled: 0 };

    for (const job of (jobs ?? []) as Record<string, unknown>[]) {
      const jobId = job.id as string;
      const channel = job.channel as ProviderRow["channel"];
      const payload = (job.payload ?? {}) as Record<string, unknown>;
      const deliveryId = job.delivery_id as string | null;
      const attempt = job.attempts as number;

      const candidates = orderProviders(providers, channel);
      if (candidates.length === 0) {
        await admin.from("notif_queue").update({ status: "failed", last_error: `no provider for ${channel}` }).eq("id", jobId);
        if (deliveryId) {
          await admin
            .from("notif_deliveries")
            .update({ status: "failed", failure_class: "provider", failure_reason: `no provider for ${channel}` })
            .eq("id", deliveryId);
        }
        stats.failed++;
        continue;
      }

      // Channel-level rate limit guard against notification storms.
      const okChannel = await rateLimitOk(admin, "channel", channel, 3000);
      if (!okChannel) {
        await admin
          .from("notif_queue")
          .update({ status: "pending", run_after: new Date(Date.now() + 60_000).toISOString(), locked_at: null, locked_by: null })
          .eq("id", jobId);
        stats.throttled++;
        continue;
      }

      let delivered = false;
      let lastClass: FailureClass = "temporary";
      let lastError = "unknown";
      let attemptNo = attempt;

      for (const provider of candidates) {
        const perMinute = (provider as unknown as { max_per_minute?: number }).max_per_minute ?? 600;
        const okProvider = await rateLimitOk(admin, "provider", provider.slug, perMinute);
        if (!okProvider) continue;

        const started = Date.now();
        const result = await sendViaProvider(provider, {
          destination: String(payload.destination ?? ""),
          subject: (payload.subject as string) ?? null,
          text: (payload.text as string) ?? null,
          html: (payload.html as string) ?? null,
          payload: (payload.body_payload as Record<string, unknown>) ?? {},
        });
        const duration = Date.now() - started;

        if (deliveryId) {
          await admin.from("notif_delivery_attempts").insert({
            delivery_id: deliveryId,
            attempt_no: attemptNo,
            provider_slug: provider.slug,
            status: result.ok ? "sent" : "failed",
            http_status: result.httpStatus ?? null,
            provider_response: redact(result.response),
            failure_class: result.ok ? null : result.failureClass ?? "temporary",
            error: result.ok ? null : result.error?.slice(0, 500) ?? null,
            duration_ms: duration,
          });
        }

        // Provider health accounting.
        await admin
          .from("notif_providers")
          .update(
            result.ok
              ? { consecutive_failures: 0, health_state: "healthy", success_count: (provider as unknown as { success_count: number }).success_count + 1, last_success_at: new Date().toISOString() }
              : {
                  consecutive_failures: 0 + 1,
                  health_state: "degraded",
                  failure_count: (provider as unknown as { failure_count: number }).failure_count + 1,
                  last_failure_at: new Date().toISOString(),
                  last_error: result.error?.slice(0, 300) ?? null,
                },
          )
          .eq("id", provider.id);

        if (result.ok) {
          delivered = true;
          if (deliveryId) {
            await admin
              .from("notif_deliveries")
              .update({
                status: "sent",
                provider_id: provider.id,
                provider_slug: provider.slug,
                provider_message_id: result.providerMessageId ?? null,
                attempt_count: attemptNo,
                sent_at: new Date().toISOString(),
                latency_ms: duration,
              })
              .eq("id", deliveryId);
          }
          await admin.from("notif_queue").update({ status: "done" }).eq("id", jobId);
          await admin.from("notif_platform_events").insert({
            event_type: "NotificationSent",
            message_id: (job.message_id as string) ?? null,
            delivery_id: deliveryId,
            provider_slug: provider.slug,
            channel,
            payload: { latency_ms: duration },
          });
          stats.sent++;
          break;
        }

        lastClass = result.failureClass ?? "temporary";
        lastError = result.error ?? "provider error";
        attemptNo++;
        // Permanent / validation failures must not cascade to other providers.
        if (lastClass === "permanent" || lastClass === "validation" || lastClass === "suppressed") break;
        await admin.from("notif_platform_events").insert({
          event_type: "ProviderFailed",
          delivery_id: deliveryId,
          provider_slug: provider.slug,
          channel,
          payload: { failure_class: lastClass },
        });
      }

      if (delivered) continue;

      const maxAttempts = (job.max_attempts as number) ?? DEFAULT_RETRY.maxAttempts;
      const retryable = isRetryable(lastClass) && attempt < maxAttempts;

      if (retryable) {
        const delay = nextDelayMs(attempt);
        await admin
          .from("notif_queue")
          .update({
            status: "pending",
            run_after: new Date(Date.now() + delay).toISOString(),
            locked_at: null,
            locked_by: null,
            last_error: lastError.slice(0, 300),
          })
          .eq("id", jobId);
        if (deliveryId) {
          await admin
            .from("notif_deliveries")
            .update({ status: "retrying", attempt_count: attempt, failure_class: lastClass, failure_reason: lastError.slice(0, 300) })
            .eq("id", deliveryId);
        }
        await admin.from("notif_platform_events").insert({
          event_type: "NotificationRetryScheduled",
          delivery_id: deliveryId,
          channel,
          payload: { attempt, delay_ms: delay, failure_class: lastClass },
        });
        stats.retried++;
        continue;
      }

      // Terminal: dead-letter it. No infinite retries, ever.
      await admin.from("notif_queue").update({ status: "dead", last_error: lastError.slice(0, 300) }).eq("id", jobId);
      await admin.from("notif_dead_letters").insert({
        delivery_id: deliveryId,
        message_id: (job.message_id as string) ?? null,
        channel,
        payload: redact(payload),
        attempts: attempt,
        failure_class: lastClass,
        last_error: lastError.slice(0, 500),
      });
      if (deliveryId) {
        await admin
          .from("notif_deliveries")
          .update({ status: "failed", attempt_count: attempt, failure_class: lastClass, failure_reason: lastError.slice(0, 300) })
          .eq("id", deliveryId);
      }
      await admin.from("notif_platform_events").insert({
        event_type: "NotificationFailed",
        delivery_id: deliveryId,
        channel,
        payload: { failure_class: lastClass },
      });
      stats.dead++;
    }

    return new Response(JSON.stringify({ ok: true, worker: WORKER, ...stats }), { headers: jsonHeaders });
  } catch (e) {
    console.error("notify-worker failed", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "worker failed" }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
});
