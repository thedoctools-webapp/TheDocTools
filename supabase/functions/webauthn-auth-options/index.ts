// WebAuthn authentication | options phase (challenge generation).
// Called from the OAuth consent screen and the sign-in page.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { generateAuthenticationOptions } from "npm:@simplewebauthn/server@10";
import { enforceVisitorLimit } from "../_shared/rate-limit.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RP_ID = Deno.env.get("WEBAUTHN_RP_ID") ?? "thedoctools.lovable.app";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  await req.arrayBuffer().catch(() => null);
  const limited = await enforceVisitorLimit(req, "webauthn-auth-options", corsHeaders);
  if (limited) return limited;

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  // No account lookup here: listing the passkeys of whatever email address is
  // typed would tell anyone which accounts exist and which keys they hold.
  // The browser offers the passkeys stored for this site, and the verify step
  // finds the account from the passkey that answers.
  const userId: string | null = null;
  const options = await generateAuthenticationOptions({
    rpID: RP_ID,
    userVerification: "preferred",
  });

  await admin.from("webauthn_challenges").insert({
    user_id: userId,
    challenge: options.challenge,
    purpose: "authenticate",
  });

  return new Response(JSON.stringify(options), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
