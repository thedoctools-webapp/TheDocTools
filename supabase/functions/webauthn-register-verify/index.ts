// WebAuthn passkey registration | verify phase.
// Stores the credential on success.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { verifyRegistrationResponse } from "npm:@simplewebauthn/server@10";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RP_ID = Deno.env.get("WEBAUTHN_RP_ID") ?? "thedoctools.lovable.app";
const ORIGIN = Deno.env.get("WEBAUTHN_ORIGIN") ?? `https://${RP_ID}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authHeader = req.headers.get("authorization") ?? "";
  const client = createClient(SUPABASE_URL, SERVICE_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userRes } = await client.auth.getUser();
  const user = userRes?.user;
  if (!user) return new Response(JSON.stringify({ error: "unauthenticated" }),
    { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  const body = await req.json().catch(() => ({}));
  const attestation = body?.attestation;
  const deviceName = body?.deviceName ?? "Passkey";
  if (!attestation) return new Response(JSON.stringify({ error: "missing attestation" }),
    { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const { data: challenge } = await admin
    .from("webauthn_challenges")
    .select("*")
    .eq("user_id", user.id)
    .eq("purpose", "register")
    .order("expires_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!challenge) return new Response(JSON.stringify({ error: "no challenge" }),
    { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: attestation,
      expectedChallenge: challenge.challenge,
      expectedOrigin: ORIGIN,
      expectedRPID: RP_ID,
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message) }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
  if (!verification.verified || !verification.registrationInfo) {
    return new Response(JSON.stringify({ error: "verification failed" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  const info = verification.registrationInfo;
  await admin.from("webauthn_credentials").insert({
    user_id: user.id,
    credential_id: info.credential.id,
    public_key: Buffer.from(info.credential.publicKey).toString("base64"),
    counter: info.credential.counter,
    transports: attestation?.response?.transports ?? [],
    device_name: deviceName,
    aaguid: info.aaguid ?? null,
    backed_up: info.credentialBackedUp,
  });
  await admin.from("webauthn_challenges").delete().eq("id", challenge.id);

  return new Response(JSON.stringify({ ok: true }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } });
});

// Node Buffer shim for Deno.
// @ts-ignore
import { Buffer } from "node:buffer";
