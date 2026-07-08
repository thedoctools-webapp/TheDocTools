// Client-side error reporter. Writes to `error_reports` for the admin
// observability tab AND emits a `client.error` analytics event so trends
// show up in the analytics dashboards without extra plumbing.
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "./analytics";

let installed = false;
let lastSignature = "";
let lastAt = 0;

async function report(payload: {
  message: string;
  stack?: string;
  url?: string;
  source?: string;
}) {
  // Dedupe: same message within 5s counts once.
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
