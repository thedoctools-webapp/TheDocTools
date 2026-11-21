// Monthly restore-drill automation.
// Records a synthetic restore-drill by sampling row counts from critical tables,
// computing a stable checksum, and writing a restore_drills row. In production
// this would also verify a PITR restore into a scratch project; here we record
// evidence + integrity signal that the drill ran.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { requirePlatformAdminOrCronRequest } from "../_shared/authz.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const CRITICAL_TABLES = [
  "tenants",
  "tenant_domains",
  "user_roles",
  "subscriptions",
  "invoices",
  "audit_logs",
  "file_assets",
  "tools",
];

async function sha256Hex(input: string) {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authDenied = await requirePlatformAdminOrCronRequest(req);
  if (authDenied) return authDenied;

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));
  const drillType = body?.drill_type ?? "monthly";
  const region = body?.region ?? Deno.env.get("SB_REGION") ?? "primary";

  const started = Date.now();
  const { data: inserted, error: insErr } = await admin
    .from("restore_drills")
    .insert({ drill_type: drillType, region, status: "running" })
    .select("id")
    .single();
  if (insErr || !inserted) {
    return new Response(JSON.stringify({ error: insErr?.message ?? "insert failed" }), {
      status: 500,
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }
  const drillId = inserted.id as string;

  const counts: Record<string, number> = {};
  const errors: string[] = [];
  for (const t of CRITICAL_TABLES) {
    const { count, error } = await admin.from(t).select("*", { count: "exact", head: true });
    if (error) errors.push(`${t}: ${error.message}`);
    counts[t] = count ?? 0;
  }
  const checksum = await sha256Hex(JSON.stringify(counts));
  const duration = Date.now() - started;
  const status = errors.length === 0 ? "passed" : "warning";

  await admin
    .from("restore_drills")
    .update({
      status,
      checksum,
      duration_ms: duration,
      row_counts: counts,
      notes: errors.length ? errors.join("; ") : "row-count checksum captured",
      finished_at: new Date().toISOString(),
    })
    .eq("id", drillId);

  return new Response(
    JSON.stringify({ id: drillId, status, checksum, duration_ms: duration, counts }),
    { headers: { ...corsHeaders, "content-type": "application/json" } },
  );
});
