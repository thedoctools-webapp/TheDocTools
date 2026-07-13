// Phase 5 | Outbox → webhook_deliveries fanout worker.
// Invokes public.enqueue_webhook_deliveries_from_outbox, which claims a batch
// of pending outbox_events (FOR UPDATE SKIP LOCKED), inserts pending
// webhook_deliveries rows for every matching active webhook, and marks the
// outbox row dispatched (or reschedules with exponential backoff on error).
//
// Auth: service_role only. The function is called by pg_cron via
// http_post with the service role key, so we require a bearer that matches
// SUPABASE_SERVICE_ROLE_KEY. This function must NEVER be exposed to anon.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { problemResponse } from "../_shared/problem.ts";
import { log } from "../_shared/service.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const pumpSecret = Deno.env.get("PUMP_INVOKE_SECRET") ?? "";
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  const authorized = token && (token === serviceKey || (pumpSecret && token === pumpSecret));
  if (!authorized) {
    return problemResponse(
      { code: "unauthorized", detail: "outbox-pump requires service role or pump secret" },
      corsHeaders,
    );
  }

  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);
    const limit = Number(new URL(req.url).searchParams.get("limit") ?? "50");
    const { data, error } = await admin.rpc("enqueue_webhook_deliveries_from_outbox", {
      _limit: Math.max(1, Math.min(500, limit)),
    });
    if (error) {
      log("error", "outbox-pump", "rpc_failed", { error: error.message });
      return problemResponse({ code: "internal", detail: error.message }, corsHeaders);
    }
    const row = Array.isArray(data) ? data[0] : data;
    log("info", "outbox-pump", "batch", { processed: row?.processed, queued: row?.deliveries_queued });
    return new Response(
      JSON.stringify({
        ok: true,
        processed: row?.processed ?? 0,
        deliveries_queued: row?.deliveries_queued ?? 0,
      }),
      { headers: { ...corsHeaders, "content-type": "application/json" } },
    );
  } catch (e) {
    log("error", "outbox-pump", "unhandled", { message: (e as Error).message });
    return problemResponse({ code: "internal", detail: (e as Error).message }, corsHeaders);
  }
});
