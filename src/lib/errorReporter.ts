// Client-side error reporter. Writes to `error_reports` for the admin
// observability tab AND emits a `client.error` analytics event so trends
// show up in the analytics dashboards without extra plumbing.
//
// Bug-fix (P4): the previous payload used a stale schema (`source`, `url`,
// `user_id`, `user_agent`) that no longer exists on `error_reports`, causing
// every uncaught error to spam a 400 PGRST204. The current schema is
// (fingerprint, service, message, stack, metadata, count, ...) with a UNIQUE
// on fingerprint | so we upsert and let Postgres increment the count.
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "./analytics";
import {
  recordTelemetryFailure,
  recordTelemetrySuccess,
  telemetryOpen,
} from "./monitoring/breaker";


let installed = false;
let lastSignature = "";
let lastAt = 0;

async function sha1Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 16);
    }
  } catch {
    // fall through
  }
  // Cheap fallback | not cryptographic, only for dedupe.
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) | 0;
  return `f${Math.abs(h).toString(16)}`.slice(0, 16);
}

async function report(payload: {
  message: string;
  stack?: string;
  url?: string;
  source?: string;
}) {
  // Circuit breaker: once the backend has refused telemetry twice, stop.
  if (telemetryOpen()) return;

  // Dedupe in-memory: same message within 5s counts once.
  const sig = `${payload.source}:${payload.message}`;
  const now = Date.now();
  if (sig === lastSignature && now - lastAt < 5000) return;
  lastSignature = sig;
  lastAt = now;

  try {
    trackEvent("client.error", {

      message: payload.message.slice(0, 200),
      source: payload.source,
      url: payload.url,
    });
  } catch {
    // ignore
  }

  try {
    const fingerprint = await sha1Hex(`${payload.source}|${payload.message}`);
    const url = payload.url ?? (typeof window !== "undefined" ? window.location.href : null);
    const user_agent = typeof navigator !== "undefined" ? navigator.userAgent : null;
    const { data } = await supabase.auth.getUser();

    // Wave 4 | Route through SECURITY DEFINER RPC. Direct upsert on
    // error_reports required UPDATE permission (admins only) and returned
    // 409 to anon/authenticated callers. The RPC merges by fingerprint
    // server-side and increments count.
    const { error } = await (supabase as any).rpc("report_client_error", {
      _fingerprint: fingerprint,
      _message: payload.message.slice(0, 500),
      _stack: payload.stack?.slice(0, 5000) ?? null,
      _metadata: {
        source: payload.source ?? "window",
        url,
        user_agent,
        user_id: data.user?.id ?? null,
      },
    });
    if (error) recordTelemetryFailure();
    else recordTelemetrySuccess();
  } catch {
    // never block on reporting | but stop trying after repeated failures
    recordTelemetryFailure();
  }

}

export async function reportError(err: Error, ctx: Record<string, unknown> = {}) {
  await report({
    message: err.message,
    stack: err.stack,
    source: (ctx.source as string) ?? "manual",
    url: ctx.url as string | undefined,
  });
}

export function installErrorReporter() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  window.addEventListener("error", (e) => {
    report({
      message: e.message || "Uncaught error",
      stack: e.error?.stack,
      source: "window.error",
    });
  });

  window.addEventListener("unhandledrejection", (e) => {
    const reason: any = e.reason;
    report({
      message: typeof reason === "string" ? reason : reason?.message ?? "Unhandled rejection",
      stack: reason?.stack,
      source: "unhandledrejection",
    });
  });
}
