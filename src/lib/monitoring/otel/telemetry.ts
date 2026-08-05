// Browser-side telemetry client.
// Batches logs, metric points, spans, and events and flushes them to the
// `monitoring-ingest` edge function. Everything is redacted before it leaves the
// tab, sampling is applied locally so we never pay to ship dropped signals, and
// a failed flush never throws into application code.

import { supabase } from "@/integrations/supabase/client";
import { redact, redactString } from "./redact";
import {
  type Environment,
  type LogRecord,
  type MetricPoint,
  type MonitoringEvent,
  type ResourceContext,
  type Severity,
  type SpanRecord,
  type TelemetryBatch,
  type TelemetryContext,
  fingerprint,
  newId,
  newSpanId,
  newTraceId,
  normalizeForFingerprint,
  parseTraceparent,
  toTraceparent,
} from "./types";
import {
  DEFAULT_POLICY,
  type SamplingPolicy,
  decideSampling,
  policyForEnvironment,
  shouldLog,
} from "./sampling";

const TRACE_STORAGE_KEY = "doctools.otel.trace_id";
const MAX_BATCH = 100;
const FLUSH_INTERVAL_MS = 10000;

function detectEnvironment(): Environment {
  if (import.meta.env.DEV) return "development";
  try {
    const host = window.location.hostname;
    if (host.includes("id-preview") || host.includes("lovableproject.com") || host.includes("localhost")) {
      return "preview";
    }
  } catch {
    // ignore
  }
  return "production";
}

const environment = detectEnvironment();

let resource: ResourceContext = {
  service: "web",
  environment,
  version: (import.meta.env.VITE_APP_VERSION as string | undefined) || "0.0.0",
  deployment_id: (import.meta.env.VITE_DEPLOYMENT_ID as string | undefined) || undefined,
  process: "browser",
};

let policy: SamplingPolicy = policyForEnvironment(environment);

/** Override the resource identity, e.g. per-page module tagging. */
export function configureTelemetry(patch: Partial<ResourceContext>): void {
  resource = { ...resource, ...patch };
}

export function setSamplingPolicy(next: Partial<SamplingPolicy>): void {
  policy = { ...policy, ...next };
}

export function getSamplingPolicy(): SamplingPolicy {
  return policy;
}

export function getEnvironment(): Environment {
  return environment;
}

/** Load the active sampling policy from the database (best-effort, cached). */
let policyLoaded = false;
export async function loadSamplingPolicy(serviceSlug = resource.service): Promise<SamplingPolicy> {
  if (policyLoaded) return policy;
  policyLoaded = true;
  try {
    const { data } = await supabase
      .from("mon_sampling_policies")
      .select("*")
      .eq("environment", environment)
      .or(`service_slug.eq.${serviceSlug},service_slug.is.null`)
      .order("service_slug", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();
    if (data) {
      policy = {
        service_slug: data.service_slug ?? null,
        environment: (data.environment as Environment) ?? environment,
        head_sample_rate: Number(data.head_sample_rate ?? DEFAULT_POLICY.head_sample_rate),
        error_sample_rate: Number(data.error_sample_rate ?? DEFAULT_POLICY.error_sample_rate),
        slow_sample_rate: Number(data.slow_sample_rate ?? DEFAULT_POLICY.slow_sample_rate),
        slow_threshold_ms: Number(data.slow_threshold_ms ?? DEFAULT_POLICY.slow_threshold_ms),
        log_min_severity: (data.log_min_severity as Severity) ?? DEFAULT_POLICY.log_min_severity,
        metrics_enabled: data.metrics_enabled ?? true,
        traces_enabled: data.traces_enabled ?? true,
        retention_days: Number(data.retention_days ?? DEFAULT_POLICY.retention_days),
      };
    }
  } catch {
    // keep the environment default
  }
  return policy;
}

// ------------------------------------------------------------------- context

let ambient: TelemetryContext = { trace_id: readOrCreateTraceId() };

function readOrCreateTraceId(): string {
  try {
    let id = sessionStorage.getItem(TRACE_STORAGE_KEY);
    if (!id || !/^[0-9a-f]{32}$/.test(id)) {
      id = newTraceId();
      sessionStorage.setItem(TRACE_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return newTraceId();
  }
}

export function getContext(): TelemetryContext {
  return ambient;
}

export function setContext(patch: Partial<TelemetryContext>): void {
  ambient = { ...ambient, ...patch };
}

/** Adopt an inbound W3C traceparent (used when a server handed us a trace). */
export function adoptTraceparent(header: string | null | undefined): boolean {
  const parsed = parseTraceparent(header);
  if (!parsed) return false;
  ambient = { ...ambient, trace_id: parsed.traceId, parent_span_id: parsed.spanId };
  return true;
}

/** Header set to attach to outbound requests so the trace crosses the boundary. */
export function outboundHeaders(): Record<string, string> {
  const spanId = ambient.span_id ?? newSpanId();
  return {
    traceparent: toTraceparent(ambient.trace_id, spanId, true),
    "X-Trace-Id": ambient.trace_id,
    ...(ambient.request_id ? { "X-Request-Id": ambient.request_id } : {}),
    ...(ambient.correlation_id ? { "X-Correlation-Id": ambient.correlation_id } : {}),
  };
}

// -------------------------------------------------------------------- buffers

const logs: LogRecord[] = [];
const metrics: MetricPoint[] = [];
const spans: SpanRecord[] = [];
const events: MonitoringEvent[] = [];

let timer: ReturnType<typeof setInterval> | null = null;
let flushing = false;

function schedule(): void {
  if (timer || typeof window === "undefined") return;
  timer = setInterval(() => {
    void flush();
  }, FLUSH_INTERVAL_MS);
}

function pending(): number {
  return logs.length + metrics.length + spans.length + events.length;
}

function maybeFlush(): void {
  schedule();
  if (pending() >= MAX_BATCH) void flush();
}

export async function flush(): Promise<void> {
  if (flushing || pending() === 0) return;
  flushing = true;
  const batch: TelemetryBatch = {
    resource,
    logs: logs.splice(0, logs.length),
    metrics: metrics.splice(0, metrics.length),
    spans: spans.splice(0, spans.length),
    events: events.splice(0, events.length),
  };
  try {
    await supabase.functions.invoke("monitoring-ingest", { body: batch });
  } catch {
    // Telemetry must never break the app. Drop the batch rather than retry
    // forever | the volume counters record the loss on the next successful send.
  } finally {
    flushing = false;
  }
}

// ---------------------------------------------------------------------- logs

export interface LogOptions {
  module?: string;
  metadata?: Record<string, unknown>;
  error?: unknown;
  context?: Partial<TelemetryContext>;
}

function toErrorInfo(err: unknown): LogRecord["error"] | undefined {
  if (!err) return undefined;
  if (err instanceof Error) {
    return {
      name: err.name,
      message: redactString(err.message),
      stack: err.stack ? redactString(err.stack) : undefined,
      fingerprint: fingerprint(err.name, normalizeForFingerprint(err.message)),
    };
  }
  const message = redactString(typeof err === "string" ? err : JSON.stringify(err));
  return { name: "Error", message, fingerprint: fingerprint(normalizeForFingerprint(message)) };
}

export function log(severity: Severity, message: string, options: LogOptions = {}): LogRecord | null {
  if (!shouldLog(policy, severity)) return null;
  const ctx = { ...ambient, ...options.context };
  const record: LogRecord = {
    log_id: newId("log"),
    timestamp: new Date().toISOString(),
    severity,
    service: resource.service,
    module: options.module ?? resource.module,
    environment: resource.environment,
    version: resource.version,
    deployment_id: resource.deployment_id,
    host: resource.host,
    container: resource.container,
    process: resource.process,
    message: redactString(message),
    metadata: options.metadata ? (redact(options.metadata) as Record<string, unknown>) : undefined,
    error: toErrorInfo(options.error),
    ...ctx,
  };
  logs.push(record);
  if (severity === "ERROR" || severity === "FATAL") void flush();
  else maybeFlush();
  return record;
}

export const debug = (m: string, o?: LogOptions) => log("DEBUG", m, o);
export const info = (m: string, o?: LogOptions) => log("INFO", m, o);
export const warn = (m: string, o?: LogOptions) => log("WARN", m, o);
export const error = (m: string, o?: LogOptions) => log("ERROR", m, o);
export const fatal = (m: string, o?: LogOptions) => log("FATAL", m, o);

// ------------------------------------------------------------------- metrics

export interface MetricOptions {
  unit?: string;
  route?: string;
  attributes?: Record<string, string | number | boolean>;
}

function record(kind: MetricPoint["kind"], name: string, value: number, options: MetricOptions = {}): void {
  if (!policy.metrics_enabled || !Number.isFinite(value)) return;
  metrics.push({
    name,
    kind,
    value,
    unit: options.unit,
    timestamp: new Date().toISOString(),
    service: resource.service,
    environment: resource.environment,
    route: options.route,
    attributes: options.attributes,
  });
  maybeFlush();
}

export const counter = (name: string, value = 1, options?: MetricOptions) => record("counter", name, value, options);
export const gauge = (name: string, value: number, options?: MetricOptions) => record("gauge", name, value, options);
export const histogram = (name: string, value: number, options?: MetricOptions) =>
  record("histogram", name, value, options);

// --------------------------------------------------------------------- spans

export interface SpanHandle {
  traceId: string;
  spanId: string;
  setAttribute(key: string, value: unknown): void;
  end(outcome?: { status?: "ok" | "error"; message?: string }): void;
}

export function startSpan(
  name: string,
  kind: SpanRecord["kind"] = "internal",
  attributes: Record<string, unknown> = {},
): SpanHandle {
  const traceId = ambient.trace_id;
  const spanId = newSpanId();
  const parentSpanId = ambient.span_id;
  const startedAt = Date.now();
  const attrs: Record<string, unknown> = { ...attributes };
  const previous = ambient.span_id;
  ambient = { ...ambient, span_id: spanId, parent_span_id: parentSpanId };

  return {
    traceId,
    spanId,
    setAttribute(key, value) {
      attrs[key] = value;
    },
    end(outcome) {
      const durationMs = Date.now() - startedAt;
      ambient = { ...ambient, span_id: previous };
      const status = outcome?.status ?? "ok";
      const decision = decideSampling(policy, {
        traceId,
        isError: status === "error",
        durationMs,
      });
      histogram(`${name}.duration`, durationMs, { unit: "ms", attributes: { status } });
      if (!decision.sampled) return;
      spans.push({
        name,
        kind,
        service: resource.service,
        environment: resource.environment,
        start_time: new Date(startedAt).toISOString(),
        end_time: new Date(startedAt + durationMs).toISOString(),
        duration_ms: durationMs,
        status,
        status_message: outcome?.message ? redactString(outcome.message) : undefined,
        attributes: redact(attrs) as Record<string, unknown>,
        trace_id: traceId,
        span_id: spanId,
        parent_span_id: parentSpanId,
        request_id: ambient.request_id,
        correlation_id: ambient.correlation_id,
        user_id: ambient.user_id,
        organization_id: ambient.organization_id,
        tenant_id: ambient.tenant_id,
      });
      maybeFlush();
    },
  };
}

/** Wrap an async operation in a span, recording errors automatically. */
export async function withSpan<T>(
  name: string,
  fn: (span: SpanHandle) => Promise<T>,
  kind: SpanRecord["kind"] = "internal",
  attributes: Record<string, unknown> = {},
): Promise<T> {
  const span = startSpan(name, kind, attributes);
  try {
    const result = await fn(span);
    span.end({ status: "ok" });
    return result;
  } catch (err) {
    span.end({ status: "error", message: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}

// -------------------------------------------------------------------- events

export function emitEvent(
  name: string,
  attributes: Record<string, unknown> = {},
  severity: Severity = "INFO",
): void {
  events.push({
    name,
    timestamp: new Date().toISOString(),
    service: resource.service,
    environment: resource.environment,
    severity,
    attributes: redact(attributes) as Record<string, unknown>,
    trace_id: ambient.trace_id,
    span_id: ambient.span_id,
    correlation_id: ambient.correlation_id,
    user_id: ambient.user_id,
    organization_id: ambient.organization_id,
    tenant_id: ambient.tenant_id,
  });
  maybeFlush();
}

/** Flush on tab hide so buffered telemetry survives navigation. */
export function installFlushHooks(): void {
  if (typeof document === "undefined") return;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flush();
  });
  window.addEventListener("pagehide", () => {
    void flush();
  });
}
