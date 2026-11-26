# Wave S1 | SEO Registry

Single source of truth for every SEO surface in DocTools. Adding a tool = one file edit here; the sitemap, JSON-LD, related tools, hub pages, converter matrix, breadcrumb graph, `llms.txt`, and OG images all read from this registry.

## Files

| File             | Owns                                                         |
| ---------------- | ------------------------------------------------------------ |
| `entities.ts`    | File formats, standards, and techniques with Wikipedia/Wikidata `sameAs` |
| `categories.ts`  | Top-level categories + subcategories (hub-and-spoke IA)      |
| `tools.ts`       | Every tool: slug, intent, formats, entities, FAQs, HowTo, related |
| `workflows.ts`   | Multi-tool journeys with ordered steps                       |
| `index.ts`       | Barrel + `auditRegistry()` integrity checks (runs in dev)    |

## Rules

1. **Slugs are immutable.** Never rename a slug in place. Add a redirect in the router if the URL must change.
2. **No inline SEO strings in components.** Import from `@/seo/registry`; if something is missing, add it here.
3. **Entities own `sameAs`.** Every entity mentioned by a tool must be defined in `entities.ts` with at least a Wikipedia URI, so JSON-LD `about` / `mentions` can align with Google's Knowledge Graph.
4. **`indexable: false` = thin.** Tools without full FAQ/HowTo/answer copy ship with `indexable: false`; they render but `noindex` until finished.
5. **Verb-first copy.** Names, H1s, and titles start with the verb ("Compress PDF", not "PDF compression").
6. **No em-dashes.** Use pipes (`|`) or hyphens (`-`).
7. **Privacy line on every tool.** The `answer` field must state that processing runs in the browser.
8. **`updatedAt` bumps on any content change.** Feeds `<lastmod>` in the sitemap.

## Adding a tool

```ts
// src/seo/registry/tools.ts
t({
  id: "svg-to-png",
  slug: "svg-to-png",
  name: "SVG to PNG",
  h1: "Convert SVG to PNG online",
  answer: "...", // 40-60 words, ends with privacy line
  description: "...", // 150-160 chars, SERP-facing
  categoryId: "image",
  subcategoryId: "design-svg", // must exist in categories.ts
  intent: "convert",
  inputFormats: ["svg"],
  outputFormats: ["png"],
  entityIds: ["svg", "png"], // must exist in entities.ts
  primaryKeyword: "svg to png",
  secondaryKeywords: ["convert svg to png"],
  relatedIds: ["png-to-webp", "png-compressor"], // must exist in registry
  faqs: [{ q: "...", a: "..." }],
  howTo: [{ name: "...", text: "..." }],
  updatedAt: "2026-07-09",
  indexable: true,
});
```

## What this unlocks (subsequent waves)

- **S2 URL/IA**: `toolUrl()` gives the shipped canonical `/{tool-slug}` paths; nested paths remain compatibility redirects.
- **S3 Sitemap**: `scripts/generate-sitemap.ts` iterates the registry.
- **S4 Metadata**: `<Seo tool={tool} />` derives title/description/OG from the entry.
- **S5 Schema**: JSON-LD builders emit `SoftwareApplication`, `FAQPage`, `HowTo`, `BreadcrumbList` from the entry.
- **S6 Entities**: `entityIds` feeds `about` / `mentions` and inbound links from `/glossary/{entity}`.
- **S7 Programmatic**: NxN converter matrix generated from `inputFormats` + `outputFormats`.
- **S8 Link graph**: `relatedIds` + shared entity/category derive related-tool blocks and orphan detection.
- **S9 AI-search**: `answer` + `faqs` feed the answer-first content pattern and `FAQPage` schema.

## Integrity

`auditRegistry()` runs on module load in development and logs any problem (unknown category, missing entity, orphan related tool). Later waves will promote this to a CI-gated `scripts/audit-registry.ts`.
