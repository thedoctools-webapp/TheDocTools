// Wave AE | Monthly AI cost digest.
// Aggregates ai_runs credit + token spend for the previous calendar month
// and enqueues an in-app notification for every admin summarizing spend
// by tenant, top models, and top users.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { readAllRows } from "../_shared/read-all.ts";

interface RunRow {
  tenant_id: string | null;
  user_id: string | null;
  model: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  credits: number | null;
  status: string | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const denied = requireCronAuth(req, "ai-cost-monthly-digest", corsHeaders);
  if (denied) return denied;


  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    // Previous calendar month window (UTC).
    const now = new Date();
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const monthKey = start.toISOString().slice(0, 7);

    // Every run of the month is read in pages; a failed read stops the digest.
    const runs = await readAllRows<RunRow>("ai_runs", (lo, hi) => supabase
      .from("ai_runs")
      .select("tenant_id, user_id, model, input_tokens, output_tokens, credits, status")
      .gte("created_at", start.toISOString())
      .lt("created_at", end.toISOString())
      .order("created_at", { ascending: true }).order("id", { ascending: true })
      .range(lo, hi) as any);

    const rows = (runs ?? []) as RunRow[];
    const totalRuns = rows.length;
    if (totalRuns === 0) {
      return json({ ok: true, dispatched: 0, reason: "no_activity", month: monthKey });
    }

    const totals = { credits: 0, tokens: 0, failed: 0 };
    const byTenant = new Map<string, { credits: number; runs: number; tokens: number }>();
    const byModel = new Map<string, { credits: number; runs: number }>();
    const byUser = new Map<string, { credits: number; runs: number }>();

    for (const r of rows) {
      const credits = r.credits ?? 0;
      const tokens = (r.input_tokens ?? 0) + (r.output_tokens ?? 0);
      totals.credits += credits;
      totals.tokens += tokens;
      if (r.status === "failed" || r.status === "error") totals.failed++;

      const t = r.tenant_id ?? "unassigned";
      const bt = byTenant.get(t) ?? { credits: 0, runs: 0, tokens: 0 };
      bt.credits += credits; bt.runs++; bt.tokens += tokens;
      byTenant.set(t, bt);

      const m = r.model ?? "unknown";
      const bm = byModel.get(m) ?? { credits: 0, runs: 0 };
      bm.credits += credits; bm.runs++;
      byModel.set(m, bm);

      if (r.user_id) {
        const bu = byUser.get(r.user_id) ?? { credits: 0, runs: 0 };
        bu.credits += credits; bu.runs++;
        byUser.set(r.user_id, bu);
      }
    }

    const topTenants = [...byTenant.entries()]
      .sort((a, b) => b[1].credits - a[1].credits).slice(0, 5);
    const topModels = [...byModel.entries()]
      .sort((a, b) => b[1].credits - a[1].credits).slice(0, 5);
    const topUsers = [...byUser.entries()]
      .sort((a, b) => b[1].credits - a[1].credits).slice(0, 5);

    const fmt = (n: number) => n.toLocaleString();
    const body = [
      `${monthKey} spend: ${fmt(totals.credits)} credits across ${fmt(totalRuns)} runs (${fmt(totals.tokens)} tokens).`,
      totals.failed ? `${totals.failed} failed runs.` : null,
      "",
      "Top tenants:",
      ...topTenants.map(([id, s], i) => `${i + 1}. ${id.slice(0, 8)} - ${fmt(s.credits)} cr | ${s.runs} runs`),
      "",
      "Top models:",
      ...topModels.map(([m, s], i) => `${i + 1}. ${m} - ${fmt(s.credits)} cr | ${s.runs} runs`),
    ].filter(Boolean).join("\n");

    const { data: admins } = await supabase
      .from("user_roles").select("user_id").eq("role", "admin");

    const adminRows = (admins ?? []).map((a: { user_id: string }) => ({
      user_id: a.user_id,
      type: "ai_cost_monthly_digest",
      title: `AI spend ${monthKey}: ${fmt(totals.credits)} credits`,
      body,
      link: "/admin/ai/costs",
      payload: {
        month: monthKey,
        total_runs: totalRuns,
        total_credits: totals.credits,
        total_tokens: totals.tokens,
        failed_runs: totals.failed,
        top_tenants: topTenants.map(([id, s]) => ({ tenant_id: id, ...s })),
        top_models: topModels.map(([m, s]) => ({ model: m, ...s })),
        top_users: topUsers.map(([u, s]) => ({ user_id: u, ...s })),
      },
    }));

    if (adminRows.length) {
      const { error: insErr } = await supabase.from("notifications").insert(adminRows);
      if (insErr) throw insErr;
    }

    return json({
      ok: true,
      month: monthKey,
      dispatched: adminRows.length,
      total_runs: totalRuns,
      total_credits: totals.credits,
      total_tokens: totals.tokens,
    });
  } catch (e) {
    console.error("ai-cost-monthly-digest failed", e);
    return json({ ok: false, error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
