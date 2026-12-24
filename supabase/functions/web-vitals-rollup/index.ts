// Daily rollup of web_vitals_events -> web_vitals_daily with p50/p75/p95
// per (path, metric, device). Also prunes raw events older than 7 days.
import { createClient } from "npm:@supabase/supabase-js@2";
import { requirePlatformAdminOrCronRequest } from "../_shared/authz.ts";
import { readAllRows } from "../_shared/read-all.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization",
};

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

function pct(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = await requirePlatformAdminOrCronRequest(req);
  if (authDenied) return authDenied;

  try {
    // Rollup yesterday (UTC)
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const dayStr = yesterday.toISOString().slice(0, 10);
    const start = `${dayStr}T00:00:00Z`;
    const end = `${dayStr}T23:59:59Z`;

    // Every measurement of the day is read in pages; a failed read stops the rollup.
    const events = await readAllRows<any>("web_vitals_events", (lo, hi) => admin
      .from("web_vitals_events")
      .select("metric, value, rating, path, device")
      .gte("created_at", start)
      .lte("created_at", end)
      .order("created_at", { ascending: true }).order("id", { ascending: true })
      .range(lo, hi));

    const groups = new Map<string, { metric: string; path: string; device: string | null; values: number[]; good: number; poor: number }>();
    for (const e of events ?? []) {
      const key = `${e.path}|${e.metric}|${e.device ?? ""}`;
      let g = groups.get(key);
      if (!g) {
        g = { metric: e.metric, path: e.path, device: e.device, values: [], good: 0, poor: 0 };
        groups.set(key, g);
      }
      g.values.push(Number(e.value));
      if (e.rating === "good") g.good++;
      if (e.rating === "poor") g.poor++;
    }

    const rows = Array.from(groups.values()).map((g) => {
      const sorted = g.values.slice().sort((a, b) => a - b);
      const n = sorted.length;
      return {
        date: dayStr,
        path: g.path,
        metric: g.metric,
        device: g.device,
        sample_count: n,
        p50: pct(sorted, 50),
        p75: pct(sorted, 75),
        p95: pct(sorted, 95),
        good_pct: n > 0 ? (g.good / n) * 100 : 0,
        poor_pct: n > 0 ? (g.poor / n) * 100 : 0,
      };
    });

    if (rows.length > 0) {
      const { error: upErr } = await admin
        .from("web_vitals_daily")
        .upsert(rows, { onConflict: "date,path,metric,device" });
      if (upErr) throw upErr;
    }

    // Prune raw events older than 7 days.
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    await admin.from("web_vitals_events").delete().lt("created_at", cutoff);

    return new Response(JSON.stringify({ date: dayStr, groups: rows.length, sampled: events?.length ?? 0 }), {
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "rollup failed" }), {
      status: 500,
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }
});
