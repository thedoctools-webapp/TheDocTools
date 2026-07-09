// Lightweight Sentry-compatible frontend error sink. Falls through to the
// existing `error_reports` table via errorReporter when no DSN is set, so
// this is safe to ship before Sentry is enabled and drop-in when it is.
import { reportError } from "./errorReporter";

type Ctx = Record<string, unknown>;

const DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;

let installed = false;

export function initSentry() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  window.addEventListener("error", (e) => {
    capture(e.error ?? new Error(e.message), { source: "window.error" });
  });
  window.addEventListener("unhandledrejection", (e) => {
    const reason = (e as PromiseRejectionEvent).reason;
    capture(reason instanceof Error ? reason : new Error(String(reason)), {
      source: "unhandledrejection",
    });
  });
}

export function capture(err: unknown, ctx: Ctx = {}) {
  const error = err instanceof Error ? err : new Error(String(err));

  // Always mirror to error_reports (works today).
  reportError(error, ctx).catch(() => {});

  // Best-effort Sentry envelope POST when a DSN is configured. Uses fetch
  // rather than @sentry/browser so no bundle weight lands on the landing page.
  if (!DSN) return;
  try {
    const url = new URL(DSN);
    const projectId = url.pathname.replace(/^\//, "").split("/").pop();
    const key = url.username;
    const endpoint = `${url.protocol}//${url.host}/api/${projectId}/envelope/`;
    const payload = {
      event_id: crypto.randomUUID().replace(/-/g, ""),
      timestamp: Date.now() / 1000,
      platform: "javascript",
      level: "error",
      exception: {
        values: [{ type: error.name, value: error.message, stacktrace: { frames: [] } }],
      },
      tags: { app: "doctools" },
      extra: ctx,
    };
    const header = JSON.stringify({ event_id: payload.event_id, sent_at: new Date().toISOString() });
    const item = JSON.stringify({ type: "event" });
    const body = `${header}\n${item}\n${JSON.stringify(payload)}`;
    fetch(endpoint, {
      method: "POST",
      keepalive: true,
      headers: {
        "content-type": "application/x-sentry-envelope",
        "x-sentry-auth": `Sentry sentry_version=7,sentry_key=${key},sentry_client=doctools/1.0`,
      },
      body,
    }).catch(() => {});
  } catch {
    /* ignore malformed DSN */
  }
}
