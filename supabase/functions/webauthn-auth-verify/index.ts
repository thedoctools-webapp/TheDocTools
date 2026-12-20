// WebAuthn authentication | verify phase.
// Verifies the signed assertion and returns a short-lived Supabase magic link
// URL the caller can redirect to for session establishment.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { verifyAuthenticationResponse } from "npm:@simplewebauthn/server@10";
// @ts-ignore
import { Buffer } from "node:buffer";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RP_ID = Deno.env.get("WEBAUTHN_RP_ID") ?? "thedoctools.lovable.app";
const ORIGIN = Deno.env.get("WEBAUTHN_ORIGIN") ?? `https://${RP_ID}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  const body = await req.json().catch(() => ({}));
  const assertion = body?.assertion;
  if (!assertion?.id) return new Response(JSON.stringify({ error: "missing assertion" }),
    { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  const { data: cred } = await admin
    .from("webauthn_credentials")
    .select("*, user:user_id (email)")
    .eq("credential_id", assertion.id)
    .maybeSingle();
  // Every failure gives the same answer, so a caller cannot learn whether a
  // passkey ID is registered before proving they hold the passkey.
  if (!cred) return new Response(JSON.stringify({ error: "verification failed" }),
    { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  const { data: challenge } = await admin
    .from("webauthn_challenges")
    .select("*")
    .eq("purpose", "authenticate")
    .or(`user_id.eq.${cred.user_id},user_id.is.null`)
    .order("expires_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!challenge) return new Response(JSON.stringify({ error: "verification failed" }),
    { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  let result;
  try {
    result = await verifyAuthenticationResponse({
      response: assertion,
      expectedChallenge: challenge.challenge,
      expectedOrigin: ORIGIN,
      expectedRPID: RP_ID,
      credential: {
        id: cred.credential_id,
        publicKey: new Uint8Array(Buffer.from(cred.public_key, "base64")),
        counter: Number(cred.counter),
        transports: cred.transports,
      },
      requireUserVerification: false,
    });
  } catch (e) {
    console.error("webauthn_verify_failed", (e as Error).message);
    return new Response(JSON.stringify({ error: "verification failed" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
  if (!result.verified) {
    return new Response(JSON.stringify({ error: "verification failed" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  await admin.from("webauthn_credentials")
    .update({ counter: result.authenticationInfo.newCounter, last_used_at: new Date().toISOString() })
    .eq("id", cred.id);
  await admin.from("webauthn_challenges").delete().eq("id", challenge.id);

  // Issue a magic link the caller can redirect to for session establishment.
  const email = (cred as any).user?.email;
  let actionLink: string | null = null;
  if (email) {
    const { data } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    actionLink = data?.properties?.action_link ?? null;
  }

  return new Response(JSON.stringify({ ok: true, user_id: cred.user_id, action_link: actionLink }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
