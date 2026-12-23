// Phase 12 | Product analytics SDK — batches events and beacons them on pagehide.
import { isTelemetryAllowed } from "@/hooks/useTelemetryConsent";
const ENDPOINT = `https://lwplvpprnsbsytdljmwu.supabase.co/functions/v1/analytics-ingest`
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx3cGx2cHBybnNic3l0ZGxqbXd1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTY0MTYsImV4cCI6MjA4ODU5MjQxNn0.wVuVm7Y4GLvpHH38cXBMcW5dcXkpgvyKcKxGDp6zJWU"

type Event = {
  event_name: string
  path?: string
  properties?: Record<string, unknown>
}

const queue: any[] = []
let sessionId = ""
try {
  sessionId = sessionStorage.getItem("dt_sid") || crypto.randomUUID()
  sessionStorage.setItem("dt_sid", sessionId)
} catch { /* SSR/no-storage */ }

function device(): string {
  if (typeof window === "undefined") return "unknown"
  const w = window.innerWidth
  return w < 640 ? "mobile" : w < 1024 ? "tablet" : "desktop"
}

function utmFromLocation(): Record<string, string> {
  try {
    const p = new URLSearchParams(window.location.search)
    const out: Record<string, string> = {}
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
      const v = p.get(k); if (v) out[k] = v
    }
    return out
  } catch { return {} }
}

export function track(name: string, properties?: Record<string, unknown>) {
  if (typeof window === "undefined") return
  if (!isTelemetryAllowed()) return
  queue.push({
    event_name: name,
    session_id: sessionId,
    path: window.location.pathname,
    referrer: document.referrer || null,
    properties: properties ?? {},
    device: device(),
    utm: utmFromLocation(),
    ts: new Date().toISOString(),
  })
  if (queue.length >= 20) flush()
}

export function flush() {
  if (!isTelemetryAllowed()) { queue.length = 0; return }
  if (!queue.length) return
  const events = queue.splice(0, queue.length)
  const body = JSON.stringify({ events })
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" })
      navigator.sendBeacon(ENDPOINT + `?apikey=${ANON}`, blob)
      return
    }
  } catch { /* fall through */ }
  fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON, Authorization: `Bearer ${ANON}` },
    body, keepalive: true,
  }).catch(() => { /* swallow */ })
}

export function installAnalytics() {
  if (typeof window === "undefined") return
  track("page_view")
  window.addEventListener("pagehide", flush)
  window.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush() })
  // SPA route changes
  const push = history.pushState
  history.pushState = function (this: History, ...args: Parameters<typeof history.pushState>) {
    const r = push.apply(this, args)
    setTimeout(() => track("page_view"), 0)
    return r
  } as typeof history.pushState
  window.addEventListener("popstate", () => track("page_view"))
  setInterval(flush, 15000)
}
