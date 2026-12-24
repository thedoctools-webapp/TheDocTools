// Phase 10 | FinOps daily rollup.
// Aggregates AI runs, tool executions, and file storage into tenant_cost_daily,
// computes linear capacity forecasts, and fires budget alerts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { requirePlatformAdminOrCronRequest } from "../_shared/authz.ts";
import { readAllRows } from "../_shared/read-all.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// Pricing (USD). Tune via env later.
const AI_CREDIT_USD = Number(Deno.env.get("FINOPS_AI_CREDIT_USD") ?? "0.002");
const EXEC_SECOND_USD = Number(Deno.env.get("FINOPS_EXEC_SECOND_USD") ?? "0.0001");
const STORAGE_GB_MONTH_USD = Number(Deno.env.get("FINOPS_STORAGE_GB_MONTH_USD") ?? "0.023");

function dayKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

async function rollupDay(dateISO: string) {
  const dayStart = `${dateISO}T00:00:00Z`;
  const dayEnd = `${dateISO}T23:59:59.999Z`;

  // AI runs (no tenant_id column on ai_runs — bucket globally as null tenant).
  // Each list is read in pages; a failed read stops the rollup instead of
  // writing a cost record from part of the day.
  const aiRows = await readAllRows<any>("ai_runs", (lo, hi) => admin
    .from("ai_runs")
    .select("cost_credits, tokens_in, tokens_out")
    .gte("created_at", dayStart)
    .lte("created_at", dayEnd)
    .order("created_at", { ascending: true }).order("id", { ascending: true })
    .range(lo, hi));
  const ai = (aiRows ?? []).reduce(
    (acc, r: any) => {
      acc.credits += Number(r.cost_credits ?? 0);
      acc.tin += Number(r.tokens_in ?? 0);
      acc.tout += Number(r.tokens_out ?? 0);
      acc.n += 1;
      return acc;
    },
    { credits: 0, tin: 0, tout: 0, n: 0 },
  );

  // Tool executions by tenant
  const execRows = await readAllRows<any>("tool_executions", (lo, hi) => admin
    .from("tool_executions")
    .select("tenant_id, duration_ms")
    .gte("created_at", dayStart)
    .lte("created_at", dayEnd)
    .order("created_at", { ascending: true }).order("id", { ascending: true })
    .range(lo, hi));
  const execByTenant = new Map<string | null, { seconds: number; count: number }>();
  for (const r of execRows ?? []) {
    const k = (r as any).tenant_id ?? null;
    const cur = execByTenant.get(k) ?? { seconds: 0, count: 0 };
    cur.seconds += Number((r as any).duration_ms ?? 0) / 1000;
    cur.count += 1;
    execByTenant.set(k, cur);
  }

  // Storage snapshot (current live size — approximate for the day).
  const storageAgg = await readAllRows<any>("file_assets", (lo, hi) => admin
    .from("file_assets")
    .select("size_bytes")
    .is("deleted_at", null)
    .order("id", { ascending: true })
    .range(lo, hi));
  const totalGb =
    (storageAgg ?? []).reduce((s, r: any) => s + Number(r.size_bytes ?? 0), 0) / 1024 ** 3;
  const storageDailyUsd = (totalGb * STORAGE_GB_MONTH_USD) / 30;

  const tenants = new Set<string | null>([null, ...execByTenant.keys()]);
  const rows: any[] = [];
  for (const tenant of tenants) {
    const exec = execByTenant.get(tenant) ?? { seconds: 0, count: 0 };
    const isDefault = tenant === null;
    const aiCost = isDefault ? ai.credits * AI_CREDIT_USD : 0;
    const execCost = exec.seconds * EXEC_SECOND_USD;
    const storage = isDefault ? { gb: totalGb, usd: storageDailyUsd } : { gb: 0, usd: 0 };
    rows.push({
      tenant_id: tenant,
      date: dateISO,
      ai_cost_usd: aiCost.toFixed(4),
      ai_tokens_in: isDefault ? ai.tin : 0,
      ai_tokens_out: isDefault ? ai.tout : 0,
      execution_cost_usd: execCost.toFixed(4),
      execution_seconds: exec.seconds.toFixed(2),
      storage_cost_usd: storage.usd.toFixed(4),
      storage_gb: storage.gb.toFixed(4),
      total_usd: (aiCost + execCost + storage.usd).toFixed(4),
      run_count: isDefault ? ai.n : 0,
      execution_count: exec.count,
    });
  }

  if (rows.length) {
    await admin.from("tenant_cost_daily").upsert(rows, { onConflict: "tenant_id,date" });
  }
  return rows.length;
}

async function computeForecasts() {
  // 30-day linear regression per (tenant_id, metric=total_usd).
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const { data } = await admin
    .from("tenant_cost_daily")
    .select("tenant_id, date, total_usd")
    .gte("date", since)
    .order("date", { ascending: true });

  const groups = new Map<string, { x: number; y: number }[]>();
  for (const r of data ?? []) {
    const key = String((r as any).tenant_id ?? "global");
    const dayIdx = Math.floor(new Date((r as any).date).getTime() / 86_400_000);
    const arr = groups.get(key) ?? [];
    arr.push({ x: dayIdx, y: Number((r as any).total_usd) });
    groups.set(key, arr);
  }

  const forecasts: any[] = [];
  for (const [key, points] of groups) {
    if (points.length < 3) continue;
    const n = points.length;
    const sx = points.reduce((s, p) => s + p.x, 0);
    const sy = points.reduce((s, p) => s + p.y, 0);
    const sxy = points.reduce((s, p) => s + p.x * p.y, 0);
    const sxx = points.reduce((s, p) => s + p.x * p.x, 0);
    const denom = n * sxx - sx * sx || 1;
    const slope = (n * sxy - sx * sy) / denom;
    const intercept = (sy - slope * sx) / n;
    const today = Math.floor(Date.now() / 86_400_000);
    const p30 = intercept + slope * (today + 30);
    const p60 = intercept + slope * (today + 60);
    const p90 = intercept + slope * (today + 90);
    forecasts.push({
      metric: "total_usd_daily",
      tenant_id: key === "global" ? null : key,
      window_days: 30,
      slope_per_day: slope.toFixed(6),
      intercept: intercept.toFixed(6),
      projected_30d: Math.max(0, p30).toFixed(4),
      projected_60d: Math.max(0, p60).toFixed(4),
      projected_90d: Math.max(0, p90).toFixed(4),
    });
  }
  if (forecasts.length) await admin.from("capacity_forecasts").insert(forecasts);
  return forecasts.length;
}

async function evaluateBudgets() {
  const { data: budgets } = await admin
    .from("finops_budgets")
    .select("id, tenant_id, monthly_usd, alert_thresholds, active")
    .eq("active", true);
  if (!budgets?.length) return 0;

  const now = new Date();
  const monthStart = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const periodMonth = monthStart;

  let fired = 0;
  for (const b of budgets as any[]) {
    const q = admin
      .from("tenant_cost_daily")
      .select("total_usd")
      .gte("date", monthStart);
    const query = b.tenant_id ? q.eq("tenant_id", b.tenant_id) : q.is("tenant_id", null);
    const { data: spend } = await query;
    const spent = (spend ?? []).reduce((s, r: any) => s + Number(r.total_usd), 0);
    const pct = (spent / Number(b.monthly_usd)) * 100;
    for (const threshold of b.alert_thresholds as number[]) {
      if (pct >= threshold) {
        const { error } = await admin.from("finops_budget_alerts").insert({
          budget_id: b.id,
          tenant_id: b.tenant_id,
          threshold_pct: threshold,
          period_month: periodMonth,
          usd_spent: spent.toFixed(4),
          usd_budget: Number(b.monthly_usd).toFixed(2),
        });
        if (!error) fired += 1;
      }
    }
  }
  return fired;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = await requirePlatformAdminOrCronRequest(req);
  if (authDenied) return authDenied;
  try {
    const url = new URL(req.url);
    const backfillDays = Number(url.searchParams.get("backfill") ?? "1");
    const results: number[] = [];
    for (let i = backfillDays; i >= 1; i -= 1) {
      const d = new Date(Date.now() - i * 86_400_000);
      results.push(await rollupDay(dayKey(d)));
    }
    const forecasts = await computeForecasts();
    const alerts = await evaluateBudgets();
    return new Response(
      JSON.stringify({ ok: true, days: results, forecasts, alerts }),
      { headers: { ...corsHeaders, "content-type": "application/json" } },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ ok: false, error: e instanceof Error ? e.message : String(e) }),
      { status: 500, headers: { ...corsHeaders, "content-type": "application/json" } },
    );
  }
});
