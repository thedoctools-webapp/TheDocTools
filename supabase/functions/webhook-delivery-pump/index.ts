// Phase 5 | Webhook delivery worker.
// Claims a batch of pending webhook_deliveries (via claim_webhook_delivery_batch,
// which sets status=in_flight and increments attempts atomically), POSTs each
// payload to the target URL with HMAC-SHA256 signature, and records the
// outcome via mark_webhook_delivery_success / mark_webhook_delivery_failed.
// The failure path handles exponential backoff and dead-lettering server-side;
// the success/dead_letter transition fires a trigger that writes an
// evidence_artifacts row for the compliance trail.
//
// SSRF safe: outbound URL is user-controlled, routed through safeFetch.
// Auth: service_role bearer only (cron-driven).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { safeFetch } from "../_shared/ssrf.ts";
import { problemResponse } from "../_shared/problem.ts";
import { log } from "../_shared/service.ts";

interface Delivery {
  id: string;
  webhook_id: string;
  event: string;
  payload: unknown;
  attempts: number;
}

async function hmac(secret: string, msg: string) {
  if (!secret) return "";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return "sha256=" + Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const pumpSecret = Deno.env.get("PUMP_INVOKE_SECRET") ?? "";
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  const authorized = token && (token === serviceKey || (pumpSecret && token === pumpSecret));
  if (!authorized) {
    return problemResponse(
      { code: "unauthorized", detail: "webhook-delivery-pump requires service role or pump secret" },
      corsHeaders,
    );
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);
  const limit = Math.max(1, Math.min(100, Number(new URL(req.url).searchParams.get("limit") ?? "25")));

  try {
    const { data: batch, error: claimErr } = await admin.rpc("claim_webhook_delivery_batch", { _limit: limit });
    if (claimErr) {
      log("error", "webhook-delivery-pump", "claim_failed", { error: claimErr.message });
      return problemResponse({ code: "internal", detail: claimErr.message }, corsHeaders);
    }
    const claimed = (batch ?? []) as Delivery[];
    if (claimed.length === 0) {
      return new Response(JSON.stringify({ ok: true, delivered: 0, failed: 0, empty: true }), {
        headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }

    // Resolve target URLs + secrets in one query.
    const hookIds = [...new Set(claimed.map((d) => d.webhook_id))];
    const { data: hooksRows } = await admin
      .from("webhooks")
      .select("id, url, secret, is_active")
      .in("id", hookIds);
    const hooks = new Map<string, { url: string; secret: string; is_active: boolean }>(
      (hooksRows ?? []).map((h: any) => [h.id, h]),
    );

    let delivered = 0;
    let failed = 0;

    await Promise.all(
      claimed.map(async (d) => {
        const hook = hooks.get(d.webhook_id);
        if (!hook || !hook.is_active) {
          await admin.rpc("mark_webhook_delivery_failed", {
            _id: d.id,
            _error: "webhook missing or inactive",
            _response_status: null,
          });
          failed++;
          return;
        }
        const payloadStr = JSON.stringify({
          event: d.event,
          data: d.payload,
          delivery_id: d.id,
          attempt: d.attempts,
          at: new Date().toISOString(),
        });
        const sig = await hmac(hook.secret ?? "", payloadStr);
        try {
          const r = await safeFetch(
            hook.url,
            {
              method: "POST",
              headers: {
                "content-type": "application/json",
                "x-signature": sig,
                "x-event": d.event,
                "x-delivery-id": d.id,
                "x-attempt": String(d.attempts),
              },
              body: payloadStr,
            },
            { timeoutMs: 8000, maxBytes: 65536 },
          );
          const body = (await r.text()).slice(0, 8192);
          if (r.status >= 200 && r.status < 300) {
            await admin.rpc("mark_webhook_delivery_success", {
              _id: d.id,
              _response_status: r.status,
              _response_body: body,
            });
            delivered++;
          } else {
            await admin.rpc("mark_webhook_delivery_failed", {
              _id: d.id,
              _error: `non-2xx: ${body.slice(0, 512)}`,
              _response_status: r.status,
            });
            failed++;
          }
        } catch (e) {
          await admin.rpc("mark_webhook_delivery_failed", {
            _id: d.id,
            _error: String(e).slice(0, 2048),
            _response_status: null,
          });
          failed++;
        }
      }),
    );

    log("info", "webhook-delivery-pump", "batch", {
      claimed: claimed.length,
      delivered,
      failed,
    });
    return new Response(
      JSON.stringify({ ok: true, claimed: claimed.length, delivered, failed }),
      { headers: { ...corsHeaders, "content-type": "application/json" } },
    );
  } catch (e) {
    log("error", "webhook-delivery-pump", "unhandled", { message: (e as Error).message });
    return problemResponse({ code: "internal", detail: (e as Error).message }, corsHeaders);
  }
});
