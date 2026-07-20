// Public OAuth authorize + token endpoints for BYO third-party apps.
// - POST /oauth-authorize  (called by the consent page while user is signed in): issues a short-lived authorization code
// - POST /oauth-token      (called by the third-party app server): exchanges code+client_secret[+PKCE verifier] for an access token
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

async function sha256Base64Url(input: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomToken(bytes = 32) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function bumpUsage(appId: string, field: "authorizations" | "token_exchanges" | "errors") {
  const day = new Date().toISOString().slice(0, 10);
  const { data } = await admin
    .from("oauth_app_usage_daily")
    .select("id," + field)
    .eq("app_id", appId).eq("day", day).maybeSingle();
  if (data) {
    await admin.from("oauth_app_usage_daily")
      .update({ [field]: ((data as any)[field] ?? 0) + 1 }).eq("id", (data as any).id);
  } else {
    await admin.from("oauth_app_usage_daily").insert({ app_id: appId, day, [field]: 1 } as any);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  const isToken = url.pathname.endsWith("/oauth-token");

  // ---------- TOKEN EXCHANGE ----------
  if (isToken) {
    try {
      const ct = req.headers.get("content-type") ?? "";
      let params: Record<string, string> = {};
      if (ct.includes("application/x-www-form-urlencoded")) {
        const text = await req.text();
        params = Object.fromEntries(new URLSearchParams(text));
      } else {
        params = await req.json();
      }
      const {
        grant_type, code, redirect_uri, client_id, client_secret, code_verifier,
      } = params;
      if (grant_type !== "authorization_code") {
        return json({ error: "unsupported_grant_type" }, 400);
      }
      if (!code || !client_id) return json({ error: "invalid_request" }, 400);

      const { data: app } = await admin.from("oauth_apps")
        .select("id, client_id, client_secret_hash, redirect_uris, status")
        .eq("client_id", client_id).maybeSingle();
      if (!app || app.status !== "active") return json({ error: "invalid_client" }, 401);

      // Client secret required unless PKCE flow (public client)
      const { data: codeRow } = await admin.from("oauth_authorization_codes")
        .select("*").eq("code", code).maybeSingle();
      if (!codeRow || codeRow.app_id !== app.id) {
        await bumpUsage(app.id, "errors");
        return json({ error: "invalid_grant" }, 400);
      }
      if (codeRow.consumed_at) {
        await bumpUsage(app.id, "errors");
        return json({ error: "invalid_grant", error_description: "code already used" }, 400);
      }
      if (new Date(codeRow.expires_at).getTime() < Date.now()) {
        await bumpUsage(app.id, "errors");
        return json({ error: "invalid_grant", error_description: "code expired" }, 400);
      }
      if (codeRow.redirect_uri !== redirect_uri) {
        await bumpUsage(app.id, "errors");
        return json({ error: "invalid_grant", error_description: "redirect_uri mismatch" }, 400);
      }

      // Auth: either PKCE verifier or client_secret
      if (codeRow.code_challenge) {
        if (!code_verifier) {
          await bumpUsage(app.id, "errors");
          return json({ error: "invalid_request", error_description: "code_verifier required" }, 400);
        }
        const method = (codeRow.code_challenge_method || "S256").toUpperCase();
        const computed = method === "PLAIN" ? code_verifier : await sha256Base64Url(code_verifier);
        if (computed !== codeRow.code_challenge) {
          await bumpUsage(app.id, "errors");
          return json({ error: "invalid_grant", error_description: "PKCE mismatch" }, 400);
        }
      } else {
        if (!client_secret || !app.client_secret_hash) {
          await bumpUsage(app.id, "errors");
          return json({ error: "invalid_client" }, 401);
        }
        const secretHash = await sha256Hex(client_secret);
        if (secretHash !== app.client_secret_hash) {
          await bumpUsage(app.id, "errors");
          return json({ error: "invalid_client" }, 401);
        }
      }

      // Issue access token
      const raw = "dtoa_" + randomToken(24);
      const tokenHash = await sha256Hex(raw);
      const expiresIn = 3600;
      const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

      await admin.from("oauth_access_tokens").insert({
        token_hash: tokenHash,
        app_id: app.id,
        user_id: codeRow.user_id,
        scopes: codeRow.scopes,
        expires_at: expiresAt,
      });
      await admin.from("oauth_authorization_codes")
        .update({ consumed_at: new Date().toISOString() }).eq("code", code);
      await admin.from("oauth_apps").update({ last_used_at: new Date().toISOString() }).eq("id", app.id);
      await bumpUsage(app.id, "token_exchanges");

      return json({
        access_token: raw,
        token_type: "Bearer",
        expires_in: expiresIn,
        scope: (codeRow.scopes ?? []).join(" "),
      });
    } catch (e) {
      return json({ error: "server_error", error_description: (e as Error).message }, 500);
    }
  }

  // ---------- AUTHORIZE (issue code) ----------
  // Called by the consent page via supabase.functions.invoke() with the user's JWT.
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "unauthenticated" }, 401);
  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: userData } = await userClient.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return json({ error: "unauthenticated" }, 401);

  try {
    const { client_id, redirect_uri, scopes, code_challenge, code_challenge_method } =
      await req.json();
    if (!client_id || !redirect_uri) return json({ error: "invalid_request" }, 400);

    const { data: app } = await admin.from("oauth_apps")
      .select("id, redirect_uris, status")
      .eq("client_id", client_id).maybeSingle();
    if (!app || app.status !== "active") return json({ error: "invalid_client" }, 400);
    if (!(app.redirect_uris ?? []).includes(redirect_uri)) {
      return json({ error: "invalid_redirect_uri" }, 400);
    }

    const code = "dtoc_" + randomToken(24);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const finalScopes = Array.isArray(scopes) && scopes.length ? scopes : ["openid", "email", "profile"];

    const { error: insErr } = await admin.from("oauth_authorization_codes").insert({
      code, app_id: app.id, user_id: userId,
      redirect_uri, scopes: finalScopes,
      code_challenge: code_challenge || null,
      code_challenge_method: code_challenge_method || null,
      expires_at: expiresAt,
    });
    if (insErr) return json({ error: "server_error", error_description: insErr.message }, 500);

    // Persist consent grant (upsert)
    await admin.from("oauth_grants").upsert({
      app_id: app.id, user_id: userId, scopes: finalScopes, revoked_at: null,
    }, { onConflict: "app_id,user_id" });

    await bumpUsage(app.id, "authorizations");
    return json({ code, expires_in: 600 });
  } catch (e) {
    return json({ error: "server_error", error_description: (e as Error).message }, 500);
  }
});
