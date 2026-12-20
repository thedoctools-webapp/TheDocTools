// Wave AX: RFC 8628 device authorization request endpoint.
// Client POSTs client_id + optional scope; we issue a device_code + user_code
// and return the verification URL where the human approves on another device.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { createDeviceUserCode } from "../_shared/device-user-code.ts";
import { outOfScopeIds } from "../_shared/security-boundaries.ts";
import { enforceVisitorLimit } from "../_shared/rate-limit.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const APP_ORIGIN = Deno.env.get("APP_ORIGIN") ?? "https://thedoctools.lovable.app";
const DEVICE_TTL = 600; // 10 minutes

function randomHex(bytes = 24) {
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
    const limited = await enforceVisitorLimit(req, "oauth-device-authorize", corsHeaders);
    if (limited) return limited;
    const { client_id, scope } = params;
    if (!client_id) {
      return new Response(JSON.stringify({ error: "invalid_request" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: app } = await admin.from("oauth_apps")
      .select("id, status, scopes").eq("client_id", client_id).maybeSingle();
    if (!app || app.status !== "active") {
      return new Response(JSON.stringify({ error: "invalid_client" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const device_code = "dev_" + randomHex(24);
    const user_code = createDeviceUserCode();
    const scopes = (scope ?? "").split(/\s+/).filter(Boolean);
    // A request may only ask for access the app's owner registered for it.
    if (outOfScopeIds(scopes, (app.scopes as string[] | null) ?? []).length > 0) {
      return new Response(JSON.stringify({ error: "invalid_scope" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const expires = new Date(Date.now() + DEVICE_TTL * 1000).toISOString();

    await admin.from("oauth_device_codes").insert({
      device_code, user_code, app_id: app.id,
      scopes, expires_at: expires,
    });

    return new Response(JSON.stringify({
      device_code, user_code,
      verification_uri: `${APP_ORIGIN}/device`,
      verification_uri_complete: `${APP_ORIGIN}/device?user_code=${user_code}`,
      expires_in: DEVICE_TTL,
      interval: 5,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "server_error", error_description: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
