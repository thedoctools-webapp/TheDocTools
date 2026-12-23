// Lightweight analytics client. Batches events + page_views to the `track` edge function
// using sendBeacon when available so navigations never block on the network.
// Respects user telemetry consent | see hooks/useTelemetryConsent.
import { supabase } from "@/integrations/supabase/client";
import { isTelemetryAllowed } from "@/hooks/useTelemetryConsent";

const SESSION_KEY = "dt_session_id";
const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/track`;
const APIKEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

type Queued =
  | { type: "event"; name: string; path?: string; session_id: string; props?: Record<string, unknown> }
  | { type: "page_view"; path: string; session_id: string; referrer?: string };

let queue: Queued[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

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

async function flush() {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
  if (!isTelemetryAllowed()) { queue = []; return; }
  if (queue.length === 0) return;
  const batch = queue;
  queue = [];
  flushTimer = null;

  const body = JSON.stringify({ events: batch });
  try {
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    if (!isTelemetryAllowed()) return;
    const headers: Record<string, string> = {
      "content-type": "application/json",
      apikey: APIKEY,
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    if (!token && typeof navigator !== "undefined" && "sendBeacon" in navigator) {
      navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }));
      return;
    }
    await fetch(ENDPOINT, { method: "POST", headers, body, keepalive: true });
  } catch {
    // swallow
  }
}

function enqueue(item: Queued) {
  queue.push(item);
  if (queue.length >= 20) return flush();
  if (!flushTimer) flushTimer = setTimeout(flush, 2000);
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => flush());
  window.addEventListener("beforeunload", () => flush());
}

export function trackPageView(path: string) {
  if (!isTelemetryAllowed()) return;
  enqueue({
    type: "page_view",
    path,
    session_id: getSessionId(),
    referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
  });
}

export function trackEvent(name: string, props: Record<string, unknown> = {}, path?: string) {
  if (!isTelemetryAllowed()) return;
  enqueue({
    type: "event",
    name,
    path: path ?? (typeof window !== "undefined" ? window.location.pathname : undefined),
    session_id: getSessionId(),
    props,
  });
}
