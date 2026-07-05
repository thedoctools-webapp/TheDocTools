// Stub Paddle webhook receiver. Wire PADDLE_PUBLIC_KEY when provider onboarding starts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const form = await req.formData().catch(() => null);
  const payload: Record<string, unknown> = {};
  if (form) for (const [k, v] of form.entries()) payload[k] = String(v);

  await supabase.from("audit_logs").insert({
    action: "billing.paddle_webhook",
    entity_type: "paddle_event",
    entity_id: (payload.alert_id as string) ?? null,
    diff: { alert_name: payload.alert_name },
  });

  return new Response("ok", { headers: corsHeaders });
});
