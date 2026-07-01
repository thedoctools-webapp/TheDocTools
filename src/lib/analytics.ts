// Lightweight analytics client. Fires page_views and events into Supabase.
// Non-blocking: failures are swallowed so they never impact UX.
import { supabase } from "@/integrations/supabase/client";

const SESSION_KEY = "dt_session_id";

function getSessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return "anon";
  }
}

export async function trackPageView(path: string) {
  try {
    await supabase.from("page_views").insert({
      path,
      referrer: typeof document !== "undefined" ? document.referrer || null : null,
      session_id: getSessionId(),
    });
  } catch {
    // ignore
  }
}

export async function trackEvent(name: string, properties: Record<string, unknown> = {}, path?: string) {
  try {
    await supabase.from("events").insert({
      name,
      path: path ?? (typeof window !== "undefined" ? window.location.pathname : null),
      session_id: getSessionId(),
      properties: properties as never,
    });
  } catch {
    // ignore
  }
}
