// Transport circuit breaker for client-side telemetry.
//
// Root cause this fixes: when the backend data API is unreachable, every
// failed request was recorded as an api_error alert, which called the error
// reporter, which issued another request to `report_client_error`, which also
// failed | producing an unbounded self-amplifying error storm exactly when the
// backend was least able to absorb it.
//
// Rules:
//  - after MAX_FAILURES consecutive transport failures, telemetry is disabled
//    for the rest of the session (no retries, no reporting)
//  - requests to telemetry endpoints are never themselves reported
//  - a single success resets the counter

const MAX_FAILURES = 2;

let failures = 0;
let open = false;

// Endpoints whose failures must never be reported (they ARE the reporter).
const TELEMETRY_PATHS = [
  "report_client_error",
  "/functions/v1/analytics-ingest",
  "/functions/v1/web-vitals-ingest",
  "/functions/v1/monitoring-ingest",
  "/functions/v1/track-ingest",
  "/functions/v1/log-drain",
  "/functions/v1/security-center",
];

export function isTelemetryEndpoint(url: string): boolean {
  return TELEMETRY_PATHS.some((p) => url.includes(p));
}

/** True when telemetry should be skipped entirely for this session. */
export function telemetryOpen(): boolean {
  return open;
}

export function recordTelemetryFailure(): void {
  failures += 1;
  if (failures >= MAX_FAILURES) open = true;
}

export function recordTelemetrySuccess(): void {
  failures = 0;
}

/** Test-only reset. */
export function resetTelemetryBreaker(): void {
  failures = 0;
  open = false;
}
