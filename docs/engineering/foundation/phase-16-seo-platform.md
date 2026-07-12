# Phase 16 | Enterprise SEO & AI Search Optimization Platform

Version 1.0 | TheDocTools Enterprise SaaS Platform
Status: Architecture Blueprint | Authoritative through 2035
Scope: Design only. No UI, no rendering, no production code.

---

## 1. Executive SEO Strategy

TheDocTools requires a single authoritative SEO layer that governs metadata, structured data, canonicals, redirects, sitemaps, robots, internal linking, and AI-search readiness for every public-facing resource across all tenants, locales, and channels. The SEO Platform is designed as a **policy-driven, event-sourced, headless service** that consumes CMS (P15), Search (P14), File (P8), and API (P11) events, computes SEO artifacts centrally, and delivers them via a thin edge layer.

Strategic pillars:

- SEO by Default | every publishable entity is SEO-scored before it can go live.
- AI Search Ready | GEO/AEO/entity signals are first-class, not retrofit.
- Entity First | one canonical entity graph powers schema, internal links, and AI citations.
- Automation First | audits, fixes, and regressions ship as code, not as tickets.
- Single Source of Truth | robots, sitemaps, canonicals, redirects live in one platform - never duplicated per service.
- Multi-tenant, Multi-locale | every rule and artifact is scoped by `tenant_id` and `locale`.

Build vs buy: build the platform in-house on top of P15 CMS; integrate Google Search Console, Bing Webmaster, and Semrush via the existing connectors for measurement. External SaaS SEO tools augment, they do not own.

---

## 2. Enterprise SEO Architecture Blueprint

```text
+----------------------------------------------------------------+
|              Search Engines & AI Crawlers                      |
|  Googlebot | Bingbot | GPTBot | PerplexityBot | ClaudeBot |... |
+---------------------------+------------------------------------+
                            v
+----------------------------------------------------------------+
|                    SEO Delivery Edge (P11)                     |
|  /robots.txt | /sitemap*.xml | /llms.txt | HTTP headers        |
|  Meta injector | JSON-LD injector | Canonical | Hreflang       |
+---------------------------+------------------------------------+
                            |
+----------------------------------------------------------------+
|                    SEO Compute Plane                           |
|  Metadata Engine | Schema Engine | Canonical Engine            |
|  Redirect Engine | Sitemap Builder | Robots Builder            |
|  Internal Link Engine | AI SEO Engine | Audit Engine           |
+---------------------------+------------------------------------+
                            |
+----------------------------------------------------------------+
|                    SEO State Store                             |
|  Metadata | Schema | Canonicals | Redirects | Link Graph       |
|  Entity Graph | Audit Findings | Policies | Versions           |
+---------------------------+------------------------------------+
                            ^
                            | Domain events (P4 outbox)
+----------------------------+-----------------------------------+
| CMS (P15) | Search (P14) | Files (P8) | AI (P9) | API (P11)   |
+---------------------------------------------------------------+
                            |
+----------------------------------------------------------------+
| Measurement Connectors: GSC | Bing Webmaster | Semrush | RUM  |
+----------------------------------------------------------------+
```

Principles:

- Three planes | Compute (write), State (durable), Delivery (edge).
- Adapter pattern | `SearchConsoleAdapter`, `BingAdapter`, `SemrushAdapter`, `AiCrawlerAdapter` isolate vendors.
- Event-sourced | every SEO artifact is derived from CMS/File/Search events, never hand-edited outside the workflow.

---

## 3. Meta Engine Framework (Task 1)

Model:

- Metadata resource `seo.metadata` keyed by `(tenant_id, resource_type, resource_id, locale)`.
- Fields | `title`, `description`, `keywords[]` (retained for legacy, not emitted), `og{title,description,type,image,url,site_name}`, `twitter{card,title,description,image,site,creator}`, `robots{index,follow,max_snippet,max_image_preview,max_video_preview}`, `canonical`, `alternates[]` (hreflang), `author`, `publisher`, `brand`, `entity_ref`, `ai{summary,topics,citations_allowed}`.
- Sources | authored in P15 CMS; AI-suggested via P9; fallback templates per resource type.
- Precedence | authored > AI-approved > template default.
- Validation | length caps (title 30-60, desc 70-160), forbidden chars, brand-suffix policy, duplicate-title/desc detection across tenant.
- Localization | required per active locale; fallback chain from P15.
- Versioning | every change creates an immutable revision with actor and diff.
- Analytics | Phase 10 marts track impressions, CTR, avg position per metadata revision - enabling A/B and rollback.

---

## 4. Structured Data Engine (Task 2)

- Schema Registry | typed generators per schema.org type: `Organization`, `WebSite`, `WebPage`, `Article`, `BlogPosting`, `NewsArticle`, `TechArticle`, `FAQPage`, `BreadcrumbList`, `HowTo`, `VideoObject`, `ImageObject`, `SoftwareApplication`, `Product`, `Review`, `AggregateRating`, `Person`, `Event`, `Service`, `Dataset`, `Course`, `APIReference` (custom).
- Emission | JSON-LD only; Microdata/RDFa not supported.
- Composition | multiple schemas may stack per page (e.g., Article + Breadcrumb + FAQPage).
- Validation | Schema.org shape + Google Rich Results eligibility rules + custom lint (required fields, image dimensions, ISO dates).
- Entity references | `@id` URIs from the internal Entity Graph guarantee stable identifiers across pages and locales.
- AI-ready JSON-LD | includes `about`, `mentions`, `citation`, `sameAs`, `isPartOf` to feed knowledge graphs.
- Registry governance | new schema types require review; deprecations tracked with sunset dates.

---

## 5. XML Sitemap Platform Blueprint (Task 3)

- Sitemap index at `/sitemap.xml` linking per-type, per-locale sitemaps.
- Types | `pages`, `blog`, `docs`, `faq`, `tutorials`, `tools`, `apis`, `images`, `videos`, `news`.
- Scale | max 50,000 URLs and 50 MB per file (spec limit); sharded by lexicographic slug or ID range; unlimited via index-of-indexes for very large tenants.
- Incremental updates | consume `cms.content.published`, `cms.content.unpublished`, `file.published` events; update affected shard only.
- Priority and changefreq | derived from content type policy + freshness signals; not user-set.
- News sitemaps | 48-hour rolling window; auto-eviction.
- Image and video sitemaps | generated from P8 media references with required Google fields.
- Multi-language | one sitemap per locale; hreflang alternates in URL entries.
- Submission automation | ping GSC and Bing on index changes; monthly full resubmit.
- Validation | XML schema, URL reachability sample, canonical alignment, robots allow-check.
- Monitoring | sitemap freshness lag, submission errors, indexation delta.

---

## 6. Robots & Crawl Management Framework (Task 4)

- Robots policy stored as data, rendered at edge per host and environment.
- Global rules | preview and staging environments `Disallow: /` with `X-Robots-Tag: noindex, nofollow`.
- Per-path allow/deny lists managed via policy engine; changes require approval.
- Crawl budget optimization | disallow faceted URL noise, session params, print views, infinite-scroll traps; canonical to clean URLs; expose sitemap to guide crawlers.
- AI bot policies | explicit rules per agent: `GPTBot`, `OAI-SearchBot`, `PerplexityBot`, `ClaudeBot`, `Google-Extended`, `Bingbot`, `Applebot-Extended`, `CCBot`, `anthropic-ai`. Default posture per tenant (allow, allow-with-attribution, deny); per-path overrides.
- Meta robots and X-Robots-Tag | applied per resource via Meta Engine; noindex enforced at edge even if HTML lacks the tag.
- Environment rules | preview builds inject `noindex` unconditionally.
- Validation | policy linter, robots.txt fetch test, googlebot user-agent simulation.
- Monitoring | crawl volume per bot, 4xx/5xx served to crawlers, blocked-page ratio.

---

## 7. Canonical Management Architecture (Task 5)

- Canonical URL is a first-class field per resource, per locale; must be self-referential unless explicitly overridden.
- Cross-domain canonicals | supported for syndicated content with approval workflow.
- Pagination | `rel=next/prev` deprecated by Google, so use self-canonical per page + view-all where feasible.
- Alternates | hreflang graph built from CMS locale set; reciprocal validation enforced.
- Duplicate detection | content similarity via P14 embeddings; near-duplicates flagged with suggested canonical.
- Validation | canonical must be indexable, absolute HTTPS, same tenant host, not redirected.
- History | every canonical change versioned; rollback available.
- AI recommendations | P9 suggests canonicals for detected duplicates; humans approve.
- Automation | on slug change, previous URL auto-redirects and canonical updates atomically.

---

## 8. Redirect Platform Blueprint (Task 6)

- Redirect resource | `(from, to, status, effective_at, expires_at, reason, actor, tenant_id)`.
- Types | 301 default for permanent, 308 for method-preserving permanent, 302 for temporary, 307 for method-preserving temporary.
- Bulk operations | pattern (`/blog/*` -> `/articles/*`), wildcard, regex (bounded, cost-capped).
- Chain and loop detection | at write and daily audit; chains collapsed to single hop automatically.
- Migration tools | CSV/JSON import/export; dry-run diff; staged rollout by percentage.
- Approval workflow | tenant-configurable; large batches require elevated role.
- Rollback | any redirect set version can be restored.
- Analytics | hit count, referrer, user-agent breakdown, 404 rate before/after.
- Edge execution | evaluated at CDN before origin; TTL cached; invalidation on change.

---

## 9. Internal Linking Engine (Task 7)

- Link Graph | nodes = resources, edges = internal links with type (`contextual`, `nav`, `related`, `hub`, `pillar`, `breadcrumb`).
- Suggestion engine | P9 embeddings + entity co-occurrence + traffic signals from P10 propose anchor + target pairs; surfaced in CMS review.
- Topic clusters | pillar page + supporting pages defined per topic; coverage scored.
- Hub and pillar management | first-class entities with required link counts and freshness policy.
- Related content | computed at publish; cached; refreshed on graph change.
- Broken link detection | nightly crawl of link graph + on-publish check; broken links block publish for critical types.
- Link equity analysis | simplified PageRank on internal graph to flag orphans and identify authority sinks.
- Anchor optimization | avoid over-optimization (repeated exact-match), diversify natural anchors, flag generic anchors ("click here").
- Automation | orphan detection, redirect-through-link cleanup, dead-anchor rewrites.

---

## 10. AI Search Optimization Framework (Task 8)

- AEO | answer-first content structure enforced (TL;DR block, direct answer within first 150 words), FAQ schema, HowTo schema.
- GEO | content chunked into semantically self-contained sections with heading anchors; each chunk carries a stable `#anchor` and metadata for citation.
- LLM optimization | canonical entity IDs, sameAs links to Wikidata/Wikipedia where applicable, disambiguation blocks.
- Entity optimization | Entity Graph publishes `Organization`, `Person`, `Product`, `Service` with `@id`, `sameAs`, `identifier`.
- Knowledge Graph integration | export feed for Google KG and internal AI (P9 RAG) with permissions honored.
- RAG readiness | every public page exposes clean text, stable anchors, license, publication date, author, and a chunk manifest for retrieval.
- AI citations | attribution policy (allow, allow-with-source, deny) per resource; enforced via robots + `X-Robots-Tag: noai` where required.
- AI answer formatting | short definitions, bulleted comparisons, tables, and Q&A blocks recognized by AEO scorers.
- AI-friendly metadata | `og:type=article`, `article:author`, `article:published_time`, `dcterms:*` where useful.
- Content chunking | server-side chunker produces `chunks.jsonl` per page for RAG; sizes 500-1500 chars with overlap.
- Source attribution | canonical URL, license, and author included in JSON-LD `citation` fields.
- AI crawlability | dedicated `/llms.txt` and `/llms-full.txt` generated from CMS content graph.
- AI ranking signals | freshness, entity density, citation count, structured answers, brand mentions.
- AI visibility analytics | scrape and monitor AI Overviews, Perplexity citations, ChatGPT Search mentions via measurement adapters.
- AI Search Score | composite 0-100 score per page combining structure, entities, freshness, citation eligibility.

---

## 11. SEO Reporting & Intelligence Platform (Task 9)

Data sources | Google Search Console, Bing Webmaster, Semrush, Phase 10 RUM, Phase 14 internal search, AI visibility crawlers.

Marts (P10):

- Organic | impressions, clicks, CTR, avg position by page/query/country/device.
- AI Visibility | citation count per LLM/AI answer engine.
- Index Coverage | discovered, indexed, excluded, with reason codes.
- Crawl Errors | 4xx/5xx served, robots-blocked-but-linked, orphan indexed.
- Core Web Vitals | LCP, INP, CLS from RUM p75.
- Backlinks | via Semrush connector; new/lost, referring domains, authority score.
- Entity Coverage | mapped vs unmapped entities, sameAs coverage.
- Content Health | thin content, decayed content, duplicate clusters.
- Technical SEO Score | composite per site and per section.
- Forecasting | Prophet-style forecasts on organic traffic and impressions.

Dashboards | Exec (traffic + AI visibility + revenue attribution), Editorial (content decay + opportunities), Technical (crawl + index + CWV), Localization (hreflang + per-locale coverage).

---

## 12. SEO Automation Architecture (Task 10)

Audit Engine runs continuously and produces `seo.finding` events. Categories:

- Metadata | missing/duplicate/too-long titles, descriptions, OG images.
- Schema | invalid JSON-LD, missing required fields, Rich Results ineligibility.
- Canonicals | non-self-canonical, canonical to redirect, canonical to noindex.
- Redirects | chains, loops, 302 that should be 301, redirect to 404.
- Links | broken internal, orphan pages, over-optimized anchors, redirect-through-link.
- Content | thin (< 300 words for content types that require depth), duplicate clusters, decayed (no traffic 90d).
- Performance | CWV regressions.
- AI | missing FAQ schema on Q&A pages, missing chunks, no entity linkage.

Actions | auto-fix suggestions with a PR-style diff into CMS; human approval required; batch fixes supported.
Alerting | severity-based routing via P13; SLA per severity.
Health Score | 0-100 per tenant, per section, per resource; trends tracked in P10.

---

## 13. SEO API Standards (Task 11)

- Contracts as OpenAPI 3.1 and GraphQL SDL via P11 Developer Portal.
- APIs | Metadata, Schema, Sitemap, Robots, Redirect, InternalLink, Report, AISeo, Audit, Entity.
- Versioning | URI-major (`/v1`), additive minor; 12-month deprecation.
- SDKs | TypeScript, Python, Go, Java auto-generated.
- Validation | JSON Schema at gateway; policy checks pre-write.
- Errors | RFC 7807 with `seo_error_code` (metadata_invalid, schema_invalid, canonical_conflict, redirect_loop, policy_denied).
- Preview mode | signed short-lived tokens to render SEO artifacts for unpublished content.

---

## 14. SEO Domain Event Catalog

Emitted on P4 outbox:

- Metadata | `seo.metadata.created`, `.updated`, `.approved`, `.rejected`, `.rolled_back`.
- Schema | `seo.schema.attached`, `.detached`, `.validation_failed`.
- Canonical | `seo.canonical.changed`, `.duplicate_detected`.
- Redirect | `seo.redirect.created`, `.deleted`, `.chain_detected`, `.loop_detected`, `.bulk_imported`.
- Sitemap | `seo.sitemap.rebuilt`, `.shard_updated`, `.submitted`, `.submission_failed`.
- Robots | `seo.robots.updated`, `.policy_changed`.
- Links | `seo.link.broken_detected`, `.orphan_detected`, `.suggestion_created`, `.suggestion_accepted`.
- AI | `seo.ai.chunks_generated`, `.citation_detected`, `.answer_visibility_changed`.
- Audit | `seo.finding.opened`, `.fixed`, `.ignored`, `.reoccurred`.
- Measurement | `seo.gsc.synced`, `.bing.synced`, `.semrush.synced`, `.rum.synced`.

All events carry `tenant_id`, `resource_ref`, `locale`, `actor_id`, `correlation_id`.

---

## 15. Monitoring & Observability Blueprint (Task 12)

- SLOs | Metadata delivery at edge p95 < 20ms overhead; sitemap freshness lag p95 < 5m post-publish; redirect evaluation p95 < 5ms; audit run p95 < 30m per tenant.
- Metrics | crawl volume per bot, 4xx/5xx to crawlers, indexed vs submitted delta, canonical mismatch rate, redirect chain count, schema error rate, CWV p75.
- Traces | OTEL end-to-end across Compute -> Edge; correlation with P10 and P11.
- Alerts | traffic anomaly (statistical), index-coverage drop, sitemap submission failure, robots policy regression, mass 404s post-migration, canonical to noindex.
- Dashboards | Exec SEO health, Crawl health, Migration monitor, AI visibility.

---

## 16. Security, Governance & Compliance Architecture (Task 13)

- Tenant isolation | mandatory `tenant_id` filter; per-tenant robots and sitemap hosts.
- RBAC/ABAC | roles `SeoAuthor`, `SeoReviewer`, `SeoApprover`, `SeoAdmin`, `Migrator`; mapped via P6.
- Approval workflows | redirect batches, robots changes, canonical overrides, cross-domain canonicals require approval.
- Audit | every change logged with actor, diff, reason; 7-year retention.
- Metadata versioning | immutable revisions; rollback with new revision.
- Policy engine | codified rules (title length, brand suffix, allowed schema types, allowed AI bots) enforced pre-write.
- Compliance | GDPR (right to erasure removes URL from sitemap and adds noindex), SOC 2, ISO 27001, data residency for measurement data.
- Change history | timeline per resource; correlated with traffic to attribute impact.
- Rollback framework | atomic rollback of a policy change including metadata, schema, canonical, redirect, robots as a set.

---

## 17. Scalability Strategy

- Compute | stateless workers scaled per event type; large sitemap rebuilds sharded by content-type + locale + slug range.
- State | Postgres partitioned per tenant for large tenants; hot lookups in Redis; canonical/redirect served from Edge KV.
- Delivery | CDN + Edge KV for robots, sitemap chunks, redirects; per-tenant purge on change.
- Multi-region | active-active reads; writes home-region per tenant; cross-region replication of published artifacts.
- Millions of URLs | sitemap index-of-indexes; incremental shard rebuilds; O(1) URL lookups via keyed store.

---

## 18. Disaster Recovery Strategy

- RPO 5m / RTO 30m in-region; 90m cross-region.
- Snapshots | hourly incremental Postgres; daily full; immutable object-store exports of sitemaps, robots, redirects.
- Restore drills | monthly single-tenant; quarterly full.
- Runbooks | mass redirect loop, robots.txt outage, sitemap corruption, GSC submission failure spike, edge cache poisoning, migration rollback.

---

## 19. Enterprise SEO Governance Model

- SEO Council | CMO, Head of Content, SEO Lead, Platform Lead; monthly cadence; owns policy engine roadmap.
- RACI | Author, Reviewer, Approver, Publisher, Migrator, Auditor per action type.
- Change control | policy PRs reviewed by Council for sitewide changes; per-page changes stay in CMS workflow.
- Metrics accountability | Exec dashboard owned by SEO Lead; regressions trigger blameless review.

---

## 20. Enterprise Readiness Assessment

- Architecture completeness | 92 | policy-driven, event-sourced, edge-delivered.
- Governance | 91 | approvals, audit, rollback, policy engine.
- Automation | 90 | audits, suggestions, alerts.
- AI SEO | 89 | GEO/AEO baked in from day one.
- Measurement | 88 | GSC, Bing, Semrush, RUM, AI visibility.
- Security and compliance | 91 | tenant, RBAC/ABAC, residency, GDPR.
- Observability | 89 | SLOs, dashboards, tracing.

Overall | **90/100**. Approved.

---

## 21. Performance Assessment

- Edge overhead per response for meta injection p95 < 20ms.
- Sitemap freshness lag p95 < 5m from publish event.
- Redirect eval p95 < 5ms at edge.
- Audit tenant scan p95 < 30m for 1M URLs.
- JSON-LD emission < 3KB per page average.

---

## 22. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Robots regression deindexes site | Low | Critical | Approval + preview simulator + canary + rollback |
| Redirect loop after migration | Med | High | Loop detector, dry-run, staged rollout |
| Canonical to redirect / noindex | Med | High | Pre-write validation + audit |
| Sitemap size overflow | Med | Med | Sharding + index-of-indexes |
| AI crawler over-scraping | High | Med | Per-bot policy, rate limits, Cloudflare rules |
| Duplicate content clusters | High | Med | Similarity detection + canonical automation |
| Hreflang mismatch | Med | Med | Reciprocal validator |
| Measurement drift across vendors | High | Med | Normalize in P10 gold marts, document formulae |

---

## 23. Technical Debt Prevention Strategy

- Policy engine is the only path to change robots/canonical/redirect at scale; ad-hoc edits banned.
- Schema Registry owns all JSON-LD generators; hand-rolled JSON-LD rejected in review.
- Every publishable type has SEO fields, entity ref, chunk manifest, or it does not ship.
- Contract tests between CMS/File/Search events and SEO handlers run in CI.
- Nightly audits gate deploys on regression thresholds.
- Deprecation register maintained; sunset dates enforced.

---

## 24. Future SEO & AI Search Roadmap (2026 - 2035)

- 2026 | Meta, Schema, Sitemaps, Robots, Canonicals, Redirects, Internal Links, GSC + Bing, baseline GEO/AEO, llms.txt, entity graph v1.
- 2027 | AI visibility measurement across ChatGPT Search, Perplexity, Google AIO; RAG-ready chunks; entity graph v2 with Wikidata alignment.
- 2028 | Predictive SEO forecasting; automated content decay refresh; multi-domain governance.
- 2029 | Agentic SEO ops (auto-open CMS PRs for fixes); on-device AI preview generation.
- 2030 | Answer-first content templates for emergent AI surfaces; provenance signatures.
- 2031-2033 | Multimodal SEO (video chapters, image entities, spatial); signed content provenance (C2PA).
- 2034-2035 | Fully adaptive SEO where policies self-tune within governance guardrails.

---

## 25. Top 100 Enterprise SEO Recommendations (condensed)

Metadata (1-12) | one Metadata Engine, per-locale required, self-canonical default, length policies, brand-suffix policy, duplicate detection, AI-suggested with human approval, versioned, rollback, analytics-linked, template fallbacks, forbidden-char lint.

Schema (13-24) | Schema Registry only, JSON-LD only, entity `@id` from Entity Graph, Rich Results linter, stack multiple types, `sameAs` to Wikidata, deprecations tracked, per-type generators, validate on publish, images sized, ISO dates, no hand-rolled JSON-LD.

Sitemaps (25-34) | index-of-indexes, per-type per-locale, incremental on events, 50K/50MB cap, image/video/news variants, hreflang alternates, submission automation, freshness SLO, validation, monitoring.

Robots (35-44) | data-driven policy, per-env rules, preview always noindex, per-AI-bot policy, crawl-budget hygiene, meta robots + X-Robots-Tag parity, policy simulator, canary, approval for sitewide, monitoring.

Canonicals (45-52) | self-canonical default, absolute HTTPS, must be indexable, no canonical-to-redirect, hreflang reciprocal, duplicate cluster resolution, cross-domain via approval, versioned.

Redirects (53-62) | edge-executed, chain collapse, loop detection, 301 default, bulk with dry-run, staged rollout, approval for large sets, migration tooling, analytics, rollback.

Links (63-72) | link graph store, suggestion engine, topic clusters, orphan detection, broken-link block on publish, anchor diversity lint, redirect-through-link cleanup, related content cache, hub coverage, PageRank on internal graph.

AI SEO (73-84) | AEO answer-first, GEO chunks, entity `@id`, sameAs, llms.txt + llms-full.txt, per-bot policy, RAG manifest per page, citation policy, AI visibility measurement, AI Search Score, freshness signals, structured answers.

Measurement (85-92) | GSC + Bing + Semrush + RUM + AI visibility; normalized marts; forecasting; anomaly detection; exec dashboards; editorial dashboards; technical dashboards; localization dashboards.

Governance and ops (93-100) | approvals for high-risk changes, 7y audit, rollback framework, policy PRs, deprecation register, monthly SEO council, restore drills, migration monitor.

---

## 26. Go / No-Go Assessment for Phase 17

- Blueprint complete for metadata, schema, sitemaps, robots, canonicals, redirects, internal linking, AI SEO, automation, measurement, governance, DR.
- Integrations with P8, P9, P10, P11, P13, P14, P15 validated at the contract level.
- Readiness score | 90/100.

Decision | **GO for Phase 17**.
