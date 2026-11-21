// Weekly cold-storage archival for audit_logs.
// Copies rows older than 30 days to Storage as JSONL, then prunes.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";

const RETENTION_DAYS = 30;
const BUCKET = "audit-archives";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = authenticateCronRequest(req);
  if (authDenied) return authDenied;

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 86400_000).toISOString();
    const { data: rows, error } = await supabase
      .from("audit_logs")
      .select("*")
      .lt("created_at", cutoff)
      .limit(50_000);
    if (error) throw error;
    if (!rows || rows.length === 0) {
      return json({ archived: 0, message: "no rows to archive" });
    }

    const jsonl = rows.map((r) => JSON.stringify(r)).join("\n");
    const key = `audit-${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID()}.jsonl`;

    const { error: upErr } = await supabase.storage
      .from(BUCKET)
      .upload(key, new Blob([jsonl], { type: "application/x-ndjson" }), { upsert: false });
    if (upErr) throw upErr;

    await supabase.from("audit_log_archives").insert({
      storage_key: key,
      row_count: rows.length,
      bytes: jsonl.length,
      range_start: rows[rows.length - 1].created_at,
      range_end: rows[0].created_at,
    }).catch(() => {});

    const ids = rows.map((r) => r.id);
    await supabase.from("audit_logs").delete().in("id", ids);

    return json({ archived: rows.length, key });
  } catch (e) {
    console.error("audit-archive error", e);
    return json({ error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
