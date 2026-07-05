// Client-side error reporter. Writes uncaught errors into `error_reports`
// so the admin observability tab has data without needing external Sentry.
import { supabase } from "@/integrations/supabase/client";

let installed = false;

async function report(payload: {
  message: string;
  stack?: string;
  url?: string;
  source?: string;
}) {
  try {
    const { data } = await supabase.auth.getUser();
    await (supabase as any).from("error_reports").insert({
      user_id: data.user?.id ?? null,
      message: payload.message.slice(0, 500),
      stack: payload.stack?.slice(0, 5000) ?? null,
      url: payload.url ?? (typeof window !== "undefined" ? window.location.href : null),
      source: payload.source ?? "window",
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
    });
  } catch {
    // never block on reporting
  }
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
