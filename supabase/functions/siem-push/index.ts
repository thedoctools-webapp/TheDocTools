// Wave BO | SIEM push connectors: Splunk HEC, Datadog logs, Elastic bulk.
// Cron-invoked. Reads active connectors, pulls audit_logs since last_cursor,
// pushes in batches, then advances cursor. Errors are stored on the row.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { serviceClient } from "../_shared/authz.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { safeFetch } from "../_shared/ssrf.ts";

type Kind = "splunk_hec" | "datadog" | "elastic";
type Connector = {
  id: string;
  name: string;
  kind: Kind;
  endpoint_url: string;
  auth_token_encrypted: string;
  extra_headers: Record<string, string>;
  index_or_source: string | null;
  active: boolean;
  last_cursor: string;
};

const BATCH = 500;

function toSplunk(rows: any[], source: string | null) {
  return rows.map((r) => JSON.stringify({
    time: Math.floor(new Date(r.created_at).getTime() / 1000),
    source: source ?? "doctools-audit",
    sourcetype: "_json",
    event: r,
  })).join("");
}

function toDatadog(rows: any[], source: string | null) {
  return JSON.stringify(rows.map((r) => ({
    ddsource: source ?? "doctools",
    service: "audit",
    hostname: "doctools",
    message: JSON.stringify(r),
    timestamp: new Date(r.created_at).getTime(),
    ...r,
  })));
}

function toElastic(rows: any[], index: string | null) {
  const idx = index ?? "doctools-audit";
  return rows.map((r) =>
    JSON.stringify({ index: { _index: idx, _id: r.id } }) + "\n" + JSON.stringify(r)
  ).join("\n") + "\n";
}

async function pushOne(c: Connector, rows: any[]): Promise<void> {
  let body: string;
  const headers: Record<string, string> = { "Content-Type": "application/json", ...c.extra_headers };
  switch (c.kind) {
    case "splunk_hec":
      body = toSplunk(rows, c.index_or_source);
      headers["Authorization"] = `Splunk ${c.auth_token_encrypted}`;
      break;
    case "datadog":
      body = toDatadog(rows, c.index_or_source);
      headers["DD-API-KEY"] = c.auth_token_encrypted;
      break;
    case "elastic":
      body = toElastic(rows, c.index_or_source);
      headers["Content-Type"] = "application/x-ndjson";
      headers["Authorization"] = `ApiKey ${c.auth_token_encrypted}`;
      break;
  }
  const res = await safeFetch(c.endpoint_url, { method: "POST", headers, body }, { timeoutMs: 15000 });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`[${res.status}] ${text.slice(0, 500)}`);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const denied = requireCronAuth(req, "siem-push", corsHeaders);
  if (denied) return denied;


  const svc = serviceClient();
  const { data: connectors } = await svc.from("siem_push_connectors")
    .select("*").eq("active", true);
  const list = (connectors ?? []) as Connector[];

  const report: any[] = [];
  for (const c of list) {
    try {
      const { data: rows, error } = await svc.from("audit_logs")
        .select("id, created_at, actor_id, action, entity_type, entity_id, diff")
        .gt("created_at", c.last_cursor)
        .order("created_at", { ascending: true })
        .limit(BATCH);
      if (error) throw error;
      const batch = rows ?? [];
      if (batch.length === 0) {
        report.push({ id: c.id, name: c.name, pushed: 0 });
        continue;
      }
      await pushOne(c, batch);
      const nextCursor = batch[batch.length - 1].created_at;
      await svc.from("siem_push_connectors").update({
        last_cursor: nextCursor,
        last_pushed_at: new Date().toISOString(),
        last_error: null,
        last_batch_size: batch.length,
      }).eq("id", c.id);
      report.push({ id: c.id, name: c.name, pushed: batch.length });
    } catch (err: any) {
      await svc.from("siem_push_connectors").update({
        last_error: String(err?.message ?? err).slice(0, 1000),
      }).eq("id", c.id);
      report.push({ id: c.id, name: c.name, error: String(err?.message ?? err) });
    }
  }

  return new Response(JSON.stringify({ ok: true, report }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
