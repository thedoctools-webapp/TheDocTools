// Structured logger for edge functions with correlation IDs.
// Reads/echoes X-Correlation-Id and X-Request-Id headers so a single
// user operation can be traced across browser -> edge -> DB.

export type Level = "debug" | "info" | "warn" | "error" | "critical";

export interface LogFields {
  service: string;
  request_id: string;
  correlation_id: string;
  route?: string;
  method?: string;
  principal_id?: string | null;
  duration_ms?: number;
  code?: string;
  [k: string]: unknown;
}

function newId(): string {
  const r = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(r).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function extractIds(req: Request): { request_id: string; correlation_id: string } {
  const request_id = req.headers.get("x-request-id") ?? newId();
  const correlation_id = req.headers.get("x-correlation-id") ?? request_id;
  return { request_id, correlation_id };
}

const SENSITIVE = /pass(word)?|secret|token|api[_-]?key|authorization|cookie/i;

function scrub(v: unknown, depth = 0): unknown {
  if (depth > 6 || v == null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.slice(0, 50).map((x) => scrub(x, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    out[k] = SENSITIVE.test(k) ? "[redacted]" : scrub(val, depth + 1);
  }
  return out;
}

export function createLogger(fields: LogFields) {
  const write = (level: Level, event: string, extra: Record<string, unknown> = {}) => {
    const line = JSON.stringify({
      ts: new Date().toISOString(),
      level,
      event,
      ...fields,
      ...(scrub(extra) as Record<string, unknown>),
    });
    if (level === "error" || level === "critical") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  };
  return {
    debug: (event: string, extra?: Record<string, unknown>) => write("debug", event, extra),
    info: (event: string, extra?: Record<string, unknown>) => write("info", event, extra),
    warn: (event: string, extra?: Record<string, unknown>) => write("warn", event, extra),
    error: (event: string, extra?: Record<string, unknown>) => write("error", event, extra),
    critical: (event: string, extra?: Record<string, unknown>) => write("critical", event, extra),
    child: (more: Partial<LogFields>) => createLogger({ ...fields, ...more }),
    fields,
  };
}

/** Standard headers to echo on every response. */
export function traceHeaders(fields: Pick<LogFields, "request_id" | "correlation_id">) {
  return {
    "X-Request-Id": fields.request_id,
    "X-Correlation-Id": fields.correlation_id,
  };
}
