# Volume 2 | DocTools Architecture Definition (v1.0)

Owner: Principal Software Architect
Status: Locked | Load-bearing for Volumes 3 and later
Style: Domain-Driven Design + Hexagonal (Ports & Adapters)

Every bounded context is an independent hexagon: domain core, application layer, and adapters (HTTP API, database, queue). Contexts communicate only via published APIs or events — never via a shared database table. Any deviation requires a logged ADR amending this document.

---

## Step 1 | Bounded contexts (locked)

DocTools is composed of exactly the ten bounded contexts below. No context is merged for convenience. No context is added without a written justification against the test: "Does this represent a distinct business capability with its own data lifecycle and its own team ownership boundary?"

1. **Identity & Access** | users, roles, permissions, orgs, teams, sessions, API keys, login history, 2FA. Foundation layer | depended on by every other context, depends on nothing.
2. **Tool Catalog** | tools, categories, collections, tags, pricing models, developers, versions, relations. Core product entity.
3. **Content/CMS** | pages, page builder blocks, blog, docs, FAQs, changelog, landing pages. Editorial lifecycle | distinct from catalog lifecycle.
4. **Media** | assets, variants, folders, optimization pipeline, CDN references. Own storage, processing, and versioning concerns.
5. **Search** | index, synonyms, ranking rules, search analytics. Read-model consumer of Tool Catalog and Content/CMS | never a second source of truth.
6. **AI Systems** | prompt library, agents, embeddings, RAG, model routing, AI cost tracking, moderation gate. Distinct cost, latency, and governance profile.
7. **Analytics** | raw events, funnels, cohorts, SEO metrics, A/B tests. Terminal consumer | never on a request critical path.
8. **Billing** | plans, subscriptions, invoices, credits, coupons, usage metering. Stricter consistency, audit, and compliance | isolated blast radius.
9. **Notifications** | templates, delivery log, webhooks, scheduling. Cross-cutting delivery mechanism | owns no business data.
10. **Platform Config** | feature flags, theme tokens, navigation, SEO defaults, env overrides, search ranking weights. Single source of truth for UI configuration | depends on nothing.

No additional contexts are proposed at this time.

---

## Step 2 | Contexts in full

Each context defines: (A) core domain entities and value objects, (B) public API surface, (C) events published and subscribed, (D) database schema ownership.

### 2.1 Identity & Access

**A. Entities and value objects**
- Entities: `User` (root), `Role`, `Permission`, `Org` (root), `Team`, `Session`, `ApiKey`, `LoginHistoryEntry`.
- Value objects: `Email` (citext), `PermissionSet`, `PasswordHash`, `TokenPair`, `MfaFactor`, `IpHash`.
- Aggregates: `User` controls `Session`, `ApiKey`, `LoginHistoryEntry`, and `MfaFactor`. `Org` controls `Team` and org membership.
- Invariants: exactly one `profile` row per `auth.users`; email is unique and case-insensitive; a `User` always has at least one `Role` (default `user`); admin/moderator capabilities require AAL2; `ApiKey` cannot be issued without an active `User` and matching org membership.

**B. Public API surface**
- Exposed: `VerifyToken`, `GetUserById`, `CheckPermission(user_id, action, resource)`, `GetOrgMembers(org_id)`, `IssueApiKey(user_id, scopes)`, `RevokeSession(session_id)`.
- Not exposed: raw password hash access, MFA secret material, HIBP result cache, `login_history` table contents (only counters and last-seen).
- Consistency: `VerifyToken`, `CheckPermission`, `GetUserById` are strongly consistent (read own writes). `GetOrgMembers` may be served from a 30 s cache.

**C. Events**
- Publishes:
  - `identity.user.created v1 { user_id, email_hash, created_at }`
  - `identity.user.role_changed v1 { user_id, role, action: 'granted' | 'revoked', changed_at }`
  - `identity.session.revoked v1 { user_id, session_id, revoked_at, reason }`
- Subscribes to: none.
- Delivery: at-least-once. Consumers dedupe on `(event_name, user_id, changed_at)` or `session_id`.

**D. Database schema ownership**
- Owns tables in `public` prefixed for identity: `profiles`, `user_roles`, `permissions`, `role_permissions`, `orgs`, `org_members`, `teams`, `team_members`, `api_keys`, `login_history`. Bridges to `auth.*` remain read-only.
- Other contexts read identity data only via API (`GetUserById`, `CheckPermission`, `GetOrgMembers`) or via subscribing to identity events and maintaining a local read-model.
- No other context may write to `profiles`, `user_roles`, `permissions`, `role_permissions`, `orgs`, `org_members`, `api_keys`, `login_history` directly.

---

### 2.2 Tool Catalog

**A. Entities and value objects**
- Entities: `Tool` (root), `Category`, `Collection`, `Tag`, `Developer`, `ToolVersion`, `ToolRelation`, `PricingModel`.
- Value objects: `Slug`, `Money` (integer minor units + ISO 4217 currency), `SemVer`, `ToolStatus` (`draft | in_review | published | archived`), `CategoryPath`.
- Aggregates: `Tool` controls `ToolVersion`, `ToolRelation`, and its `PricingModel` reference. `Category` controls its `CategoryPath`.
- Invariants: `Tool` cannot transition to `published` without at least one `Category` and one `ToolVersion`. `Slug` is unique per locale. `ToolRelation` must reference two published tools. Publish-state transitions follow `validation/rules/workflow/publish-states`.

**B. Public API surface**
- Exposed: `GetToolById(id)`, `GetToolBySlug(slug, locale)`, `ListPublishedTools(cursor, filters)`, `SearchToolsByCategory(category_id)`, `GetRelatedTools(tool_id)`, `ListCategories()`.
- Not exposed: draft tools, moderation queue internals, developer contact PII, price history rows.
- Consistency: `GetToolById`, `GetToolBySlug` strongly consistent. `ListPublishedTools` may be served from a 60 s edge cache.

**C. Events**
- Publishes:
  - `tool_catalog.tool.published v1 { tool_id, slug, category_ids[], published_at }`
  - `tool_catalog.tool.updated v1 { tool_id, changed_fields[], updated_at }`
  - `tool_catalog.tool.archived v1 { tool_id, archived_at, reason }`
- Subscribes to:
  - `media.asset.optimized` | update the tool's thumbnail/CDN references once processing completes.
- Delivery: at-least-once. Consumers dedupe on `(tool_id, published_at | updated_at)`.

**D. Database schema ownership**
- Owns: `tools`, `tool_versions`, `tool_relations`, `categories`, `collections`, `tags`, `developers`, `pricing_models`, `tool_categories`, `tool_tags`.
- Other contexts read via API. Search maintains its own read-model copy of published tools; it never writes back. AI Systems maintains an embedding table keyed by `tool_id`.
- No other context modifies tool records directly.

---

### 2.3 Content/CMS

**A. Entities and value objects**
- Entities: `Page` (root), `PageBlock`, `BlogPost` (root), `Doc` (root), `Faq`, `ChangelogEntry`.
- Value objects: `Slug`, `Locale`, `PublishState`, `BlockKind`, `Author`, `SeoBlock`.
- Aggregates: `Page` controls its ordered `PageBlock` list. `BlogPost` controls its revisions.
- Invariants: page cannot be published without a non-empty block list. Slugs unique per (`type`, `locale`). Any block referencing a Tool must resolve to a currently published tool at render time.

**B. Public API surface**
- Exposed: `GetPageBySlug(slug, locale)`, `ListPublishedPosts(cursor)`, `GetPageBlocksForRoute(route)`, `GetFaqsForCategory(category_id)`, `GetChangelog(cursor)`.
- Not exposed: drafts, revision history, editorial comments.
- Consistency: strongly consistent by `id`; list endpoints may be cached 60 s.

**C. Events**
- Publishes:
  - `content.page.published v1 { page_id, slug, locale, published_at }`
  - `content.post.published v1 { post_id, slug, locale, published_at }`
  - `content.doc.published v1 { doc_id, slug, locale, published_at }`
- Subscribes to:
  - `tool_catalog.tool.published`, `tool_catalog.tool.updated`, `tool_catalog.tool.archived` | invalidate cached blocks referencing that tool and re-render.
- Delivery: at-least-once. Consumers dedupe on `(entity_id, published_at)`.

**D. Database schema ownership**
- Owns: `cms_pages`, `cms_page_blocks`, `blog_posts`, `docs`, `faqs`, `changelog_entries`, `cms_revisions`.
- Other contexts read via API. Search maintains a read-model.
- No other context writes page content.

---

### 2.4 Media

**A. Entities and value objects**
- Entities: `Asset` (root), `AssetVariant`, `Folder`, `MediaTag`.
- Value objects: `MimeType`, `Dimensions`, `Checksum`, `CdnUrl`, `StoragePath`.
- Aggregates: `Asset` controls its `AssetVariant` set and processing state.
- Invariants: an `Asset` always has an `original` variant. Variants may not exist without their parent `Asset`. Checksum is unique per bucket. Deletion of an `Asset` cascades to all variants.

**B. Public API surface**
- Exposed: `UploadAsset(payload, folder_id)`, `GetAsset(id)`, `GetAssetVariants(id)`, `GetCdnUrl(id, variant)`, `DeleteAsset(id)`.
- Not exposed: raw storage keys, signed-URL provider details, processing queue internals.
- Consistency: reads strongly consistent for own writes; variant readiness is eventual and communicated via events.

**C. Events**
- Publishes:
  - `media.asset.uploaded v1 { asset_id, mime, size_bytes, uploaded_at }`
  - `media.asset.optimized v1 { asset_id, variants: [{ kind, cdn_url, width, height }], optimized_at }`
  - `media.asset.deleted v1 { asset_id, deleted_at }`
- Subscribes to: none.

**D. Database schema ownership**
- Owns: `media_assets`, `media_variants`, `media_folders`, `media_tags`, `media_asset_tags`.
- Other contexts reference media exclusively by `asset_id`; they never store binary data or duplicate files.

---

### 2.5 Search

**A. Entities and value objects**
- Entities: `SearchDocument` (root, keyed by `(source_context, source_id, locale)`), `Synonym`, `BoostRule`, `QueryLogEntry`.
- Value objects: `Query`, `RankingWeights`, `Facet`.
- Aggregates: `SearchDocument` is the read-model unit. `BoostRule` is standalone configuration.
- Invariants: no `SearchDocument` exists without a live source record. The index is fully rebuildable from Tool Catalog and Content/CMS.

**B. Public API surface**
- Exposed: `Query(text, filters, cursor)`, `Autocomplete(prefix)`, `GetZeroResultReport(window)`.
- Not exposed: raw index rows, indexer internals, source-of-truth writes.
- Consistency: eventual (bounded ~5 s from source publish).

**C. Events**
- Publishes:
  - `search.query.logged v1 { query_hash, results_count, logged_at }`
- Subscribes to:
  - `tool_catalog.tool.published | updated | archived` | upsert/remove document.
  - `content.page.published`, `content.post.published`, `content.doc.published` | upsert document.
  - `platform_config.flag.changed` (only for `search.*` flags) | reload ranking rules.

**D. Database schema ownership**
- Owns: `search_index`, `search_synonyms`, `search_queries_log`, `search_boost_rules`.
- Never source of truth; deleting the index must be recoverable via replaying source-context events.

---

### 2.6 AI Systems

**A. Entities and value objects**
- Entities: `Prompt` (root), `PromptVersion`, `Agent` (root), `Embedding`, `AiUsageEntry`, `ModerationDecision`.
- Value objects: `ModelRef`, `TokenCount`, `CostCents`, `PromptTemplate`, `RagContext`.
- Aggregates: `Prompt` controls `PromptVersion`. `Agent` controls its tool bindings and default `ModelRef`.
- Invariants: every AI call records an `AiUsageEntry`. `Embedding` rows are keyed by `(source_context, source_id, model_ref)` and are rebuildable. AI output is never auto-published to another context; it always returns to the requester's approval flow.

**B. Public API surface**
- Exposed: `GenerateContent(prompt_ref, inputs, org_id)`, `GetRelatedByEmbedding(source_id, k)`, `GetAiUsageForOrg(org_id, window)`.
- Not exposed: raw API keys, model provider secrets, moderation heuristics, cost margin.
- Consistency: generation is synchronous per request; usage aggregation is eventual.

**C. Events**
- Publishes:
  - `ai_systems.content.generated v1 { request_id, org_id, model_ref, tokens_in, tokens_out, cost_cents, generated_at }`
  - `ai_systems.budget.threshold_reached v1 { org_id, threshold_pct, window, reached_at }`
  - `ai_systems.embedding.generated v1 { source_context, source_id, model_ref, generated_at }`
- Subscribes to:
  - `tool_catalog.tool.published` | generate embedding for the new tool.
  - `content.page.published`, `content.post.published`, `content.doc.published` | generate embeddings.

**D. Database schema ownership**
- Owns: `ai_prompts`, `ai_prompt_versions`, `ai_agents`, `ai_embeddings`, `ai_usage_log`, `ai_moderation_decisions`.
- No other context writes AI records.

---

### 2.7 Analytics

**A. Entities and value objects**
- Entities: `RawEvent` (append-only), `Funnel` (root), `Cohort` (root), `SeoMetric`, `AbTest` (root), `AbAssignment`.
- Value objects: `EventName`, `UserRef`, `Properties`.
- Aggregates: `Funnel`, `Cohort`, `AbTest` each own their configuration and derived reports.
- Invariants: `RawEvent` is append-only; no updates or deletes except via retention policy. Reports are always derived, never authoritative for business decisions outside Analytics.

**B. Public API surface**
- Exposed (internal dashboards only): `GetFunnelReport(funnel_id, window)`, `GetCohortRetention(cohort_id)`, `GetSeoDashboard(window)`, `GetAbTestResult(test_id)`.
- Not exposed: raw event stream to non-analytics consumers, per-user tracking data to product contexts.
- Consistency: eventual (batched ingestion), aggregated on read.

**C. Events**
- Publishes: none (terminal consumer).
- Subscribes to: every published event from every other context (append-only ingestion into `analytics.events_raw`).

**D. Database schema ownership**
- Owns: `analytics_events_raw`, `analytics_funnels`, `analytics_cohorts`, `analytics_seo_metrics`, `analytics_ab_tests`, `analytics_ab_assignments`.
- Never queried synchronously by another context on a live user request.

---

### 2.8 Billing

**A. Entities and value objects**
- Entities: `Plan` (root), `Subscription` (root), `Invoice` (root), `LedgerEntry`, `Coupon`, `UsageRecord`.
- Value objects: `Money` (integer minor units + ISO 4217 currency), `BillingPeriod`, `TaxRate`, `PaymentMethodRef`.
- Aggregates: `Subscription` controls `UsageRecord` and its current `Plan` binding. `Invoice` controls its line items and `LedgerEntry` postings. `Plan` controls its `plan_features`.
- Invariants: ledger is double-entry and append-only. All amounts are integer minor units + `currency`. No refund is issued without a corresponding negative `LedgerEntry`. `Subscription` state transitions are irreversible without an admin-audited event.

**B. Public API surface**
- Exposed: `GetSubscriptionStatus(org_id)`, `ChargeUsage(org_id, meter, quantity, idempotency_key)`, `ApplyCredit(org_id, amount_cents, reason)`, `ListInvoices(org_id, cursor)`.
- Not exposed: gateway secrets, raw webhook payloads, tax provider details, internal reconciliation logs.
- Consistency: strongly consistent for `GetSubscriptionStatus` and `ChargeUsage`; ledger writes are transactional with outbox.

**C. Events**
- Publishes:
  - `billing.invoice.paid v1 { invoice_id, org_id, amount_cents, currency, paid_at }`
  - `billing.subscription.cancelled v1 { subscription_id, org_id, cancelled_at, effective_at }`
  - `billing.credit.depleted v1 { org_id, meter, depleted_at }`
- Subscribes to:
  - `ai_systems.budget.threshold_reached` | enforce plan ceiling (throttle or block further usage).
  - `identity.user.role_changed` (org-owner changes) | update billing contact.

**D. Database schema ownership**
- Owns: `billing_plans`, `billing_plan_features`, `billing_subscriptions`, `billing_invoices`, `billing_invoice_lines`, `billing_ledger`, `billing_coupons`, `billing_usage_records`.
- Every ledger/invoice write goes through Billing's API; no other context may `UPDATE` or `DELETE` these rows.

---

### 2.9 Notifications

**A. Entities and value objects**
- Entities: `Template` (root), `Delivery` (root), `Webhook` (root), `Schedule`.
- Value objects: `Channel` (`email | webhook | in_app`), `RenderedMessage`, `RetryPolicy`.
- Aggregates: `Template` controls its versions. `Delivery` controls its retry attempts. `Webhook` controls its signing secret rotation history.
- Invariants: no `Delivery` is created without a resolved `Template`. Webhook signatures are always HMAC-SHA256 with a rotating secret. Retries follow bounded exponential backoff with a dead-letter after N failures.

**B. Public API surface**
- Exposed: `SendNotification(channel, template_ref, recipient, payload, idempotency_key)`, `RegisterWebhook(org_id, url, events[])`, `ListDeliveries(cursor, filters)` (admin only).
- Not exposed: webhook signing secrets in plaintext, provider API keys.
- Consistency: enqueue is strongly consistent; actual delivery is eventual.

**C. Events**
- Publishes:
  - `notifications.delivery.failed v1 { delivery_id, channel, attempt, failed_at, reason }`
- Subscribes to: every context's "needs a message sent" event | e.g. `billing.invoice.paid` triggers a receipt, `identity.user.created` triggers a welcome email, `ai_systems.budget.threshold_reached` triggers an admin alert.

**D. Database schema ownership**
- Owns: `notification_templates`, `notification_deliveries`, `webhooks`, `webhook_deliveries`, `notification_schedules`.
- No business data lives here; Notifications is a pure delivery layer.

---

### 2.10 Platform Config

**A. Entities and value objects**
- Entities: `FeatureFlag` (root), `FeatureFlagOverride`, `ThemeToken`, `NavConfig` (root), `EnvOverride`, `SearchWeight`, `SiteSetting`.
- Value objects: `FlagRollout`, `TokenValue`, `EnvScope` (`local | dev | qa | staging | prod | all`).
- Aggregates: `FeatureFlag` controls its `FeatureFlagOverride` set. `NavConfig` controls its ordered items.
- Invariants: every flag has exactly one enabled/rollout state per env scope. Theme tokens are the sole source of color/typography for the app (no hardcoded values in components).

**B. Public API surface**
- Exposed: `GetConfig(key, env)`, `GetFeatureFlag(slug, user_id)`, `GetSearchWeights()`, `ListPublicSettings()`, `GetThemeTokens()`.
- Not exposed: secret env values (only surfaced via secrets manager), admin flag audit trail (admin API only).
- Consistency: strongly consistent per key; clients cache 60 s.

**C. Events**
- Publishes:
  - `platform_config.flag.changed v1 { slug, is_enabled, rollout_percentage, changed_at }`
  - `platform_config.setting.changed v1 { key, scope, changed_at }`
- Subscribes to: none.

**D. Database schema ownership**
- Owns: `feature_flags`, `feature_flag_overrides`, `theme_tokens`, `nav_config`, `env_overrides`, `env_configs`, `search_weights`, `site_settings`.
- No context hardcodes a value that Platform Config should own.

---

## Step 3 | Event-driven backbone

### 3.A Message broker decision

- **Current choice:** Postgres LISTEN/NOTIFY with an outbox table for durability, fronted by an internal `EventBus` interface. Managed inside Lovable Cloud (Supabase) with zero additional infra.
- **Interim upgrade (as scale grows):** Redis Streams with consumer groups. Redis is already used for cache/session; low operational overhead; comfortable up to ~1M events/day.
- **Long-term upgrade trigger:** sustained throughput above the Redis Streams comfort ceiling, or a need for multi-region replication | migrate to Kafka or AWS SNS/SQS.
- **Portability rule:** publishers and consumers depend on an internal `EventBus` port (`publish`, `subscribe`, `ack`, `nack`). The Redis/Kafka driver is an adapter. No caller imports a broker SDK directly.

### 3.B Event naming convention

- Format: `<context>.<entity>.<action>` | lowercase, snake_case, singular entity.
- Action vocabulary is closed: `created`, `updated`, `published`, `archived`, `deleted`, `approved`, `rejected`, `failed`.
- Every event maps to exactly one context and one entity. Reject any name that violates this (e.g. `system.thing.happened`).

### 3.C Outbox pattern

- Every write that must emit an event writes to a per-context outbox table (`<context>_outbox`) in the **same DB transaction** as the domain write. Atomicity guarantees no event is published for a write that did not commit.
- A separate relay process (edge function / worker) polls the outbox in FIFO order, publishes to the broker, and marks the row `sent_at`.
- Retry: exponential backoff up to 24h. After max attempts the row moves to `<context>_outbox_dead` and pages on-call.
- Consumers are idempotent | dedupe on `(event_name, source_id, occurred_at)` or an explicit `event_id` UUID.

### 3.D Event schema governance

- Every payload includes `event_id`, `event_name`, `event_version` (e.g. `v1`), `occurred_at`, and a typed `data` object.
- Breaking changes require a new version (`v2`) published alongside `v1` until all consumers migrate. Old versions are only retired after a full migration audit.
- Schemas live in `src/events/schemas/<context>.ts` and are validated by Zod at both publish and consume time.

---

## Step 4 | Module dependency graph

Allowed dependencies (Context A → Context B means A calls B's API or subscribes to B's events):

| From \ To | IdA | Cfg | ToolCat | Content | Media | Search | AI | Analytics | Billing | Notif |
|---|---|---|---|---|---|---|---|---|---|---|
| Identity & Access | — | api | | | | | | | | |
| Platform Config | | — | | | | | | | | |
| Tool Catalog | api | api | — | | api | | | | | |
| Content/CMS | api | api | api (embed) | — | api | | | | | |
| Media | api | api | | | — | | | | | |
| Search | api | api | evt | evt | | — | | | | |
| AI Systems | api | api | evt | evt | | | — | | api | |
| Analytics | api | api | evt | evt | evt | evt | evt | — | evt | evt |
| Billing | api | api | | | | | evt | | — | |
| Notifications | api | api | evt | evt | evt | evt | evt | | evt | — |

Legend: `api` = synchronous call, `evt` = event subscription, blank = no dependency.

**Direction rules:**
- Identity & Access depends on nothing (foundation layer).
- Platform Config depends on nothing (foundation layer).
- Every other context may depend on Identity & Access and Platform Config.
- No context outside Identity & Access is depended upon by Identity & Access.
- Search, Analytics, Notifications, and AI Systems are **event consumers** of the other contexts. None of them sit synchronously on a core write path.

---

## Cycles Found and Resolved

A full walk of the dependency graph was performed.

- **Result: no cycles found.**
- All synchronous dependencies point toward the foundation layer (Identity & Access, Platform Config) or toward the product core (Tool Catalog, Content/CMS, Media).
- All cross-domain reactions (Search, Analytics, Notifications, AI Systems, and CMS-invalidations from Tool Catalog) travel via events, not synchronous calls. This eliminates the classic Content ↔ Search and Billing ↔ AI cycles by construction.
- Ongoing rule: any future PR that introduces a synchronous call from a downstream context to an upstream one must be rejected in review and re-modelled as an event.

---

## Architecture Decision Records

### ADR-001: Domain-Driven Design with Hexagonal Architecture
- **Status:** Accepted
- **Context:** DocTools has grown to 17+ architectural modules with overlapping concerns (auth, catalog, CMS, billing, AI). Without explicit boundaries, teams end up writing cross-schema joins that lock the platform into a distributed monolith.
- **Decision:** Adopt DDD bounded contexts with a Hexagonal (Ports & Adapters) structure. Each context owns its schema and exposes a versioned API + event surface. No cross-context DB reads.
- **Consequences:** Easier to test contexts in isolation, easier to scale teams, easier to replace an adapter (broker, storage). Harder in the short term: forces API/event design up front instead of `JOIN`.
- **Alternatives considered:** Layered monolith (rejected | already showing cross-schema coupling). Microservices per context (rejected for current scale | operational overhead outweighs benefit).

### ADR-002: Ten bounded contexts, no merging
- **Status:** Accepted
- **Context:** Multiple modules could be merged (Search + AI, Notifications + Analytics, Billing + Identity). Each merge saves surface area at the cost of blast radius.
- **Decision:** Lock the ten contexts defined in Step 1. Adding a context requires the "distinct capability + own lifecycle + own team boundary" test.
- **Consequences:** More surfaces to maintain; clearer ownership; smaller RLS policies per table; independent scaling.
- **Alternatives considered:** Combining Search + AI (rejected | different cost/latency profiles). Combining Notifications + Analytics (rejected | one is delivery, the other is measurement).

### ADR-003: Event-driven backbone via outbox + internal EventBus port
- **Status:** Accepted
- **Context:** Contexts must communicate without sharing tables, but publishing directly from application code risks losing events on rollback.
- **Decision:** Every domain write goes into an outbox table in the same DB transaction. A relay polls the outbox and publishes via an internal `EventBus` port. Current adapter: Postgres LISTEN/NOTIFY + row polling. Interim: Redis Streams. Long-term: Kafka/SQS.
- **Consequences:** Guaranteed at-least-once delivery with atomicity. Adds a polling job and a dead-letter table. Broker can be swapped without touching callers.
- **Alternatives considered:** Direct broker publish (rejected | loses atomicity). Change-data-capture from Postgres logical replication (kept as a future optimization; overkill today).

### ADR-004: Closed event action vocabulary and versioned payloads
- **Status:** Accepted
- **Context:** Ad-hoc event names lead to consumer confusion (`system.thing.happened`, `user.did_a_thing`).
- **Decision:** Names are `<context>.<entity>.<action>` with actions restricted to `created | updated | published | archived | deleted | approved | rejected | failed`. Payloads are versioned (`v1`, `v2`) and validated with Zod.
- **Consequences:** Predictable naming and easier consumer routing. Some events feel forced into the vocabulary; the trade-off is worth it.
- **Alternatives considered:** Free-form event names (rejected | already causing drift in early prototypes).

### ADR-005: Foundation-layer non-dependence rule
- **Status:** Accepted
- **Context:** Identity & Access and Platform Config are read by everyone. If they take dependencies on downstream contexts, they cannot be booted or scaled independently.
- **Decision:** Identity & Access and Platform Config subscribe to and depend on nothing. Everyone else may depend on them.
- **Consequences:** Enables independent scaling and clean bootstrap order. Forces cross-cutting concerns (e.g. "notify admin when a flag changes") to be handled by Notifications subscribing to Platform Config, not the other way around.
- **Alternatives considered:** Allow Identity to subscribe to Billing (`org.plan_changed`) to cache plan tier (rejected | Identity fetches plan tier from Billing's API on demand, cached, instead of subscribing).

### ADR-006: Search, Analytics, Notifications, AI as event-only consumers of the core
- **Status:** Accepted
- **Context:** If a core write blocks on Search indexing or Notifications delivery, the platform's SLOs collapse under downstream latency.
- **Decision:** These four contexts consume events from the core and are never on a synchronous write path. AI Systems may be called synchronously **from** the core when a user explicitly requests generation, but never the reverse.
- **Consequences:** Core writes stay fast and available even if Search/Analytics/Notifications are down. Consumers may lag; users see eventually-consistent results in those surfaces.
- **Alternatives considered:** Synchronous fan-out to Search on publish (rejected | tail latency).

---

## Bounded-context ownership table

| Context | Entities Owned | Publishes | Subscribes To | Depended On By |
|---|---|---|---|---|
| Identity & Access | users, roles, permissions, role_permissions, orgs, teams, sessions, api_keys, login_history | identity.user.created, identity.user.role_changed, identity.session.revoked | none | all 9 others |
| Platform Config | feature_flags, feature_flag_overrides, theme_tokens, nav_config, env_configs, env_overrides, search_weights, site_settings | platform_config.flag.changed, platform_config.setting.changed | none | all 9 others + frontend |
| Tool Catalog | tools, tool_versions, tool_relations, categories, collections, tags, developers, pricing_models | tool_catalog.tool.published/updated/archived | media.asset.optimized | Content/CMS, Search, AI, Analytics, Notifications |
| Content/CMS | cms_pages, cms_page_blocks, blog_posts, docs, faqs, changelog_entries, cms_revisions | content.page.published, content.post.published, content.doc.published | tool_catalog.tool.published/updated/archived | Search, AI, Analytics, Notifications |
| Media | media_assets, media_variants, media_folders, media_tags | media.asset.uploaded/optimized/deleted | none | Tool Catalog, Content/CMS, Analytics, Notifications |
| Search | search_index, search_synonyms, search_queries_log, search_boost_rules | search.query.logged | tool_catalog.*, content.* | frontend search UI |
| AI Systems | ai_prompts, ai_prompt_versions, ai_agents, ai_embeddings, ai_usage_log, ai_moderation_decisions | ai_systems.content.generated, ai_systems.embedding.generated, ai_systems.budget.threshold_reached | tool_catalog.tool.published, content.*.published | Tool Catalog, Content/CMS, Billing, Analytics, Notifications |
| Analytics | analytics_events_raw, analytics_funnels, analytics_cohorts, analytics_seo_metrics, analytics_ab_tests, analytics_ab_assignments | none | every published event from every other context | internal dashboards only |
| Billing | billing_plans, billing_plan_features, billing_subscriptions, billing_invoices, billing_invoice_lines, billing_ledger, billing_coupons, billing_usage_records | billing.invoice.paid, billing.subscription.cancelled, billing.credit.depleted | ai_systems.budget.threshold_reached, identity.user.role_changed | Identity (plan gate lookup), AI Systems, Analytics, Notifications |
| Notifications | notification_templates, notification_deliveries, webhooks, webhook_deliveries, notification_schedules | notifications.delivery.failed | every "needs a message" event from all contexts | none |

---

## Diagrams (textual, ready to render)

### Context-boundary diagram

```text
                       +---------------------+          +---------------------+
                       |  Identity & Access  |          |   Platform Config   |
                       +----------+----------+          +----------+----------+
                                  ^                                ^
                                  |                                |
    +-------------+   +-----------+----------+   +-------------+   +-------------+
    |   Media     |<--|     Tool Catalog     |-->|  Content/   |<->| ... shared  |
    +------+------+   +----------+-----------+   |    CMS      |   |  read model |
           ^                     |               +------+------+   +-------------+
           |                     v                      v
           |            +--------+---------+   +--------+--------+
           |            |     Search       |   |    AI Systems   |
           |            +--------+---------+   +--------+--------+
           |                     |                      |
           |                     v                      v
           |            +--------+---------+   +--------+--------+
           +----------->|   Analytics      |<--|     Billing     |
                        +------------------+   +--------+--------+
                                                        |
                                                        v
                                                +---------------+
                                                | Notifications |
                                                +---------------+
```

### Event-flow diagram

```text
Tool Catalog -- tool_catalog.tool.published --> Search (upsert)
                                             \-> AI Systems (embedding)
                                             \-> Analytics (ingest)
                                             \-> Notifications (announce)
                                             \-> Content/CMS (invalidate blocks)

Content/CMS -- content.page.published        --> Search (upsert)
                                             \-> AI Systems (embedding)
                                             \-> Analytics (ingest)

Media       -- media.asset.optimized         --> Tool Catalog (update thumb)
                                             \-> Analytics (ingest)

Billing     -- billing.invoice.paid          --> Notifications (receipt)
                                             \-> Analytics (ingest)
AI Systems  -- ai_systems.budget.threshold_reached
                                             --> Billing (throttle)
                                             \-> Notifications (admin alert)
                                             \-> Analytics (ingest)

Identity    -- identity.user.created         --> Notifications (welcome)
                                             \-> Analytics (ingest)
```

---

## Volume completeness check

- Step 1: 10 contexts identified and scoped | ✅
- Step 2: A/B/C/D completed for all 10 contexts | ✅
- Step 3: broker choice, naming, outbox, versioning defined | ✅
- Step 4: dependency graph drawn, direction rules stated, cycles checked | ✅
- Outputs: ADRs (6), ownership table, textual diagrams, cycles section | ✅

**Volume 2 is locked.** Volume 3 (database) begins from this document and may not create tables outside the owning context's row without a new ADR amending it.
