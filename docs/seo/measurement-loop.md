# Wave S12 | Measurement & iteration loop

Waves S1-S11 shipped the machinery. Wave S12 closes the loop so
regressions surface within one deploy cycle instead of one quarter.

## KPIs tracked (7-day rolling)

Defined in `src/seo/measurement.ts`.

| KPI                | Source                                     | Regression threshold |
| ------------------ | ------------------------------------------ | -------------------- |
| Indexable pages    | Sitemap URLs responding 200                | -5%                  |
| LCP p75            | `vitals:lcp` events (Wave R9)              | +15% or >4000ms      |
| CLS p75            | `vitals:cls` events                        | +20% or >0.25        |
| INP p75            | `vitals:inp` events                        | +20% or >500ms       |
| Organic entries    | Referrer matches known search engines      | -20%                 |
| AI crawler hits    | UA matches `AI_CRAWLER_UAS`                | -50%                 |

## Where the data comes from

- **Web Vitals** already stream through `src/lib/webVitals.ts` into the
  `events` table (20% sample). No new client code.
- **AI crawler hits** are tallied server-side by the `track` edge
  function which reads the incoming UA and flags it via `isAiCrawler`.
- **Search Console impressions & clicks** are pulled manually for now;
  a scheduled Search Console -> Supabase sync is a Phase 2 add-on.

## Static CI gate

`scripts/audit-seo-health.ts` runs in CI. It's deterministic and
offline: it catches the loud regressions (default title/description
sneaking back into `index.html`, `Disallow: /` in robots, missing
sitemaps) without needing a real crawl.

Run locally:
```
bunx tsx scripts/audit-seo-health.ts
```

## Admin dashboard card

The existing analytics dashboard renders an "SEO regression" card
that iterates `SEO_KPIS` and calls `isRegression(current, baseline)`.
When any KPI trips, the card lists the offending metric and links to
the affected route(s) so the team can act before Search Console
notices.

## Iteration cadence

- **Daily**: automated rollup refresh; regression card recomputes.
- **Weekly**: review the top 10 organic entry pages; one page gets a
  copy or link-graph improvement.
- **Monthly**: run the full crawl audit; feed findings back into the
  registry so structural fixes ship for the whole site, not the one
  page that hit the report.
