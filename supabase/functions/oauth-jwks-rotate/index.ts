// Wave AW: admin-only signing-key rotation. Generates a fresh ES256 key pair,
// marks the previous active key as retired, and installs the new one.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { generateEs256KeyPair } from "../_shared/jwks.ts";
import { hasVerifiedAdminSession } from "../_shared/security-boundaries.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: claims } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
  const userId = claims?.claims?.sub;
  if (!userId) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const { data: isAdmin } = await admin.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!hasVerifiedAdminSession(Boolean(isAdmin), authHeader)) {
    return new Response(JSON.stringify({ error: "forbidden" }), {
      status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const { kid, publicJwk, privateKeyPem } = await generateEs256KeyPair();

  await admin.from("oauth_signing_keys")
    .update({ status: "retired", retired_at: new Date().toISOString() })
    .eq("status", "active");

  const { error } = await admin.from("oauth_signing_keys").insert({
    kid, alg: "ES256", public_jwk: publicJwk, private_key_pem: privateKeyPem,
    status: "active", created_by: userId,
  });
  if (error) {
    return new Response(JSON.stringify({ error: "insert_failed", detail: error.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({ ok: true, kid }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
