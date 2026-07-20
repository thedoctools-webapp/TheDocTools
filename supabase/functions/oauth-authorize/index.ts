// OAuth 2.0 authorize step: issues a short-lived authorization code after the
// signed-in user approves consent on /oauth/authorize. Called via
// supabase.functions.invoke() so the caller's JWT is present.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { logOAuthEvent, reqMeta } from "../_shared/oauth-audit.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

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
async function bumpUsage(appId: string, field: "authorizations" | "errors") {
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
    if (insErr) {
      await bumpUsage(app.id, "errors");
      return json({ error: "server_error", error_description: insErr.message }, 500);
    }

    await admin.from("oauth_grants").upsert({
      app_id: app.id, user_id: userId, scopes: finalScopes, revoked_at: null,
    }, { onConflict: "app_id,user_id" });

    await bumpUsage(app.id, "authorizations");
    const meta = reqMeta(req);
    await logOAuthEvent(admin, {
      actor_id: userId, action: "oauth.authorize", entity_type: "oauth_app",
      entity_id: app.id, diff: { scopes: finalScopes, redirect_uri }, ip: meta.ip, ua: meta.ua,
    });
    return json({ code, expires_in: 600 });
  } catch (e) {
    return json({ error: "server_error", error_description: (e as Error).message }, 500);
  }
});
