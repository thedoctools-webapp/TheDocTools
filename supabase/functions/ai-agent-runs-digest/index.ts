// Wave N | AI agent runs daily digest.
//
// Groups yesterday's `ai_runs` by agent owner and emails each owner a
// summary (total runs, failures, tokens, credits, top agents). Sent
// via Resend when RESEND_API_KEY is configured; otherwise logs the
// digest for the log-drain to pick up.
//
// Scheduled by pg_cron once a day. Idempotent per (owner, day) via
// the `ai_agent_digest_log` table.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { readAllRows } from "../_shared/read-all.ts";

interface RunRow {
  agent_id: string | null;
  user_id: string | null;
  status: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  credits: number | null;
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!),
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = authenticateCronRequest(req);
  if (authDenied) return authDenied;
  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(end.getTime() - 24 * 3600 * 1000);
  const dayKey = start.toISOString().slice(0, 10);

  try {
    // Every agent run of the day is read in pages; a failed read stops the digest.
    const runs = await readAllRows<RunRow>("ai_runs", (lo, hi) => admin
      .from("ai_runs")
      .select("agent_id, user_id, status, input_tokens, output_tokens, credits")
      .gte("created_at", start.toISOString())
      .lt("created_at", end.toISOString())
      .not("agent_id", "is", null)
      .order("created_at", { ascending: true }).order("id", { ascending: true })
      .range(lo, hi) as any);

    // Load agent -> owner map.
    const agentIds = Array.from(new Set(((runs ?? []) as RunRow[]).map((r) => r.agent_id).filter(Boolean))) as string[];
    const { data: agents } = await admin
      .from("ai_agents")
      .select("id, name, owner_id")
      .in("id", agentIds.length > 0 ? agentIds : ["00000000-0000-0000-0000-000000000000"]);
    const agentById = new Map<string, { name: string; owner_id: string | null }>();
    for (const a of agents ?? []) agentById.set(a.id, { name: a.name, owner_id: a.owner_id });

    // Aggregate per owner.
    type OwnerAgg = {
      total: number; failed: number; tokens: number; credits: number;
      byAgent: Map<string, { name: string; total: number; failed: number }>;
    };
    const byOwner = new Map<string, OwnerAgg>();
    for (const r of (runs ?? []) as RunRow[]) {
      const a = r.agent_id ? agentById.get(r.agent_id) : null;
      const owner = a?.owner_id ?? r.user_id;
      if (!owner) continue;
      let agg = byOwner.get(owner);
      if (!agg) {
        agg = { total: 0, failed: 0, tokens: 0, credits: 0, byAgent: new Map() };
        byOwner.set(owner, agg);
      }
      agg.total += 1;
      if (r.status === "failed" || r.status === "error") agg.failed += 1;
      agg.tokens += (r.input_tokens ?? 0) + (r.output_tokens ?? 0);
      agg.credits += r.credits ?? 0;
      const aid = r.agent_id ?? "unknown";
      const name = a?.name ?? "Unknown agent";
      const cur = agg.byAgent.get(aid) ?? { name, total: 0, failed: 0 };
      cur.total += 1;
      if (r.status === "failed" || r.status === "error") cur.failed += 1;
      agg.byAgent.set(aid, cur);
    }

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromAddr = Deno.env.get("DIGEST_FROM_EMAIL") ?? "notifications@thedoctools.com";
    const results = { owners: byOwner.size, sent: 0, skipped: 0, failed: 0 };

    for (const [ownerId, agg] of byOwner) {
      // Idempotency guard.
      const { data: existing } = await admin
        .from("ai_agent_digest_log")
        .select("id")
        .eq("owner_id", ownerId)
        .eq("digest_day", dayKey)
        .maybeSingle();
      if (existing) { results.skipped += 1; continue; }

      // Fetch owner email.
      const { data: user } = await admin.auth.admin.getUserById(ownerId);
      const email = user?.user?.email;

      const top = Array.from(agg.byAgent.values())
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);
      const topHtml = top.map((t) =>
        `<li>${esc(t.name)} | ${t.total} runs${t.failed ? ` (${t.failed} failed)` : ""}</li>`
      ).join("");

      const html = `
        <h2>Your AI agent activity | ${dayKey}</h2>
        <p><strong>${agg.total}</strong> runs across <strong>${agg.byAgent.size}</strong> agents.</p>
        <ul>
          <li>Failed runs: ${agg.failed}</li>
          <li>Tokens used: ${agg.tokens.toLocaleString()}</li>
          <li>Credits: ${agg.credits.toFixed(2)}</li>
        </ul>
        <h3>Top agents</h3>
        <ul>${topHtml}</ul>
      `;

      if (email && resendKey) {
        try {
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: fromAddr,
              to: email,
              subject: `DocTools | AI agent digest ${dayKey}`,
              html,
            }),
          });
          if (!res.ok) throw new Error(`resend_${res.status}`);
          results.sent += 1;
        } catch (err) {
          console.error("agent_digest_send_failed", ownerId, err);
          results.failed += 1;
        }
      } else {
        console.log("agent_digest_preview", { owner_id: ownerId, day: dayKey, ...agg, byAgent: undefined });
        results.skipped += 1;
      }

      await admin.from("ai_agent_digest_log").insert({
        owner_id: ownerId,
        digest_day: dayKey,
        total_runs: agg.total,
        failed_runs: agg.failed,
        tokens: agg.tokens,
        credits: agg.credits,
      }).then(() => undefined, () => undefined);
    }

    return new Response(JSON.stringify({ ok: true, day: dayKey, ...results }), { headers: jsonHeaders });
  } catch (err) {
    console.error("ai_agent_runs_digest_failed", err);
    return new Response(JSON.stringify({ ok: false, error: String(err) }), { status: 500, headers: jsonHeaders });
  }
});
