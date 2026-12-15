// Phase 9 | Checkout intent. Records what the signed-in user wants to buy and
// returns the redirect URL once a payment provider is attached. Until then it
// answers with a clear "not configured yet" so the UI can explain it.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = { ...corsHeaders, "Content-Type": "application/json" };

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: json });
  }

  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );

  const { data: auth } = await client.auth.getUser();
  if (!auth?.user) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: json });
  }

  let plan_code = "";
  try {
    const body = await req.json();
    plan_code = typeof body?.plan_code === "string" ? body.plan_code : "";
  } catch {
    plan_code = "";
  }
  if (!plan_code) {
    return new Response(JSON.stringify({ error: "plan_code_required" }), { status: 400, headers: json });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: plan } = await admin
    .from("plans")
    .select("id, code, name, price_cents, currency, interval")
    .eq("code", plan_code)
    .eq("is_active", true)
    .maybeSingle();

  if (!plan) {
    return new Response(JSON.stringify({ error: "unknown_plan" }), { status: 404, headers: json });
  }

  await admin.from("billing_events").insert({
    provider: "none",
    event_type: "checkout.intent",
    external_id: crypto.randomUUID(),
    user_id: auth.user.id,
    payload: { plan_code: plan.code, price_cents: plan.price_cents },
    status: "received",
  });

  return new Response(
    JSON.stringify({
      configured: false,
      plan: { code: plan.code, name: plan.name, price_cents: plan.price_cents },
      message: "No payment provider is connected yet. The intent has been recorded.",
    }),
    { status: 200, headers: json },
  );
});
