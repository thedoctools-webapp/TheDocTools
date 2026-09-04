// Lightweight, centralized request tracing + route error alerting.
// Sits on top of the existing errorReporter / logger / sentry stack and adds:
//   1. a stable per-session trace id attached to every reportError() call
//   2. route-level 404 / 500 alert hooks used by NotFound and RouteErrorBoundary
//   3. a passive fetch wrapper that tags outbound requests with X-Trace-Id
//      and records non-2xx responses as structured breadcrumbs
//
// This is intentionally additive | it does not replace Sentry or the DB-side
// error_reports pipeline, only stitches them together with a consistent id.

import { reportError } from "@/lib/errorReporter";
import { isTelemetryEndpoint, recordTelemetryFailure, telemetryOpen } from "./breaker";


const STORAGE_KEY = "doctools.trace_id";

function randomId(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return crypto.randomUUID();
    }
  } catch {
    // ignore
  }
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getTraceId(): string {
  try {
    let id = sessionStorage.getItem(STORAGE_KEY);
    if (!id) {
      id = randomId();
      sessionStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  } catch {
    return randomId();
  }
}

export type RouteAlertKind = "route_404" | "route_500" | "api_error";

export interface RouteAlert {
  kind: RouteAlertKind;
  pathname: string;
  status?: number;
  message?: string;
  metadata?: Record<string, unknown>;
}

// In-memory ring buffer of the last N alerts | consumed by AdminObservability
// via window.__doctools_alerts when useful for local debugging.
const buffer: RouteAlert[] = [];
const MAX_BUFFER = 50;

export function recordRouteAlert(alert: RouteAlert): void {
  buffer.push(alert);
  if (buffer.length > MAX_BUFFER) buffer.shift();
  try {
    (window as unknown as { __doctools_alerts?: RouteAlert[] }).__doctools_alerts = buffer;
  } catch {
    // ignore
  }
  const trace = getTraceId();
  // Never report telemetry endpoints (that is the reporter itself) and stop
  // entirely once the breaker has opened | otherwise a backend outage turns
  // into an unbounded request storm.
  if (isTelemetryEndpoint(alert.pathname) || telemetryOpen()) return;
  // eslint-disable-next-line no-console
  console.warn(`[monitoring] ${alert.kind}`, { ...alert, traceId: trace });
  // Persist via the existing error reporter so admin observability picks it up.
  const err = new Error(`${alert.kind} ${alert.status ?? ""} ${alert.pathname}`.trim());
  reportError(err, { ...alert.metadata, traceId: trace, pathname: alert.pathname, kind: alert.kind, status: alert.status }).catch(
    () => {}
  );
}


export function getRecentAlerts(): RouteAlert[] {
  return buffer.slice();
}

// Install passive fetch tracing. Adds an X-Trace-Id header (only for
// same-origin or Supabase requests to avoid CORS breakage) and records
// non-2xx responses as api_error alerts.
export function installFetchTracing(): void {
  if (typeof window === "undefined" || typeof fetch !== "function") return;
  const original = window.fetch.bind(window);
  const traceId = getTraceId();
  const supaOrigin = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || "";
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const sameOrigin =
      url.startsWith("/") ||
      url.startsWith(window.location.origin) ||
      (supaOrigin && url.startsWith(supaOrigin));
    const nextInit: RequestInit = init ? { ...init } : {};
    if (sameOrigin) {
      const headers = new Headers(nextInit.headers || (input as Request).headers || undefined);
      if (!headers.has("X-Trace-Id")) headers.set("X-Trace-Id", traceId);
      nextInit.headers = headers;
    }
    try {
      const res = await original(input, nextInit);
      if (!res.ok && res.status >= 400 && sameOrigin) {
        // Suppress 401 on auth-required endpoints (expected for anon).
        if (res.status !== 401) {
          recordRouteAlert({
            kind: "api_error",
            pathname: url,
            status: res.status,
            metadata: { method: nextInit.method ?? "GET" },
          });
        }
      }
      return res;
    } catch (err) {
      // Transport-level failure (backend unreachable). Count it toward the
      // breaker so telemetry gives up instead of retrying forever.
      recordTelemetryFailure();
      recordRouteAlert({
        kind: "api_error",
        pathname: url,
        message: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }

  };
}

export function initMonitoring(): void {
  // Force the trace id to exist early so all subsequent logs share it.
  getTraceId();
  installFetchTracing();
}
