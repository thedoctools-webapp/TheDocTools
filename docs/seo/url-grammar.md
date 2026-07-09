# SEO URL grammar (Wave S2)

## Rules

- **Lowercase**, no trailing slash, no query in canonical.
- **Depth budget**: max 3 segments after origin. Any tool reachable in <=2 clicks from home.
- **Immutable slugs**: rename only via `src/seo/redirects.ts`; never in place.

## Grammar

| Purpose            | Pattern                                  | Example                                  |
| ------------------ | ---------------------------------------- | ---------------------------------------- |
| Home               | `/`                                      | `/`                                      |
| All tools          | `/tools`                                 | `/tools`                                 |
| Category listing   | `/tools/{category}`                      | `/tools/pdf`                             |
| Category hub       | `/category/{category}`                   | `/category/pdf`                          |
| Subcategory hub    | `/category/{category}/{subcategory}`     | `/category/pdf/organize`                 |
| Tool (canonical)   | `/tools/{category}/{tool}`               | `/tools/pdf/compress-pdf`                |
| Tool (legacy flat) | `/{tool}`                                | `/compress-pdf`                          |
| Converter pSEO     | `/convert/{from}-to-{to}`                | `/convert/jpg-to-pdf`                    |
| Workflow index     | `/workflows`                             | `/workflows`                             |
| Workflow           | `/workflows/{slug}`                      | `/workflows/prepare-pdf-for-email`       |

The nested tool URL is the canonical target once registry migration completes.
Until then, the nested URL redirects to the flat URL and both are advertised
in the sitemap. Signals consolidate via `<link rel="canonical">`.

## Hub-and-spoke

```text
                  Home
                   |
                Tools ---- Workflows
               /  |  \         |
        /category/*  /convert/* /workflows/*
        /category/*/*
                |
        /tools/{category}/{tool}   (canonical)
                |
              /{tool}               (legacy alias)
```

## Redirects

Managed centrally in `src/seo/redirects.ts` and applied client-side by
`RedirectGate`. Rule additions must include a reason for the audit trail.

## Sitemap shards (Wave S3)

`public/sitemap.xml` is a `<sitemapindex>` fan-out. Never edit the shard
files by hand; edit `scripts/generate-sitemap.ts` and rerun `bun run
predev` (or `prebuild`).
