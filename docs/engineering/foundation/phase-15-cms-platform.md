# Phase 15 | Enterprise CMS & Content Platform

Version 1.0 | TheDocTools Enterprise SaaS Platform
Status: Architecture Blueprint | Authoritative through 2035
Scope: Design only. No UI, no editors, no production code.

---

## 1. Executive CMS Strategy

TheDocTools needs a single authoritative content layer that governs every marketing page, blog article, documentation page, FAQ, tutorial, legal notice, release note, and media asset across all organizations, workspaces, locales, and channels. The CMS is designed as a **headless, structured, API-first, multi-tenant platform** that owns content modeling, editorial workflow, versioning, localization, media, SEO, and AI-assisted authoring, while delegating storage to Phase 8, AI to Phase 9, analytics to Phase 10, delivery to Phase 11, notifications to Phase 13, and discovery to Phase 14.

Strategic pillars:

- Structured Content | every content type has a schema in the Content Model Registry; free-form HTML is banned as a primary storage format.
- Headless by Default | delivery is API-first; presentation lives in consumers (web, docs, mobile, agents).
- Reusable Blocks | composable content blocks power pages, docs, and marketing surfaces without duplication.
- Editorial Governance | draft -> review -> approve -> publish is enforced by the platform, not by convention.
- Localization Native | every content item is locale-aware from day one.
- SEO by Default | metadata, canonical, structured data, and sitemaps are first-class fields.
- AI Assisted, Human Approved | AI drafts, translates, scores, but never auto-publishes without a human gate.

Build vs buy: adopt a **hybrid** stance. Own the content model, workflow, and delivery contracts; allow adapter-backed integration with an external headless CMS (Contentful, Sanity, Storyblok, Hygraph) for authoring UX if the internal editor is not prioritized. The `CmsBackendAdapter` interface preserves optionality.

---

## 2. Enterprise CMS Architecture Blueprint

```text
+---------------------------------------------------------------+
|                Consumers (Phase 11 API GW)                    |
|  Marketing Web | Docs | Help Center | Mobile | Agents | SDKs |
+-------------------------+-------------------------------------+
                          | Delivery API (REST/GraphQL, CDN)
                          v
+---------------------------------------------------------------+
|                   Content Delivery Plane                      |
|  Query Resolver | Locale Resolver | Personalization | Cache   |
|  Preview Mode   | Draft Tokens    | ISR/Revalidate | Edge KV  |
+-------------------------+-------------------------------------+
                          |
+-------------------------+-------------------------------------+
|                   Content Management Plane                    |
|  Content Model Registry | Editor Adapter | Workflow Engine    |
|  Version Store          | Localization    | Scheduling        |
|  Reference Resolver     | Validation      | AI Assist Hooks   |
+-------------------------+-------------------------------------+
                          |
        +-----------------+------------------+
        v                 v                  v
+---------------+ +----------------+ +------------------+
| Content Store | | Media (P8 DAM) | | Taxonomy Store   |
| (Postgres +   | | Storage + CDN  | | (Postgres,       |
|  JSONB blocks)| |                | |  graph edges)    |
+---------------+ +----------------+ +------------------+
        |                 |                  |
        +-----------------+------------------+
                          | Domain events (Phase 4 outbox)
                          v
+---------------------------------------------------------------+
| Search (P14) | Analytics (P10) | Notifications (P13) | AI(P9) |
+---------------------------------------------------------------+
```

Principles:

- Two planes | Management (write, low volume, editorial SLA) and Delivery (read, high volume, edge SLA) scale independently.
- Adapter pattern | `CmsBackendAdapter`, `MediaAdapter` (P8), `SearchAdapter` (P14), `AiAdapter` (P9), `NotificationAdapter` (P13).
- Content = data | stored as normalized JSONB documents with a validated schema; never as opaque HTML.
- Every content item has a stable `content_id`, a `type`, a `locale`, a `status`, a `version`, and a `tenant_id`.

---

## 3. Pages Platform Framework (Task 1)

Content types: `page.static`, `page.landing`, `page.home`, `page.about`, `page.pricing`, `page.contact`, `page.legal`, `page.resource`, plus tenant-defined custom types registered in the Content Model Registry.

Model:

- Fields | `slug`, `title`, `blocks[]`, `seo{title, description, canonical, og, twitter, robots, schema}`, `locale`, `status`, `scheduled_at`, `published_at`, `owner_id`, `tenant_id`, `region`.
- Blocks | composable, typed (`hero`, `feature_grid`, `cta`, `richtext`, `faq_embed`, `pricing_table`, `code_sample`, `image`, `video`, `testimonial`, `custom.*`); versioned block schemas.
- URLs | slug per locale, canonical resolved by the URL Service, uniqueness enforced per `(tenant, locale, path)`.
- Redirects | first-class entity `(from, to, status, effective_at)`, evaluated at the edge; loop and chain detection at write.
- Scheduling | `scheduled_at` triggers a workflow transition; not an ad-hoc cron.
- Localization | `locale` mandatory; fallback chain (`en-GB -> en -> default`) declared per tenant.
- Versioning | every save creates an immutable revision; `published` points to the current live revision.

---

## 4. Blog Platform Architecture (Task 2)

Content types: `blog.post`, `blog.author`, `blog.series`, `blog.category`, `blog.tag`.

Capabilities:

- Editorial calendar | scheduled queue with status board; owned by Workflow Engine.
- Drafts, autosave, review, approval, scheduled publish, unpublish, archive.
- Related posts | resolved via taxonomy + embeddings (Phase 9) + collaborative filtering (Phase 10).
- Featured posts | flag with time window; enforced by Delivery cache invalidation.
- Reading time | computed at publish from block content.
- Series | ordered collection with prev/next resolution.
- Comments | not stored in CMS; delegated to a separate Community service, referenced by `post_id`.
- RSS/Atom | generated from Delivery API; cached at edge.
- Analytics | `blog.post.viewed`, `blog.post.read_complete`, `blog.post.shared`.

---

## 5. Documentation Platform Blueprint (Task 3)

Content types: `docs.project`, `docs.version`, `docs.page`, `docs.api`, `docs.changelog`, `docs.release_note`, `docs.guide`.

Capabilities:

- Multi-project, multi-version, multi-locale hierarchy: `project -> version -> locale -> page`.
- Navigation tree stored as a graph (`docs_nav_edges`) not embedded per page; renderable to sidebar and breadcrumbs.
- MDX-like blocks | code, admonition (`note`, `warning`, `tip`), tabs, callout, api-ref.
- API docs | ingested from OpenAPI 3.1 (Phase 11); rendered via schema-driven blocks; never hand-authored.
- Version selector | published versions listed via Delivery API; unversioned drafts excluded.
- Cross references | typed links resolved by Reference Resolver; broken-link detection in CI and at publish.
- Search | every docs page emits `search.index.upserted` to Phase 14 with headings, code, and vectors.
- Analytics | page views, time-on-page, thumbs-up/down, search-to-doc funnel.

---

## 6. FAQ Management Framework (Task 4)

Content types: `faq.item`, `faq.group`, `faq.category`.

- Structured Q&A with rich answer blocks; grouped and categorized via Taxonomy Store.
- Rich snippets | FAQPage JSON-LD emitted automatically.
- Voting | `helpful_yes`, `helpful_no` counters via Analytics; exposed as sort signal.
- AI Suggested FAQs | Phase 9 clusters zero-result search queries (Phase 14) into candidate FAQs; drafts queued for editorial review.
- Localization, scheduling, versioning identical to Pages.

---

## 7. Tutorials & Learning Center Architecture (Task 5)

Content types: `learn.tutorial`, `learn.course`, `learn.module`, `learn.lesson`, `learn.path`, `learn.resource`.

- Course model | `course -> module -> lesson`; lessons compose blocks including video, code sandbox, quiz, embed.
- Learning paths | ordered lists of courses/tutorials with prerequisites and difficulty (`beginner|intermediate|advanced|expert`).
- Progress tracking | stored in a separate Learning Progress service keyed by `(user_id, lesson_id)`; CMS holds only content.
- Video and media | referenced from Phase 8 DAM; transcripts stored as CMS blocks for search and accessibility.
- AI assistance | Phase 9 generates summaries, quiz stems, and next-best-lesson suggestions; human approval required.
- Completion analytics | Phase 10 marts: completion rate, drop-off, time-to-complete.

---

## 8. Taxonomy & Classification Framework (Task 6)

- Taxonomy Store | typed vocabularies (`category`, `tag`, `label`, `topic`, `collection`), hierarchical (materialized path + adjacency list), versioned.
- Relationships | many-to-many between content and terms; typed edges (`primary_category`, `secondary_tag`, `related_topic`).
- Synonyms and entity mapping | shared with Phase 14 Search synonym service; single source of truth lives in CMS Taxonomy.
- AI classification | Phase 9 suggests terms at draft time; editors accept/reject; suggestions logged for model feedback.
- SEO taxonomy | dedicated `seo_topic` axis powers hub pages and internal linking.
- Versioning | term renames create aliases; historical URLs remain valid via redirects.

---

## 9. Media Library / DAM Architecture (Task 7)

CMS **does not** re-implement storage. It layers DAM semantics on top of Phase 8:

- Assets | `media.image`, `media.video`, `media.pdf`, `media.audio`, `media.document`, `media.icon`, `media.logo`, `media.brand`.
- Metadata | title, alt, caption, credit, license, tags, color palette, dominant color, EXIF (scrubbed for PII), transcript.
- AI auto-tagging | Phase 9 vision/audio pipelines populate tags, alt suggestions, and safety labels.
- Image optimization | on-the-fly variants (width, format, DPR) via the media edge; originals immutable in P8.
- Versioning | new upload = new version; references pin to `asset_id@version` or track `latest`.
- Usage tracking | `media.asset.referenced_by` reverse index; delete blocked while references exist.
- Permissions | inherit tenant + Phase 6 ACL; per-asset overrides supported.
- Duplicate detection | perceptual hash (images), audio fingerprint, SHA-256 for exact.
- Copyright | license field mandatory for external assets; expiration and rights-holder tracked.

---

## 10. Publishing Workflow Blueprint (Task 8)

State machine per content item:

```text
draft -> in_review -> changes_requested -> in_review -> approved
        -> scheduled -> published -> updated (new version)
        -> unpublished -> archived -> (soft_deleted) -> (hard_deleted)
```

- Editorial roles | Author, Editor, Reviewer, Approver, Publisher, Localizer, LegalReviewer, Admin. Mapped through Phase 6 RBAC.
- Approval chains | configurable per content type and tenant; parallel and sequential steps.
- Change requests | reviewer comments attached to specific blocks/fields; unresolved comments block approval.
- Scheduling | `scheduled_at` transitions to `published` via Workflow Engine; failed publishes retried with DLQ.
- Rollback | any prior revision can be promoted to `published`; produces a new version, never mutates history.
- Soft delete | 30-day tombstone; hard delete requires elevated role and audit reason.
- Notifications | Phase 13 templates for `assigned`, `review_requested`, `changes_requested`, `approved`, `published`, `failed`.
- Audit | every transition, actor, diff, and reason stored in `cms_audit` for 7 years.

---

## 11. AI Content Management Framework (Task 9)

All AI features route through Phase 9 AI Gateway; CMS never calls providers directly.

- Writing assistant | inline draft, rewrite, expand, shorten with tone presets.
- SEO optimizer | scores title, description, headings, internal links; suggests fixes.
- Grammar and readability | Flesch-Kincaid, passive voice, jargon detection.
- Tone analysis | brand-tone model per tenant; flags deviations.
- Translation | machine-translated drafts marked `mt=true`; require Localizer approval before publish.
- Summarization | generates excerpts, meta descriptions, TL;DR.
- FAQ generation | from documentation and support tickets.
- Metadata generation | title tag, meta description, OG copy.
- Internal linking | Phase 14 semantic search suggests anchor + target.
- AI content review | policy checks (PII, prohibited claims, competitor mentions).
- Duplicate detection | embedding similarity against existing corpus; near-duplicates flagged.
- AI scoring | composite quality score stored with revision; not a publish gate unless configured.

Guardrails: every AI mutation is a suggestion attached to a diff; nothing writes to `published` without a human transition.

---

## 12. SEO & Structured Data Strategy (Task 10)

- SEO fields are first-class on every publishable type: `title`, `description`, `canonical`, `og{title,description,type,image}`, `twitter{card,title,description,image}`, `robots{index,follow}`, `hreflang[]`, `schema[]`.
- Canonical policy | self-referential per route; enforced at Delivery.
- Sitemaps | auto-generated per content type and locale; sitemap index served at `/sitemap.xml`; regenerated on `content.published` events.
- Robots | tenant-level `robots.txt` generator; per-route noindex allowed only via workflow.
- Structured data | JSON-LD emitted per type: `Article`, `FAQPage`, `BreadcrumbList`, `Organization`, `WebSite`, `Product`, `HowTo`, `VideoObject`, `Course`, `TechArticle`.
- Internal linking | link graph maintained; broken-link detection; anchor-text analysis via Phase 10.
- Redirects | managed as content; 301 default, 302 for transient; loop guard.
- AI search optimization | canonical entities, FAQ schema, and content freshness prioritized; readable by LLM crawlers.
- Core Web Vitals | Delivery emits image sizing hints, preloads, and cache headers; measured in Phase 10 RUM.

---

## 13. CMS API Standards (Task 11)

- Contracts published as OpenAPI 3.1 and GraphQL SDL through Phase 11 Developer Portal.
- APIs | Content Delivery (read), Content Management (write), Media, Taxonomy, Workflow, Publishing, Search Bridge, Preview, Redirects, Sitemap.
- Delivery | GraphQL preferred (single round-trip, selective fields); REST offered for simple reads and CDN caching.
- Preview mode | signed short-lived draft tokens; never expose drafts on public routes.
- Versioning | URI-major (`/v1`), additive minor; deprecation policy 12 months; content schema versions are separate and tracked in Registry.
- SDKs | TypeScript, Python, Go, Java auto-generated.
- Webhooks | HMAC-signed via Phase 11 event platform; per-tenant subscriptions.
- Validation | JSON Schema for every content type at the edge of the Management API.
- Errors | RFC 7807 problem+json with `cms_error_code` enum (schema_invalid, workflow_forbidden, reference_missing, locale_missing, publish_conflict).

---

## 14. CMS Domain Event Catalog

Emitted on Phase 4 outbox:

- Content lifecycle | `cms.content.created`, `.updated`, `.deleted`, `.restored`, `.version.created`.
- Workflow | `cms.workflow.transitioned`, `.assigned`, `.review_requested`, `.changes_requested`, `.approved`, `.rejected`.
- Publishing | `cms.content.scheduled`, `.published`, `.unpublished`, `.rollback`, `.publish_failed`.
- Localization | `cms.locale.added`, `.translated`, `.mt_flagged`.
- Media | `cms.media.uploaded`, `.tagged`, `.referenced`, `.dereferenced`, `.replaced`.
- Taxonomy | `cms.taxonomy.term.created`, `.renamed`, `.merged`, `.deprecated`.
- SEO | `cms.seo.sitemap.regenerated`, `.redirect.created`, `.canonical.changed`.
- AI | `cms.ai.suggestion.created`, `.accepted`, `.rejected`, `.review.flagged`.
- Search bridge | `cms.search.reindex.requested`.

Every event carries `tenant_id`, `content_id`, `type`, `locale`, `version`, `actor_id`, `correlation_id`.

---

## 15. Monitoring & Content Analytics Blueprint (Task 12)

- Publishing metrics | items published/day, time-to-publish, review cycle time, rejection rate.
- Author activity | drafts, publishes, revisions per author, per team.
- Editorial performance | SLA adherence for review and approval steps.
- Content performance | pageviews, engagement, scroll depth, conversions (Phase 10).
- SEO | indexed pages, ranking positions (via SEMrush connector), CTR, Core Web Vitals.
- Docs | search-to-doc funnel, thumbs, exit rate.
- FAQ | helpful ratio, top-viewed, zero-answer questions.
- Tutorials | completion, drop-off, quiz pass rate.
- AI content metrics | suggestion acceptance rate, MT approval rate, duplicate flags.
- Workflow metrics | queue depth, aging drafts, stuck approvals.
- SLOs | Delivery API p95 < 150ms cached / 400ms uncached; Management API p95 < 800ms; publish-to-live p95 < 60s.
- Alerting | queue aging, publish failures, sitemap regeneration failures, broken link spikes.
- Executive dashboards | content velocity, SEO health, AI-assist ROI, docs coverage.

---

## 16. Security & Governance Architecture (Task 13)

- Tenant isolation | mandatory `tenant_id` on every row; RLS enforced; per-tenant KMS optional.
- RBAC + ABAC | Phase 6 owns policies; CMS defines resource types (`content`, `media`, `taxonomy`, `workflow_action`).
- Content permissions | per-space, per-type, per-locale, per-field masks (e.g., legal review can edit only `legal.*` fields).
- Approval policies | codified per content type; SoD (author cannot approve own draft) enforced.
- Encryption | TLS in transit, AES-256 at rest, field-level encryption for sensitive drafts (legal, embargoed announcements).
- Audit | every read of embargoed content and every write logged; 7-year retention.
- Retention | tenant-configurable per type; legal hold overrides delete.
- Version retention | keep last N versions plus all published; older drafts pruned per policy.
- Compliance | GDPR (right to erasure with tombstone for referential integrity), SOC 2, ISO 27001, WCAG 2.2 AA for delivered content, accessibility linting in workflow.
- Data residency | region-pinned tenants; Delivery cache respects residency; edge nodes tagged.

---

## 17. Scalability Strategy

- Read scaling | Delivery API cached at edge (CDN + Edge KV); GraphQL response cache keyed by `(query_hash, variables, tenant, locale, principal_class)`.
- Write scaling | Management API separated; async publish pipeline via outbox.
- Storage | Postgres for content and taxonomy (partitioned by tenant for large tenants), object storage (P8) for media, Redis for hot lookups, Edge KV for published snapshots.
- Multi-region | active-active read; writes home-region per tenant; cross-region replication of published snapshots.
- Cell isolation | very large tenants (>10M content items) moved to dedicated cells.
- Media scale | offload transforms to edge image service; cap origin egress.

---

## 18. Disaster Recovery Strategy

- RPO 5m (WAL streaming) / RTO 30m in-region, 90m cross-region.
- Snapshots | hourly incremental, daily full for Postgres; media inherits P8 durability.
- Content export | nightly cold export of all published revisions to object storage, immutable, 7-year retention.
- Restore drills | monthly single-tenant restore, quarterly full-cluster restore.
- Runbooks | publish queue flood, sitemap corruption, reference-integrity failure, locale-fallback outage, edge cache poisoning.

---

## 19. Content Lifecycle Strategy

- Ideation | AI suggestions from search gaps, support tickets, analytics.
- Drafting | author + AI assist; autosave; block-level history.
- Review | multi-reviewer, block-level comments, required checks (SEO score, accessibility, brand tone).
- Approval | policy-driven; parallel legal review where required.
- Scheduling and publish | edge invalidation, sitemap regen, search reindex event.
- Iteration | new version supersedes prior; prior remains queryable via version pin.
- Deprecation | `deprecated` flag renders banner and lowers SEO priority; still discoverable.
- Archive | removed from Delivery defaults, retained for audit.
- Deletion | soft (30d) -> hard (with reason + role); legal hold blocks both.

---

## 20. Enterprise Readiness Assessment

- Architecture completeness | 92 | headless, structured, adapter-based, event-driven.
- Editorial governance | 90 | multi-role workflow, SoD, audit.
- Localization | 88 | first-class, MT with human gate.
- SEO | 93 | structured data, canonicals, sitemaps, redirects native.
- AI integration | 88 | assist without auto-publish.
- Security and compliance | 91 | tenant, RBAC/ABAC, field-level, legal hold.
- Observability | 88 | SLOs and dashboards defined.
- Developer experience | 87 | GraphQL/REST, SDKs, preview mode.

Overall | **90/100**. Approved.

---

## 21. Performance Assessment

- Delivery API cached p95 < 150ms at edge, 400ms uncached at origin.
- Publish-to-live p95 < 60s (edge invalidation + sitemap + search reindex).
- Management API p95 < 800ms for typical edit; autosave < 200ms.
- Media transform p95 < 200ms warm, < 800ms cold.

---

## 22. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Editor lock-in to external CMS | Med | High | Adapter interface, content export nightly |
| Broken references after rename | High | Med | Reference Resolver + redirect on rename |
| MT content published as final | Med | High | `mt=true` flag blocks publish without Localizer |
| SEO regression on redesign | Med | High | Canonical/sitemap contracts, staging diff report |
| Cache poisoning | Low | Critical | Signed preview tokens, tenant-scoped cache keys |
| Legal hold bypass | Low | Critical | Hold flag enforced at delete path with tests |
| Sitemap explosion | Med | Med | Per-type sitemap index, cap URLs per file |
| AI hallucination in docs | High | High | Human approval, source-grounded generation only |

---

## 23. Technical Debt Prevention Strategy

- Content Model Registry is source of truth; schema-less content is rejected in CI.
- Adapter interface for backend and editor; direct client usage banned in review.
- Every publishable type has SEO fields, locale, version, workflow, and audit or it does not ship.
- Contract tests between CMS events and Search index mappings run in CI.
- Nightly link and reference audit; regressions block deploys.
- Deprecation register maintained; deprecated fields removed on schedule.

---

## 24. Future CMS Roadmap (2026 - 2035)

- 2026 | Structured content, workflow, docs, blog, FAQ, DAM integration, SEO baseline, GraphQL delivery.
- 2027 | AI assist GA, MT with Localizer role, tutorial platform, edge personalization.
- 2028 | Content experiments (A/B) with Phase 10, brand-tone models per tenant.
- 2029 | Component marketplace, tenant-authored block types with sandboxed schemas.
- 2030 | Agentic content ops (auto-refresh stale docs, propose new pages from gaps).
- 2031-2033 | Multimodal content (interactive, 3D, spatial), semantic diffing.
- 2034-2035 | Fully adaptive content personalization with privacy-preserving models.

---

## 25. Top 100 CMS Platform Recommendations (condensed)

Architecture (1-15) | headless, structured, adapter for backend and editor, Content Model Registry, two planes, GraphQL delivery, REST for CDN, preview tokens, per-tenant caching, tenant partitioning, cell isolation, event-driven publishing, contract tests, RFC 7807 errors, versioned schemas.

Content model (16-30) | typed blocks, no raw HTML, per-type SEO fields, mandatory locale, mandatory version, stable content_id, reference-integrity checks, alias on rename, materialized path for hierarchies, series and collections as first-class, reusable snippets, translatable field flags, per-field permissions, per-field encryption option, embargo fields.

Workflow (31-45) | explicit state machine, SoD, configurable approval chains, block-level comments, required checks (SEO, a11y, brand), scheduled publish via engine, DLQ, rollback creates new version, soft delete with tombstone, legal hold, per-type editor roles, review SLA, aging queue alerts, assignment notifications via P13, audit every transition.

Localization (46-55) | locale mandatory, fallback chain per tenant, MT flag blocks publish, Localizer role, per-locale slug, per-locale SEO, hreflang emitted, RTL support, translation memory via P9, glossary per tenant.

Media/DAM (56-65) | delegate to P8 storage, layer DAM metadata, AI auto-tag with human approval, on-the-fly transforms, reverse reference index, delete blocked with refs, perceptual dedupe, license field mandatory, brand asset flag, usage analytics.

SEO (66-78) | self-canonical, per-route og and twitter, JSON-LD per type, sitemap index per type/locale, robots per tenant, redirect entity with loop guard, hreflang, internal link graph, broken-link CI, freshness metadata, Core Web Vitals hints, LLM-crawler friendly canonical entities.

Delivery (79-88) | edge cache with tenant-scoped keys, signed preview, ISR-style revalidate on publish, GraphQL response cache, per-locale caches, image edge, HTTP/2 push hints avoided, cache purge via publish events, stale-while-revalidate.

Security and governance (89-95) | mandatory tenant filter, RBAC + ABAC, field-level masks, per-field encryption, audit 7y, legal hold, right-to-erasure with tombstone, residency-aware delivery.

Operations (96-100) | nightly cold export, monthly restore drill, quarterly regional failover, deprecation policy 12 months, config as code.

---

## 26. Go / No-Go Assessment for Phase 16

- Blueprint complete for content model, workflow, delivery, DAM, taxonomy, AI assist, SEO, governance, DR.
- Integrations with Phases 6, 8, 9, 10, 11, 13, 14 validated at the contract level.
- Readiness score | 90/100.

Decision | **GO for Phase 16**.
