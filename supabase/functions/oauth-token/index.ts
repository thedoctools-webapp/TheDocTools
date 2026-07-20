// OAuth 2.0 token endpoint. Supports authorization_code (with PKCE),
// refresh_token, and RFC 8628 device_code grants. Refresh tokens rotate on
// each use with reuse detection. id_tokens use ES256/RS256 when a signing key
// is configured (Wave AW) and can be DPoP-bound (Wave AX / RFC 9449).
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { logOAuthEvent, reqMeta } from "../_shared/oauth-audit.ts";
import { signIdTokenBestEffort } from "../_shared/jwks.ts";
import { verifyDpop } from "../_shared/dpop.ts";

const ISSUER = Deno.env.get("OAUTH_ISSUER") ?? "https://thedoctools.lovable.app";
const ID_TOKEN_FALLBACK_SECRET =
  Deno.env.get("OAUTH_ID_TOKEN_SECRET") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "dev-secret";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const ACCESS_TTL_SECONDS = 3600;
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

async function maybeIssueIdToken(opts: {
  scopes: string[]; userId: string; clientId: string;
}): Promise<string | null> {
  if (!opts.scopes.includes("openid")) return null;
  const { data: user } = await admin.auth.admin.getUserById(opts.userId);
  const email = user?.user?.email ?? null;
  const now = Math.floor(Date.now() / 1000);
  const payload: Record<string, unknown> = {
    iss: ISSUER, sub: opts.userId, aud: opts.clientId,
    iat: now, exp: now + ACCESS_TTL_SECONDS,
  };
  if (opts.scopes.includes("email") && email) {
    payload.email = email;
    payload.email_verified = !!user?.user?.email_confirmed_at;
  }
  if (opts.scopes.includes("profile")) {
    const meta = (user?.user?.user_metadata ?? {}) as Record<string, unknown>;
    if (meta.full_name) payload.name = meta.full_name;
    if (meta.avatar_url) payload.picture = meta.avatar_url;
  }
  return await signIdTokenBestEffort(payload, admin, ID_TOKEN_FALLBACK_SECRET);
}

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

async function issueTokenPair(params: {
  appId: string;
  userId: string;
  scopes: string[];
  parentRefreshId?: string | null;
  dpopJkt?: string | null;
}) {
  const { appId, userId, scopes, parentRefreshId, dpopJkt } = params;
  const accessRaw = "dtoa_" + randomToken(24);
  const accessHash = await sha256Hex(accessRaw);
  const { data: accessRow, error: accErr } = await admin.from("oauth_access_tokens").insert({
    token_hash: accessHash, app_id: appId, user_id: userId,
    scopes, expires_at: new Date(Date.now() + ACCESS_TTL_SECONDS * 1000).toISOString(),
    ...(dpopJkt ? { dpop_jkt: dpopJkt } : {}),
  }).select("id").single();
  if (accErr) throw accErr;

  const refreshRaw = "dtor_" + randomToken(32);
  const refreshHash = await sha256Hex(refreshRaw);
  const { error: rErr } = await admin.from("oauth_refresh_tokens").insert({
    token_hash: refreshHash, app_id: appId, user_id: userId, scopes,
    access_token_id: accessRow.id, parent_id: parentRefreshId ?? null,
    expires_at: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000).toISOString(),
  });
  if (rErr) throw rErr;

  return { accessRaw, refreshRaw, tokenType: dpopJkt ? "DPoP" : "Bearer" };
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
    const { grant_type, client_id, client_secret } = params;
    if (!client_id) return json({ error: "invalid_request" }, 400);

    const { data: app } = await admin.from("oauth_apps")
      .select("id, client_secret_hash, status").eq("client_id", client_id).maybeSingle();
    if (!app || app.status !== "active") return json({ error: "invalid_client" }, 401);

    const meta = reqMeta(req);

    // Optional DPoP proof (RFC 9449). When present, bind the access token
    // to the presented JWK thumbprint. Verified against the token URL.
    let dpopJkt: string | null = null;
    const dpopHeader = req.headers.get("DPoP") ?? req.headers.get("dpop");
    if (dpopHeader) {
      const dp = await verifyDpop({
        header: dpopHeader, httpMethod: "POST",
        httpUrl: new URL(req.url).toString(), admin,
      });
      if (!dp.ok) return json({ error: "invalid_dpop_proof", error_description: dp.error }, 400);
      dpopJkt = dp.jkt ?? null;
    }


    if (grant_type === "authorization_code") {
      const { code, redirect_uri, code_verifier } = params;
      if (!code) return json({ error: "invalid_request" }, 400);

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

      const { accessRaw, refreshRaw, tokenType } = await issueTokenPair({
        appId: app.id, userId: codeRow.user_id, scopes: codeRow.scopes, dpopJkt,
      });

      await admin.from("oauth_authorization_codes")
        .update({ consumed_at: new Date().toISOString() }).eq("code", code);
      await admin.from("oauth_apps").update({ last_used_at: new Date().toISOString() }).eq("id", app.id);
      await bumpUsage(app.id, "token_exchanges");
      await logOAuthEvent(admin, {
        actor_id: codeRow.user_id, action: "oauth.token.issued", entity_type: "oauth_app",
        entity_id: app.id, diff: { scopes: codeRow.scopes, expires_in: ACCESS_TTL_SECONDS, dpop: !!dpopJkt }, ip: meta.ip, ua: meta.ua,
      });

      const idToken = await maybeIssueIdToken({
        scopes: codeRow.scopes, userId: codeRow.user_id, clientId: client_id,
      });
      return json({
        access_token: accessRaw, token_type: tokenType,
        expires_in: ACCESS_TTL_SECONDS, refresh_token: refreshRaw,
        scope: (codeRow.scopes ?? []).join(" "),
        ...(idToken ? { id_token: idToken } : {}),
      });
    }


    if (grant_type === "refresh_token") {
      const { refresh_token, scope } = params;
      if (!refresh_token) return json({ error: "invalid_request" }, 400);

      // Confidential clients must authenticate.
      if (app.client_secret_hash) {
        if (!client_secret) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_client" }, 401); }
        const secretHash = await sha256Hex(client_secret);
        if (secretHash !== app.client_secret_hash) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_client" }, 401); }
      }

      const rHash = await sha256Hex(refresh_token);
      const { data: rRow } = await admin.from("oauth_refresh_tokens")
        .select("*").eq("token_hash", rHash).maybeSingle();
      if (!rRow || rRow.app_id !== app.id) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_grant" }, 400); }

      // Reuse detection: a token that was already rotated or explicitly revoked
      // triggers cascade revocation of the whole lineage.
      if (rRow.rotated_at || rRow.revoked_at) {
        await admin.from("oauth_refresh_tokens")
          .update({ reuse_detected_at: new Date().toISOString(), revoked_at: new Date().toISOString() })
          .eq("user_id", rRow.user_id).eq("app_id", app.id).is("revoked_at", null);
        // Revoke associated access tokens too.
        await admin.from("oauth_access_tokens")
          .update({ revoked_at: new Date().toISOString() })
          .eq("user_id", rRow.user_id).eq("app_id", app.id).is("revoked_at", null);
        await logOAuthEvent(admin, {
          actor_id: rRow.user_id, action: "oauth.refresh.reuse_detected", entity_type: "oauth_app",
          entity_id: app.id, diff: { token_id: rRow.id }, ip: meta.ip, ua: meta.ua,
        });
        await bumpUsage(app.id, "errors");
        return json({ error: "invalid_grant", error_description: "refresh token reuse detected" }, 400);
      }

      if (new Date(rRow.expires_at).getTime() < Date.now()) {
        await bumpUsage(app.id, "errors");
        return json({ error: "invalid_grant", error_description: "refresh token expired" }, 400);
      }

      // Optional scope narrowing: requested scopes must be a subset.
      let scopes: string[] = rRow.scopes ?? [];
      if (typeof scope === "string" && scope.trim()) {
        const requested = scope.split(/\s+/).filter(Boolean);
        if (!requested.every((s) => scopes.includes(s))) {
          await bumpUsage(app.id, "errors");
          return json({ error: "invalid_scope" }, 400);
        }
        scopes = requested;
      }

      const { accessRaw, refreshRaw, tokenType } = await issueTokenPair({
        appId: app.id, userId: rRow.user_id, scopes, parentRefreshId: rRow.id, dpopJkt,
      });

      await admin.from("oauth_refresh_tokens")
        .update({ rotated_at: new Date().toISOString() }).eq("id", rRow.id);
      // Revoke prior access token bound to this refresh chain.
      if (rRow.access_token_id) {
        await admin.from("oauth_access_tokens")
          .update({ revoked_at: new Date().toISOString() })
          .eq("id", rRow.access_token_id).is("revoked_at", null);
      }
      await admin.from("oauth_apps").update({ last_used_at: new Date().toISOString() }).eq("id", app.id);
      await bumpUsage(app.id, "token_exchanges");
      await logOAuthEvent(admin, {
        actor_id: rRow.user_id, action: "oauth.token.refreshed", entity_type: "oauth_app",
        entity_id: app.id, diff: { scopes, expires_in: ACCESS_TTL_SECONDS, dpop: !!dpopJkt }, ip: meta.ip, ua: meta.ua,
      });

      const idToken = await maybeIssueIdToken({
        scopes, userId: rRow.user_id, clientId: client_id,
      });
      return json({
        access_token: accessRaw, token_type: tokenType,
        expires_in: ACCESS_TTL_SECONDS, refresh_token: refreshRaw,
        scope: scopes.join(" "),
        ...(idToken ? { id_token: idToken } : {}),
      });
    }

    // RFC 8628: device_code grant
    if (grant_type === "urn:ietf:params:oauth:grant-type:device_code") {
      const { device_code } = params;
      if (!device_code) return json({ error: "invalid_request" }, 400);
      const { data: dev } = await admin.from("oauth_device_codes")
        .select("*").eq("device_code", device_code).maybeSingle();
      if (!dev || dev.app_id !== app.id) { await bumpUsage(app.id, "errors"); return json({ error: "invalid_grant" }, 400); }
      if (new Date(dev.expires_at).getTime() < Date.now()) {
        await admin.from("oauth_device_codes").update({ status: "expired" }).eq("id", dev.id);
        await bumpUsage(app.id, "errors");
        return json({ error: "expired_token" }, 400);
      }
      // Rate-limit polling to configured interval.
      if (dev.last_polled_at) {
        const gapMs = Date.now() - new Date(dev.last_polled_at).getTime();
        if (gapMs < (dev.interval_seconds ?? 5) * 1000) {
          await admin.from("oauth_device_codes").update({ last_polled_at: new Date().toISOString() }).eq("id", dev.id);
          return json({ error: "slow_down" }, 400);
        }
      }
      await admin.from("oauth_device_codes").update({ last_polled_at: new Date().toISOString() }).eq("id", dev.id);
      if (dev.status === "pending") return json({ error: "authorization_pending" }, 400);
      if (dev.status === "denied") return json({ error: "access_denied" }, 400);
      if (dev.status !== "approved" || !dev.approved_user_id) return json({ error: "invalid_grant" }, 400);

      const { accessRaw, refreshRaw, tokenType } = await issueTokenPair({
        appId: app.id, userId: dev.approved_user_id, scopes: dev.scopes ?? [], dpopJkt,
      });
      await admin.from("oauth_device_codes").update({ status: "consumed" }).eq("id", dev.id);
      await bumpUsage(app.id, "token_exchanges");
      await logOAuthEvent(admin, {
        actor_id: dev.approved_user_id, action: "oauth.token.device_issued", entity_type: "oauth_app",
        entity_id: app.id, diff: { scopes: dev.scopes, dpop: !!dpopJkt }, ip: meta.ip, ua: meta.ua,
      });
      const idToken = await maybeIssueIdToken({
        scopes: dev.scopes ?? [], userId: dev.approved_user_id, clientId: client_id,
      });
      return json({
        access_token: accessRaw, token_type: tokenType,
        expires_in: ACCESS_TTL_SECONDS, refresh_token: refreshRaw,
        scope: (dev.scopes ?? []).join(" "),
        ...(idToken ? { id_token: idToken } : {}),
      });
    }

    return json({ error: "unsupported_grant_type" }, 400);
  } catch (e) {
    return json({ error: "server_error", error_description: (e as Error).message }, 500);
  }
});
