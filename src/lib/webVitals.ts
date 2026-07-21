// Lightweight Core Web Vitals collector (LCP, CLS, INP, FCP, TTFB).
// No external deps. Beacons on pagehide/visibilitychange.
type Rating = "good" | "needs-improvement" | "poor";
interface Sample { metric: string; value: number; rating: Rating; path: string; device: string; session_id: string; }

const THRESHOLDS: Record<string, [number, number]> = {
  LCP: [2500, 4000],
  CLS: [0.1, 0.25],
  INP: [200, 500],
  FID: [100, 300],
  FCP: [1800, 3000],
  TTFB: [800, 1800],
};

function rate(metric: string, value: number): Rating {
  const t = THRESHOLDS[metric];
  if (!t) return "good";
  if (value <= t[0]) return "good";
  if (value <= t[1]) return "needs-improvement";
  return "poor";
}

const SESSION_KEY = "dt_rum_session";
function sessionId(): string {
  try {
    let s = sessionStorage.getItem(SESSION_KEY);
    if (!s) {
      s = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, s);
    }
    return s;
  } catch {
    return "anon";
  }
}

function device(): string {
  const w = window.innerWidth;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

const queue: Sample[] = [];
const seen = new Set<string>();

function push(metric: string, value: number) {
  if (seen.has(metric) && metric !== "CLS") return;
  seen.add(metric);
  queue.push({
    metric,
    value: Math.round(value * 1000) / 1000,
    rating: rate(metric, value),
    path: location.pathname,
    device: device(),
    session_id: sessionId(),
  });
}

function flush() {
  if (queue.length === 0) return;
  const url = `https://lwplvpprnsbsytdljmwu.supabase.co/functions/v1/web-vitals-ingest`;
  const body = JSON.stringify({ metrics: queue.splice(0, queue.length) });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    } else {
      fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
    }
  } catch {
    /* ignore */
  }
}

export function installWebVitals() {
  if (typeof window === "undefined" || !("PerformanceObserver" in window)) return;

  // TTFB & FCP via Navigation/Paint timings
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav && nav.responseStart > 0) push("TTFB", nav.responseStart);
  } catch {/* ignore */}

  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.name === "first-contentful-paint") push("FCP", e.startTime);
      }
    }).observe({ type: "paint", buffered: true });
  } catch {/* ignore */}

  // LCP
  try {
    let lcp = 0;
    const po = new PerformanceObserver((list) => {
      const last = list.getEntries().at(-1) as PerformanceEntry | undefined;
      if (last) lcp = last.startTime;
    });
    po.observe({ type: "largest-contentful-paint", buffered: true });
    addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && lcp > 0) {
        seen.delete("LCP");
        push("LCP", lcp);
      }
    }, { once: false });
  } catch {/* ignore */}

  // CLS
  try {
    let cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as PerformanceEntry[]) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const anyE = e as any;
        if (!anyE.hadRecentInput) cls += anyE.value;
      }
      seen.delete("CLS");
      push("CLS", cls);
    }).observe({ type: "layout-shift", buffered: true });
  } catch {/* ignore */}

  // INP (approximation via event timing)
  try {
    let maxDur = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.duration > maxDur) maxDur = e.duration;
      }
      if (maxDur > 0) {
        seen.delete("INP");
        push("INP", maxDur);
      }
    }).observe({ type: "event", buffered: true, durationThreshold: 40 } as PerformanceObserverInit);
  } catch {/* ignore */}

  addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  addEventListener("pagehide", flush);
}
