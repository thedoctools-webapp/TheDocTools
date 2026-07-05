// Stub Stripe webhook receiver. Wire STRIPE_WEBHOOK_SECRET + STRIPE_SECRET_KEY when provider onboarding starts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const raw = await req.text();
  let event: any = {};
  try { event = JSON.parse(raw); } catch { /* ignore */ }

  await supabase.from("audit_logs").insert({
    action: "billing.stripe_webhook",
    entity_type: "stripe_event",
    entity_id: event?.id ?? null,
    diff: { type: event?.type, livemode: event?.livemode },
  });

  // TODO: verify signature via Stripe.webhooks.constructEvent when secret available.
  return new Response(JSON.stringify({ received: true }), {
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
});
