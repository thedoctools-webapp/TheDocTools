// WebAuthn authentication | options phase (challenge generation).
// Called from the OAuth consent screen and the sign-in page.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { generateAuthenticationOptions } from "npm:@simplewebauthn/server@10";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RP_ID = Deno.env.get("WEBAUTHN_RP_ID") ?? "thedoctools.lovable.app";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));
  const email = (body?.email ?? "").toLowerCase();

  let allowCredentials: { id: string; transports?: string[] }[] | undefined;
  let userId: string | null = null;
  if (email) {
    const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    const u = list?.users?.find((x) => x.email?.toLowerCase() === email);
    if (u) {
      userId = u.id;
      const { data: creds } = await admin
        .from("webauthn_credentials")
        .select("credential_id, transports")
        .eq("user_id", u.id);
      allowCredentials = (creds ?? []).map((c) => ({
        id: c.credential_id,
        transports: (c.transports ?? []) as any,
      }));
    }
  }

  const options = await generateAuthenticationOptions({
    rpID: RP_ID,
    userVerification: "preferred",
    allowCredentials: allowCredentials as any,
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
