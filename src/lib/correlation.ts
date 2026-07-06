// Correlation ID helpers.
// - session_id: stable per browser tab/session (sessionStorage)
// - correlation_id: rotates per user "operation" (page view, mutation)
// Propagated to logs and to edge functions via `X-Correlation-Id` header.

const SESSION_KEY = "dt.session_id";
const CORR_KEY = "dt.correlation_id";

function newId(): string {
  const r = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(r).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function getSessionId(): string {
  if (typeof sessionStorage === "undefined") return "server";
  let id = sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id = newId();
    sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function getCorrelationId(): string {
  if (typeof sessionStorage === "undefined") return newId();
  let id = sessionStorage.getItem(CORR_KEY);
  if (!id) {
    id = newId();
    sessionStorage.setItem(CORR_KEY, id);
  }
  return id;
}

export function rotateCorrelationId(): string {
  const id = newId();
  if (typeof sessionStorage !== "undefined") sessionStorage.setItem(CORR_KEY, id);
  return id;
}

/** Merge correlation headers into a fetch init. */
export function withCorrelationHeaders(init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("X-Correlation-Id", getCorrelationId());
  headers.set("X-Session-Id", getSessionId());
  return { ...init, headers };
}
