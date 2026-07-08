// Stripe webhook receiver with signature verification.
// Requires: STRIPE_WEBHOOK_SECRET (set once Stripe is enabled).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";

async function verifyStripe(payload: string, sigHeader: string, secret: string): Promise<boolean> {
  // Header format: t=timestamp,v1=signature
  const parts = Object.fromEntries(sigHeader.split(",").map((p) => p.split("=") as [string, string]));
  const timestamp = parts.t;
  const expected = parts.v1;
  if (!timestamp || !expected) return false;
  const signedPayload = `${timestamp}.${payload}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signedPayload));
  const actual = Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return actual === expected;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  if (!(await rateLimit(`stripe-webhook:${ipFromRequest(req)}`, 300, 60))) {
    return new Response("rate_limited", { status: 429, headers: corsHeaders });
  }

  const raw = await req.text();
  const sig = req.headers.get("stripe-signature") ?? "";
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");

  if (secret) {
    const ok = await verifyStripe(raw, sig, secret);
    if (!ok) {
      console.warn("stripe-webhook signature verification failed");
      return new Response("invalid_signature", { status: 400, headers: corsHeaders });
    }
  } else {
    // No secret configured yet: refuse in the interest of safety instead of silently accepting.
    return new Response("webhook_not_configured", { status: 503, headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  let event: Record<string, unknown> = {};
  try { event = JSON.parse(raw); } catch { /* ignore */ }

  await supabase.from("audit_logs").insert({
    action: "billing.stripe_webhook",
    entity_type: "stripe_event",
    entity_id: event?.id ?? null,
    diff: { type: event?.type, livemode: event?.livemode },
  });

  // TODO Phase C: update subscriptions/invoices tables based on event.type.

  return new Response(JSON.stringify({ received: true }), {
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
});
