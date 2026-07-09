/**
 * Wave S10 | Rendering & Core Web Vitals policy.
 *
 * SPA-shipped pages must still render fast and stable for Googlebot,
 * Bingbot, and AI crawlers that do NOT execute JavaScript reliably. This
 * module codifies the render-mode contract used across landing, hub, and
 * tool routes.
 *
 * Modes:
 *   - "critical"  | above-the-fold content ships in the first HTML/JS
 *                   payload. Never React.lazy. Never suspense.
 *   - "eager"     | rendered on mount, may be code-split by route but
 *                   NOT by component. Safe for LCP-adjacent sections.
 *   - "deferred"  | mounts only after `requestIdleCallback` or when the
 *                   section scrolls into view. Perfect for FAQ, related
 *                   tools, footer link graphs, embed CTAs.
 *   - "worker"    | heavy client-side work (pdf-lib, tesseract, canvas)
 *                   runs off the main thread via `useHeavyTaskWorker`.
 *
 * Every tool route must declare its critical asset (LCP image or first
 * paint element) so `<PreloadCriticalAssets />` and the router-level
 * chunk-priority table stay honest.
 */

export type RenderMode = "critical" | "eager" | "deferred" | "worker";

export interface RouteRenderContract {
  /** Route pathname; must match a Registry entry or router path. */
  path: string;
  /** LCP element description (for audit + preload hint). */
  lcp: { kind: "image" | "text"; ref?: string; description: string };
  /** CLS budget in the first 3 seconds. Aim <=0.05, ceiling 0.1. */
  clsBudget: number;
  /** Below-the-fold sections and their render mode. */
  sections: Array<{ id: string; mode: RenderMode }>;
}

/**
 * Baseline render contract used by every tool page unless overridden.
 * Kept intentionally small; individual pages extend via the registry.
 */
export const DEFAULT_TOOL_CONTRACT: Omit<RouteRenderContract, "path"> = {
  lcp: { kind: "text", description: "Tool title (h1) rendered in critical CSS" },
  clsBudget: 0.05,
  sections: [
    { id: "hero", mode: "critical" },
    { id: "upload-zone", mode: "eager" },
    { id: "how-it-works", mode: "deferred" },
    { id: "related-tools", mode: "deferred" },
    { id: "faq", mode: "deferred" },
  ],
};

/** Tags a Web Vitals sample against the route contract's budget. */
export function classifyVitals(sample: {
  name: "LCP" | "CLS" | "INP" | "FCP" | "TTFB";
  value: number;
}): "good" | "needs-improvement" | "poor" {
  const thresholds: Record<typeof sample.name, [number, number]> = {
    LCP: [2500, 4000],
    CLS: [0.1, 0.25],
    INP: [200, 500],
    FCP: [1800, 3000],
    TTFB: [800, 1800],
  };
  const [good, poor] = thresholds[sample.name];
  if (sample.value <= good) return "good";
  if (sample.value <= poor) return "needs-improvement";
  return "poor";
}
