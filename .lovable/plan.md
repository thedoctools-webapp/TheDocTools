# Tool Page Redesign + AI Search Optimization (380+ pages)

## Where things stand today

- `src/lib/toolCategories.ts` lists the full tool catalog (~380 entries: title, href, category).
- `src/seo/registry/tools.ts` holds rich content (answer, FAQs, how-to, benefits, personas) for **18** tools only.
- **165** pages render through `ToolPageLayout`, but only **7** pass a `toolId`, so the rich content block appears on 7 pages.
- The layout has breadcrumb, H1, subhead, tool body, and JSON-LD (SoftwareApplication + BreadcrumbList). Missing: trust pills, why-use checklist, answer-first block, benefits grid, personas, tech-behind-it, FAQ accordion + FAQPage schema, related tools, footer trust badges, last-updated date.
- The app is a client-rendered SPA: a raw fetch returns head tags only. AI crawlers see an empty page.
- `robots.txt` allows all crawlers via `User-agent: *`; `llms.txt` and sitemaps already exist and are registry-driven.

## The approach

One template, one data source, generated content, then batch rollout. No page is hand-built.

### Phase 0 (runs in parallel) — make pages readable without JavaScript

Add a build-time prerender step: after `vite build`, walk every public route from the registry and sitemap, render each in headless Chromium, and write real HTML to `dist/<route>/index.html`. Head tags, H1, answer block, steps, benefits, FAQ text and JSON-LD all land in the raw response; the interactive tool still hydrates on top.

Verification: fetch a built tool page with JavaScript off and confirm the H1 and FAQ text are in the source.

If prerendering proves unstable across 380 routes, fallback is a static fallback shell (H1 + answer + FAQ) injected per route at build time.

### Phase 1 — the twelve-section template

Rewrite `ToolPageLayout` + `ToolPageContent` into one shared layout with the fixed section order:

1. Breadcrumb, 2. Category eyebrow + H1 + subhead, 3. Trust pills (from per-tool flags), 4. Two-column hero (tool interface + why-use checklist + privacy callout), 5. Answer-first block, 6. Quick Start (4 steps), 7. Key Benefits (4 cards), 8. Perfect For (3 personas), 9. The Tech Behind It, 10. FAQ accordion, 11. Related Tools (3 cards), 12. Footer trust bar (SOC 2, GDPR, ISO 27001, WCAG 2.2) + last-updated date.

Sections with no data are skipped, so partially filled tools degrade cleanly. All colors, spacing, radii and fonts come from the existing Tailwind config and tokens — no new palette.

Schema per page: WebApplication/SoftwareApplication, FAQPage matching the visible accordion word for word, BreadcrumbList matching the visible trail; Organization once sitewide.

### Phase 2 — expand the registry to every tool

Extend the registry schema with the fields the template needs (trust flags, why-use checklist, benefits, personas, mechanism paragraph). Then generate one entry per catalog tool: derived from its real category, intent, input/output formats and mechanism, with a concrete number wherever the tool supports one (size ceiling, batch count, supported formats).

Guardrails, enforced by a script that fails the build:
- H1 under 60 chars and contains the primary keyword.
- Answer block 40-60 words, self-contained.
- No sentence, statistic or FAQ answer repeated across two tools; near-duplicate pairs (JPG↔PNG, Word↔PDF) written from opposite directions.
- Title under 60 chars, description under 155 chars.
- FAQ text identical between accordion and JSON-LD.

### Phase 3 — wire every page

Pass `toolId` on all 165 existing tool pages, and route the remaining catalog tools through the same layout, so registry content and schema render everywhere. Regenerate `sitemap.xml` and `llms.txt` from the registry.

### Phase 4 — batch rollout and QA

Batch 1 popular tools; 2 core PDF; 3 image; 4 office/edit/security; 5 calculators + generators; 6 dev/data/text/micro-utilities. After each batch: audit scripts pass, schema validates, prerendered HTML checked, sitemap resubmitted, Core Web Vitals sampled.

## Technical notes

- New/changed: `src/components/ToolPageLayout.tsx`, `src/components/tool/ToolPageContent.tsx` (split into section components), `src/seo/registry/tools.ts` (schema + entries), `scripts/generate-tool-registry.ts`, `scripts/audit-content.ts` (extend), `scripts/prerender.ts` + `postbuild` hook, `scripts/generate-sitemap.ts` and `generate-llms-txt.ts` reruns.
- Content lives in the registry as data, never inline in components.
- Reuses existing `SEOHead`, `AutoBreadcrumbs`, `seoSchemas.ts`, entity graph and link-graph audits.
- No backend changes; everything stays client-side per the privacy constraint.

## Still open from the previous cleanup

The backend cleanup list in `docs/engineering/backend-cleanup-inventory.md` is awaiting your go-ahead (remove unused services, drop unused tables via reviewed migrations, merge the admin pages into one console with redirects, delete dead files). That work is independent of this redesign and can run after Phase 1.

## Suggested first move

Phase 1 (template) plus Phase 0 (prerender) together, then Batch 1 content, so you can see one finished page and a JavaScript-free fetch of it before committing to all 380.
