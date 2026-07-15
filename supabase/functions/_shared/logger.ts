// OpenTelemetry-shaped JSON logger for edge functions.
// Emits lines that a log drain can promote directly to OTLP:
//   {
//     "ts", "severity_text", "severity_number", "body",
//     "trace_id", "span_id", "trace_flags",
//     "resource": { "service.name", "service.version", "deployment.environment" },
//     "attributes": { ... event-specific fields, scrubbed of secrets ... }
//   }
//
// Companion to _shared/log.ts (which is the plain structured logger). Prefer
// this one for anything that will fan out to distributed tracing.

const SEVERITY: Record<string, number> = {
  trace: 1, debug: 5, info: 9, warn: 13, error: 17, critical: 21, fatal: 21,
};
const SENSITIVE = /pass(word)?|secret|token|api[_-]?key|authorization|cookie/i;

function randHex(bytes: number): string {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(buf).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Parse a W3C `traceparent` header if present. */
export function parseTraceparent(h: string | null): { traceId: string; spanId: string; flags: string } {
  const m = h && /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i.exec(h);
  if (m) return { traceId: m[1], spanId: m[2], flags: m[3] };
  return { traceId: randHex(16), spanId: randHex(8), flags: "01" };
}

export interface OtelLoggerOptions {
  serviceName: string;
  serviceVersion?: string;
  environment?: string;
  traceId?: string;
  spanId?: string;
  traceFlags?: string;
  resource?: Record<string, unknown>;
  attributes?: Record<string, unknown>;
}

function scrub(v: unknown, depth = 0): unknown {
  if (depth > 6 || v == null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.slice(0, 50).map((x) => scrub(x, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    out[k] = SENSITIVE.test(k) ? "[redacted]" : scrub(val, depth + 1);
  }
  return out;
}

export function createOtelLogger(opts: OtelLoggerOptions) {
  const resource = {
    "service.name": opts.serviceName,
    "service.version": opts.serviceVersion ?? "1.0.0",
    "deployment.environment": opts.environment ?? Deno.env.get("DEPLOY_ENV") ?? "production",
    ...(opts.resource ?? {}),
  };
  const baseAttrs = { ...(opts.attributes ?? {}) };
  const trace_id = opts.traceId ?? randHex(16);
  const span_id = opts.spanId ?? randHex(8);
  const trace_flags = opts.traceFlags ?? "01";

  const emit = (
    severity_text: keyof typeof SEVERITY,
    body: string,
    attributes: Record<string, unknown> = {},
  ) => {
    const line = JSON.stringify({
      ts: new Date().toISOString(),
      severity_text,
      severity_number: SEVERITY[severity_text] ?? 9,
      body,
      trace_id,
      span_id,
      trace_flags,
      resource,
      attributes: scrub({ ...baseAttrs, ...attributes }),
    });
    if (severity_text === "error" || severity_text === "critical" || severity_text === "fatal") {
      console.error(line);
    } else if (severity_text === "warn") {
      console.warn(line);
    } else {
      console.log(line);
    }
  };

  return {
    trace_id, span_id, trace_flags,
    debug: (body: string, attrs?: Record<string, unknown>) => emit("debug", body, attrs ?? {}),
    info: (body: string, attrs?: Record<string, unknown>) => emit("info", body, attrs ?? {}),
    warn: (body: string, attrs?: Record<string, unknown>) => emit("warn", body, attrs ?? {}),
    error: (body: string, attrs?: Record<string, unknown>) => emit("error", body, attrs ?? {}),
    critical: (body: string, attrs?: Record<string, unknown>) => emit("critical", body, attrs ?? {}),
    /** Fork a child logger with additional resource / attribute fields but the same trace. */
    child: (more: Partial<OtelLoggerOptions>) =>
      createOtelLogger({
        ...opts,
        traceId: trace_id, spanId: more.spanId ?? randHex(8), traceFlags: trace_flags,
        resource: { ...resource, ...(more.resource ?? {}) },
        attributes: { ...baseAttrs, ...(more.attributes ?? {}) },
      }),
    /** Headers to echo/propagate on the outgoing response. */
    headers(): Record<string, string> {
      return {
        traceparent: `00-${trace_id}-${span_id}-${trace_flags}`,
        "X-Trace-Id": trace_id,
      };
    },
  };
}

/** Convenience: build a logger from an incoming Request. */
export function loggerFromRequest(req: Request, serviceName: string, extra: Partial<OtelLoggerOptions> = {}) {
  const tp = parseTraceparent(req.headers.get("traceparent"));
  return createOtelLogger({
    serviceName,
    traceId: tp.traceId,
    spanId: tp.spanId,
    traceFlags: tp.flags,
    ...extra,
  });
}
