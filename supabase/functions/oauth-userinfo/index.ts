// OIDC UserInfo endpoint. Bearer token from oauth-token authorization_code grant.
// Returns claims filtered by the token's granted scopes (openid/email/profile).
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { logOAuthEvent, reqMeta } from "../_shared/oauth-audit.ts";
import { verifyDpop } from "../_shared/dpop.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

async function sha256Hex(input: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json", ...extra },
  });
}
function unauthorized(desc: string) {
  return new Response(JSON.stringify({ error: "invalid_token", error_description: desc }), {
    status: 401,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "WWW-Authenticate": `Bearer error="invalid_token", error_description="${desc}"`,
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET" && req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const auth = req.headers.get("Authorization") ?? "";
  const scheme = auth.toLowerCase().startsWith("dpop ") ? "DPoP"
    : auth.toLowerCase().startsWith("bearer ") ? "Bearer" : null;
  if (!scheme) return unauthorized("missing bearer token");
  const token = auth.slice(scheme.length + 1).trim();
  const hash = await sha256Hex(token);

  const { data: row } = await admin.from("oauth_access_tokens")
    .select("app_id, user_id, scopes, expires_at, revoked_at, dpop_jkt")
    .eq("token_hash", hash).maybeSingle();
  if (!row) return unauthorized("token not found");
  if (row.revoked_at) return unauthorized("token revoked");
  if (new Date(row.expires_at).getTime() < Date.now()) return unauthorized("token expired");

  // Wave AX+: enforce DPoP when the token is sender-constrained.
  if (row.dpop_jkt) {
    if (scheme !== "DPoP") return unauthorized("DPoP required");
    const dpop = await verifyDpop({
      header: req.headers.get("DPoP"),
      httpMethod: req.method,
      httpUrl: req.url,
      admin,
    });
    if (!dpop.ok) return unauthorized(`DPoP invalid: ${dpop.error}`);
    if (dpop.jkt !== row.dpop_jkt) return unauthorized("DPoP jkt mismatch");
  }

  const scopes: string[] = row.scopes ?? [];
  if (!scopes.includes("openid")) return unauthorized("openid scope required");

  const { data: userData } = await admin.auth.admin.getUserById(row.user_id);
  const u = userData?.user;
  if (!u) return unauthorized("user not found");

  const claims: Record<string, unknown> = { sub: u.id };
  if (scopes.includes("email") && u.email) {
    claims.email = u.email;
    claims.email_verified = !!u.email_confirmed_at;
  }
  if (scopes.includes("profile")) {
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    if (meta.full_name) claims.name = meta.full_name;
    if (meta.avatar_url) claims.picture = meta.avatar_url;
    if (meta.locale) claims.locale = meta.locale;
    claims.updated_at = Math.floor(new Date(u.updated_at ?? u.created_at).getTime() / 1000);
  }

  const meta = reqMeta(req);
  await logOAuthEvent(admin, {
    actor_id: u.id, action: "oauth.userinfo", entity_type: "oauth_app",
    entity_id: row.app_id, diff: { scopes }, ip: meta.ip, ua: meta.ua,
  });

  return json(claims, 200, { "Cache-Control": "no-store" });
});
