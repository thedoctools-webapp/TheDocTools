# Wave S6 | Metadata & SERP CTR system

## Layers

```
registry (source of truth)
   -> src/seo/meta.ts        deterministic title/desc/keyword templates
   -> src/seo/jsonld.ts      reusable schema.org builders (@graph)
   -> src/seo/og.ts          OG image URL convention
   -> src/components/seo/RegistrySeo.tsx   drop-in <ToolSeo>/<CategorySeo>/<SubcategorySeo>/<WorkflowSeo>
         -> wraps existing <SEOHead>  (react-helmet-async)
```

Every indexable surface must render exactly one `<*Seo>` component. Never
hand-write titles, descriptions, or JSON-LD in a page — call a builder.

## Rules

- **Title**: 30-60 chars, verb-first, brand suffix ` | DocTools`. `clampTitle`
  enforces the ceiling.
- **Description**: 110-160 chars, ends with the privacy line
  ("Runs in your browser. No upload, no signup.") where natural.
- **No em-dashes** (—) anywhere in title/description. Use pipes or hyphens.
- **Uniqueness**: titles must be unique across indexable tools; descriptions
  should be too (duplicates raise a warning).
- **Canonical**: absolute URL from `@/seo/urls` (`url.absolute(url.tool(...))`).
- **OG image**: default `/og-default.png`. Per-page PNGs land under
  `/public/og/{kind}/{slug}.png` and are opted-in by passing `exists=true` to
  `ogImage()` (or by flipping the default in `og.ts` when the batch ships).

## JSON-LD graph shapes

| Page       | Graph nodes                                                            |
| ---------- | ---------------------------------------------------------------------- |
| Home       | Organization, WebSite (SearchAction)                                   |
| Tool       | SoftwareApplication, BreadcrumbList, HowTo, FAQPage                    |
| Category   | CollectionPage, BreadcrumbList, ItemList                               |
| Subcategory| CollectionPage, BreadcrumbList, ItemList                               |
| Workflow   | HowTo (multi-step), BreadcrumbList                                     |

`toolGraph`, `workflowGraph`, `categoryGraph`, and `subcategoryGraph` compose
these into a single `@graph` object.

## Audit

`scripts/audit-metadata.ts` re-derives every meta bundle from the registry
and enforces the length, character, and uniqueness rules. Wire into CI next
to the link-graph audit.

## Migration

Existing hubs (`CategoryHub`, `SubcategoryHub`, `WorkflowHub`) already emit
compatible metadata inline; swap to the components incrementally so behaviour
diffs are zero.
