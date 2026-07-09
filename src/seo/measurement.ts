/**
 * Wave S12 | SEO measurement & iteration loop.
 *
 * Rankings only improve when regressions are caught fast. This module
 * defines the KPIs the admin dashboard tracks and the alert thresholds
 * that page us before Google does. All metrics resolve from the
 * existing `events` and `analytics_daily` pipeline | no new infra.
 *
 * KPIs (7-day rolling unless noted):
 *   - Indexable page count       | sitemap urls that responded 200
 *   - Avg LCP / CLS / INP p75    | from `vitals:*` events (Wave R9)
 *   - Search impressions/clicks  | Google Search Console (manual for now)
 *   - Organic entry pages        | referrer starts with a search engine
 *   - Zero-click page ratio      | entry pages with bounce_rate > 90%
 *   - AI crawler hit rate        | user agent matches known LLM bots
 *
 * When any KPI drops beyond its threshold, the admin analytics view
 * surfaces an "SEO regression" card with the offending route(s).
 */

export interface KpiThreshold {
  key: string;
  label: string;
  /** Percentage drop (0-1) that counts as a regression versus prior 7d. */
  regressionDelta: number;
  /** Absolute floor; drop below this triggers alert regardless of delta. */
  absoluteFloor?: number;
}

export const SEO_KPIS: KpiThreshold[] = [
  { key: "indexable_pages", label: "Indexable pages", regressionDelta: 0.05 },
  { key: "vitals_lcp_p75", label: "LCP p75 (ms)", regressionDelta: 0.15, absoluteFloor: 4000 },
  { key: "vitals_cls_p75", label: "CLS p75", regressionDelta: 0.2, absoluteFloor: 0.25 },
  { key: "vitals_inp_p75", label: "INP p75 (ms)", regressionDelta: 0.2, absoluteFloor: 500 },
  { key: "organic_entries", label: "Organic entries", regressionDelta: 0.2 },
  { key: "ai_crawler_hits", label: "AI crawler hits", regressionDelta: 0.5 },
];

/** User-agent substrings that identify LLM/AI crawlers. */
export const AI_CRAWLER_UAS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "PerplexityBot",
  "ClaudeBot",
  "anthropic-ai",
  "Google-Extended",
  "CCBot",
  "Bytespider",
  "Applebot-Extended",
];

/** True if a UA string matches any known AI crawler. */
export function isAiCrawler(ua: string | null | undefined): boolean {
  if (!ua) return false;
  return AI_CRAWLER_UAS.some((s) => ua.includes(s));
}

/** True when a value regressed against a baseline given a threshold. */
export function isRegression(current: number, baseline: number, t: KpiThreshold): boolean {
  if (baseline <= 0) return false;
  const drop = (baseline - current) / baseline;
  if (drop >= t.regressionDelta) return true;
  if (t.absoluteFloor !== undefined && current >= t.absoluteFloor) return true;
  return false;
}
