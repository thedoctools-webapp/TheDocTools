// Public API gateway. Authenticates with a DocTools API key
// (Authorization: Bearer dt_<prefix>_<secret>), enforces per-key
// rate limits, and exposes a small read-only surface.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { enforceVisitorLimit } from "../_shared/rate-limit.ts";
import { recordedAddress } from "../_shared/rate-limit-policy.ts";

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

async function log(entry: {
  api_key_id: string | null;
  user_id: string | null;
  path: string;
  method: string;
  status: number;
  latency_ms: number;
  ip: string | null;
  user_agent: string | null;
}) {
  try {
    await admin.from("api_request_logs").insert(entry);
  } catch (_e) { /* best-effort */ }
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
  // strip the /api-gateway prefix so callers see /v1/... paths
  const path = url.pathname.replace(/^\/api-gateway/, "") || "/";
  const ip = recordedAddress(req.headers);
  const ua = req.headers.get("user-agent") ?? null;

  // A request without a working key is logged, but only up to a per-address
  // limit, so the log cannot be filled by someone holding no key at all.
  const refused = async (message: string) => {
    const limited = await enforceVisitorLimit(req, "api-gateway-refused", corsHeaders);
    if (limited) return limited;
    await log({ api_key_id: null, user_id: null, path, method: req.method, status: 401, latency_ms: Date.now() - started, ip, user_agent: ua });
    return json({ error: message }, 401);
  };

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer dt_")) {
    return await refused("Missing or invalid API key");
  }
  const raw = auth.replace("Bearer ", "");
  const parts = raw.split("_");
  if (parts.length !== 3) {
    return await refused("Malformed API key");
  }
  const prefix = parts[1];
  const hash = await sha256Hex(raw);

  const { data: keyRow } = await admin
    .from("api_keys")
    .select("id, user_id, key_hash, scopes, rate_limit_per_min, revoked_at")
    .eq("prefix", prefix)
    .maybeSingle();

  if (!keyRow || keyRow.key_hash !== hash || keyRow.revoked_at) {
    return await refused("Invalid API key");
  }

  // Rate limit: count requests in the last 60s for this key
  const since = new Date(Date.now() - 60_000).toISOString();
  const { count } = await admin
    .from("api_request_logs")
    .select("id", { count: "exact", head: true })
    .eq("api_key_id", keyRow.id)
    .gte("created_at", since);
  if ((count ?? 0) >= keyRow.rate_limit_per_min) {
    await log({ api_key_id: keyRow.id, user_id: keyRow.user_id, path, method: req.method, status: 429, latency_ms: Date.now() - started, ip, user_agent: ua });
    return json({ error: "Rate limit exceeded", limit_per_min: keyRow.rate_limit_per_min }, 429);
  }

  // Touch last_used_at (fire and forget)
  admin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyRow.id).then();

  // Routing
  try {
    let status = 200;
    let body: unknown = { ok: true };

    if (path === "/" || path === "/v1" || path === "/v1/") {
      body = { name: "DocTools API", version: "v1", endpoints: ["/v1/me", "/v1/tools", "/v1/tools/:slug"] };
    } else if (path === "/v1/me") {
      body = { user_id: keyRow.user_id, key_id: keyRow.id, scopes: keyRow.scopes, rate_limit_per_min: keyRow.rate_limit_per_min };
    } else if (path === "/v1/tools") {
      const { data, error } = await admin
        .from("tools")
        .select("slug, name, description, category_id, is_featured, is_popular, is_new, is_ai, is_premium, updated_at")
        .eq("status", "published")
        .order("updated_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      body = { tools: data ?? [] };
    } else if (path.startsWith("/v1/tools/")) {
      const slug = path.replace("/v1/tools/", "").split("/")[0];
      const { data, error } = await admin
        .from("tools")
        .select("slug, name, description, seo_title, seo_desc, tags, category_id, is_featured, is_popular, is_new, is_ai, is_premium, version, updated_at")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();
      if (error) throw error;
      if (!data) { status = 404; body = { error: "Not found" }; }
      else body = data;
    } else {
      status = 404;
      body = { error: "Unknown endpoint" };
    }

    await log({ api_key_id: keyRow.id, user_id: keyRow.user_id, path, method: req.method, status, latency_ms: Date.now() - started, ip, user_agent: ua });
    return json(body, status);
  } catch (e) {
    await log({ api_key_id: keyRow.id, user_id: keyRow.user_id, path, method: req.method, status: 500, latency_ms: Date.now() - started, ip, user_agent: ua });
    return json({ error: (e as Error).message }, 500);
  }
});
