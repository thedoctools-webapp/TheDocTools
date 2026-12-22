# DocTools SEO audit (read-only): crawl, indexing, on-page, linking, articles, redirects

Site: https://thedoctools.lovable.app | Source: /dev-server | Method: `curl` GET/HEAD only (about 331 requests, max ~4/s) plus static reading of source. Nothing in /dev-server or on the live site was modified. (`git status` shows one modified file, `supabase/functions/mcp/index.ts`; it was already modified before the audit started.) Working files: `/tmp/audit-seo/` (`crawl_sample.tsv`, `crawl/`, `var/`, `data.json`, `onpage.txt`, `links.txt`, scripts `dump.ts`, `analyze.py`, `links.py`, `fetch.sh`).

Server clock during the audit: `date: Tue, 22 Dec 2026` (response header). Sitemap `lastmod` values of 2026-12-22 therefore equal "today's build".

## 0. What could not be tested

- **Rendered (JavaScript) DOM.** No headless browser was run against the live site, because loading a page with JS fires usage tracking and other writes (`trackToolUsage`, `ToolPageLayout.tsx:43`), which would break the read-only rule. Everything said about titles/canonicals/JSON-LD "after JS" is derived from source, not observed.
- **Database content.** No access to `blog_posts`, `doc_pages`, `blog_categories`, `seo_metadata`, `seo_redirects`, `sitemap_overrides`, `feature_flags`. I did not query the backend API or the `sitemap` edge function either, since that would read those tables indirectly. So: article titles, dates, authors, body, word counts, links, images, CMS meta overrides, DB redirects and the state of the `cms.blog.readFromDb` flag are unknown.
- **Search Console / index coverage / rankings / Core Web Vitals.** No data available; none is reported.
- **Prerender coverage for all 355 tools.** 95 tool URLs were fetched (all prerendered). The other 260 were not fetched.
- **`www.` host.** TLS handshake fails, so no HTTP behaviour could be observed there.
- **Googlebot-specific responses.** Only one generic user agent was used.

---

## A. Crawl and indexing

### A1. robots.txt (200, text/plain, identical to `public/robots.txt`)
- `User-agent: *`: `Allow: /`, `/tools`, `/category/`, `/workflows`, `/convert/`.
- Disallow: `/dashboard`, `/admin`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/invite/`, `/credits`, `/notifications/`, `/pipelines`, `/profile`, `/internal/`, `/newsletter/confirm`, `/*?*utm_`, `/*?*ref=`, `/search?`.
- `AhrefsBot` and `SemrushBot`: `Crawl-delay: 10`.
- `Sitemap: https://thedoctools.lovable.app/sitemap.xml`.
- Notes: `/search?` is disallowed while the WebSite JSON-LD in every page advertises a `SearchAction` on `/search?q=` (`index.html:84-86`). Private areas not listed: `/settings/*`, `/my/*`, `/checkout`, `/billing`, `/oauth/*`, `/device`, `/s/*`, `/share/*`, `/u/*`, `/executions`, `/inbox`, `/agents`.

### A2. Sitemaps
`/sitemap.xml` is a sitemap index (200, application/xml) with 5 children, all 200 and byte-identical to the files in `public/`.

| Child | URLs | lastmod values |
|---|---|---|
| sitemap-marketing.xml | 27 | 2026-12-22 x27 |
| sitemap-categories.xml | 69 (7 `/category/x`, 19 `/category/x/y`, 43 `/tools/{legacy-category}`) | 2026-12-22 x69 |
| sitemap-tools.xml | 355 | 2026-12-22 x337, 2026-07-09 x14, 2026-12-10 x3, 2026-11-15 x1 |
| sitemap-converters.xml | 20 | 2026-12-22 x20 |
| sitemap-workflows.xml | 3 | 2026-07-09 x2, 2026-11-15 x1 |
| **Total** | **474** | |

- Duplicates: 0. URLs on another host: 0. `/sitemap_index.xml`, `/sitemap-index.xml`: 404.
- Generation: `scripts/generate-sitemap.ts`, run by `predev` and `prebuild` (`package.json`). `NOW = new Date()` (line 27) is used as `lastmod` for everything except the 18 SEO-registry tools and 3 workflows, so 453 of 474 URLs get the build date on every build. The 5 blog slugs are hard-coded (line 47), not read from the database.
- A second, unused generator exists: `supabase/functions/sitemap/index.ts`. It emits `/tools/{slug}`, `/docs/{slug}` and `/categories/{path}` (lines 31, 37, 44), none of which is a real page pattern (`/tools/{x}` is a category route, there is no `/docs/:slug` route, `/categories` redirects). It is not referenced by robots.txt. Not fetched.
- The dashboard "Sitemap manager" writes `sitemap_overrides` (`src/pages/dash/seo/Sitemap.tsx:17,32`) but the generator never reads that table, so exclusions made there have no effect.

### A3. Sitemap vs tool catalogue
Catalogue sources: `src/tools/registry.ts` (355 configs, 355 routes), `src/lib/toolCategories.ts` (355 unique hrefs in 43 legacy categories), `src/seo/registry/tools.ts` (18 "SEO registry" tools, all also in the other two).
- Tools in catalogue: **355** (matches expected). Tool URLs in sitemap: **355**.
- Tools missing from the sitemap: **none**. Sitemap tool URLs matching no route: **none**. Retired/redirected tool slugs in the sitemap: **none**.

### A4. llms.txt / llms-full.txt / ai.txt
- `/llms.txt` 200 (4,663 bytes, same as `public/llms.txt`), `/llms-full.txt` 200 (16,021 bytes), `/ai.txt` 200.
- llms.txt has 32 links; **18 of them use the nested alias `/tools/{category}/{tool}`** (for example `/tools/pdf/compress-pdf`), which is a client-side redirect to `/compress-pdf` and returns the homepage shell with canonical `/` (see E).
- It says "380+ browser-based tools"; the catalogue has 355, and `seoConfig.ts:248` says "350+".

### A5. Status, content type and cache for sampled sitemap URLs
213 sitemap URLs fetched: all 119 non-tool URLs and 94 tool URLs (every fifth tool, the 18 registry tools and 10 picked ones). Full per-URL table: `/tmp/audit-seo/crawl_sample.tsv`.
- Status: **200 for 213/213**, no redirects (final URL = requested URL).
- Content-Type: `text/html; charset=utf-8` for all.
- Cache: `cache-control: no-cache, must-revalidate, max-age=0` for all HTML; no `etag`, `last-modified`, `x-robots-tag` or `cf-cache-status` on HTML. robots.txt and sitemaps carry an `etag`.
- `public/_headers` is **not applied** by the host: live HSTS is `max-age=31536000; includeSubDomains` while `_headers:6` asks for `63072000 ... preload`; `X-Frame-Options`, the CSP header and COOP from `_headers` are absent from responses. The same would apply to a `_redirects` file.

### A6. What a crawler receives without JavaScript
Two different outcomes, depending on page type.

**Tool pages (94/94 sampled, plus 1 more): prerendered, good.** `scripts/prerender-tools.ts` (postbuild) writes `dist/{slug}/index.html`, and the host serves it.

| URL | title | canonical | H1 | body words | JSON-LD types |
|---|---|---|---|---|---|
| /compress-pdf | Compress PDF Online Free \| No Signup \| DocTools | self | Compress PDF online | 530 | Organization, WebSite, SoftwareApplication+WebApplication, BreadcrumbList, FAQPage |
| /merge-pdf | Merge PDF Online Free \| No Signup \| DocTools | self | Merge PDF files online | 450 | same |
| /pdf-to-word | PDF to Word Online Free \| No Signup \| DocTools | self | Convert PDF to Word online | 580 | same |
| /pdf-to-jpg | PDF to JPG Online Free \| No Signup \| DocTools | self | Convert PDF to JPG online | 463 | same |
| /image-compressor | Image Compressor Online Free \| No Signup \| DocTools | self | Compress images online | 595 | same |
| /json-formatter | JSON Formatter Online Free \| No Signup \| DocTools | self | Free JSON Formatter online | 656 | same |
| /word-counter | Word Counter Online Free \| No Signup \| DocTools | self | Free Word Counter online | 635 | same |
| /qr-code-generator | QR Code Generator Online Free \| No Signup \| DocTools | self | Free QR Code Generator online | 702 | same |
| /sign-pdf | Sign PDF Online Free \| No Signup \| DocTools | self | Free Sign PDF online | 601 | same |
| /emoji-picker | Emoji Picker Online Free \| No Signup \| DocTools | self | Free Emoji Picker online | 638 | same |

Across the 94: unique title, description and self canonical on every page; exactly one `<title>`, description, canonical and H1; `og:title/description/url/type` are page-specific; no robots meta; body 390 to 920 words (median 628); exactly 3 internal links each (the "Related tools" list). Defects in the prerendered head:
- `twitter:title` and `twitter:description` are still the homepage values on 94/94 (the script strips only `og:*`, `prerender-tools.ts:113-117`), and `twitter:card` appears twice.
- `og:image` is the same generic image on every page.

**Everything else (119/119 non-tool sitemap URLs): the homepage shell.** Homepage, `/tools`, `/blog`, all 5 `/blog/*`, all 69 category URLs, all 20 `/convert/*`, all 3 `/workflows/*`, and every marketing page return the same 15,834-byte document (the only difference between responses is a per-request token in the hosting script tag):
- `<title>DocTools | Free Online PDF, Image &amp; Developer Tools</title>`
- description: "Free online tools for everyday PDF, image, document, data and developer tasks..."
- **`<link rel="canonical" href="https://thedoctools.lovable.app/" />`** on every one of them
- `og:url` = homepage, `og:title` = homepage title
- JSON-LD: Organization + WebSite(SearchAction) only
- `<div id="root"></div>`: **no H1, no text, no links**

Examples: `/category/pdf`, `/blog/reduce-pdf-file-size`, `/convert/jpg-to-pdf`, `/workflows/prepare-pdf-for-email`, `/tools/organize-pdf`, `/about`: all as above. The homepage itself has no body content or links in raw HTML.

### A7. Unknown URLs
| URL | Status | What is returned |
|---|---|---|
| /this-page-does-not-exist-xyz | **200** | homepage shell, canonical `/` |
| /this/page/does-not-exist | 200 | same |
| /blog/this-post-does-not-exist-xyz | 200 | same |
| /convert/foo-to-bar, /category/nope, /tools/nope, /workflows/nope | 200 | same |
| /nope.html, /assets/nope.js, /merge-pdf.html | 404 | text/plain, 9 bytes |

Extension-less unknown paths are **soft 404s**: status 200, indexable homepage shell that canonicalises to `/`. Only after JS does `NotFound.tsx:53` add `noindex,follow`. Unknown category/workflow/converter slugs are client-redirected instead (see E).

### A8. Host, protocol, slash and case variants
| Variant | Result |
|---|---|
| `http://thedoctools.lovable.app/` and `/merge-pdf` | 301 to the https URL (good) |
| `https://www.thedoctools.lovable.app/` | TLS handshake failure (host not served) |
| `/merge-pdf/` | 200, prerendered page, canonical `/merge-pdf` (no redirect; handled by canonical) |
| `/merge-pdf/index.html` | 200, same page, canonical `/merge-pdf` |
| `/merge-pdf?utm_source=x` | 200, canonical `/merge-pdf`; also blocked by robots `/*?*utm_` |
| `/Merge-PDF`, `/MERGE-PDF` | 200, **homepage shell**, canonical `/`. After JS the router matches case-insensitively and the page canonicalises to the URL as typed (`ToolPageLayout.tsx:39`, `SeoOverrides.tsx:117`; neither lowercases), so an uppercase duplicate is possible. |
| `/category/pdf/`, `/Category/PDF`, `/blog/`, `/tools/`, `/index.html`, `//merge-pdf` | 200, homepage shell, canonical `/` |

---

## B. On-page SEO from source

### B1. How metadata is produced
There are **two independent systems that disagree** for tool pages:
1. **Prerender (what crawlers get first):** `scripts/prerender-tools.ts:36-82` uses `getToolContent()` (`src/seo/toolContent.ts:580-625`): title `"{Tool} Online Free | No Signup | DocTools"` (line 618), description from a template (619-624), H1 `"Free {Tool} online"` (605).
2. **Client (after JS):** `ToolPageLayout.tsx:37,92` uses `getToolPageSEO()` (`src/lib/seoConfig.ts:267-275`): a hand-written entry from `seoConfig` (211 of 355 tools) or `"{Tool} | DocTools"`; H1 is the plain tool name (`ToolPageLayout.tsx:116`).

Result: for **all 355 tools the prerendered title and description differ from the client ones** (95/95 confirmed on fetched pages against computed client values). Example `/compress-pdf`: raw HTML title "Compress PDF Online Free | No Signup | DocTools", H1 "Compress PDF online"; client title "Compress PDF – Reduce PDF File Size Online", H1 "Compress PDF".

Other pieces:
- `src/components/SEOHead.tsx:45-122`: react-helmet title, description, canonical, hreflang (x-default and en, both self), og, twitter, JSON-LD; auto-adds SoftwareApplication and BreadcrumbList for tool paths (55-89).
- `src/components/SeoOverrides.tsx:97-143`: after every head change, forces canonical to `origin + pathname` (117-121), de-duplicates title/meta/canonical, and applies optional rows from the `seo_metadata` table (59-77; content unknown).
- `index.html:6-7,41,55-98`: static shell tags, including canonical `/` (line 41), which is what 119 non-tool URLs serve.
- Hubs: `CategoryHub.tsx:63`, `SubcategoryHub.tsx`, `WorkflowHub.tsx:64`, `ConvertPair.tsx:63`, `ToolCategoryPage.tsx:24`, `AllTools.tsx:388`, `Blog.tsx:39`, `BlogPost.tsx:98`: all pass a self canonical to `SEOHead`, client-side only.
- Unused: `src/components/seo/RegistrySeo.tsx` (ToolSeo, CategorySeo...), `src/seo/og.ts` (its default `/og-default.png` returns 404 live, but is never emitted), `src/lib/seoSchemas.ts` builders.

### B2. Tool metadata statistics (all 355 tools, computed from source)
| Check | Prerendered (raw HTML) | Client (after JS) |
|---|---|---|
| Duplicate titles | 0 | 0 |
| Duplicate descriptions | 0 | 0 |
| Titles > 60 chars | 0 (7 are cut with "…") | 2 |
| Descriptions < 70 chars | 3 | **96** |
| Descriptions > 160 chars | 0 | 0 |
| Missing descriptions | 0 | 0 |
| Title carries the brand | 348 | 144 |
| Title uses an en dash | 0 | 82 |

- Client titles over 60: `/unix-time-converter` (64) "Unix Time Converter | Current Unix Time and Timestamp Conversion"; `/password-generator` (62).
- Prerendered descriptions under 70: `/jpg-to-png` (64), `/png-to-jpg` (68), `/webp-to-png` (69).
- Prerendered titles truncated with "…": `/pdf-to-pdfa`, `/remove-background-pdf`, `/digital-signature-validator`, `/date-difference-calculator`, `/image-transparency-checker`, `/password-strength-analyzer`, `/color-accessibility-checker`.
- Prerendered H1 reads "Free {Name} online" for 337 tools, which is awkward for verb names ("Free Sign PDF online").
- Client values assume each page passes its config name and description (true for the shared `ToolShell`; a few custom pages were not checked one by one). Full lists: `/tmp/audit-seo/onpage.txt`.
- Hubs: 7 category titles 32-44 chars, descriptions 76-132; 19 subcategory titles unique, none over 60; 3 workflow titles 37-45 chars. Converter titles follow "{X} to {Y} Converter | Free, Private, In-Browser | DocTools" (`ConvertPair.tsx:22`), which is 59 to 61 characters for typical pairs, so at or just over the limit.
- Stale entries: `seoConfig.ts:127,178,181` describe three retired tools (`/screenshot-to-image`, `/random-name-generator`, `/random-date-generator`); `seoConfig.ts:244` describes `/pricing`, which currently redirects.

### B3. Canonicals
- Built as `SITE_ORIGIN + pathname` (prerender `prerender-tools.ts:38`; client `ToolPageLayout.tsx:39`, enforced by `SeoOverrides.tsx:117`). Trailing slash is stripped; case and query are not normalised by the client code (query is dropped because only `pathname` is used).
- **Look-alike tools canonicalise to themselves.** Separate URLs that import another tool's engine all self-canonicalise, for example: `text-to-slug` and `slugify-text`; `unix-time-converter` and `timestamp-converter`; `remove-pdf-restrictions` and `unlock-pdf`; `random-password-list` and `password-generator`; `png-to-pdf`, `scan-to-pdf` and `jpg-to-pdf`; `remove-watermark-pdf`, `remove-background-pdf`, `replace-text-pdf` and `redact-pdf`; `annotate-pdf`, `pdf-markup-tool`; `file-integrity-checker`, `checksum-validator`; `jwt-expiry-checker`, `jwt-decoder`; `color-palette-generator`, `color-harmony-generator`; `keyword-density-analyzer`, `keyword-extractor`; `secure-pdf-sharing`, `protect-pdf`. Live check: 94/94 sampled tools have canonical = own URL.
- `/convert/{pair}` pages self-canonicalise too (`ConvertPair.tsx:21`), although 13 of them share a slug with a tool page.

### B4. JSON-LD
Types emitted, with source:
| Type | Where |
|---|---|
| Organization | `index.html:70` (static, every page); `src/seo/jsonld.ts:22` (unused; logo `/favicon.png` is 404 live) |
| WebSite + SearchAction | `index.html:80-88` |
| SoftwareApplication + WebApplication, Offer | `scripts/prerender-tools.ts:42-49`; `ToolPageLayout.tsx:56-65`; `UtilityToolLayout.tsx:28`; `SEOHead.tsx:63`; homepage `Index.tsx:59` |
| BreadcrumbList | `prerender-tools.ts:52`; `ToolPageLayout.tsx:67`; `SEOHead.tsx:75`; `AutoBreadcrumbs.tsx:101` (off by default); hubs `CategoryHub.tsx:40`, `SubcategoryHub.tsx:37`, `WorkflowHub.tsx:52`, `ConvertPair.tsx:38`, `AllTools.tsx:242`, `ToolCategoryPage.tsx:39` |
| FAQPage | `prerender-tools.ts:60`; `ToolPageLayout.tsx:77`; `Index.tsx:67`; `ConvertPair.tsx:47`; `Pricing.tsx:88`; `marketing/sections/FAQ.tsx:40` |
| HowTo | `WorkflowHub.tsx:39`, `WorkflowsIndex.tsx:28`; builders `jsonld.ts:76`, `seoSchemas.ts:57` |
| CollectionPage, ItemList | `CategoryHub.tsx:32,48`, `SubcategoryHub.tsx:31,45`, `AllTools.tsx:235,249`, `ToolCategoryPage.tsx:32,47` |
| WebPage | `ConvertPair.tsx:33` |
| Blog | `Blog.tsx:30` |
| Article | `BlogPost.tsx:89` (author and publisher = Organization "DocTools"; no image, no logo) |
| DefinedTermSet, DefinedTerm | `pages/hubs/GlossaryHub.tsx:22,25` (page has no route) |

Live validation (raw HTML, 297 HTML responses): **all JSON-LD blocks parse; 0 syntax errors.** Non-tool pages carry only Organization and WebSite. Tool pages carry a third block with SoftwareApplication+WebApplication, BreadcrumbList (Home > Tools > tool) and FAQPage (3 to 8 questions).

Ratings and other claims:
- **No `aggregateRating`, `review` or rating values in any live page.** The only code is an optional, never-called builder (`src/lib/seoSchemas.ts:41-49`). `ToolRatings`/`ToolRatingBadge` components emit no JSON-LD.
- `Offer price "0"` and `isAccessibleForFree` are consistent with the product.
- Visible footer badges read "SOC 2 Ready", "GDPR Compliant", "ISO 27001 In progress", "WCAG 2.2 AA target" (`src/components/footer/TrustStrip.tsx:5-8`). Not structured data, but they are compliance claims worth substantiating.
- Organization `logo` is `/favicon.ico` (`index.html:74`), `sameAs` is empty.

Likely problems after JS (from source, not observed):
- The prerendered JSON-LD script stays in `<head>` and Helmet adds a second graph, so a rendered tool page probably has **two SoftwareApplication, two BreadcrumbList and two FAQPage blocks**, with different FAQ sets and different breadcrumb names ("Tools" vs "All Tools"). `SeoOverrides` de-duplicates meta tags but not JSON-LD.
- Breadcrumb inconsistency: JSON-LD says Home > All Tools > tool (`ToolPageLayout.tsx:68-72`), the visible trail is Home > {legacy category, linking to /tools} > tool (`AutoBreadcrumbs.tsx:56-63`), and `SEOHead.tsx:75-86` holds a 4-level version that is suppressed.

### B5. Image alt text and breadcrumbs
- 28 `<img>` tags in `src/**/*.tsx`; all have an `alt` attribute. 9 are intentionally empty (decorative thumbnails/logos, e.g. `AllTools.tsx:311`, `Marketplace.tsx:35`). Blog covers use `alt={post.title}` (`Blog.tsx:102`). `BlogPost.tsx` renders no cover image and its markdown renderer does not support images at all (lines 22-70).
- Tool pages use inline SVG icons, not images. The header icon in `ToolPageLayout.tsx:113` lacks `aria-hidden` (the one in `UtilityToolLayout.tsx:62` has it).
- Visible breadcrumbs: `AutoBreadcrumbs` (`ToolPageLayout.tsx:97`), real `<a>` links, last crumb `aria-current="page"`. The category crumb links to `/tools`, not to a category page. `UtilityToolLayout` has no visible breadcrumb. The "Back to all tools" link goes to `/` (`ToolPageLayout.tsx:100-105`).

---

## C. Internal linking and architecture

### C1. How pages link (source)
All navigation uses react-router `<Link>`, which renders real `<a href>`. No tool link relies on a click handler. But because only tool pages are prerendered, **in raw HTML the only crawlable internal links on the whole site are the 3 related-tool links on each tool page.**

| From | To | How |
|---|---|---|
| Homepage | tools | `ToolGrid` > `ToolCard.tsx:39` `<Link>`; only the first 32 are in the DOM, more via a "Load more" button (`ToolGrid.tsx:12,218`); category filters are buttons; featured blocks link to `/?category=x#tools` (`FeaturedCategorySections.tsx:54`) |
| /tools (AllTools) | tools | `<Link>` cards (`AllTools.tsx:303`); one view lists every category with its tools (`AllTools.tsx:546`), the other paginates 48 per page with `?page=` driven by **buttons**, not links (`AllTools.tsx:54,526,537`) |
| Header / mega menu / mobile nav / footer | `/tools?cat=pdf` etc. (`Footer.tsx:18-20`, `MegaMenu.tsx:339`, `MobileNavSheet.tsx:155`), marketing pages | `<Link>` |
| Tool page | 3 related tools (`ToolPageSections.tsx:137`), "next" tools (`ToolPageShell.tsx:92`), `config.related` chips (`ToolShell.tsx:360`), breadcrumb to `/` and `/tools` | `<Link>` |
| Category hub | subcategories and tools (`CategoryHub.tsx:86`) | `<Link>` |
| Blog index | posts (`Blog.tsx:97`); categories are buttons | `<Link>` |
| Blog post | `/blog` plus links inside the article body (`BlogPost.tsx:31-33,103`) | `<Link>` / `<a target=_blank rel="noopener noreferrer">` |

Dead link components (defined, never rendered): `FooterToolsMenu.tsx` (would list every tool in the footer), `seo/ContextualLinks.tsx`, `seo/NextInWorkflow.tsx`, `seo/RegistryBreadcrumbs.tsx`, `tool/ToolPageContent.tsx` (rendered only when a `toolId` prop is passed, which never happens).

### C2. Orphan candidates
**Whole sections that are in the sitemap but that nothing outside the section links to:**
- `/category/*` (26 URLs): linked only from each other (`CategoryHub.tsx:86`, `SubcategoryHub.tsx:66`). No header, footer, homepage, `/tools` or tool page links to them.
- `/tools/{legacy-category}` (43 URLs): referenced only inside suppressed JSON-LD (`SEOHead.tsx:83`); no visible link.
- `/workflows` and `/workflows/*` (4 URLs): linked only from each other.
- `/convert/*` (20 URLs): linked only from other converter pages (`ConvertPair.tsx:154`).

**Single routes with no inbound link in source:** `/careers`, `/security`, `/dpa`, `/embed`, `/developers/api` (these five are in the sitemap), `/contact-sales`, `/community/leaderboard`, `/assistant`, `/referral`, `/webhooks`, `/developers/login-plugins`, `/developers/chrome-extension`, `/developers/embed`, `/enterprise/on-premise`, `/bugs`, `/feature-requests`, `/newsletter`, `/system-status`, `/privacy/verify`, `/internal/design`. `/help` is linked from the footer and the 404 page.

**Tools with no inbound related-tool link (18):** `/area-converter`, `/bmp-to-png`, `/color-blindness-simulator`, `/currency-converter`, `/data-storage-converter`, `/emoji-picker`, `/favicon-preview`, `/font-pairing-visualizer`, `/gif-to-jpg`, `/graphql-formatter`, `/js-dependency-analyzer`, `/log-file-formatter`, `/nth-child-visualizer`, `/palindrome-checker`, `/pdf-page-shuffle`, `/profit-margin-calculator`, `/scientific-calculator`, `/uuid-validator`. In raw HTML these are reachable only through the sitemap. (Most linked: `/jpg-to-pdf` 55, `/merge-pdf` 49.)

**Duplicate route definitions** (first wins, second is unreachable): `/search` (`App.tsx:363` and `654`), `/status` (`379` and `467`), `/invite/:token` (`530` and `618`), `/admin/marketplace` (`604` and `636`).

### C3. Broken internal link patterns (source)
- `/docs/{section}/{page}` (`Docs.tsx:126`): there is no `/docs/*` route, so every docs article link lands on the 404 page.
- `/tools/{tool.slug}` (`ToolDiscoveryGrid.tsx:78`, used on `/discover`; `PublicProfile.tsx:179`): this matches the category route, finds no category and redirects to `/tools`.
- `/auth?redirect=...` (`InviteAccept.tsx:85`): no `/auth` route.
- `/files/{id}` (`AdminShareAnalytics.tsx:176`): no route (admin only).

### C4. Keyword cannibalisation candidates
Structural:
1. **`/convert/{pair}` vs the tool page, 13 identical slugs:** jpg-to-pdf, png-to-pdf, word-to-pdf, excel-to-pdf, ppt-to-pdf, html-to-pdf, pdf-to-word, pdf-to-jpg, pdf-to-png, pdf-to-excel, pdf-to-ppt, pdf-to-pdfa, email-to-pdf. Seven alias pages target the same intent again: jpeg-to-pdf, webp-to-pdf, heic-to-pdf (all to `/jpg-to-pdf`), docx-to-pdf, xlsx-to-pdf, pptx-to-pdf, pdf-to-docx.
2. **Three category systems:** `/category/{x}/{y}` vs `/tools/{legacy-category}` vs `/tools?cat=`. Examples: `/category/pdf/organize` vs `/tools/organize-pdf`; `/category/pdf/secure` vs `/tools/pdf-security`; `/category/image/convert` vs `/tools/image-conversion`; `/category/document/word` vs `/tools/word-tools`.
3. **Legacy category slug equals a tool slug:** `/tools/optimize-pdf` vs `/optimize-pdf`; `/tools/edit-pdf` vs `/edit-pdf`.

Tool vs tool (near-duplicate intent):
- compress-pdf / optimize-pdf / compress-images-pdf / reduce-pdf-resolution / bulk-pdf-compression (all described as rebuilding pages as compressed images, `seoConfig.ts:16,33-35,81`)
- image-compressor / jpg-compressor / png-compressor / webp-compressor
- image-converter vs png-to-jpg, jpg-to-png, webp-to-jpg, webp-to-png, jpg-to-webp, png-to-webp, heic-to-jpg, heic-to-png, gif-to-jpg, bmp-to-png
- pdf-to-jpg / pdf-to-png / batch-pdf-converter / pdf-thumbnail-generator (and extract-images-pdf)
- jpg-to-pdf / png-to-pdf / scan-to-pdf / add-image-to-pdf
- text-to-slug / slugify-text
- timestamp-converter / unix-time-converter
- unlock-pdf / remove-pdf-restrictions; protect-pdf / secure-pdf-sharing / add-pdf-permissions
- password-generator / random-password-list / random-string-generator / secure-token-generator / salt-generator
- md5, sha1, sha256, sha512 generators / checksum-validator / file-integrity-checker
- line-sorter / text-sorter; text-reverser / reverse-words; case-converter / title-case-converter
- word-counter / character-counter / sentence-counter / text-statistics
- keyword-extractor / keyword-density-analyzer / word-frequency-analyzer
- redact-pdf / remove-watermark-pdf / remove-background-pdf / replace-text-pdf
- annotate-pdf / pdf-markup-tool / highlight-pdf / underline-pdf-text / strikethrough-pdf-text / draw-on-pdf / edit-pdf
- clean-pdf / remove-hidden-data / remove-unused-objects
- remove-pages / extract-pages / organize-pages / split-pdf / split-pdf-by-size
- color-palette-generator / color-harmony-generator / image-color-palette / tint-shade-generator; color-accessibility-checker / wcag-color-pair
- gradient-generator / css-gradient-animator; css-shadow-generator / shadow-layer-generator; css-animation-generator / css-keyframe-timeline
- unit-converter vs length, weight, area, speed, temperature, time, data-storage converters
- loan-calculator / emi-calculator / mortgage-calculator
- markdown-to-html / markdown-preview; json-formatter / json-validator; json-to-csv / json-to-table / json-to-excel
- url-parser / query-string-parser; jwt-decoder / jwt-expiry-checker

These are candidates from names and shared engines only; no ranking data was available to confirm actual cannibalisation.

---

## D. Articles

### D1. Where articles live
- **Blog: database only.** `Blog.tsx` lists posts through `useBlogPosts` (`src/hooks/useBlog.ts`), gated by the feature flag `cms.blog.readFromDb` (default false when the flag is missing, `useFeatureFlags.ts:55`); when off or empty it shows "Articles are on the way" (`Blog.tsx:77-87`). `BlogPost.tsx:74-85` loads one post from `blog_posts` where `status = 'published'`.
- **No article source files exist in the repository.** No markdown, TS data or seed migration contains blog posts; the 5 slugs appear only in `scripts/generate-sitemap.ts:47`.
- **Docs: database only** (`useDocs.ts:36`, table `doc_pages`), rendered on the single `/docs` route. Article links point to `/docs/{section}/{page}`, which has no route.
- `docs/content/*` (style guide, category guides, reports) are internal repository documents and are not served. `public/docs/content/reports/` is empty.
- Changelog: static seed in `src/pages/marketing/Changelog.tsx:9` with DB fallback.

### D2. Inventory (everything discoverable)
| # | URL | In sitemap | Sitemap lastmod | Live raw HTML | Title, dates, category, author, meta, word count, links, image |
|---|---|---|---|---|---|
| 1 | /blog/reduce-pdf-file-size | yes | 2026-12-22 (build date) | 200, homepage shell, canonical `/`, 0 words | unknown (database) |
| 2 | /blog/merge-pdf-files-guide | yes | 2026-12-22 | same | unknown |
| 3 | /blog/pdf-to-word-guide | yes | 2026-12-22 | same | unknown |
| 4 | /blog/ocr-explained | yes | 2026-12-22 | same | unknown |
| 5 | /blog/compress-images-for-web | yes | 2026-12-22 | same | unknown |
| - | /blog (index) | yes | 2026-12-22 | same | client title "Blog \| DocTools" (`seoConfig.ts:247`) |
| - | /docs (index) | yes | 2026-12-22 | same | client title "Documentation \| DocTools" (`seoConfig.ts:251`) |
| - | /docs/{section}/{page} | no | - | no route | unknown |

What source tells us about every article regardless of content:
- Meta title = `seo_title` or `title`, **without brand suffix**; meta description = `seo_description` or `excerpt`, else the generic "Guides for DocTools." (`BlogPost.tsx:98`).
- Author is never a person: JSON-LD author is the Organization "DocTools" (`BlogPost.tsx:92`), and no byline is rendered.
- Article JSON-LD has no `image` and no publisher logo (`BlogPost.tsx:88-94`).
- No featured image on the article page; images inside the body cannot render (the markdown renderer has no image syntax).
- A missing or unpublished slug renders "Article not found" with status 200, the title "Blog | DocTools" and **no noindex** (`BlogPost.tsx:98,107-112`).

### D3. Flags
- Thin (<300 words), duplicate titles, missing metadata, broken links inside bodies, missing alt text: **cannot be assessed** (database). In raw HTML every article URL is 0 words and duplicates the homepage title and canonical.
- Whether the 5 sitemap slugs exist as published posts is unverified. If they do not, the sitemap lists 5 soft-404 URLs. Published posts with other slugs would be missing from the sitemap, because the list is hard-coded.
- Whether `/blog` shows any post depends on the `cms.blog.readFromDb` flag, which is unverified.

---

## E. Redirects

### E1. Inventory
There is **no HTTP redirect in source**: no `public/_redirects`, no hosting config. All redirects below are client-side. On the live site every source URL returns **200 with the homepage shell and `canonical: /`**; the move happens only after JavaScript runs.

| # | Source | Destination | Defined in | Live status |
|---|---|---|---|---|
| 1 | /all-tools | /tools | `src/seo/redirects.ts:21` via `RedirectGate.tsx:17-20` | 200 shell |
| 2 | /categories | /tools | `redirects.ts:22` | 200 shell |
| 3 | /workflow | /workflows | `redirects.ts:23` | 200 shell |
| 4 | /help-center | /help | `redirects.ts:24` | 200 shell |
| 5-31 | 27 retired tools: /screenshot-to-image, /random-name-generator, /random-date-generator, /image-to-ascii, /image-mosaic, /image-tiler, /image-reflection, /image-noise, /image-perspective, /text-mirror, /random-case, /html-entity-lookup, /pdf-page-zoom, /pdf-reading-mode, /css-tooltip-generator, /css-triangle-generator, /regex-cheatsheet, /ascii-table-generator, /anagram-generator, /stop-words-highlighter, /random-text-generator, /lipogram-checker, /acronym-generator, /pig-latin-translator, /text-to-ascii-art, /tongue-twister-analyzer, /text-tone-analyzer | /tools | `App.tsx:393-430` `<Navigate replace>` | 200 shell (27/27 fetched) |
| 32 | /tools/{category}/{tool} | /{tool} | `App.tsx:367`, `CanonicalToolRedirect.tsx:18,20` | 200 shell (`/tools/pdf/compress-pdf`, `/tools/organize-pdf/merge-pdf`) |
| 33 | /tools/{unknown category} | /tools | `ToolCategoryPage.tsx:22` | 200 shell |
| 34 | /category/{unknown}, /category/x/{unknown} | /tools | `CategoryHub.tsx:22`, `SubcategoryHub.tsx:18` | 200 shell |
| 35 | /workflows/{unknown} | /workflows | `WorkflowHub.tsx:19` | 200 shell |
| 36 | /convert/{unknown} | /404 (no such route, falls to NotFound) | `ConvertPair.tsx:19` | 200 shell |
| 37 | /pricing, /pricing/enterprise, /credits, /checkout, /billing, /settings/portal, /my/workspace-billing, /dashboard/plans | /tools | `PaidPlansOnly.tsx:7`, `paidPlans.ts:4,7` (`PAID_PLANS_VISIBLE = false`) | 200 shell (`/pricing`) |
| 38 | /s/{code} | decoded internal path, else / | `ShortLink.tsx:34-35` | not fetched |
| 39 | protected and admin routes | /login, /dashboard or / | `ProtectedRoute.tsx:13`, `AdminRoute.tsx:18,50`, `RequirePermission.tsx:45-46`, `DashLayout.tsx:13` | 200 shell (`/dashboard`, `/admin`) |
| 40 | http://host/* | https://host/* | hosting | **301** (the only real HTTP redirect) |

Also: the dashboard page `src/pages/dash/seo/Redirects.tsx:28-59` stores redirects in a `seo_redirects` table, but **no code reads that table**, so redirects created there never take effect.

### E2. Chains, loops, bad destinations, conflicts
- **Chains:** `/tools/{category}/{retired-tool}` goes to `/{retired-tool}` and then to `/tools` (2 client hops). `/tools/{category}/{anything}` is not validated: an unknown tool goes to `/{anything}` and then to the 404 page.
- **Loops:** none found.
- **Destinations matching no route:** `/404` (#36, intended to hit the catch-all). All other destinations (`/tools`, `/workflows`, `/help`, flat tool URLs) are valid routes.
- **Old URLs still in the sitemap:** none.
- **Old URLs still linked:** llms.txt links 18 tools through alias #32. `/pricing` links exist in `Footer.tsx:27`, `Header.tsx:28`, `MegaMenu.tsx:396`, `MobileNavSheet.tsx:28` but are hidden behind the same flag.
- **Canonical conflict:** `redirects.ts:5-6` says the old URL emits a canonical pointing at the target. In practice the raw HTML of every old URL canonicalises to the **homepage**, not the target (`index.html:41`), and returns 200. To a crawler that does not run JS, 27 retired tool URLs are indexable copies of the homepage.
- **Stale metadata for retired URLs:** `seoConfig.ts:127,178,181`.

---

## F. Prioritised issues

### P0

**P0-1. 119 of 474 sitemap URLs serve the homepage shell with `canonical` = homepage**
- Evidence: all 119 non-tool sitemap URLs return an identical 15,834-byte document containing `<link rel="canonical" href="https://thedoctools.lovable.app/" />`, the homepage title and an empty `<div id="root"></div>` (e.g. `/category/pdf`, `/convert/jpg-to-pdf`, `/blog/reduce-pdf-file-size`, `/about`). Source: `index.html:41`; prerender covers tools only (`scripts/prerender-tools.ts:106`).
- Impact: category hubs, converter pages, workflows, blog and marketing pages tell crawlers they are duplicates of the homepage, with no content, until JS runs. Non-rendering crawlers (most AI crawlers, social previews) never see them; Google may honour the homepage canonical it sees first.
- Recommendation: extend the prerender step to every indexable route (hubs, converters, workflows, marketing, blog), or at minimum remove the static canonical and `og:url` from `index.html` so that non-prerendered pages do not declare the homepage as canonical. Prerender the homepage too.
- Verify: `curl -s https://thedoctools.lovable.app/category/pdf | grep -E '<title>|rel="canonical"|<h1'` shows a page-specific title, a self canonical and an H1.

**P0-2. Unknown URLs and all redirect sources return 200 (soft 404, no real redirects)**
- Evidence: `/this-page-does-not-exist-xyz`, `/blog/this-post-does-not-exist-xyz`, `/convert/foo-to-bar` and all 31 legacy/retired paths return `200 text/html` with the homepage shell. `/Merge-PDF` also returns the shell. `BlogPost.tsx:98,107-112` sets no noindex for a missing article.
- Impact: unlimited indexable duplicate URLs; retired tools never drop out of the index and pass no signal to their replacement; crawl budget is wasted.
- Recommendation: the current host serves the shell for any path, so first confirm whether it supports real 404/301 rules (the `_headers` file is ignored, see A5). If it does not, a static page cannot signal 404 before JavaScript runs, so the mitigations are: remove the static homepage canonical (P0-1), add `noindex` to "Article not found", lowercase the canonical, and consider a host or edge layer that can return 301 and 404.
- Verify: `curl -s -o /dev/null -w '%{http_code}' https://thedoctools.lovable.app/this-page-does-not-exist-xyz` returns 404, and `/image-mosaic` returns 301.

### P1

**P1-1. Tool pages have two conflicting sets of title, description, H1 and JSON-LD**
- Evidence: prerender uses `toolContent.ts:605,618-624`; client uses `seoConfig.ts:267-275` and `ToolPageLayout.tsx:116`. Differs for 355/355 tools (95/95 fetched pages confirmed against computed client values). Likely duplicate FAQPage/SoftwareApplication/BreadcrumbList blocks after hydration (B4).
- Impact: Google can index either version; the title in results may change between crawls; duplicate FAQPage markup can be flagged as invalid.
- Recommendation: use one source for both paths (have the prerender script call `getToolPageSEO`, or have the client use `getToolContent().metaTitle`), and remove the prerendered JSON-LD on mount or stop Helmet from emitting a second graph.
- Verify: compare `curl` title with the title in a rendered-DOM test (URL Inspection "view crawled page", or Rich Results Test) for `/compress-pdf`; Rich Results Test shows one FAQPage.

**P1-2. Hub sections are orphaned**
- Evidence: `/category/*`, `/tools/{legacy-category}`, `/workflows/*`, `/convert/*` (93 sitemap URLs) receive links only from inside their own section (C2). Link components that would connect them are never rendered (`ContextualLinks.tsx`, `NextInWorkflow.tsx`, `ToolPageContent.tsx`, `FooterToolsMenu.tsx`).
- Impact: no internal link equity or discovery path; these pages depend entirely on the sitemap.
- Recommendation: link category hubs from the header/footer and from the tool breadcrumb (the category crumb currently points to `/tools`, `AutoBreadcrumbs.tsx:59`); link tools to their workflows; render a footer tool/category list.
- Verify: `rg -n "url.category\(|/category/" src/components` shows header/footer/breadcrumb usages; prerendered tool HTML contains an `<a href="/category/...">`.

**P1-3. Raw HTML contains almost no internal links**
- Evidence: 94/94 prerendered tool pages contain exactly 3 `<a href>`; homepage and `/tools` contain none (empty root). 18 tools have zero inbound related links (C2).
- Impact: crawlers that do not render cannot traverse the site; link signals are minimal.
- Recommendation: prerender the homepage and `/tools` with the full tool list; add breadcrumb and category links to the prerendered tool body (`prerender-tools.ts:84-104`).
- Verify: `curl -s .../tools | grep -c '<a href="/'` is at least 355.

**P1-4. Duplicate-intent URL sets with self canonicals**
- Evidence: 13 `/convert/{slug}` pages share a slug with a tool page and self-canonicalise (`ConvertPair.tsx:21`); 7 more alias pages; three parallel category systems; `/tools/optimize-pdf` vs `/optimize-pdf`, `/tools/edit-pdf` vs `/edit-pdf` (C4).
- Impact: pages compete for the same queries; signals are split.
- Recommendation: decide one winner per intent. Canonicalise or retire `/convert/x-to-y` where a tool with the same slug exists, keep only one category system in the sitemap, and review the tool clusters in C4.
- Verify: sitemap no longer lists both members of a pair; canonicals point to the chosen URL.

**P1-5. Blog and docs are not verifiable and partly broken**
- Evidence: 5 blog slugs hard-coded in `generate-sitemap.ts:47`; content only in the database; docs links go to a route that does not exist (`Docs.tsx:126`, no `/docs/*` in `App.tsx`); blog list hidden unless a flag is on (`useBlog.ts`).
- Impact: possible soft-404 URLs in the sitemap; docs articles unreachable; published posts with other slugs never enter the sitemap.
- Recommendation: generate blog sitemap entries from published posts at build time, add a `/docs/:section/:page` route (or remove the links), prerender articles, add a person or organisation byline, an `image` and a publisher logo to Article JSON-LD.
- Verify: open each of the 5 blog URLs in a browser and confirm an article renders; click a docs article link.

### P2
- **P2-1. Sitemap `lastmod` is the build date for 453/474 URLs** (`generate-sitemap.ts:27,107,118,128`). Impact: search engines learn to ignore it. Fix: use real per-page dates (the tool content already has `BUILD_DATE`, `toolContent.ts:574`) or omit `lastmod`. Verify: two consecutive builds without content change produce identical sitemaps.
- **P2-2. llms.txt links 18 tools through redirecting alias URLs and says "380+ tools"** (`public/llms.txt`, generator `scripts/generate-llms-txt.ts`, `src/seo/aiReadiness.ts`). Fix: emit flat canonical URLs and the real count. Verify: `grep -c '/tools/[a-z]*/' llms.txt` is 0.
- **P2-3. 96 client descriptions are under 70 characters; 2 client titles exceed 60; 82 use an en dash and 211 lack the brand** (B2; list in `onpage.txt`). Fix together with P1-1.
- **P2-4. Prerendered head keeps homepage `twitter:title`/`twitter:description` and a duplicate `twitter:card`** on every tool page (`prerender-tools.ts:113-117` strips only `og:`). Fix: strip and re-emit twitter tags. Verify: `curl -s .../merge-pdf | grep twitter:title`.
- **P2-5. Case variants are not normalised** (`/Merge-PDF` 200; canonical built from the typed path, `SeoOverrides.tsx:117`). Fix: lowercase in the canonical builder (a `canonicalize()` helper already exists, `src/seo/urls.ts:36`, but is unused).
- **P2-6. Admin tools that do nothing:** `seo_redirects` and `sitemap_overrides` are written by the dashboard but never read (E1, A2). Fix: wire them in or remove the screens.
- **P2-7. Broken internal link patterns:** `/tools/{tool.slug}` (`ToolDiscoveryGrid.tsx:78`, `PublicProfile.tsx:179`), `/auth?redirect=` (`InviteAccept.tsx:85`).
- **P2-8. `SearchAction` target is disallowed in robots.txt** (`index.html:84-86` vs `robots.txt` `Disallow: /search?`). Fix: drop the SearchAction or keep it knowingly (Google no longer shows the sitelinks search box).

### P3
- **P3-1. Awkward prerendered H1 "Free {Name} online"** for 337 tools (`toolContent.ts:605`), e.g. "Free Sign PDF online".
- **P3-2. Seven prerendered titles are truncated with "…"** (B2).
- **P3-3. Duplicate route definitions** for `/search`, `/status`, `/invite/:token`, `/admin/marketplace` (`App.tsx`), leaving three page components unreachable.
- **P3-4. Stale `seoConfig` entries** for three retired tools and `/pricing` (`seoConfig.ts:127,178,181,244`).
- **P3-5. Organization logo is `favicon.ico`; `sameAs` empty; unused builder points to `/favicon.png` (404)** (`index.html:74-75`, `jsonld.ts:26`).
- **P3-6. Same generic `og:image` on every page**; `/og-default.png` referenced in `src/seo/og.ts:17` is 404 (currently unused).
- **P3-7. Breadcrumb trail differs between JSON-LD and the visible trail**; `UtilityToolLayout` has no visible breadcrumb; "Back to all tools" links to `/`.
- **P3-8. Tool count wording differs:** "350+" (`seoConfig.ts:248`, `NotFound.tsx:69`), "380+" (llms.txt), actual 355.
- **P3-9. Converter titles sit at or just over 60 characters** (59 to 61 for typical pairs, `ConvertPair.tsx:22`).
- **P3-10. Private areas missing from robots.txt** (`/settings`, `/my`, `/checkout`, `/billing`, `/oauth`, `/s/`, `/share/`).

### Informational
- Sitemap and catalogue are fully in sync: 355 tools in registry, catalogue, router and sitemap; no duplicates; one host.
- Tool prerendering works: unique title, description, self canonical, one H1 and 390-920 words of body on all 95 fetched tool pages.
- All JSON-LD in live raw HTML is syntactically valid; no rating or review markup anywhere.
- http to https is a real 301. Trailing-slash and `?utm_` variants of tool pages canonicalise correctly.
- All 28 `<img>` tags have an `alt` attribute.
- `public/_headers` is ignored by the host, so its security and cache headers are not live.
- `www.thedoctools.lovable.app` does not answer (TLS failure); no duplicate host.
- The host injects an "Edit with Lovable" badge with a `nofollow` link and an analytics script into every HTML response.
- `hreflang` x-default and en both point to the page itself (`SEOHead.tsx:99-100`); harmless with a single language.
- The Search Console verification tag is present (`index.html:89`).
