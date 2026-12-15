// Legacy SCIM endpoint: retired.
// It kept one user list for every organisation, so a token from one organisation
// could read and overwrite another organisation's users. Provisioning now runs
// only through `scim-v2`, which scopes every operation to the token's organisation.
// This handler holds no credentials and reads no data.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve((req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  return new Response(
    JSON.stringify({
      schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
      status: "410",
      detail: "This SCIM endpoint is retired. Use /functions/v1/scim-v2 with an organisation SCIM token.",
    }),
    { status: 410, headers: { ...corsHeaders, "Content-Type": "application/scim+json" } },
  );
});
