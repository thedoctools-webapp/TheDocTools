// Lightweight structured logger + error tracker for browser code.
// Ships errors + stacks to the `error_reports` table so admins can review
// runtime issues without a paid service. Correlation IDs from
// `@/lib/correlation` are attached to every log for end-to-end tracing.
import { supabase } from "@/integrations/supabase/client";
import { getCorrelationId, getSessionId } from "@/lib/correlation";
import { scrub, safeStringify } from "@/exceptions";

type Level = "debug" | "info" | "warn" | "error" | "critical";

interface LogPayload {
  level: Level;
  message: string;
  code?: string;
  context?: Record<string, unknown>;
  stack?: string;
}

async function fingerprint(msg: string, stack?: string): Promise<string> {
  const raw = (msg + "|" + (stack?.split("\n").slice(0, 2).join("\n") ?? "")).slice(0, 400);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(buf)).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function consoleWrite(payload: LogPayload, meta: Record<string, unknown>) {
  const line = { ts: new Date().toISOString(), ...meta, ...payload };
  const s = safeStringify(line);
  if (payload.level === "error" || payload.level === "critical") console.error(s);
  else if (payload.level === "warn") console.warn(s);
  else if (payload.level === "info") console.info(s);
  else console.debug(s);
}

async function ship(payload: LogPayload) {
  const meta = {
    correlation_id: getCorrelationId(),
    session_id: getSessionId(),
    url: typeof window !== "undefined" ? window.location.href : null,
    user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 300) : null,
  };
  consoleWrite(payload, meta);

  // Only persist warn+; debug/info are console-only to control volume.
  if (payload.level === "debug" || payload.level === "info") return;

  try {
    const fp = await fingerprint(payload.message, payload.stack);
    await supabase.from("error_reports").insert({
      fingerprint: fp,
      service: "web",
      message: payload.message.slice(0, 500),
      stack: payload.stack?.slice(0, 4000) ?? null,
      metadata: scrub({
        level: payload.level,
        code: payload.code,
        ...meta,
        ...(payload.context ?? {}),
      }) as Record<string, unknown>,
    } as never);
  } catch {
    // never let telemetry break the app
  }
}

export const logger = {
  debug: (message: string, context?: Record<string, unknown>) =>
    ship({ level: "debug", message, context }),
  info: (message: string, context?: Record<string, unknown>) =>
    ship({ level: "info", message, context }),
  warn: (message: string, context?: Record<string, unknown>) =>
    ship({ level: "warn", message, context }),
  error: (message: string, err?: unknown, context?: Record<string, unknown>) => {
    const stack = err instanceof Error ? err.stack : undefined;
    const code = (err as { code?: string } | undefined)?.code;
    return ship({ level: "error", message, code, stack, context });
  },
  critical: (message: string, err?: unknown, context?: Record<string, unknown>) => {
    const stack = err instanceof Error ? err.stack : undefined;
    const code = (err as { code?: string } | undefined)?.code;
    return ship({ level: "critical", message, code, stack, context });
  },
};

let installed = false;
export function installGlobalErrorHandlers() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  window.addEventListener("error", (e) => {
    void logger.error(e.message ?? "window.error", e.error, {
      filename: e.filename, lineno: e.lineno, colno: e.colno,
    });
  });
  window.addEventListener("unhandledrejection", (e) => {
    const reason = e.reason as { message?: string } | undefined;
    void logger.error(
      typeof reason?.message === "string" ? reason.message : "unhandledrejection",
      reason,
    );
  });
}
