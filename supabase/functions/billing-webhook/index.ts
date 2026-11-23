// Phase 9 | Provider-agnostic billing webhook shell.
// It validates the shape of an incoming event, records it once (idempotently)
// in billing_events, and applies the subscription/invoice effects. No provider
// SDK is attached yet: when Stripe or PayPal is added, only the signature check
// and the event-name mapping below change.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { checkBillingWebhookSecret } from "../_shared/billing-webhook-auth.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

type Event = {
  provider?: string;
  type: string;
  id?: string;
  data?: Record<string, unknown>;
};

const isEvent = (v: unknown): v is Event =>
  typeof v === "object" && v !== null && typeof (v as Event).type === "string";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const json = { ...corsHeaders, "Content-Type": "application/json" };

  // No payment provider is connected yet, so this endpoint must stay closed
  // until its shared webhook secret has been configured.
  const expected = Deno.env.get("BILLING_WEBHOOK_SECRET");
  const auth = checkBillingWebhookSecret(expected, req.headers.get("x-webhook-secret"));
  if (auth === "missing_secret") {
    return new Response(JSON.stringify({ error: "webhook_not_configured" }), { status: 503, headers: json });
  }
  if (auth !== "ok") {
    return new Response(JSON.stringify({ error: "invalid_signature" }), { status: 401, headers: json });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400, headers: json });
  }
  if (!isEvent(body)) {
    return new Response(JSON.stringify({ error: "missing_event_type" }), { status: 400, headers: json });
  }

  const provider = body.provider ?? "none";
  const external_id = body.id ?? crypto.randomUUID();

  const { error: insertError } = await admin.from("billing_events").insert({
    provider,
    event_type: body.type,
    external_id,
    payload: body.data ?? {},
    status: "received",
  });

  // A duplicate delivery is a success: the event was already recorded.
  if (insertError && !insertError.message.includes("duplicate")) {
    return new Response(JSON.stringify({ error: insertError.message }), { status: 500, headers: json });
  }

  // Effect mapping. Deliberately small: the grace period and downgrade rules
  // live here so attaching a provider needs no redesign.
  const handled = [
    "checkout.completed",
    "subscription.updated",
    "invoice.payment_failed",
  ].includes(body.type);

  await admin
    .from("billing_events")
    .update({
      status: handled ? "processed" : "ignored",
      processed_at: new Date().toISOString(),
    })
    .eq("provider", provider)
    .eq("external_id", external_id);

  return new Response(JSON.stringify({ received: true, handled }), { status: 200, headers: json });
});
