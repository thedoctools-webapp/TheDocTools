// RFC 7662 OAuth 2.0 Token Introspection. Public endpoint; requires client
// authentication (client_id + client_secret) so third-party servers can verify
// whether a bearer token is currently active.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

async function sha256Hex(input: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function inactive() { return json({ active: false }); }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const ct = req.headers.get("content-type") ?? "";
  let params: Record<string, string> = {};
  try {
    if (ct.includes("application/x-www-form-urlencoded")) {
      params = Object.fromEntries(new URLSearchParams(await req.text()));
    } else {
      params = await req.json();
    }
  } catch { return json({ error: "invalid_request" }, 400); }

  const { token, client_id, client_secret } = params;
  if (!token || !client_id) return json({ error: "invalid_request" }, 400);

  const { data: app } = await admin.from("oauth_apps")
    .select("id, client_secret_hash, status").eq("client_id", client_id).maybeSingle();
  if (!app || app.status !== "active") return json({ error: "invalid_client" }, 401);
  if (app.client_secret_hash) {
    if (!client_secret) return json({ error: "invalid_client" }, 401);
    if (await sha256Hex(client_secret) !== app.client_secret_hash) return json({ error: "invalid_client" }, 401);
  }

  const tokenHash = await sha256Hex(token);
  const { data: row } = await admin.from("oauth_access_tokens")
    .select("app_id, user_id, scopes, expires_at, revoked_at, created_at")
    .eq("token_hash", tokenHash).maybeSingle();
  if (!row) return inactive();
  if (row.app_id !== app.id) return inactive();
  if (row.revoked_at) return inactive();
  if (new Date(row.expires_at).getTime() < Date.now()) return inactive();

  return json({
    active: true,
    scope: (row.scopes ?? []).join(" "),
    client_id,
    sub: row.user_id,
    exp: Math.floor(new Date(row.expires_at).getTime() / 1000),
    iat: Math.floor(new Date(row.created_at).getTime() / 1000),
    token_type: "Bearer",
  });
});
