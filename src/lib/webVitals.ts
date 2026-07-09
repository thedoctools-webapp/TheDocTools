// R9 | Core Web Vitals reporter. Streams CLS/LCP/INP/FCP/TTFB into the same
// `events` pipeline as the funnel so performance regressions show up on the
// admin analytics dashboard without extra infra. Sampled at 20% to keep the
// events table cheap; every entry is tagged with the current pathname so we
// can slice by route.
import { onCLS, onLCP, onINP, onFCP, onTTFB, type Metric } from "web-vitals";
import { trackEvent } from "./analytics";

const SAMPLE_RATE = 0.2;

function report(metric: Metric) {
  if (Math.random() > SAMPLE_RATE) return;
  trackEvent(`vitals:${metric.name.toLowerCase()}`, {
    value: Math.round(metric.value * 1000) / 1000,
    rating: metric.rating,
    id: metric.id,
    path: typeof window !== "undefined" ? window.location.pathname : undefined,
    nav_type: metric.navigationType,
  });
}

let installed = false;

export function installWebVitals() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  try {
    onCLS(report);
    onLCP(report);
    onINP(report);
    onFCP(report);
    onTTFB(report);
  } catch {
    // web-vitals throws in unsupported browsers | swallow.
  }
}
