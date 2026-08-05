// Shared telemetry envelope + W3C trace context primitives.
// Every log, metric point, span, and monitoring event uses these types on both
// the browser and the edge-function side so ingest has exactly one contract.

export type Severity = "DEBUG" | "INFO" | "WARN" | "ERROR" | "FATAL";

export const SEVERITY_ORDER: Record<Severity, number> = {
  DEBUG: 10,
  INFO: 20,
  WARN: 30,
  ERROR: 40,
  FATAL: 50,
};

export type Environment = "development" | "preview" | "production";

/** Fields shared by every signal, resolved once per process. */
export interface ResourceContext {
  service: string;
  module?: string;
  environment: Environment;
  version: string;
  deployment_id?: string;
  host?: string;
  container?: string;
  process?: string;
}

/** Per-request / per-operation correlation identifiers. */
export interface TelemetryContext {
  trace_id: string;
  span_id?: string;
  parent_span_id?: string;
  request_id?: string;
  correlation_id?: string;
  user_id?: string;
  organization_id?: string;
  tenant_id?: string;
}

export interface LogRecord extends TelemetryContext {
  log_id: string;
  timestamp: string;
  severity: Severity;
  service: string;
  module?: string;
  environment: Environment;
  version: string;
  deployment_id?: string;
  host?: string;
  container?: string;
  process?: string;
  message: string;
  metadata?: Record<string, unknown>;
  error?: { name: string; message: string; stack?: string; fingerprint?: string };
}

export type MetricKind = "counter" | "gauge" | "histogram";

export interface MetricPoint {
  name: string;
  kind: MetricKind;
  value: number;
  unit?: string;
  timestamp: string;
  service: string;
  environment: Environment;
  route?: string;
  attributes?: Record<string, string | number | boolean>;
}

export interface SpanRecord extends TelemetryContext {
  name: string;
  kind: "server" | "client" | "internal" | "producer" | "consumer";
  service: string;
  environment: Environment;
  start_time: string;
  end_time: string;
  duration_ms: number;
  status: "ok" | "error";
  status_message?: string;
  attributes?: Record<string, unknown>;
}

export interface MonitoringEvent extends Partial<TelemetryContext> {
  name: string;
  timestamp: string;
  service: string;
  environment: Environment;
  severity?: Severity;
  attributes?: Record<string, unknown>;
}

export interface TelemetryBatch {
  resource: ResourceContext;
  logs?: LogRecord[];
  metrics?: MetricPoint[];
  spans?: SpanRecord[];
  events?: MonitoringEvent[];
}

// ---------------------------------------------------------------- ids + w3c

const HEX = "0123456789abcdef";

function randomHex(len: number): string {
  const bytes = new Uint8Array(Math.ceil(len / 2));
  try {
    crypto.getRandomValues(bytes);
  } catch {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = "";
  for (const b of bytes) out += HEX[b >> 4] + HEX[b & 0x0f];
  return out.slice(0, len);
}

export function newTraceId(): string {
  return randomHex(32);
}

export function newSpanId(): string {
  return randomHex(16);
}

export function newId(prefix: string): string {
  return `${prefix}_${randomHex(24)}`;
}

/** Build a W3C `traceparent` header value. */
export function toTraceparent(traceId: string, spanId: string, sampled: boolean): string {
  return `00-${traceId}-${spanId}-${sampled ? "01" : "00"}`;
}

export interface ParsedTraceparent {
  traceId: string;
  spanId: string;
  sampled: boolean;
}

export function parseTraceparent(value: string | null | undefined): ParsedTraceparent | null {
  if (!value) return null;
  const parts = value.trim().split("-");
  if (parts.length < 4) return null;
  const [, traceId, spanId, flags] = parts;
  if (!/^[0-9a-f]{32}$/.test(traceId) || !/^[0-9a-f]{16}$/.test(spanId)) return null;
  return { traceId, spanId, sampled: (parseInt(flags, 16) & 0x01) === 1 };
}

/** Stable fingerprint for grouping identical errors and alerts. */
export function fingerprint(...parts: Array<string | undefined | null>): string {
  const input = parts.filter(Boolean).join("|");
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 = (h1 ^ c) * 0x01000193;
    h2 = (h2 + c * 31) ^ (h2 << 5);
    h1 >>>= 0;
    h2 >>>= 0;
  }
  return (h1.toString(16) + h2.toString(16)).padStart(16, "0").slice(0, 16);
}

/** Collapse volatile substrings so equivalent messages share a fingerprint. */
export function normalizeForFingerprint(message: string): string {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<uuid>")
    .replace(/\b\d{4}-\d{2}-\d{2}T[\d:.]+Z?\b/g, "<ts>")
    .replace(/\b\d+\b/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}
