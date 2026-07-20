// Wave AX+: RFC 9728 OAuth Protected Resource Metadata for the MCP endpoint.
// Advertises the authorization server, supported bearer methods, and DPoP capability.
import { corsHeaders } from "../_shared/cors.ts";

Deno.serve((req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const projectRef = Deno.env.get("SUPABASE_URL")?.match(/https:\/\/([^.]+)\./)?.[1];
  const base = `https://${projectRef}.functions.supabase.co`;
  const body = {
    resource: `${base}/mcp-resource`,
    authorization_servers: [`${base}/oauth-discovery`],
    bearer_methods_supported: ["header"],
    dpop_bound_access_tokens_supported: true,
    dpop_signing_alg_values_supported: ["ES256", "RS256"],
    scopes_supported: ["openid", "email", "profile", "tools:read", "executions:read"],
    resource_documentation: "https://thedoctools.lovable.app/developers",
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "public, max-age=300" },
  });
});
