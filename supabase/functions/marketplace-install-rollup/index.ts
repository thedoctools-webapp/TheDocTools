// Rolls up `listing_installs` into `listing_install_daily`. Idempotent — re-upserts.
// Body: { day?: 'YYYY-MM-DD' } (defaults yesterday UTC)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { readAllRows } from "../_shared/read-all.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authDenied = authenticateCronRequest(req);
  if (authDenied) return authDenied;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const body = await req.json().catch(() => ({}));
  const day: string = body.day ?? new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const start = `${day}T00:00:00Z`;
  const end = `${day}T23:59:59Z`;

  // Every install of the day is read in pages; a failed read stops the rollup.
  let installs: { listing_id: string; workspace_id: string | null }[] = [];
  let error: Error | null = null;
  try {
    installs = await readAllRows("listing_installs", (lo, hi) => admin
      .from("listing_installs")
      .select("listing_id, workspace_id")
      .gte("installed_at", start)
      .lte("installed_at", end)
      .order("installed_at", { ascending: true }).order("id", { ascending: true })
      .range(lo, hi) as any);
  } catch (e) {
    error = e as Error;
  }
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }

  const agg = new Map<string, { installs: number; workspaces: Set<string> }>();
  for (const row of installs ?? []) {
    const r = row as { listing_id: string; workspace_id: string };
    const cur = agg.get(r.listing_id) ?? { installs: 0, workspaces: new Set<string>() };
    cur.installs += 1;
    cur.workspaces.add(r.workspace_id);
    agg.set(r.listing_id, cur);
  }
  const rows = Array.from(agg.entries()).map(([listing_id, v]) => ({
    listing_id,
    day,
    installs: v.installs,
    unique_workspaces: v.workspaces.size,
  }));
  if (rows.length) {
    await admin.from("listing_install_daily").upsert(rows, { onConflict: "listing_id,day" });
  }
  return new Response(JSON.stringify({ day, listings: rows.length }), {
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
});
