// Lightweight structured logger + error tracker for browser code.
// Ships errors + stacks to the `error_reports` table so admins can review
// runtime issues without a paid service.
import { supabase } from "@/integrations/supabase/client";

type Level = "info" | "warn" | "error";

interface LogPayload {
  level: Level;
  message: string;
  context?: Record<string, unknown>;
  stack?: string;
}

async function fingerprint(msg: string, stack?: string): Promise<string> {
  const raw = (msg + "|" + (stack?.split("\n").slice(0, 2).join("\n") ?? "")).slice(0, 400);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(buf)).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function ship(payload: LogPayload) {
  try {
    const fp = await fingerprint(payload.message, payload.stack);
    await supabase.from("error_reports").insert({
      fingerprint: fp,
      service: "web",
      message: payload.message.slice(0, 500),
      stack: payload.stack?.slice(0, 4000) ?? null,
      metadata: {
        level: payload.level,
        url: typeof window !== "undefined" ? window.location.href : null,
        user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 300) : null,
        ...(payload.context ?? {}),
      },
    } as any);
  } catch {
    // never let telemetry break the app
  }
}

export const logger = {
  info: (message: string, context?: Record<string, unknown>) =>
    ship({ level: "info", message, context }),
  warn: (message: string, context?: Record<string, unknown>) =>
    ship({ level: "warn", message, context }),
  error: (message: string, err?: unknown, context?: Record<string, unknown>) => {
    const stack = err instanceof Error ? err.stack : undefined;
    return ship({ level: "error", message, stack, context });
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
    const reason: any = e.reason;
    void logger.error(
      typeof reason?.message === "string" ? reason.message : "unhandledrejection",
      reason,
    );
  });
}
