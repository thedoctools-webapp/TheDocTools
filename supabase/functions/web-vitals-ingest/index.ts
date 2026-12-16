// Public endpoint that receives Core Web Vitals beacons from the browser.
// Anonymous (no JWT) — protected by row-level rate limits at the DB level
// and shape validation here.
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ALLOWED = new Set(["LCP", "CLS", "INP", "FID", "TTFB", "FCP"]);

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

interface Metric {
  metric: string;
  value: number;
  rating?: string;
  path: string;
  device?: string;
  session_id?: string;
}

import { readJsonCapped } from "../_shared/body-limit.ts";
import { enforceVisitorLimit } from "../_shared/rate-limit.ts";
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return new Response("method not allowed", { status: 405, headers: corsHeaders });

  try {
    // A page sends a handful of small measurements; anything larger is not read.
    const read = await readJsonCapped(req, 65_536);
    const limited = await enforceVisitorLimit(req, "web-vitals-ingest", corsHeaders);
    if (limited) return limited;
    if (!read.ok) {
      return new Response(JSON.stringify({ error: read.reason === "too_large" ? "payload too large" : "invalid json" }), {
        status: read.reason === "too_large" ? 413 : 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // deno-lint-ignore no-explicit-any
    const body = read.value as any;
    const metrics: Metric[] = Array.isArray(body?.metrics) ? body.metrics : Array.isArray(body) ? body : [body];
    const ua = req.headers.get("user-agent")?.slice(0, 300) ?? null;

    const rows = metrics
      .filter((m) => m && ALLOWED.has(m.metric) && typeof m.value === "number" && Number.isFinite(m.value) && typeof m.path === "string")
      .slice(0, 20)
      .map((m) => ({
        metric: m.metric,
        value: Math.max(0, Math.min(m.value, 60000)),
        rating: m.rating && ["good", "needs-improvement", "poor"].includes(m.rating) ? m.rating : null,
        path: m.path.slice(0, 300),
        device: m.device?.slice(0, 20) ?? null,
        session_id: m.session_id?.slice(0, 64) ?? null,
        user_agent: ua,
      }));

    if (rows.length === 0) return new Response(JSON.stringify({ inserted: 0 }), { headers: { ...corsHeaders, "content-type": "application/json" } });

    const { error } = await admin.from("web_vitals_events").insert(rows);
    if (error) throw error;
    return new Response(JSON.stringify({ inserted: rows.length }), {
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "bad request" }), {
      status: 400,
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }
});
