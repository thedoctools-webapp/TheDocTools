// RFC 7009 OAuth 2.0 Token Revocation. Public endpoint; client-authenticated.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { logOAuthEvent, reqMeta } from "../_shared/oauth-audit.ts";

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
  if (!app) return json({ error: "invalid_client" }, 401);
  if (app.client_secret_hash) {
    if (!client_secret) return json({ error: "invalid_client" }, 401);
    if (await sha256Hex(client_secret) !== app.client_secret_hash) return json({ error: "invalid_client" }, 401);
  }

  const tokenHash = await sha256Hex(token);
  const hint = (params.token_type_hint || "").toLowerCase();
  const meta = reqMeta(req);

  const tryAccess = async () => {
    const { data: row } = await admin.from("oauth_access_tokens")
      .select("id, user_id, app_id, revoked_at")
      .eq("token_hash", tokenHash).maybeSingle();
    if (row && row.app_id === app.id && !row.revoked_at) {
      await admin.from("oauth_access_tokens")
        .update({ revoked_at: new Date().toISOString() }).eq("id", row.id);
      await logOAuthEvent(admin, {
        actor_id: row.user_id, action: "oauth.token.revoked", entity_type: "oauth_app",
        entity_id: app.id, diff: { by: "client", kind: "access" }, ip: meta.ip, ua: meta.ua,
      });
      return true;
    }
    return false;
  };
  const tryRefresh = async () => {
    const { data: row } = await admin.from("oauth_refresh_tokens")
      .select("id, user_id, app_id, revoked_at, access_token_id")
      .eq("token_hash", tokenHash).maybeSingle();
    if (row && row.app_id === app.id && !row.revoked_at) {
      await admin.from("oauth_refresh_tokens")
        .update({ revoked_at: new Date().toISOString() }).eq("id", row.id);
      if (row.access_token_id) {
        await admin.from("oauth_access_tokens")
          .update({ revoked_at: new Date().toISOString() })
          .eq("id", row.access_token_id).is("revoked_at", null);
      }
      await logOAuthEvent(admin, {
        actor_id: row.user_id, action: "oauth.token.revoked", entity_type: "oauth_app",
        entity_id: app.id, diff: { by: "client", kind: "refresh" }, ip: meta.ip, ua: meta.ua,
      });
      return true;
    }
    return false;
  };

  if (hint === "refresh_token") {
    if (!(await tryRefresh())) await tryAccess();
  } else {
    if (!(await tryAccess())) await tryRefresh();
  }
  return new Response(null, { status: 200, headers: corsHeaders });
});

