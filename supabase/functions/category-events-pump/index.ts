// Wave 6 | Category outbox consumer.
// Pulls undelivered rows from category_events, fans them out to registered
// webhooks + the notifications table, and marks each row delivered. Failed
// deliveries stay pending with `last_error` + incremented `attempts`.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { safeFetch } from "../_shared/ssrf.ts";

const BATCH_SIZE = 50;
const MAX_ATTEMPTS = 5;

interface EventRow {
  id: string;
  category_id: string | null;
  taxonomy_id: string | null;
  event: string;
  payload: Record<string, unknown>;
  attempts: number;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const denied = requireCronAuth(req, "category-events-pump", corsHeaders);
  if (denied) return denied;


  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const { data: rows, error } = await supabase
      .from("category_events")
      .select("id, category_id, taxonomy_id, event, payload, attempts")
      .is("delivered_at", null)
      .lt("attempts", MAX_ATTEMPTS)
      .order("created_at", { ascending: true })
      .limit(BATCH_SIZE);
    if (error) throw error;

    const events = (rows ?? []) as EventRow[];
    if (!events.length) {
      return Response.json({ delivered: 0, failed: 0 }, { headers: corsHeaders });
    }

    // Preload webhooks subscribed to category.* events. Failure to load them
    // is not fatal — we still emit notifications.
    const { data: hooks } = await supabase
      .from("webhooks")
      .select("id, target_url, secret, event_types, active")
      .eq("active", true);

    const subscribed = (hooks ?? []).filter((h: { event_types: string[] | null }) =>
      !h.event_types?.length ||
      h.event_types.some((t) => t === "category.*" || t.startsWith("category."))
    );

    let delivered = 0;
    let failed = 0;

    for (const ev of events) {
      const errors: string[] = [];

      // 1. Fan out to webhooks (best-effort, per-hook).
      await Promise.all(
        subscribed.map(async (h: { id: string; target_url: string }) => {
          try {
            const res = await safeFetch(h.target_url, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                event: ev.event,
                category_id: ev.category_id,
                taxonomy_id: ev.taxonomy_id,
                payload: ev.payload,
              }),
              signal: AbortSignal.timeout(5000),
            });
            if (!res.ok) errors.push(`webhook ${h.id}: ${res.status}`);
          } catch (e) {
            errors.push(`webhook ${h.id}: ${(e as Error).message}`);
          }
        }),
      );

      // 2. Best-effort notification row for admin awareness.
      try {
        await supabase.from("notifications").insert({
          type: `category.${ev.event}`,
          title: `Category event: ${ev.event}`,
          body: JSON.stringify({ category_id: ev.category_id, taxonomy_id: ev.taxonomy_id }),
          data: ev.payload,
        });
      } catch (e) {
        errors.push(`notification: ${(e as Error).message}`);
      }

      const succeeded = errors.length === 0;
      const patch = succeeded
        ? { delivered_at: new Date().toISOString(), last_error: null }
        : { attempts: ev.attempts + 1, last_error: errors.join("; ").slice(0, 500) };

      await supabase.from("category_events").update(patch).eq("id", ev.id);
      if (succeeded) delivered++; else failed++;
    }

    console.log(`[category-events-pump] delivered=${delivered} failed=${failed} batch=${events.length}`);
    return Response.json(
      { delivered, failed, batch: events.length },
      { headers: corsHeaders },
    );
  } catch (err) {
    console.error("[category-events-pump] error", err);
    return Response.json(
      { error: (err as Error).message },
      { status: 500, headers: corsHeaders },
    );
  }
});
