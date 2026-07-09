/**
 * Wave S9 | Crawl-budget policy helpers.
 *
 * Two concerns bots waste budget on: (1) parameterized URLs that duplicate
 * canonical content, and (2) low-value tool pages that dilute topical
 * authority. This module centralizes the rules so `robots.txt`, the
 * sitemap generator, and per-page `<meta name="robots">` stay in sync.
 *
 * Rules (single source of truth):
 *   - Query-string variants: canonical always points to the pathname; add
 *     any query-only param whose presence should NOT create a new indexed
 *     URL to `IGNORED_QUERY_PARAMS`. Sitemap never includes query strings.
 *   - `noindex` tools: pages with `indexable: false` in the registry are
 *     served with `noindex,follow` (they still pass link juice) and are
 *     omitted from the sitemap.
 *   - Faceted hubs: filtered category views (`?sort=`, `?filter=`) must be
 *     canonicalized to the un-filtered hub via `<link rel="canonical">`.
 */

/** Query params that must never create a distinct indexable URL. */
export const IGNORED_QUERY_PARAMS = new Set([
  // Tracking / attribution
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "fbclid",
  "ref",
  "referrer",
  // Session / UI state
  "sort",
  "filter",
  "view",
  "page",
  "tab",
  // Experiments
  "variant",
  "exp",
]);

/**
 * Strip ignored query params from a URL. Used by canonical builders so a
 * user landing on `/tools?utm_source=x` still emits `<link rel="canonical"
 * href="/tools">`.
 */
export function stripIgnoredParams(pathAndQuery: string): string {
  const [path, qs] = pathAndQuery.split("?");
  if (!qs) return path;
  const params = new URLSearchParams(qs);
  for (const k of [...params.keys()]) {
    if (IGNORED_QUERY_PARAMS.has(k)) params.delete(k);
  }
  const rest = params.toString();
  return rest ? `${path}?${rest}` : path;
}

/**
 * Directive to emit in `<meta name="robots">` for a given resource. Kept
 * conservative | we favor `index,follow` for anything content-bearing and
 * `noindex,follow` for thin/utility pages so link equity still flows.
 */
export function robotsDirective(input: {
  indexable: boolean;
  isThinUtility?: boolean;
}): string {
  if (!input.indexable) return "noindex,follow";
  if (input.isThinUtility) return "noindex,follow";
  return "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";
}
