// Marketplace revenue-share reconciliation.
// - Aggregates installs in a period from `listing_installs`
// - Computes gross = installs * price_cents (proxy for paid installs)
// - Splits by revenue_share_config (default 70/30) into ledger rows
// - Optionally creates a developer_payout_run + developer_payouts for the period
// Body: { period_start: ISO, period_end: ISO, create_payout_run?: boolean }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { requirePlatformAdminRequest } from "../_shared/authz.ts";
import { MARKETPLACE_PAYOUTS_ENABLED } from "../_shared/marketplace-payouts.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authDenied = await requirePlatformAdminRequest(req);
  if (authDenied) return authDenied;
  if (!MARKETPLACE_PAYOUTS_ENABLED) {
    return json({
      error: "verified_purchase_source_required",
      message: "Marketplace payouts are paused until purchases can be verified.",
    }, 409);
  }
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));
  const period_start: string = body.period_start ?? new Date(Date.now() - 30 * 86400000).toISOString();
  const period_end: string = body.period_end ?? new Date().toISOString();
  const createRun: boolean = !!body.create_payout_run;

  // Fetch listings + prices
  const { data: listings, error: lErr } = await admin
    .from("marketplace_listings")
    .select("id, developer_id, price_cents, currency");
  if (lErr) return json({ error: lErr.message }, 500);

  // Load shares
  const { data: shares } = await admin.from("revenue_share_config").select("listing_id, developer_bps");
  const shareByListing = new Map<string | null, number>();
  for (const s of shares ?? []) shareByListing.set((s as { listing_id: string | null }).listing_id, (s as { developer_bps: number }).developer_bps);

  const rowsOut: Array<Record<string, unknown>> = [];
  const totalsByDev = new Map<string, { developer_cents: number; currency: string }>();
  let totalGross = 0;
  let totalDev = 0;
  let totalPlatform = 0;

  for (const l of listings ?? []) {
    const listing = l as { id: string; developer_id: string; price_cents: number; currency: string };
    const { count } = await admin
      .from("listing_installs")
      .select("*", { count: "exact", head: true })
      .eq("listing_id", listing.id)
      .gte("installed_at", period_start)
      .lt("installed_at", period_end);
    const installs = count ?? 0;
    if (installs === 0 && listing.price_cents === 0) continue;

    const gross = installs * (listing.price_cents ?? 0);
    const bps = shareByListing.get(listing.id) ?? shareByListing.get(null) ?? 7000;
    const dev = Math.floor((gross * bps) / 10000);
    const plat = gross - dev;

    rowsOut.push({
      listing_id: listing.id,
      developer_id: listing.developer_id,
      period_start,
      period_end,
      currency: listing.currency,
      installs,
      gross_cents: gross,
      developer_share_cents: dev,
      platform_share_cents: plat,
      developer_bps: bps,
      status: "accrued",
    });
    totalGross += gross;
    totalDev += dev;
    totalPlatform += plat;
    const acc = totalsByDev.get(listing.developer_id) ?? { developer_cents: 0, currency: listing.currency };
    acc.developer_cents += dev;
    totalsByDev.set(listing.developer_id, acc);
  }

  // Upsert ledger rows for this period
  if (rowsOut.length) {
    const { error } = await admin
      .from("revenue_share_ledger")
      .upsert(rowsOut, { onConflict: "listing_id,period_start,period_end" });
    if (error) return json({ error: error.message }, 500);
  }

  let runId: string | null = null;
  if (createRun && totalsByDev.size) {
    const { data: run } = await admin
      .from("developer_payout_runs")
      .insert({ period_start, period_end, status: "draft", totals_cents: totalDev, currency: "USD" })
      .select("id")
      .single();
    runId = (run as { id: string } | null)?.id ?? null;
    if (runId) {
      const payouts = Array.from(totalsByDev.entries()).map(([developer_id, v]) => ({
        run_id: runId,
        developer_id,
        amount_cents: v.developer_cents,
        currency: v.currency,
        status: "pending",
      }));
      await admin.from("developer_payouts").insert(payouts);
      await admin
        .from("revenue_share_ledger")
        .update({ payout_run_id: runId, status: "included_in_payout" })
        .eq("period_start", period_start)
        .eq("period_end", period_end);
    }
  }

  return json({
    period_start,
    period_end,
    listings_processed: rowsOut.length,
    totals: { gross_cents: totalGross, developer_cents: totalDev, platform_cents: totalPlatform },
    payout_run_id: runId,
  });
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
