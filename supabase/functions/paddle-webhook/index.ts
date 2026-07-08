// Paddle webhook receiver with shared-secret verification.
// Paddle Classic uses RSA public-key signatures; Paddle Billing uses HMAC.
// This wrapper uses a shared secret (PADDLE_WEBHOOK_SECRET) sent as
// `Paddle-Signature`. Swap to full verification when the account is provisioned.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";

async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  if (!(await rateLimit(`paddle-webhook:${ipFromRequest(req)}`, 300, 60))) {
    return new Response("rate_limited", { status: 429, headers: corsHeaders });
  }

  const raw = await req.text();
  const sigHeader = req.headers.get("paddle-signature") ?? "";
  const secret = Deno.env.get("PADDLE_WEBHOOK_SECRET");

  if (secret) {
    const expected = await hmacHex(secret, raw);
    // Constant-time-ish compare
    if (expected.length !== sigHeader.length || expected !== sigHeader) {
      console.warn("paddle-webhook signature verification failed");
      return new Response("invalid_signature", { status: 400, headers: corsHeaders });
    }
  } else {
    return new Response("webhook_not_configured", { status: 503, headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  let payload: Record<string, unknown> = {};
  try { payload = JSON.parse(raw); } catch { /* form fallback */ }

  await supabase.from("audit_logs").insert({
    action: "billing.paddle_webhook",
    entity_type: "paddle_event",
    entity_id: payload?.event_id ?? payload?.alert_id ?? null,
    diff: { event_type: payload?.event_type ?? payload?.alert_name },
  });

  return new Response("ok", { headers: corsHeaders });
});
