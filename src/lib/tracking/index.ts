// Enterprise Event Tracking Platform | browser + server SDK.
// Single entry point for all behavioural measurement. Nothing else in the app
// should POST directly to an analytics endpoint.
//
//   import { track, identify, page, exposure, TRACK_EVENTS } from "@/lib/tracking";
//
// Design notes:
// - Consent aware: no network calls unless telemetry consent is granted.
// - Batched: queued and flushed on interval / size / pagehide via sendBeacon.
// - Retry safe: every event carries a client-generated event_id, so the gateway
//   deduplicates replays instead of double counting.
// - Privacy: the SDK never reads form fields, secrets, or file contents.
import { isTelemetryAllowed } from "@/hooks/useTelemetryConsent";
import { getCorrelationId, getSessionId as getTraceSession } from "@/lib/correlation";
import { TRACK_EVENTS, type TrackEventName } from "./registry";
import { safeTrackingProperties } from "./privacy";

export { TRACK_EVENTS, TRACK_PROPERTIES, EVENT_TYPES } from "./registry";
export type { TrackEventName, EventType } from "./registry";

const SDK_VERSION = "1.0.0";
const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/track-ingest`;
const APIKEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
const ANON_KEY_STORAGE = "dt_anonymous_id";
const SESSION_KEY_STORAGE = "dt_track_session_id";
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
const SESSION_TS_STORAGE = "dt_track_session_ts";
const MAX_BATCH = 20;
const FLUSH_MS = 5000;

export interface EventContext {
  tenant_id?: string | null;
  org_id?: string | null;
}

interface Envelope {
  event_id: string;
  name: string;
  properties: Record<string, unknown>;
  context: Record<string, unknown>;
  anonymous_id: string;
  session_id: string;
  request_id: string;
  trace_id: string;
  source: string;
  platform: string;
  sdk_version: string;
  sequence_number: number;
  occurred_at: string;
  tenant_id?: string | null;
  org_id?: string | null;
}

let sequence = 0;
let queue: Envelope[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let globalContext: EventContext = {};
let accessToken: string | null = null;

function uuid(): string {
  try { return crypto.randomUUID(); } catch { return `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
}

function readStore(store: "local" | "session", key: string): string | null {
  try { return (store === "local" ? localStorage : sessionStorage).getItem(key); } catch { return null; }
}
function writeStore(store: "local" | "session", key: string, value: string) {
  try { (store === "local" ? localStorage : sessionStorage).setItem(key, value); } catch { /* noop */ }
}

/** Stable pseudonymous id. Not derived from any PII. */
export function getAnonymousId(): string {
  let id = readStore("local", ANON_KEY_STORAGE);
  if (!id) { id = uuid(); writeStore("local", ANON_KEY_STORAGE, id); }
  return id;
}

/** Session id with a rolling 30 minute inactivity timeout. */
export function getTrackingSessionId(): string {
  const now = Date.now();
  const last = Number(readStore("session", SESSION_TS_STORAGE) ?? 0);
  let id = readStore("session", SESSION_KEY_STORAGE);
  if (!id || !last || now - last > SESSION_TIMEOUT_MS) {
    id = uuid();
    writeStore("session", SESSION_KEY_STORAGE, id);
  }
  writeStore("session", SESSION_TS_STORAGE, String(now));
  return id;
}

/** Attach tenant / organization scope to every subsequent event. */
export function setTrackingContext(ctx: EventContext) {
  globalContext = { ...globalContext, ...ctx };
}

/** Supply the caller's access token so the gateway can attribute the user. */
export function setTrackingAuth(token: string | null) {
  accessToken = token;
}

function utm(): Record<string, string> {
  try {
    const p = new URLSearchParams(window.location.search);
    const out: Record<string, string> = {};
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
      const v = p.get(k);
      if (v) out[k] = v.slice(0, 128);
    }
    return out;
  } catch { return {}; }
}

function enqueue(name: string, properties: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  if (!isTelemetryAllowed()) return;
  queue.push({
    event_id: uuid(),
    name,
    properties: safeTrackingProperties(name, properties, window.location.pathname),
    context: { locale: navigator.language, viewport: `${window.innerWidth}x${window.innerHeight}` },
    anonymous_id: getAnonymousId(),
    session_id: getTrackingSessionId(),
    request_id: uuid(),
    trace_id: getCorrelationId(),
    source: "web",
    platform: "browser",
    sdk_version: SDK_VERSION,
    sequence_number: ++sequence,
    occurred_at: new Date().toISOString(),
    tenant_id: globalContext.tenant_id ?? null,
    org_id: globalContext.org_id ?? null,
  });
  if (queue.length >= MAX_BATCH) { void flush(); return; }
  if (!timer) timer = setTimeout(() => void flush(), FLUSH_MS);
}

/** Flush the queue. Safe to call repeatedly. */
export async function flush(): Promise<void> {
  if (timer) { clearTimeout(timer); timer = null; }
  // Consent may have been withdrawn after enqueueing. Discard the pending
  // batch rather than sending it now or replaying it on a later opt-in.
  if (!isTelemetryAllowed()) { queue = []; return; }
  if (queue.length === 0) return;
  const batch = queue;
  queue = [];
  const body = JSON.stringify({ events: batch });
  try {
    if (!accessToken && typeof navigator !== "undefined" && "sendBeacon" in navigator) {
      const ok = navigator.sendBeacon(
        `${ENDPOINT}?apikey=${encodeURIComponent(APIKEY)}`,
        new Blob([body], { type: "application/json" }),
      );
      if (ok) return;
    }
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      apikey: APIKEY,
      "X-Idempotency-Key": batch[0].event_id,
      "X-Session-Id": getTraceSession(),
    };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    await fetch(ENDPOINT, { method: "POST", headers, body, keepalive: true });
  } catch {
    // Non-blocking: measurement must never break a user flow.
  }
}

/** Track a registered event. */
export function track(name: TrackEventName | string, properties: Record<string, unknown> = {}) {
  enqueue(name, properties);
}

/** Page view. */
export function page(path?: string) {
  enqueue(TRACK_EVENTS.page_viewed, {
    path: path ?? (typeof window !== "undefined" ? window.location.pathname : "/"),
    referrer: typeof document !== "undefined" ? document.referrer || null : null,
  });
}

/** Link an anonymous id to a signed-in user (anonymous-to-user merge). */
export function identify(userId: string, token?: string | null) {
  if (token !== undefined) setTrackingAuth(token);
  enqueue(TRACK_EVENTS.user_identified, { merged_from: getAnonymousId(), user_ref: userId });
  void flush();
}

/** Experiment exposure event. Emit once per assignment surface render. */
export function exposure(experimentKey: string, variant: string, extra: Record<string, unknown> = {}) {
  enqueue(TRACK_EVENTS.experiment_exposure, { experiment_key: experimentKey, variant, ...extra });
}

/** Explicit goal conversion signal for goals whose trigger is `goal.converted`. */
export function goal(goalKey: string, value?: number, currency = "USD") {
  enqueue(TRACK_EVENTS.goal_converted, { goal_key: goalKey, amount: value ?? null, currency });
}

/** Install lifecycle listeners. Call once at app bootstrap. */
export function installTracking() {
  if (typeof window === "undefined") return;
  page();
  window.addEventListener("pagehide", () => void flush());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flush();
  });
  setInterval(() => void flush(), 15000);
}
