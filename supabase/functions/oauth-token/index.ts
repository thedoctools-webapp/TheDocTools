// OAuth 2.0 token endpoint (authorization_code grant, with optional PKCE).
// Public: no JWT required. Called server-to-server by third-party apps.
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
async function sha256Base64Url(input: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  let bin = "";
  for (const b of new Uint8Array(buf)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function randomToken(bytes = 32) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
async function bumpUsage(appId: string, field: "token_exchanges" | "errors") {
  const day = new Date().toISOString().slice(0, 10);
  const { data } = await admin.from("oauth_app_usage_daily")
    .select("id," + field).eq("app_id", appId).eq("day", day).maybeSingle();
  if (data) {
    await admin.from("oauth_app_usage_daily")
      .update({ [field]: ((data as any)[field] ?? 0) + 1 }).eq("id", (data as any).id);
  } else {
    await admin.from("oauth_app_usage_daily").insert({ app_id: appId, day, [field]: 1 } as any);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    const ct = req.headers.get("content-type") ?? "";
    let params: Record<string, string> = {};
    if (ct.includes("application/x-www-form-urlencoded")) {
      params = Object.fromEntries(new URLSearchParams(await req.text()));
    } else {
      params = await req.json();
    }
    const { grant_type, code, redirect_uri, client_id, client_secret, code_verifier } = params;
    if (grant_type !== "authorization_code") return json({ error: "unsupported_grant_type" }, 400);
    if (!code || !client_id) return json({ error: "invalid_request" }, 400);

    const { data: app } = await admin.from("oauth_apps")
      .select("id, client_secret_hash, status").eq("client_id", client_id).maybeSingle();
    if (!app || app.status !== "active") return json({ error: "invalid_client" }, 401);

    const { data: codeRow } = await admin.from("oauth_authorization_codes")
      .select("*").eq("code", code).maybeSingle();
    if (!codeRow || codeRow.app_id !== app.id) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_grant" }, 400); }
    if (codeRow.consumed_at) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_grant", error_description: "code already used" }, 400); }
    if (new Date(codeRow.expires_at).getTime() < Date.now()) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_grant", error_description: "code expired" }, 400); }
    if (codeRow.redirect_uri !== redirect_uri) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_grant", error_description: "redirect_uri mismatch" }, 400); }

    if (codeRow.code_challenge) {
      if (!code_verifier) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_request", error_description: "code_verifier required" }, 400); }
      const method = (codeRow.code_challenge_method || "S256").toUpperCase();
      const computed = method === "PLAIN" ? code_verifier : await sha256Base64Url(code_verifier);
      if (computed !== codeRow.code_challenge) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_grant", error_description: "PKCE mismatch" }, 400); }
    } else {
      if (!client_secret || !app.client_secret_hash) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_client" }, 401); }
      const secretHash = await sha256Hex(client_secret);
      if (secretHash !== app.client_secret_hash) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_client" }, 401); }
    }

    const raw = "dtoa_" + randomToken(24);
    const tokenHash = await sha256Hex(raw);
    const expiresIn = 3600;
    await admin.from("oauth_access_tokens").insert({
      token_hash: tokenHash, app_id: app.id, user_id: codeRow.user_id,
      scopes: codeRow.scopes, expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
    });
    await admin.from("oauth_authorization_codes")
      .update({ consumed_at: new Date().toISOString() }).eq("code", code);
    await admin.from("oauth_apps").update({ last_used_at: new Date().toISOString() }).eq("id", app.id);
    await bumpUsage(app.id, "token_exchanges");
    const meta = reqMeta(req);
    await logOAuthEvent(admin, {
      actor_id: codeRow.user_id, action: "oauth.token.issued", entity_type: "oauth_app",
      entity_id: app.id, diff: { scopes: codeRow.scopes, expires_in: expiresIn }, ip: meta.ip, ua: meta.ua,
    });

    return json({
      access_token: raw, token_type: "Bearer",
      expires_in: expiresIn, scope: (codeRow.scopes ?? []).join(" "),
    });
  } catch (e) {
    return json({ error: "server_error", error_description: (e as Error).message }, 500);
  }
});
