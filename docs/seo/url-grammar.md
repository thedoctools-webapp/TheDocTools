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
| Tool (canonical)   | `/{tool}`                                | `/compress-pdf`                          |
| Tool (compatibility alias) | `/tools/{category}/{tool}`        | `/tools/pdf/compress-pdf`                |
| Converter pSEO     | `/convert/{from}-to-{to}`                | `/convert/jpg-to-pdf`                    |
| Workflow index     | `/workflows`                             | `/workflows`                             |
| Workflow           | `/workflows/{slug}`                      | `/workflows/prepare-pdf-for-email`       |

The shipped flat URL is canonical. Nested tool URLs remain compatibility
redirects and are not advertised in the sitemap or generated internal links.
Reconsider a URL migration only when the destination can serve the canonical
page directly and Search Console/backlink evidence has been reviewed.

## Hub-and-spoke

```text
                  Home
                   |
                Tools ---- Workflows
               /  |  \         |
        /category/*  /convert/* /workflows/*
        /category/*/*
                |
        /{tool}                    (canonical)
                |
        /tools/{category}/{tool}   (compatibility alias)
```

## Redirects

Managed centrally in `src/seo/redirects.ts` and applied client-side by
`RedirectGate`. Rule additions must include a reason for the audit trail.

## Sitemap shards (Wave S3)

`public/sitemap.xml` is a `<sitemapindex>` fan-out. Never edit the shard
files by hand; edit `scripts/generate-sitemap.ts` and rerun `bun run
predev` (or `prebuild`).
