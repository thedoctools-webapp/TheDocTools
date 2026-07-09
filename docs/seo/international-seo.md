# Wave S11 | International SEO & hreflang

DocTools ranks primarily in English-speaking markets today. Wave S11
sets up the plumbing so we can add localized landing pages without
losing rank equity or triggering duplicate-content penalties.

## Locale grammar

- Default locale: `en` | served from the un-prefixed root
  (`https://thedoctools.lovable.app/tools/merge-pdf`).
- Additional locales are prefixed with a lowercase BCP-47 tag
  (`/en-gb/tools/merge-pdf`, `/en-in/tools/merge-pdf`).
- `SUPPORTED_LOCALES` in `src/seo/i18n.ts` is the single source of
  truth. Router redirects, sitemap generation, and hreflang emission
  all read from it.

## hreflang rules

- Every localized URL emits `<link rel="alternate" hreflang="...">`
  for **every** sibling plus a `x-default` pointing at the English
  URL.
- Emit hreflang only when the target URL actually serves a fully
  translated page. Partial translations rank worse than a single
  strong English page.
- Currency, unit, and date formatting come from the locale, not from
  the user's browser | consistency is what earns the local rank.

## Sitemap coverage

The sitemap generator (Wave S3) is extended to emit one entry per
`(url, locale)` pair using `<xhtml:link rel="alternate" hreflang="...">`
inside each `<url>` block. Off-locale entries are skipped until the
translation is live.

## Content strategy

- Reuse the same registry entry for a tool across locales; only the
  copy differs. The tool logic and slug stay identical so backlinks
  earned by the English page keep helping the localized siblings.
- Category and workflow hubs are translated first (highest traffic
  leverage). Individual tool pages follow.
- Programmatic converter pairs are auto-translated last because the
  headline template is short and low-value copy.
