// Public OAuth 2.0 Authorization Server Metadata (RFC 8414).
// Served at /functions/v1/oauth-discovery; the app also exposes it at
// /.well-known/oauth-authorization-server via a static rewrite.
import { corsHeaders } from "../_shared/cors.ts";

const PROJECT_ID = Deno.env.get("SUPABASE_PROJECT_ID") ?? "";
const APP_ORIGIN = Deno.env.get("APP_ORIGIN") ?? "https://thedoctools.lovable.app";
const FN_BASE = PROJECT_ID
  ? `https://${PROJECT_ID}.supabase.co/functions/v1`
  : `${APP_ORIGIN}/functions/v1`;

Deno.serve((req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const body = {
    issuer: APP_ORIGIN,
    authorization_endpoint: `${APP_ORIGIN}/oauth/authorize`,
    token_endpoint: `${FN_BASE}/oauth-token`,
    userinfo_endpoint: `${FN_BASE}/oauth-userinfo`,
    revocation_endpoint: `${FN_BASE}/oauth-revoke`,
    introspection_endpoint: `${FN_BASE}/oauth-introspect`,
    jwks_uri: `${FN_BASE}/oauth-jwks`,
    device_authorization_endpoint: `${FN_BASE}/oauth-device-authorize`,
    pushed_authorization_request_endpoint: `${FN_BASE}/oauth-par`,
    require_pushed_authorization_requests: false,
    response_types_supported: ["code"],
    grant_types_supported: [
      "authorization_code", "refresh_token",
      "urn:ietf:params:oauth:grant-type:device_code",
    ],
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: ["ES256", "RS256", "HS256"],
    token_endpoint_auth_methods_supported: ["client_secret_post", "none"],
    code_challenge_methods_supported: ["S256", "plain"],
    scopes_supported: ["openid", "email", "profile", "offline_access"],
    claims_supported: ["sub", "email", "email_verified", "name", "picture", "locale", "updated_at", "iss", "aud", "iat", "exp"],
    revocation_endpoint_auth_methods_supported: ["client_secret_post", "none"],
    introspection_endpoint_auth_methods_supported: ["client_secret_post"],
    dpop_signing_alg_values_supported: ["ES256", "RS256"],
    service_documentation: `${APP_ORIGIN}/developers`,
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=600",
    },
  });
});
