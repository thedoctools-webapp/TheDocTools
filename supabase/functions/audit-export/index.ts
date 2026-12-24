// Wave BN | Audit Export API
// Admin-only. Streams audit_logs in CSV/JSON/NDJSON for a date range.
// Records a job in audit_export_jobs for compliance provenance.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { getCaller, problem, serviceClient } from "../_shared/authz.ts";
import { csvCell } from "../_shared/csv.ts";
import { IncompleteReadError, readAllRows } from "../_shared/read-all.ts";

const MAX_ROWS = 100_000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return problem(405, "method_not_allowed", "POST only");

  const caller = await getCaller(req);
  if (!caller) return problem(401, "unauthorized", "sign in required");
  if (!caller.isPlatformAdmin) return problem(403, "forbidden", "admin only");

  const body = await req.json().catch(() => ({}));
  const format = (body.format ?? "ndjson") as "csv" | "json" | "ndjson";
  if (!["csv", "json", "ndjson"].includes(format)) {
    return problem(400, "bad_request", "format must be csv | json | ndjson");
  }
  const rangeStart = body.range_start ?? new Date(Date.now() - 7 * 86400_000).toISOString();
  const rangeEnd = body.range_end ?? new Date().toISOString();
  const entityType = body.entity_type as string | undefined;

  const svc = serviceClient();
  type AuditRow = {
    id: string; created_at: string; actor_id: string | null; action: string;
    entity_type: string | null; entity_id: string | null; diff: unknown;
  };
  let rows: AuditRow[];
  try {
    rows = await readAllRows<AuditRow>("audit_logs", (from, to) => {
      let q = svc.from("audit_logs")
        .select("id, created_at, actor_id, action, entity_type, entity_id, diff")
        .gte("created_at", rangeStart)
        .lte("created_at", rangeEnd);
      if (entityType) q = q.eq("entity_type", entityType);
      return q.order("created_at", { ascending: false }).order("id").range(from, to);
    }, { maxRows: MAX_ROWS });
  } catch (e) {
    if (e instanceof IncompleteReadError && e.reason === "too_many_rows") {
      return problem(413, "range_too_large", `More than ${MAX_ROWS} records match. Choose a shorter date range.`);
    }
    return problem(500, "query_failed", (e as Error).message);
  }

  const list = rows;
  let payload: string;
  let contentType: string;
  if (format === "csv") {
    const header = "id,created_at,actor_id,action,entity_type,entity_id,diff\n";
    payload = header + list.map((r) =>
      [r.id, r.created_at, r.actor_id, r.action, r.entity_type, r.entity_id, r.diff].map(csvCell).join(",")
    ).join("\n");
    contentType = "text/csv; charset=utf-8";
  } else if (format === "ndjson") {
    payload = list.map((r) => JSON.stringify(r)).join("\n");
    contentType = "application/x-ndjson";
  } else {
    payload = JSON.stringify({ rows: list, count: list.length, range_start: rangeStart, range_end: rangeEnd });
    contentType = "application/json";
  }

  await svc.from("audit_export_jobs").insert({
    requested_by: caller.userId,
    format,
    range_start: rangeStart,
    range_end: rangeEnd,
    row_count: list.length,
    bytes: payload.length,
    status: "completed",
  });

  return new Response(payload, {
    headers: {
      ...corsHeaders,
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="audit-${rangeStart.slice(0, 10)}_${rangeEnd.slice(0, 10)}.${format}"`,
      "X-Row-Count": String(list.length),
    },
  });
});
