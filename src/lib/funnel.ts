// Product funnel instrumentation (R4). Typed event names so dashboards and
// tests reference the same strings the client emits. Keep this list stable —
// renaming a step breaks historical rollups.

import { trackEvent } from "./analytics";

export const FUNNEL_STEPS = [
  "tool_open",           // user landed on a tool page
  "file_selected",       // user picked a file (upload / drop / paste)
  "processing_started",  // tool began work in-browser
  "processing_done",     // successful output ready
  "success_shown",       // peak-end celebration UI displayed
  "download_clicked",    // user downloaded / copied the result
  "history_saved",       // user saved result to account history
  "share_clicked",       // user clicked share on the success state
  "favorited",           // user favorited the tool
  "signup_started",      // user opened auth from a post-tool CTA
  "email_captured",      // user submitted email (nudge / newsletter)
  "search_performed",    // user issued a search query
  "search_result_clicked", // user clicked a search result
  "category_selected",   // user picked a category filter
  "pricing_viewed",      // /pricing rendered
  "plan_selected",       // user clicked a plan CTA on /pricing
] as const;

export type FunnelStep = (typeof FUNNEL_STEPS)[number];

interface FunnelProps {
  tool?: string;
  category?: string;
  file_count?: number;
  file_bytes?: number;
  duration_ms?: number;
  outcome?: "success" | "error";
  error_code?: string;
  [k: string]: unknown;
}

/**
 * Emit a funnel step. Prefer the typed steps above so the funnel dashboard
 * stays coherent; ad-hoc events belong in trackEvent().
 */
export function trackFunnel(step: FunnelStep, props: FunnelProps = {}) {
  trackEvent(`funnel:${step}`, props);
}
