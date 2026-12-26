# DocTools Phases 5-8 Detailed Implementation Plan

Date: 24 December 2026
Status: Proposed | audit and planning only
Source: Owner-supplied Google Doc, `word doc file`, tab `t.0`
Scope: Phase 5 SEO, Phase 6 analytics and integrations, Phase 7 monetization readiness, Phase 8 production QA and launch readiness

## 1. Decision and operating rules

This plan enhances the existing DocTools application. It does not rebuild it, replace its framework, rename public routes, or change tool behavior.

The implementation order is:

1. Complete the Phase 5 technical SEO foundation.
2. Add Phase 6 analytics on top of the existing event tracking platform.
3. Prepare Phase 7 monetization readiness with advertising and payments disabled.
4. Run Phase 8 production QA and present a release assessment.
5. Publish only after explicit owner approval.

Non-negotiable constraints:

- Keep all 355 published tools free, public, and browser-based.
- Preserve existing tool, article, documentation, category, and static-page URLs.
- Preserve published content, user accounts, authentication, redirects, themes, and administrator permissions.
- Never store or transmit uploaded file contents, file names, extracted text, passwords, or private tool input for SEO, analytics, advertising, or reporting.
- Use real data only. Missing integrations show `Not connected` or `No data available`.
- Do not create a second analytics transport. New behavioral events use `src/lib/tracking` and `track-ingest`.
- Do not create hundreds of thin programmatic pages.
- Do not activate advertising, payment processing, paid restrictions, schedules, or production deployments without explicit approval.
- Phase 4A CMS changes remain offline. Phase 5 must work with the existing published blog and documentation records and must not silently depend on unapproved Phase 4 schema changes.

## 2. Current state confirmed by this audit

### 2.1 Application and rendering

- The project is React 18, Vite 5, TypeScript, Tailwind CSS 3, and `react-router-dom`.
- Metadata is rendered client-side with `react-helmet-async` through `SEOHead`, `SeoOverrides`, and several SEO builders.
- `scripts/prerender-tools.ts` runs after the Vite build and writes static HTML for tools, categories, converters, workflows, and other listed pages.
- The published `/compress-pdf` page has useful HTML without JavaScript: one H1, four links, and 3,233 characters of text. Its title, description, canonical, and structured data are present.
- The published `/blog/reduce-pdf-file-size` article has only nine characters of text without JavaScript. Its specific title, description, Open Graph text, article body, and H1 appear only after JavaScript runs.
- The published homepage also has only nine characters of text without JavaScript and gets its canonical and `og:url` from JavaScript.
- Several static information pages have only a short prerendered heading and description rather than their full content.
- `/developers/api` uses the homepage title and description in the published check.
- An unknown address returns HTTP 200. The existing application can add `noindex`, but the current host behavior does not provide a true 404 status.
- The current share image is 744 KB at 1344x768. It should be replaced with a smaller 1200x630 image during the SEO foundation stage.

### 2.2 Public inventory

Read-only Lovable Cloud checks found:

- 355 published tools.
- 5 published blog articles and 3 drafts.
- 9 published documentation pages.
- 0 rows in `redirects` and 0 rows in `seo_redirects`.
- 23 active scheduled jobs.

The local sitemap files contain:

- 355 tool URLs.
- 69 category URLs.
- 20 converter URLs.
- 27 marketing URLs.
- 3 workflow URLs.
- 474 total public URL entries, excluding the five sitemap-index entries.

The published marketing sitemap currently has 26 URLs, while the local generator has 27. The live site and workspace are therefore not identical.

### 2.3 Metadata and SEO administration

Existing reusable assets include:

- `src/seo/toolHead.ts`, `catalogToolHead.ts`, `pageHead.ts`, `jsonld.ts`, `linkGraph.ts`, and the SEO registry.
- `src/lib/seo/engine/*`, which provides a broader metadata bundle builder, templates, robots handling, schema, and redirect helpers.
- `SEOHead` and `SeoOverrides`, which normalize duplicate tags and read path-level overrides.
- Admin pages at `/dashboard/seo`, `/dashboard/seo/meta`, `/dashboard/seo/sitemap`, `/dashboard/seo/redirects`, and `/dashboard/seo/keywords`.
- `seo_metadata`, `seo_documents`, `seo_templates`, `seo_audits`, `seo_issues`, `seo_robots_rules`, `sitemap_overrides`, and `seo_redirects` tables, all with RLS enabled.

Confirmed gaps:

- `seo_metadata` has 0 rows and `seo_documents` has 0 rows.
- `seo_templates` has 9 rows, but the broader `src/lib/seo/engine` builder has no consumer outside its own module.
- Multiple metadata paths coexist. The plan must consolidate behavior without creating another parallel SEO engine.
- `SeoOverrides` applies database overrides after JavaScript starts. Those overrides are not present in the initial static HTML.
- The metadata editor reads only the first 200 content rows. The sitemap manager reads at most 500 tools and 200 articles.
- The sitemap manager's `sitemap_overrides` are not consumed by `scripts/generate-sitemap.ts`, so changing that admin control does not currently change the public build-time sitemap.

### 2.4 Sitemap, robots, canonicals, and redirects

- `/robots.txt` returns 200 and references `https://thedoctools.lovable.app/sitemap.xml`.
- The public sitemap is generated at build time into five shards.
- `scripts/generate-sitemap.ts` uses the current build date as a fallback `lastmod` for many entries. This is not a page-specific modification date and must be removed or replaced with an authoritative timestamp.
- A separate `supabase/functions/sitemap` handler exists. It uses a service-role client for public content and emits `/tools/{slug}` tool URLs, which do not match the current canonical flat `/{tool-slug}` routes. It must not be deployed as a replacement without correction and public-access tests.
- Seven `seo_robots_rules` rows exist, but `public/robots.txt` is the current public file. Two live sources must not be maintained independently.
- The redirect admin supports 301 and 302 records. It does not currently provide 410 handling, confirmation before deletion, or proof that a database redirect is executed by the host.
- Retired tool routes have build-time forwarding pages. Their HTTP status remains a hosting limitation.

### 2.5 Structured data and internal links

- Tool pages already emit structured data such as `SoftwareApplication`, `BreadcrumbList`, and FAQ markup where configured.
- The sampled tool page has structured data in its initial HTML.
- The sampled blog article emits `Article` only after JavaScript starts.
- The SEO registry and link-graph modules already provide related-tool and internal-link foundations.
- There is no verified production-wide broken-link, orphan-page, redirect-chain, or weak-link report in the current admin SEO overview.

### 2.6 Analytics and integrations

Existing infrastructure includes:

- The registry-gated event platform in `src/lib/tracking`, `track-ingest`, and the `track_*` tables.
- Legacy `analytics_events` and `analytics_daily` tables and admin analytics screens.
- Consent-aware event enqueueing and queue deletion when consent is withdrawn.
- 235 `analytics_events` rows and 3 `analytics_daily` rows at the time of this audit.
- Existing analytics, web-vitals, cost, and digest schedules.

No official Google Search Console, GA4, Microsoft Clarity, Bing Webmaster Tools, or Google PageSpeed Insights integration was found in the application code. `AdminSearch` is an internal site-search administration page, not Google Search Console.

The seven corrected scheduled summary jobs remain undeployed by owner decision. This plan does not authorize deploying them.

### 2.7 Monetization readiness

- No AdSense script or `public/ads.txt` file was found.
- `PAID_PLANS_VISIBLE` is `false`, and public paid-plan messaging is gated.
- The `subscriptions` table has 0 rows.
- Seven feature flags exist. Existing flags cover CMS reads and execution-engine rollout, not advertising or monetization.
- Privacy, Terms, and Cookie pages exist, but their content and consent behavior need a dedicated advertising and provider review before AdSense readiness can be claimed.
- No advertising or payment activation is authorized.

### 2.8 QA and recovery

- The project has 204 unit/integration test files and 17 Playwright specification files.
- Existing scripts cover tool status, functional behavior, output checks, responsive layouts, accessibility, content, link graphs, and selected conversion flows.
- A previous 355-tool browser audit was heuristic and is not proof that every tool produces correct output.
- `restore-drill-run` records row counts and a checksum. It does not restore a database into an isolated environment.
- The latest recorded drill is a manual `passed` row from 22 December 2026 with `row-count checksum captured`. This is not restoration evidence.
- The newest owner-reported backup timestamp is 25 December 2026 at 21:33:25 UTC (reported 26 December 2026; earlier report: 22 December 2026 at 21:33:41 UTC). Fresh backup evidence is required before any risky migration.

## 3. Target architecture

```text
Existing public route and content sources
  tools registry | categories | blog_posts | doc_pages | static pages
                              |
                              v
                 One public SEO contract and validators
          title | description | canonical | robots | social | JSON-LD
                              |
                 +------------+-------------+
                 |                          |
                 v                          v
       Build-time HTML and sitemaps    Client navigation metadata
                 |                          |
                 +------------+-------------+
                              |
                              v
                  Published canonical public pages

Admin SEO and analytics
  permission checks + AAL2 -> existing admin shell -> real audits and reports

First-party measurement
  src/lib/tracking -> track-ingest -> existing event and rollup storage

External providers
  server-only adapters -> approved credentials -> sync logs -> provider dashboards

Monetization readiness
  disabled-by-default flags -> editorial-only ad architecture -> no payments

Release
  QA evidence -> backup and isolated restore -> release assessment -> approval
```

### Architectural choices

1. Keep React and Vite. Extend the existing postbuild prerender rather than migrating frameworks.
2. Keep the current flat canonical tool URLs.
3. Use one public SEO contract. Reuse the existing `src/seo` builders and the useful types and validators in `src/lib/seo/engine`; do not create a third metadata system.
4. Use `seo_metadata` for path-level editorial overrides because `SeoOverrides` already consumes it. Do not activate `seo_documents` as a second override source. Any future replacement requires a separate migration and parity proof.
5. Keep build-time sitemap generation as the public mechanism until a dynamic replacement passes route, security, and canonical parity tests.
6. Reuse the existing event platform and analytics tables. Do not add a new raw product-event table.
7. Add provider integrations as independent server-side adapters. A provider failure must not affect public tools or other dashboards.
8. Reuse existing feature flags and billing scaffolding. All monetization features remain disabled by default.

## 4. Phase 5 implementation plan

### 5A. Rendering and route foundation

Work:

1. Generate a complete public-route inventory from the router, tool registry, sitemap, published blog posts, published documentation, and static pages.
2. Record for each route: page type, canonical path, source of title and description, indexability, structured data, sitemap shard, and lastmod source.
3. Define a shared `PublicPageSeo` contract containing title, description, canonical, robots, Open Graph, Twitter, JSON-LD, breadcrumbs, sitemap eligibility, and lastmod.
4. Extend the existing prerender script to cover:
   - Homepage.
   - Blog index and every published article.
   - Documentation index and every published documentation page.
   - `/developers/api` and any other route still using fallback metadata.
   - Full static information-page content where the page is intended for indexing.
5. Read published blog and documentation data at build time through a narrow, session-free publishable-key path. Never use a service-role key in browser code or a public build artifact.
6. If published content cannot be read during the build, report the build as incomplete for SEO rather than silently shipping fallback article metadata.
7. Preserve client-side navigation and metadata updates. Remove build-time JSON-LD copies when the live application starts, as the current code already does.
8. Investigate true 404, 301, 302, and 410 support at the hosting layer. If the host cannot provide the status, keep the existing noindex/forwarding mitigation and document the limitation. Do not migrate frameworks without approval.
9. Replace the oversized share image with an optimized 1200x630 asset and keep its URL consistent in `og:image` and `twitter:image`.

Tests and acceptance:

- Every representative public route has its essential content, title, description, canonical, and H1 in HTML without JavaScript.
- All five published articles and nine published documentation pages are checked individually.
- Client navigation produces one title, one description, one canonical, and no duplicate JSON-LD.
- Tool functionality and downloads remain unchanged.
- Unknown routes do not present themselves as indexable content, even if the host still returns 200.

### 5B. Centralized metadata management

Work:

1. Route all public pages through the shared SEO contract, migrating one page type at a time.
2. Keep existing code-defined metadata as the fallback. Apply approved editorial overrides from `seo_metadata` only when present and valid.
3. Add missing metadata fields only after a column-by-column gap review. Avoid duplicating article fields already stored in `blog_posts`.
4. Add validation for:
   - Missing or duplicate titles.
   - Missing or duplicate descriptions.
   - Missing, invalid, cross-domain, redirected, or non-canonical URLs.
   - Accidental noindex.
   - Invalid robots values.
   - Missing or oversized social images.
   - Unsupported schema types and invalid JSON-LD.
5. Extend the existing SEO editor with search, pagination, character counts, search-result preview, social preview, canonical, robots, social image, and sitemap controls.
6. Keep character counts informational. Do not claim that a fixed length guarantees rankings or display.
7. Add an immutable audit entry for every administrative SEO change.

Tests and acceptance:

- Unit tests cover canonical normalization, robots handling, metadata precedence, and validation failures.
- A failed override read leaves valid code-defined metadata in place.
- Editors cannot publish invalid canonical URLs or unsupported schema.
- All metadata admin lists use complete pagination or database aggregates.

### 5C. Sitemap system

Work:

1. Keep `/sitemap.xml` and the existing shard URLs stable.
2. Add separate blog and documentation shards if their inclusion would make the marketing shard inaccurate or difficult to maintain. Remove moved entries from the marketing shard in the same change.
3. Generate entries only from published, public, canonical, indexable records.
4. Exclude private routes, authentication, admin, internal search, drafts, deleted content, noindex pages, redirects, and broken routes.
5. Replace every build-date fallback `lastmod` with an authoritative page-specific timestamp or omit `lastmod`.
6. Deduplicate URLs and enforce sitemap size and URL-count limits.
7. Decide how `sitemap_overrides` participates:
   - Preferred: a narrow server-side generation path reads public content with a publishable key and applies administrator-only exclusions without exposing private tables.
   - Until that path is verified, label the admin control as not connected to public output rather than implying it works.
8. Do not deploy the current `sitemap` function unchanged. Correct its canonical paths, remove broad service-role public reads, and test anonymous public-data access before considering it.
9. Cache generated responses only when the cache can be invalidated after content publication or metadata changes.

Tests and acceptance:

- XML parses successfully and returns the correct content type.
- Every URL uses the production origin and its canonical path.
- No duplicates, noindex pages, drafts, private pages, or redirecting URLs.
- Every `lastmod` is traceable to a real content change or is absent.
- The complete sitemap is compared with the route inventory.

### 5D. Robots, canonicals, and redirects

Work:

1. Keep `public/robots.txt` as the production source during the initial stage.
2. Compare its rules with the seven `seo_robots_rules` rows and document any differences.
3. Choose one production source only after parity tests. Do not allow database and static rules to drift silently.
4. Preserve public CSS, JavaScript, tools, categories, articles, and documentation.
5. Keep robots.txt separate from access control. Private areas must remain protected by authentication and authorization.
6. Centralize canonical normalization: production origin, no tracking parameters, consistent trailing slashes, and self-canonicals for indexable pages.
7. Audit `RedirectGate`, `seo_redirects`, `redirects`, and retired-route forwarding before choosing a single live redirect path.
8. Add loop and chain detection, source/destination validation, reason, active state, and safe administrative confirmation.
9. Support 410 only where the hosting layer can return it correctly. Otherwise record the limitation.

Tests and acceptance:

- robots.txt allows intended public crawling and references the correct sitemap.
- Canonical URLs never point to previews, localhost, unrelated pages, or redirected paths.
- Redirect loops and excessive chains are rejected before save.
- Existing retired routes and internal links continue to work.

### 5E. Structured data

Work:

1. Reuse the existing JSON-LD builders and registry data.
2. Support Organization, WebSite, WebPage, BreadcrumbList, SoftwareApplication, and Article/BlogPosting only where accurate.
3. Use actual article authors, dates, images, and canonical URLs.
4. Keep FAQPage only for genuine visible FAQ content. Do not add it as a generic ranking tactic.
5. Never invent ratings, reviews, prices, or aggregate ratings.
6. Add an admin validation view showing schema type, missing properties, invalid properties, and last validation time.
7. Validate both the initial HTML and the client-rendered page.

Tests and acceptance:

- JSON-LD parses and matches visible content.
- No duplicate schema entities after client navigation.
- Article dates and canonicals match the database record and rendered page.
- No rich-result or ranking guarantee is made.

### 5F. Internal linking

Work:

1. Build a crawl-based link inventory from actual prerendered HTML and public routes.
2. Detect broken links, redirecting links, orphan pages, weakly linked pages, and generic or misleading anchor text.
3. Reuse registry relationships for related tools, categories, articles, and documentation.
4. Add an Internal Linking admin view with real counts and exportable findings.
5. Require human review before adding, editing, or removing content links.
6. Do not automatically inject keyword-rich links.

Tests and acceptance:

- Every reported broken link includes source, target, and reproducible evidence.
- Orphan detection uses the full public route inventory.
- Link recommendations never change published content automatically.

### 5G-5I. SEO monitoring, Search Console readiness, and admin control centre

Work:

1. Extend the existing `/dashboard/seo` area rather than creating a separate admin design.
2. Add modules for overview, metadata, sitemap, robots, canonicals, redirects, structured data, internal links, technical audits, performance, Search Console, history, and settings.
3. Reuse `seo_audits` and `seo_issues` for audit history. Add start time, completion time, scope, issue severity, status, and report export.
4. Use real route scans, real event data, and real provider responses only.
5. Add Search Console configuration states before credentials exist: `Not connected`, `Configuration required`, `Verification required`, `Synchronization pending`, `Failed`, and `Connected` only after a verified API read.
6. Use the existing permission matrix and `seo.manage`. Administrative data access must retain AAL2 enforcement.
7. Add loading, empty, error, and success states, responsive tables, pagination, sorting, filtering, and safe confirmations.
8. Do not add recurring scans until existing schedules and database load are reviewed. Prefer event-triggered updates after content changes.

Tests and acceptance:

- Visitors and ordinary users cannot read or modify administrative SEO data.
- Single-factor administrative sessions are refused by the data layer.
- A provider with no credentials never shows fabricated metrics.
- Every audit report identifies what was checked, what failed, and what remains untested.

## 5. Phase 6 implementation plan

### 6A. First-party analytics foundation

Work:

1. Inventory existing event definitions, legacy events, `track_*` tables, `analytics_events`, and current rollups.
2. Map tool page views, starts, completions, failures, searches, and discovery flows to the existing event registry.
3. Add new events only to `src/lib/tracking/registry.ts` and `track_event_defs` through the approved registration process.
4. Use an allowlist for properties: tool ID, category, page path, device category, browser category, operation status, error category, and duration.
5. Explicitly reject file names, file contents, extracted text, raw tool input, sensitive query parameters, and private form values.
6. Preserve consent withdrawal behavior and test queued events after consent is revoked.
7. Reuse existing rollups and database aggregates. Do not create a parallel `product_analytics_events` table.
8. Build dashboards from actual events and show an empty state when no data exists.

Acceptance:

- Network inspection proves that no file content or file name is sent.
- Duplicate events are deduplicated.
- A provider or analytics failure never blocks a tool.
- Metrics identify their source, period, and last update.

### 6B. External provider adapters

Implement one provider at a time. Each adapter needs configuration status, a verified test connection, synchronization logs, error handling, pagination, and a disconnect path.

| Provider | Required owner setup | Build before credentials | Current status |
| --- | --- | --- | --- |
| Google Search Console | Verified property, Google authorization, approved OAuth configuration | Empty states, adapter contract, dashboard shell | Not connected |
| GA4 | Property ID, Google authorization, approved reporting credentials | Empty states and report definitions | Not connected |
| Microsoft Clarity | Project configuration, consent review, masking and exclusion rules | Disabled configuration UI | Not connected |
| Bing Webmaster Tools | Site verification and supported API credentials | Empty states and capability matrix | Not connected |
| PageSpeed Insights | Public URL selection and any API key required by current Google quota rules | Manual-audit UI and history contract | Not connected |

Rules:

- Use an existing approved connector when one fits. Otherwise use server-side Cloud secrets and a private, encrypted token store with no browser access.
- Never expose OAuth secrets, refresh tokens, API keys, or service credentials in frontend environment variables.
- Mark an integration connected only after a real provider read succeeds.
- Handle expired credentials, missing permissions, provider outages, delayed data, and quotas without retrying permanent failures endlessly.
- Use caching and idempotency to prevent duplicate provider calls.
- The backend has no standard rate-limiting primitive. This plan does not include a new general rate limiter. Any ad-hoc endpoint limit requires separate owner confirmation of that tradeoff.

### 6C. Provider dashboards and reporting

Work:

1. Add Search Console, GA4, Clarity, Bing, PageSpeed, Product Analytics, Reports, Integration Settings, and Activity Logs to the existing admin navigation.
2. Keep provider metrics separate. Do not combine clicks, sessions, users, and events into misleading totals.
3. Distinguish Lighthouse lab measurements from CrUX or other real-user field data.
4. Run PageSpeed checks manually first. Cache results and prevent duplicate concurrent requests for the same URL and strategy.
5. Generate daily, weekly, and monthly reports manually before adding schedules.
6. Add CSV export first. Add PDF only when it has a verified download path.
7. Do not enable email delivery until an approved provider, recipients, and owner approval exist.
8. Do not add or change schedules without a separate schedule review and approval.

## 6. Phase 7 implementation plan

### 7A. AdSense and editorial readiness audit

Work:

1. Review current official Google publisher policies at implementation time.
2. Audit existing articles for originality, usefulness, accuracy, duplication, thin content, outdated claims, author information, and internal links.
3. Classify pages as Ready, Needs improvement, Needs editorial review, Potentially unsuitable, or Requires investigation.
4. Review Privacy, Terms, Cookies, About, Contact, and advertising disclosure needs.
5. Ensure privacy wording matches actual analytics, speech, font, advertising, and other external-service behavior.
6. Check navigation, mobile usability, broken links, robots, sitemaps, canonicals, rendering, and policy-page availability.
7. Do not submit an AdSense application automatically and never imply approval is guaranteed.

### 7B. Editorial advertising architecture, disabled by default

Work:

1. Create reusable editorial ad-slot components only after the readiness audit is approved.
2. Allow advertisements only on approved editorial pages.
3. Exclude tool processing interfaces, upload areas, results, downloads, navigation, and critical workflows.
4. Add global, page-type, article, category, and URL exclusions.
5. Add clear labeling, responsive sizing, lazy loading, and layout-stability protection.
6. Keep advertising disabled in development, preview, and production until separately enabled.
7. Create `ads.txt` only from a real publisher declaration. Never invent a publisher ID.
8. Extend consent only after reviewing applicable regional and Google requirements. Keep analytics and advertising consent states consistent.
9. Do not load Clarity, GA4, or AdSense recording/tracking behavior before the required consent and configuration checks pass.

### 7C. Subscription and entitlement readiness, no payments

Work:

1. Reuse the existing billing scaffold, `subscriptions` table, and feature-flag infrastructure where suitable.
2. Document future Free, Pro, Business, and Enterprise plan shapes as inactive architectural records only.
3. Do not publish pricing, create fake customers, create payment records, or add payment provider webhooks.
4. Do not add paid restrictions to any current tool.
5. Design server-side entitlement checks for future backend-dependent features, while clearly identifying browser-only controls as non-security boundaries.
6. Keep payment processing disabled and out of scope until a separate owner-approved monetization phase.

### 7D. Feature flags and monetization reporting

Work:

1. Reuse `feature_flags`; add monetization flags with safe disabled defaults.
2. Add environment, audience, expiration, change history, and rollback controls only where the current schema lacks them.
3. Require permission checks, AAL2, and audit logs for changes.
4. Prepare real advertising and editorial reports only after authorized data sources exist.
5. Show subscription readiness as infrastructure status only. Do not show MRR, churn, paying customers, or revenue before real billing data exists.

## 7. Phase 8 implementation plan

### 8A. Full system and functional QA

1. Inventory every route, tool, admin surface, integration, function, storage bucket, and schedule.
2. Build a per-tool test inventory with expected input, expected output, actual output, status, severity, and reproduction steps.
3. Test all 355 tools with representative non-sensitive fixtures. Page load alone is not a pass.
4. Verify actual output types and content for converters, PDF tools, image tools, data tools, text tools, and generators.
5. Test uploads, drag and drop, validation, processing, cancellation, reset, copy, download, errors, empty states, and mobile controls where applicable.
6. Test CMS and administration without overwriting published content.
7. Test authentication, password reset, account export, role boundaries, AAL2, and unauthorized access.
8. Run regression tests after every significant fix.

### 8B. Security and privacy QA

1. Review RLS, policies, functions, storage rules, Edge Function authorization, and role checks.
2. Test cross-user and cross-organization access refusal.
3. Inspect frontend bundles for private credentials without printing secret values.
4. Review XSS, CSRF where applicable, injection, open redirects, insecure object access, unsafe file handling, and dependency findings.
5. Use browser network inspection to prove that local tools do not send file contents, names, or extracted text.
6. Verify error logs and session recordings do not capture private document information.
7. Do not disable security controls to make a test pass.

### 8C. Performance, browser, and accessibility QA

1. Establish mobile and desktop Lighthouse baselines for the homepage, tool directory, representative tools, blog index, article, documentation, and key landing pages.
2. Measure LCP, INP, CLS, FCP, Speed Index, TBT, bundle sizes, long tasks, memory behavior, and database/function timings where available.
3. Distinguish lab and field data. Do not claim good field Core Web Vitals without field data.
4. Test small mobile through large desktop layouts for overflow, clipping, overlap, touch targets, dialogs, tables, and tool controls.
5. Test Chromium and Firefox with existing automation. Add Edge where available. Safari and real iOS/Android behavior require a real browser or device and must otherwise remain `Not tested`.
6. Run WCAG 2.2 AA-oriented keyboard, focus, labels, contrast, heading, dialog, error, and screen-reader checks.
7. Optimize only verified bottlenecks and rerun regressions.

### 8D. SEO validation

1. Crawl every public sitemap URL and compare status, canonical, robots, title, description, H1, and structured data.
2. Verify that all eligible public URLs are included and all private, duplicate, noindex, redirected, and non-canonical URLs are excluded.
3. Validate internal links, redirect chains, article dates, social metadata, and JSON-LD.
4. Confirm that existing tool and article URLs did not change.
5. Report Search Console and Bing status accurately. Do not claim indexing or ranking improvements without provider evidence.

### 8E. Backup, isolated recovery, and rollback

1. Confirm a fresh backup timestamp, scope, retention, and access before risky changes.
2. Use an isolated staging or scratch environment for restoration.
3. Restore the database and required storage/configuration, then verify schema, row counts, content integrity, authentication dependencies, storage access, and application connectivity.
4. Do not count the existing row-count checksum drill as a restoration test.
5. Document rollback for frontend code, migrations, functions, environment settings, feature flags, schedules, and routing.
6. Never perform a destructive restoration test on production.

### 8F. Release assessment and deployment

Release blockers:

- Any P0 issue.
- Exposed secrets or critical security findings.
- Broken core tools or authentication.
- Major privacy violations.
- Unreviewed risky migrations.
- Missing fresh backup or failed isolated recovery evidence.
- Missing rollback readiness.
- Major accidental route or indexation loss.

Deployment sequence:

1. Complete local and automated tests.
2. Deploy to staging after approval.
3. Run staging smoke, security, SEO, and recovery checks.
4. Produce the final QA report and deployment recommendation.
5. Obtain explicit production approval.
6. Publish the approved release.
7. Run live smoke tests, SEO checks, security checks, and performance comparisons.
8. Monitor errors, functions, authentication, schedules, and traffic.
9. Roll back using the documented plan if a release gate fails.

## 8. Database change plan

No migration is authorized by this plan. Before each migration, provide fresh backup evidence, affected tables and rows, lock risk, RLS impact, rollback steps, and an isolated test result.

### Reuse first

| Need | Existing structure to reuse |
| --- | --- |
| Path-level SEO overrides | `seo_metadata` |
| SEO audit history | `seo_audits`, `seo_issues` |
| Sitemap exclusions | `sitemap_overrides`, after public-output wiring is proven |
| Robots policy | `seo_robots_rules`, after parity review with `public/robots.txt` |
| Redirects | `seo_redirects` and existing redirect helpers, after usage audit |
| Product events | `src/lib/tracking`, `track_*`, existing analytics tables |
| Feature rollout | `feature_flags` and existing permission checks |
| Future subscriptions | Existing billing scaffold and `subscriptions`, inactive |
| Recovery evidence | `restore_drills`, extended only for real isolated restoration evidence |

### Possible additive tables, only after a final gap review

- `analytics_integrations` for non-secret provider configuration and status.
- `analytics_sync_logs` for synchronization attempts and errors.
- `pagespeed_audits` for timestamped manual performance results.
- `analytics_reports` and `analytics_report_schedules` for approved manual and scheduled reports.
- `monetization_settings`, `ad_placements`, and `ad_exclusions` for disabled-by-default editorial advertising.
- `feature_flag_audit_logs` if existing audit structures cannot represent flag history.

Do not create a new raw product-event table or a duplicate SEO metadata table.

### Security requirements for every new or changed table

- RLS enabled and tested.
- Browser grants limited to the intended role and operation.
- Administrative writes protected by permission checks and AAL2 where applicable.
- No public access to integration configuration, provider tokens, or administrative reports.
- No secrets in ordinary JSON configuration columns.
- Appropriate indexes, retention, and full-pagination behavior.
- Server-side validation for all writes.
- Simulated allowed and refused access checks recorded before deployment.

## 9. Credentials, manual setup, and cost boundaries

No external credential is needed for the local SEO foundation, build-time prerendering, sitemap and robots work, structured data, internal-link scanning, first-party event instrumentation, or disabled admin empty states.

Later provider setup requires:

- Google account access and a verified Search Console property.
- GA4 property access and approved reporting authorization.
- Microsoft Clarity project configuration and privacy review.
- Bing site verification and supported API access.
- PageSpeed API configuration if required by current Google quota rules.
- A real AdSense publisher account and approval before any live advertising.
- An approved email provider before report delivery.
- No payment provider credentials, because payment processing remains out of scope.

No paid provider is required by this plan. Provider no-cost tiers, API availability, and quotas must be confirmed against current official documentation during each provider setup. No integration will be marked connected until a real request succeeds.

## 10. Approval gates

| Gate | Approval required before |
| --- | --- |
| Plan approval | Starting the Phase 5 implementation stages |
| Offline implementation | Applying any local code change beyond the approved stage |
| Database | Applying migrations or changing live permissions, content, or records |
| Functions | Deploying or redeploying server functions |
| Providers | Configuring OAuth, provider credentials, or third-party scripts |
| Schedules | Creating, changing, enabling, disabling, or deleting schedules |
| Monetization | Enabling ads, submitting AdSense, or doing any payment work |
| Production | Publishing the application or changing production routing |
| Recovery | Any restoration test that is not fully isolated |

This document approves none of those gates by itself.

## 11. Required final reporting

Each phase report must distinguish:

- Completed and verified.
- Implemented but not verified.
- Not implemented.
- Blocked by credentials or infrastructure.
- Saved locally but not deployed.
- Deployed but not published.
- Published and verified.

Every report must include actual counts, failed tests, unverified areas, known limitations, security results, and remaining work. No report may claim 100% SEO, guaranteed indexing, guaranteed rankings, AdSense approval, complete tool correctness, or production readiness without the corresponding evidence.
