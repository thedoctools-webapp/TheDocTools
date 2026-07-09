# Performance & Crawl Efficiency (Wave S9)

Google ranks on Core Web Vitals; LLM crawlers give up on slow pages.
This wave codifies the SEO-relevant performance rules.

## LCP / CLS / INP

- Hero image on every landing route MUST be preloaded via
  `<PreloadCriticalAssets lcpImage="..." />`. Use `fetchpriority="high"`.
- Every `<img>` MUST declare `width` and `height` attributes (or an
  aspect-ratio wrapper) to prevent CLS.
- Client-side tool code is code-split by route via React.lazy. Never
  bundle heavy libraries (pdf-lib, tesseract) into the main chunk.
- Third-party origins used above the fold get a `preconnect` hint.

## Crawl budget (`src/seo/crawlBudget.ts`)

- `IGNORED_QUERY_PARAMS` lists every param that must NOT create a new
  indexable URL (utm_*, gclid, sort, filter, page, view, tab, exp).
- `stripIgnoredParams(path)` normalizes canonical URLs.
- `robotsDirective({ indexable, isThinUtility })` returns the exact
  string to put in `<meta name="robots">`. Non-indexable pages ship
  `noindex,follow` so link equity still flows.

## Caching

`public/_headers` already sets long-max-age immutable caching for
`/assets/*`. Do not weaken this — Google penalizes slow TTFB on
repeat visits.

## Sitemap freshness

The sitemap sharding scheme (Wave S3) keeps each shard under 5,000
URLs so Googlebot recrawls the busy shards more often. Do not merge
shards back into a single file.
