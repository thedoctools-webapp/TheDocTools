// Wave AW: public JWKS endpoint. Advertises all active + recently retired
// (within grace window) public keys so relying parties can verify id_tokens
// signed before and after a rotation.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const RETIRED_GRACE_HOURS = 24;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const cutoff = new Date(Date.now() - RETIRED_GRACE_HOURS * 3600 * 1000).toISOString();
  const { data } = await admin.from("oauth_signing_keys")
    .select("kid, alg, public_jwk, status, retired_at")
    .or(`status.eq.active,and(status.eq.retired,retired_at.gte.${cutoff})`);
  const keys = (data ?? []).map((k: any) => k.public_jwk);
  return new Response(JSON.stringify({ keys }), {
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
    },
  });
});
