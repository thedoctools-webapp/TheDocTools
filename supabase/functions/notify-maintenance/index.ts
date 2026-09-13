// notify-maintenance: digests, scheduled notifications, bounce/suppression
// processing, DLQ replay, and analytics rollup. Idempotent; run on a cron.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { hashDestination } from "../_shared/notify/security.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";

type Task = "digests" | "schedules" | "suppressions" | "analytics" | "replay" | "all";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const denied = requireCronAuth(req, "notify-maintenance", corsHeaders);
  if (denied) return denied;

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

  try {
    let task: Task = "all";
    let bounces: Array<{ channel: string; destination: string; reason: string }> = [];
    try {
      const body = await req.json();
      if (body?.task) task = body.task as Task;
      if (Array.isArray(body?.bounces)) bounces = body.bounces;
    } catch { /* cron call, no body */ }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const out: Record<string, unknown> = { task };
    const run = (t: Task) => task === "all" || task === t;

    // ---- Suppression / bounce processing ------------------------------
    if (run("suppressions")) {
      let added = 0;
      for (const b of bounces.slice(0, 500)) {
        const hash = await hashDestination(b.channel, b.destination);
        const { error } = await admin.from("notif_suppressions").upsert(
          { channel: b.channel, destination_hash: hash, reason: b.reason, source: "bounce" },
          { onConflict: "channel,destination_hash" },
        );
        if (!error) added++;
      }
      // Auto-suppress destinations with hard bounces already recorded.
      const { data: hard } = await admin
        .from("notif_deliveries")
        .select("channel,destination_hash")
        .eq("failure_class", "permanent")
        .not("destination_hash", "is", null)
        .limit(200);
      for (const d of hard ?? []) {
        await admin.from("notif_suppressions").upsert(
          { channel: d.channel, destination_hash: d.destination_hash, reason: "hard bounce", source: "auto" },
          { onConflict: "channel,destination_hash" },
        );
      }
      out.suppressions_added = added;
    }

    // ---- Digest batching ----------------------------------------------
    if (run("digests")) {
      const now = new Date();
      const windowStart = new Date(now.getTime() - 24 * 3600 * 1000);
      const { data: prefs } = await admin
        .from("notif_preferences")
        .select("user_id,frequency,channel")
        .eq("channel", "email")
        .in("frequency", ["daily", "weekly"]);

      let batched = 0;
      for (const p of prefs ?? []) {
        const cadence = p.frequency === "weekly" ? "weekly" : "daily";
        const span = cadence === "weekly" ? 7 * 24 * 3600 * 1000 : 24 * 3600 * 1000;
        const start = new Date(now.getTime() - span);
        const { data: items } = await admin
          .from("notif_inbox")
          .select("title,body,link,created_at")
          .eq("user_id", p.user_id)
          .is("read_at", null)
          .gte("created_at", start.toISOString())
          .limit(50);
        if (!items || items.length === 0) continue;

        const { error } = await admin.from("notif_batches").upsert(
          {
            user_id: p.user_id,
            cadence,
            window_start: start.toISOString(),
            window_end: now.toISOString(),
            items,
            item_count: items.length,
            status: "queued",
          },
          { onConflict: "user_id,cadence,window_start" },
        );
        if (!error) batched++;
      }
      out.digests_batched = batched;
      out.digest_window_start = windowStart.toISOString();
    }

    // ---- Scheduled / recurring notifications --------------------------
    if (run("schedules")) {
      const { data: due } = await admin
        .from("notif_schedules")
        .select("*")
        .eq("enabled", true)
        .lte("next_run_at", new Date().toISOString())
        .limit(50);
      let fired = 0;
      for (const s of due ?? []) {
        const nextRun =
          s.cadence === "daily"
            ? new Date(Date.now() + 24 * 3600 * 1000)
            : s.cadence === "weekly"
              ? new Date(Date.now() + 7 * 24 * 3600 * 1000)
              : s.cadence === "hourly"
                ? new Date(Date.now() + 3600 * 1000)
                : null;
        await admin
          .from("notif_schedules")
          .update({ last_run_at: new Date().toISOString(), next_run_at: nextRun?.toISOString() ?? null, enabled: nextRun !== null })
          .eq("id", s.id);
        await admin.from("notif_platform_events").insert({
          event_type: "NotificationQueued",
          payload: { schedule_id: s.id, template: s.template_slug },
        });
        fired++;
      }
      out.schedules_fired = fired;
    }

    // ---- DLQ replay ---------------------------------------------------
    if (run("replay")) {
      const { data: dead } = await admin
        .from("notif_dead_letters")
        .select("id,delivery_id,message_id,channel,payload,failure_class")
        .is("replayed_at", null)
        .in("failure_class", ["provider", "temporary"])
        .limit(25);
      let replayed = 0;
      for (const d of dead ?? []) {
        await admin.from("notif_queue").insert({
          delivery_id: d.delivery_id,
          message_id: d.message_id,
          channel: d.channel,
          priority: "low",
          queue_name: "retry",
          payload: d.payload,
          max_attempts: 3,
          idempotency_key: `replay:${d.id}`,
        });
        await admin.from("notif_dead_letters").update({ replayed_at: new Date().toISOString() }).eq("id", d.id);
        replayed++;
      }
      out.replayed = replayed;
    }

    // ---- Analytics rollup ---------------------------------------------
    if (run("analytics")) {
      const day = new Date();
      day.setUTCHours(0, 0, 0, 0);
      const { data: rows } = await admin
        .from("notif_deliveries")
        .select("channel,provider_slug,status,latency_ms")
        .gte("created_at", day.toISOString())
        .limit(10000);

      const agg = new Map<string, Record<string, number>>();
      for (const r of rows ?? []) {
        const key = `${r.channel}|${r.provider_slug ?? "all"}`;
        const bucket = agg.get(key) ?? { queued: 0, sent: 0, delivered: 0, failed: 0, bounced: 0, suppressed: 0, retried: 0, latency: 0, n: 0 };
        if (r.status === "queued") bucket.queued++;
        if (r.status === "sent") bucket.sent++;
        if (r.status === "delivered") bucket.delivered++;
        if (r.status === "failed") bucket.failed++;
        if (r.status === "bounced") bucket.bounced++;
        if (r.status === "suppressed") bucket.suppressed++;
        if (r.status === "retrying") bucket.retried++;
        if (typeof r.latency_ms === "number") {
          bucket.latency += r.latency_ms;
          bucket.n++;
        }
        agg.set(key, bucket);
      }

      const upserts = [...agg.entries()].map(([key, b]) => {
        const [channel, provider_slug] = key.split("|");
        return {
          day: day.toISOString().slice(0, 10),
          channel,
          provider_slug,
          category: "all",
          queued: b.queued,
          sent: b.sent,
          delivered: b.delivered,
          failed: b.failed,
          bounced: b.bounced,
          suppressed: b.suppressed,
          retried: b.retried,
          avg_latency_ms: b.n ? Math.round(b.latency / b.n) : 0,
        };
      });
      if (upserts.length > 0) {
        await admin.from("notif_analytics_daily").upsert(upserts, { onConflict: "day,channel,provider_slug,category" });
      }
      out.analytics_rows = upserts.length;
    }

    return new Response(JSON.stringify({ ok: true, ...out }), { headers: jsonHeaders });
  } catch (e) {
    console.error("notify-maintenance failed", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "maintenance failed" }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
});
