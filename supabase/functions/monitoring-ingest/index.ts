// monitoring-ingest | accepts a TelemetryBatch (logs, metrics, spans, events),
// re-redacts every field server side, caps batch size, and persists the signals.
// Telemetry volume counters are updated so cost/drop reporting stays honest.

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { redact, redactString } from "../_shared/monitoring/redact.ts";
import { trustedScopeId, trustedUserId } from "../_shared/security-boundaries.ts";
import { loadTrustedScopes } from "../_shared/trusted-scopes.ts";

const MAX_PER_SIGNAL = 500;
// One batch from the app is far below this; anything larger is not read.
const MAX_BODY_BYTES = 1024 * 1024;
// Totals are kept per service, so only known names are counted; any other name is filed under "other".
const SERVICES = new Set(["web"]);
const knownService = (v: unknown): string | null =>
  typeof v !== "string" || v.length === 0 ? null : SERVICES.has(v) ? v : "other";
const SEVERITIES = new Set(["DEBUG", "INFO", "WARN", "ERROR", "FATAL"]);
const ENVIRONMENTS = new Set(["development", "preview", "production"]);

type Json = Record<string, unknown>;

function str(v: unknown, max = 2000): string | null {
  if (typeof v !== "string" || v.length === 0) return null;
  return redactString(v).slice(0, max);
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function uuid(v: unknown): string | null {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v : null;
}

function iso(v: unknown): string {
  if (typeof v === "string") {
    const t = Date.parse(v);
    if (!Number.isNaN(t)) return new Date(t).toISOString();
  }
  return new Date().toISOString();
}

function obj(v: unknown): Json | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  return redact(v as Json);
}

function arr(v: unknown): Json[] {
  return Array.isArray(v) ? (v.slice(0, MAX_PER_SIGNAL) as Json[]) : [];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const tooLarge = () =>
    new Response(JSON.stringify({ error: "payload_too_large", max_bytes: MAX_BODY_BYTES }), {
      status: 413,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  if (Number(req.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) return tooLarge();

  let body: Json;
  let bodyBytes = 0;
  try {
    // The declared length can be missing or wrong, so the bytes are counted while reading.
    const chunks: Uint8Array[] = [];
    const reader = req.body?.getReader();
    while (reader) {
      const { value, done } = await reader.read();
      if (done || !value) break;
      bodyBytes += value.length;
      if (bodyBytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        return tooLarge();
      }
      chunks.push(value);
    }
    const joined = new Uint8Array(bodyBytes);
    let at = 0;
    for (const chunk of chunks) { joined.set(chunk, at); at += chunk.length; }
    const parsed = JSON.parse(new TextDecoder().decode(joined));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Json;
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const resource = (obj(body.resource) ?? {}) as Json;
  const service = knownService(resource.service) ?? "web";
  const envRaw = typeof resource.environment === "string" ? resource.environment : "production";
  const environment = ENVIRONMENTS.has(envRaw) ? envRaw : "production";
  const version = str(resource.version, 60);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  // Who a record belongs to is never taken from the request body: a user label
  // is kept only for the verified caller, an organisation or tenant label only
  // when that caller belongs to it. Signed-out telemetry carries none.
  let verifiedUserId: string | null = null;
  const authHeader = req.headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const asCaller = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data } = await asCaller.auth.getClaims(authHeader.slice(7));
    const sub = data?.claims?.sub;
    const role = data?.claims?.role;
    if (typeof sub === "string" && role === "authenticated" && uuid(sub)) verifiedUserId = sub;
  }
  const trustedScopes = await loadTrustedScopes(supabase, verifiedUserId);
  const owner = (record: Json) => ({
    user_id: trustedUserId(record.user_id, verifiedUserId),
    organization_id: trustedScopeId(record.organization_id, trustedScopes),
    tenant_id: trustedScopeId(record.tenant_id, trustedScopes),
  });

  const logRows = arr(body.logs).map((l) => ({
    log_id: str(l.log_id, 80) ?? crypto.randomUUID(),
    timestamp: iso(l.timestamp),
    severity: SEVERITIES.has(String(l.severity)) ? String(l.severity) : "INFO",
    service: knownService(l.service) ?? service,
    module: str(l.module, 120),
    environment,
    version: str(l.version, 60) ?? version,
    deployment_id: str(l.deployment_id, 120),
    host: str(l.host, 200),
    container: str(l.container, 200),
    process: str(l.process, 200),
    message: str(l.message, 4000) ?? "(empty)",
    metadata: obj(l.metadata),
    error_name: str((l.error as Json | undefined)?.name, 200),
    error_message: str((l.error as Json | undefined)?.message, 4000),
    error_stack: str((l.error as Json | undefined)?.stack, 12000),
    fingerprint: str((l.error as Json | undefined)?.fingerprint, 64),
    trace_id: str(l.trace_id, 64),
    span_id: str(l.span_id, 32),
    parent_span_id: str(l.parent_span_id, 32),
    request_id: str(l.request_id, 120),
    correlation_id: str(l.correlation_id, 120),
    ...owner(l),
  }));

  const metricRows = arr(body.metrics)
    .filter((m) => str(m.name, 200) && num(m.value) !== null)
    .map((m) => ({
      name: str(m.name, 200)!,
      kind: ["counter", "gauge", "histogram"].includes(String(m.kind)) ? String(m.kind) : "counter",
      value: num(m.value)!,
      unit: str(m.unit, 40),
      timestamp: iso(m.timestamp),
      service: knownService(m.service) ?? service,
      environment,
      route: str(m.route, 400),
      attributes: obj(m.attributes),
    }));

  const spanRows = arr(body.spans)
    .filter((s) => str(s.trace_id, 64) && str(s.span_id, 32) && str(s.name, 200))
    .map((s) => ({
      trace_id: str(s.trace_id, 64)!,
      span_id: str(s.span_id, 32)!,
      parent_span_id: str(s.parent_span_id, 32),
      name: str(s.name, 200)!,
      kind: ["server", "client", "internal", "producer", "consumer"].includes(String(s.kind))
        ? String(s.kind)
        : "internal",
      service: knownService(s.service) ?? service,
      environment,
      start_time: iso(s.start_time),
      end_time: iso(s.end_time),
      duration_ms: num(s.duration_ms) ?? 0,
      status: s.status === "error" ? "error" : "ok",
      status_message: str(s.status_message, 2000),
      attributes: obj(s.attributes),
      request_id: str(s.request_id, 120),
      correlation_id: str(s.correlation_id, 120),
      ...owner(s),
    }));

  const eventRows = arr(body.events)
    .filter((e) => str(e.name, 200))
    .map((e) => ({
      name: str(e.name, 200)!,
      timestamp: iso(e.timestamp),
      service: knownService(e.service) ?? service,
      environment,
      severity: SEVERITIES.has(String(e.severity)) ? String(e.severity) : null,
      attributes: obj(e.attributes),
      trace_id: str(e.trace_id, 64),
      span_id: str(e.span_id, 32),
      request_id: str(e.request_id, 120),
      correlation_id: str(e.correlation_id, 120),
      ...owner(e),
    }));

  const accepted: Record<string, number> = { logs: 0, metrics: 0, spans: 0, events: 0 };
  const errors: string[] = [];

  async function persist(
    table: string,
    rows: Json[],
    key: string,
    onConflict?: string,
  ): Promise<void> {
    if (rows.length === 0) return;
    const q = onConflict
      ? supabase.from(table).upsert(rows, { onConflict, ignoreDuplicates: true })
      : supabase.from(table).insert(rows);
    const { error } = await q;
    if (error) errors.push(`${table}: ${error.message}`);
    else accepted[key] = rows.length;
  }

  await Promise.all([
    persist("mon_logs", logRows as unknown as Json[], "logs", "log_id"),
    persist("mon_metric_points", metricRows as unknown as Json[], "metrics"),
    persist("mon_spans", spanRows as unknown as Json[], "spans", "trace_id,span_id"),
    persist("mon_events", eventRows as unknown as Json[], "events"),
  ]);

  // Volume + cost accounting per signal type.
  const day = new Date().toISOString().slice(0, 10);
  const bytes = bodyBytes;
  const volumeRows = (Object.keys(accepted) as string[])
    .filter((k) => accepted[k] > 0)
    .map((signal) => ({
      day,
      signal,
      service_slug: service,
      environment,
      event_count: accepted[signal],
      bytes: Math.round(bytes / Math.max(1, Object.keys(accepted).length)),
    }));
  for (const row of volumeRows) {
    await supabase.rpc("mon_bump_telemetry_volume", {
      _day: row.day,
      _signal: row.signal,
      _service_slug: row.service_slug,
      _environment: row.environment,
      _event_count: row.event_count,
      _bytes: row.bytes,
    });
  }

  return new Response(
    JSON.stringify({ ok: errors.length === 0, accepted, errors: errors.length ? errors : undefined }),
    {
      status: errors.length ? 207 : 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
});
