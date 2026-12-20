// Wave AX: Pushed Authorization Requests (RFC 9126). Clients POST their
// authorization params here and receive a request_uri they later pass to
// /oauth/authorize as `request_uri=...`. Protects params from browser
// tampering and allows large/sensitive parameter sets.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { enforceVisitorLimit } from "../_shared/rate-limit.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const PAR_TTL = 90; // seconds (RFC recommends short lifetime)
const PAR_VALUE_MAX = 2048;
const PAR_PARAMS = [
  "response_type", "redirect_uri", "scope", "state", "nonce",
  "code_challenge", "code_challenge_method", "prompt", "resource",
] as const;

async function sha256Hex(input: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function randomHex(bytes = 32) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  try {
    const ct = req.headers.get("content-type") ?? "";
    const params: Record<string, string> = ct.includes("form-urlencoded")
      ? Object.fromEntries(new URLSearchParams(await req.text()))
      : await req.json();
    if (!params || typeof params !== "object" || Array.isArray(params)
      || typeof params.client_id !== "string"
      || (params.client_secret !== undefined && typeof params.client_secret !== "string")) {
      return new Response(JSON.stringify({ error: "invalid_request" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const limited = await enforceVisitorLimit(req, "oauth-par", corsHeaders);
    if (limited) return limited;
    const { client_id, client_secret } = params;
    // Keep only the standard authorization parameters, as short strings.
    const rest: Record<string, string> = {};
    for (const key of PAR_PARAMS) {
      const value = (params as Record<string, unknown>)[key];
      if (typeof value === "string" && value.length <= PAR_VALUE_MAX) rest[key] = value;
    }
    if (!client_id) {
      return new Response(JSON.stringify({ error: "invalid_request" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: app } = await admin.from("oauth_apps")
      .select("id, client_secret_hash, status").eq("client_id", client_id).maybeSingle();
    if (!app || app.status !== "active") {
      return new Response(JSON.stringify({ error: "invalid_client" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Confidential clients must present client_secret.
    if (app.client_secret_hash) {
      if (!client_secret) {
        return new Response(JSON.stringify({ error: "invalid_client" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const hash = await sha256Hex(client_secret);
      if (hash !== app.client_secret_hash) {
        return new Response(JSON.stringify({ error: "invalid_client" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }
    const request_uri = "urn:ietf:params:oauth:request_uri:" + randomHex(24);
    const expires_at = new Date(Date.now() + PAR_TTL * 1000).toISOString();
    await admin.from("oauth_par_requests").insert({
      request_uri, app_id: app.id, params: rest, expires_at,
    });
    return new Response(JSON.stringify({ request_uri, expires_in: PAR_TTL }), {
      status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: "server_error", error_description: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
