// Public API gateway. Authenticates via `Authorization: Bearer <api key>`,
// enforces per-key rate limiting, logs the request, and echoes user identity.
// Extend the `handlers` map to expose real tool endpoints.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const started = Date.now();
  const url = new URL(req.url);
  // Support both `/api-gateway/foo` and `?path=foo`
  const path =
    url.pathname.replace(/^.*\/api-gateway/, "").replace(/^\//, "") ||
    url.searchParams.get("path") ||
    "ping";

  const auth = req.headers.get("Authorization") ?? "";
  const raw = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!raw) return json({ error: "Missing API key" }, 401);

  const keyHash = await sha256(raw);
  const { data: key, error: keyErr } = await admin
    .from("api_keys")
    .select("id, user_id, scopes, rate_limit_per_min, revoked_at, expires_at")
    .eq("key_hash", keyHash)
    .maybeSingle();

  if (keyErr || !key) return json({ error: "Invalid API key" }, 401);
  if (key.revoked_at) return json({ error: "API key revoked" }, 401);
  if (key.expires_at && new Date(key.expires_at) < new Date())
    return json({ error: "API key expired" }, 401);

  const limit = key.rate_limit_per_min ?? 60;
  const allowed = await rateLimit(`apikey:${key.id}`, limit, 60);
  if (!allowed) return json({ error: "Rate limit exceeded" }, 429);

  const logAndReturn = async (status: number, body: unknown) => {
    await admin.from("api_request_logs").insert({
      api_key_id: key.id,
      user_id: key.user_id,
      endpoint: path,
      method: req.method,
      status_code: status,
      duration_ms: Date.now() - started,
      ip: ipFromRequest(req),
    });
    await admin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
    return json(body, status);
  };

  try {
    switch (path) {
      case "":
      case "ping":
        return await logAndReturn(200, { ok: true, user_id: key.user_id, scopes: key.scopes });

      case "me": {
        const { data: profile } = await admin
          .from("profiles")
          .select("id, email, full_name")
          .eq("id", key.user_id)
          .maybeSingle();
        return await logAndReturn(200, { user: profile });
      }

      case "tools": {
        const { data } = await admin
          .from("tools")
          .select("slug, name, description, category_id, is_ai")
          .eq("status", "published")
          .limit(100);
        return await logAndReturn(200, { tools: data ?? [] });
      }

      default:
        return await logAndReturn(404, { error: "Unknown endpoint", path });
    }
  } catch (e) {
    console.error("api-gateway error", e);
    return await logAndReturn(500, { error: "Internal error" });
  }
});
