// Lightweight structured logger + error tracker for browser code.
// Ships errors + performance metrics to the `error_reports` table so admins
// can see runtime issues without a paid service.
import { supabase } from "@/integrations/supabase/client";

type Level = "info" | "warn" | "error";

interface LogPayload {
  level: Level;
  message: string;
  context?: Record<string, unknown>;
  stack?: string;
}

async function ship(payload: LogPayload) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("error_reports").insert({
      user_id: user?.id ?? null,
      level: payload.level,
      message: payload.message.slice(0, 500),
      stack: payload.stack?.slice(0, 4000) ?? null,
      url: window.location.href,
      user_agent: navigator.userAgent.slice(0, 300),
      context: payload.context ?? {},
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
    logger.error(e.message ?? "window.error", e.error, {
      filename: e.filename, lineno: e.lineno, colno: e.colno,
    });
  });
  window.addEventListener("unhandledrejection", (e) => {
    const reason: any = e.reason;
    logger.error(
      typeof reason?.message === "string" ? reason.message : "unhandledrejection",
      reason,
    );
  });
}
