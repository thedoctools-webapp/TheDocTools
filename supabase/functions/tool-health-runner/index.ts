// Tool Health Check Runner
// Executes registered health checks and records results
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { safeFetch } from "../_shared/ssrf.ts";

interface Endpoint {
  id: string;
  tool_id: string;
  method: string;
  path: string;
  base_url?: string | null;
  timeout_ms?: number | null;
  is_active?: boolean | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const denied = requireCronAuth(req, "tool-health-runner", corsHeaders);
  if (denied) return denied;


  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceKey);

  const { data: endpoints, error } = await admin
    .from("tool_api_endpoints")
    .select("id, tool_id, method, path, base_url, timeout_ms, is_active")
    .eq("is_active", true)
    .limit(200);

  if (error) return json({ error: error.message }, 500);

  const results = await Promise.all(
    (endpoints ?? []).map((ep) => runCheck(ep as Endpoint)),
  );

  // Bulk insert health check results
  if (results.length > 0) {
    const rows = results.map((r) => ({
      tool_id: r.tool_id,
      endpoint_id: r.endpoint_id,
      status: r.status,
      latency_ms: r.latency_ms,
      http_status: r.http_status,
      error_message: r.error_message,
      checked_at: new Date().toISOString(),
    }));
    await admin.from("tool_health_checks").insert(rows);
  }

  return json({ checked: results.length, results });
});

async function runCheck(ep: Endpoint) {
  const base = ep.base_url ?? "";
  const url = base ? `${base.replace(/\/$/, "")}${ep.path}` : ep.path;
  const timeout = ep.timeout_ms ?? 5000;

  if (!url.startsWith("http")) {
    return {
      tool_id: ep.tool_id,
      endpoint_id: ep.id,
      status: "skipped",
      latency_ms: 0,
      http_status: null,
      error_message: "No absolute URL configured",
    };
  }

  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeout);
  const start = performance.now();
  try {
    const resp = await safeFetch(url, {
      method: ep.method === "GET" ? "GET" : "HEAD",
      signal: ac.signal,
    });
    const latency = Math.round(performance.now() - start);
    return {
      tool_id: ep.tool_id,
      endpoint_id: ep.id,
      status: resp.ok ? "healthy" : "unhealthy",
      latency_ms: latency,
      http_status: resp.status,
      error_message: resp.ok ? null : `HTTP ${resp.status}`,
    };
  } catch (e) {
    const latency = Math.round(performance.now() - start);
    return {
      tool_id: ep.tool_id,
      endpoint_id: ep.id,
      status: "unhealthy",
      latency_ms: latency,
      http_status: null,
      error_message: (e as Error).message,
    };
  } finally {
    clearTimeout(t);
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
