# TheDocTools | Enterprise PostgreSQL Database Blueprint

Status: Phase 1 | Prompt 02 deliverable
Owners: Principal Database Architect, Enterprise Data Architect, DDD Lead, SRE
Target engine: PostgreSQL 17+ (Lovable Cloud / Supabase managed)
ORM boundary: Prisma-compatible schema conventions (no ORM code emitted here)
Horizon: 2026 to 2035+

This blueprint is the definitive data architecture reference for TheDocTools. It does not contain migrations, SQL DDL, or ORM models. It defines shape, rules, and rationale. All later backend phases implement against this document.

---

## 1. Executive Summary

TheDocTools is a multi-tenant, AI-first SaaS for document processing, developer/productivity/SEO tools, automation, CMS, CRM, billing, analytics, and enterprise APIs. The database is the system of record for identity, content, tool catalog, AI runs, commerce, and audit.

Objectives
- Single authoritative store for all durable state, with clear domain boundaries.
- Multi-tenant isolation strong enough for enterprise, SOC 2, ISO 27001, GDPR, and HIPAA-adjacent workloads.
- Horizontal read scale, vertical write scale, and predictable p95/p99 latency at 10M+ users and 100k+ orgs.
- AI-ready: vector search, embeddings lineage, prompt/version/eval traceability, credit ledger.
- Fully auditable, reversible (soft delete + PITR), and observable.

Business goals
- Support free, pro, team, and enterprise plans on the same schema without forks.
- Enable white-label / reseller tenants without physical splits until an enterprise contract requires it.
- Keep schema evolution non-breaking so mobile, web, public API v1, and SDKs can advance independently.

Scalability goals
- 10M users, 100k orgs, 10k tools, 1B+ tool runs, 100B+ analytics events (via rollups and cold storage).
- Sub-50 ms p95 for OLTP reads on tenant-scoped queries.
- Sub-200 ms p95 for hybrid (lexical + vector) search on catalog.

Security goals
- RLS on every tenant-scoped table. Deny by default. No table reachable without explicit `GRANT`.
- Roles table separate from profile. `has_role()` and `has_org_role()` SECURITY DEFINER helpers only.
- No PII in JSONB blobs used for indexing. Column-level encryption for high-sensitivity fields.

Data governance
- Every table has an owning bounded context, a retention class, a PII class, and a change-audit class.
- Every destructive change flows through the migration standard in section 19.

---

## 2. Database Architecture Overview

### 2.1 Topology
- Primary write node (regional).
- Two synchronous or quorum-committed replicas (HA).
- Async read replicas for reporting, search index build, and analytics rollups.
- Logical replication slots for CDC into the analytics/warehouse tier.
- Physical WAL archiving for PITR, retained 35 days.
- Cross-region async standby for DR (RPO <= 5 min, RTO <= 30 min).

### 2.2 Logical architecture
Domain-oriented schemas (section 3) grouped into four rings:
1. Foundation: `identity`, `tenancy`, `authz`, `audit`, `shared`.
2. Product core: `tools`, `cms`, `media`, `search`, `ai`.
3. Commerce and comms: `billing`, `notifications`, `integrations`.
4. Governance: `analytics`, `compliance`, `admin`, `ops`.

### 2.3 Physical architecture
- One physical database, many logical schemas.
- Hot tables in the default tablespace on NVMe. Cold audit/analytics on cheaper tablespace via partitioning.
- Declarative range partitioning by month for high-volume append-only tables (audit, analytics, ai_runs, outbox, notifications).
- HASH partitioning by `tenant_id` for very large multi-tenant tables at enterprise scale (deferred until >250 GB per table).

### 2.4 Data domains (bounded contexts)
Identity and Access, Tenancy, Tool Catalog, Content/CMS, Media, Search, AI Systems, Analytics, Billing, Notifications, Integrations, Platform Config, Compliance, Marketplace, Community. Ownership matrix in section 3.

### 2.5 HA and DR
- Synchronous quorum replicas in-region, async standby cross-region.
- Automated failover with connection routing via pooler (PgBouncer transaction mode).
- Quarterly DR drill, monthly restore verification.

---

## 3. Schema Design

Each schema has: purpose, owner, security boundary, tables (representative), relationships.

| Schema | Purpose | Owner | Boundary | Key tables |
|---|---|---|---|---|
| `identity` | Users, profiles, sessions, MFA, refresh tokens | Identity & Access | Auth-only; PII high | `profiles`, `refresh_tokens`, `user_devices` |
| `authz` | Roles, permissions, policy | Identity & Access | Server-only writes | `user_roles`, `role_permissions`, `permissions`, `org_memberships` |
| `tenancy` | Tenants, workspaces, domains, themes, SSO | Platform Config | Tenant-scoped | `tenants`, `tenant_domains`, `tenant_themes`, `sso_configurations`, `workspaces` |
| `tools` | Tool catalog, versions, screenshots, ratings, collections | Tool Catalog | Public read, admin write | `tools`, `tool_versions`, `categories`, `tags`, `collections`, `tool_ratings` |
| `cms` | Blog, docs, pages, blocks, revisions | Content/CMS | Editorial | `cms_pages`, `cms_page_blocks`, `blog_posts`, `doc_pages`, `cms_revisions` |
| `media` | Files, variants, tags, folders | Media | Signed URL only | `media_assets`, `media_variants`, `media_folders`, `media_tags` |
| `search` | Search documents, synonyms, stopwords, telemetry | Search | Read-heavy | `search_documents`, `search_synonyms`, `search_query_log` |
| `ai` | Models, prompts, versions, runs, evals, credits | AI Systems | Per-user + per-org | `ai_models`, `ai_prompts`, `ai_prompt_versions`, `ai_runs`, `ai_run_artifacts`, `ai_evaluations`, `ai_credits`, `ai_credit_ledger` |
| `billing` | Plans, subscriptions, invoices, coupons, webhooks | Billing | Server-only writes | `plans`, `subscriptions`, `invoices`, `coupons`, `billing_webhook_events` |
| `notifications` | Prefs, dispatch, digests, templates | Notifications | Per-user | `notifications`, `notification_preferences`, `notification_dispatch_jobs`, `email_templates`, `email_logs` |
| `integrations` | Webhooks, deliveries, marketplace listings, installs | Integrations | Per-org | `webhooks`, `webhook_deliveries`, `marketplace_listings`, `listing_installs` |
| `analytics` | Event catalog, funnels, rollups | Analytics | Append-only | `event_catalog`, `search_click_log`, rollup MVs |
| `audit` | Immutable audit and change history | Compliance | Append-only, admin read | `audit_logs`, `audit_log_archives`, `*_audit_log` |
| `compliance` | DSR, legal holds, subprocessors, evidence | Compliance | Restricted | `dsr_requests`, `dsr_exports`, `legal_holds`, `evidence_artifacts`, `subprocessors` |
| `community` | Forum, follows, badges, reputation | Community | Per-user | `forum_threads`, `forum_posts`, `forum_reports`, `badges`, `user_badges`, `user_reputation`, `follows` |
| `admin` | Feature flags, site settings, env history, redirects | Platform Config | Admin-only | `feature_flags`, `site_settings`, `env_config_history`, `redirects`, `seo_metadata` |
| `ops` | Outbox, idempotency, rate limits, jobs | Cross-cutting | Server-only | `outbox_events`, `idempotency_keys`, `request_rate_limits`, `search_reindex_jobs` |
| `shared` | Enums, lookup tables, helper functions | Cross-cutting | Read to all | enums, `app_role`, `has_role`, `has_org_role`, `update_updated_at_column` |

Note: today's implementation uses a single `public` schema in Supabase; the logical grouping above is enforced by table prefix and by the ownership matrix. Physical schema separation is a future step and is compatible with all rules here.

---

## 4. Table Design (representative core)

Conventions
- All tables: `id uuid pk default gen_random_uuid()`, `created_at`, `updated_at`, and where relevant `deleted_at`, `deleted_by`, `version int`.
- Every tenant-scoped table carries `tenant_id uuid` and, when applicable, `org_id`, `workspace_id`, `user_id`.
- Booleans avoid nullability; use `NOT NULL DEFAULT false`.
- Enumerations use Postgres enum types kept in `shared` (e.g. `app_role`, `subscription_status`, `ai_run_status`).

Growth classes
- Small (< 1M rows lifetime): plans, categories, feature_flags, tenants.
- Medium (1M-100M): profiles, tools, cms_pages, blog_posts, subscriptions.
- Large (100M-10B): ai_runs, notifications, outbox_events, audit_logs, search_click_log, analytics events. Partition by month.

Representative responsibilities (abbrev.)
- `identity.profiles`: 1:1 with `auth.users`, holds display fields; PII high; retention: user lifetime + 30 d after deletion request.
- `authz.user_roles`: (user_id, role) unique; only path to elevate.
- `tenancy.tenants`: enterprise tenant; drives RLS via `app.tenant_id`.
- `tools.tools`: canonical tool row; slug unique; growth medium.
- `ai.ai_runs`: append-only; partitioned monthly; retention 400 d hot, cold-archived thereafter.
- `billing.invoices`: immutable after issue; corrections via credit notes.
- `audit.audit_logs`: append-only; monthly partitions; 7-year retention for finance-affecting rows, 1 y default.
- `ops.outbox_events`: durable event dispatch; drained by pump function; TTL 30 d after `dispatched_at`.

---

## 5. Entity Relationships

Cardinality summary (excerpt).

```text
auth.users (1) --- (1) identity.profiles
auth.users (1) --- (n) authz.user_roles
tenancy.tenants (1) --- (n) tenancy.workspaces
tenancy.workspaces (1) --- (n) tenancy.workspace_members (n) --- (1) auth.users
tools.tools (1) --- (n) tools.tool_versions
tools.tools (n) --- (n) tools.categories via tool_categories
tools.tools (n) --- (n) tools.tags via tool_tags
ai.ai_prompts (1) --- (n) ai.ai_prompt_versions
ai.ai_prompt_versions (1) --- (n) ai.ai_runs
ai.ai_runs (1) --- (n) ai.ai_run_artifacts
billing.plans (1) --- (n) billing.subscriptions
billing.subscriptions (1) --- (n) billing.invoices
cms.blog_posts (n) --- (n) cms.blog_tags via blog_post_tags
```

Mermaid ER (foundation + AI slice) is provided as `docs/architecture/database/erd-foundation.mmd`.

Aggregate boundaries
- Identity aggregate: `auth.users` + `profiles` + `user_roles` + `refresh_tokens`.
- Tenant aggregate: `tenants` + `tenant_domains` + `tenant_themes` + `sso_configurations` + `workspaces` + `workspace_members`.
- AI run aggregate: `ai_runs` + `ai_run_artifacts` + `ai_evaluations` (per run).
- Billing aggregate: `subscriptions` + `invoices` + `coupon_redemptions`.

Cross-aggregate references use ID only; no FK-forced transactional coupling across aggregates when possible.

---

## 6. Constraints

- PK: every table, always uuid.
- FK: explicit, named `fk_<table>_<column>`; `ON DELETE` chosen per rule set in section 9.
- Unique: natural keys (`slug`, `email` per tenant, `(tenant_id, key)`), plus (user_id, role) style pairs.
- Check: enums, non-negative counters, valid URL prefixes, positive money, valid ISO codes, JSON shape guards via triggers (not CHECK) for time-dependent rules per Cloud DB guidance.
- Defaults: `created_at DEFAULT now()`, `id DEFAULT gen_random_uuid()`, booleans default false, statuses default to their enum "initial".
- NOT NULL: enforced on all foreign keys and on all discriminator columns.
- Exclusion: `EXCLUDE USING gist` for non-overlapping time ranges (e.g. `legal_holds` per entity).

---

## 7. Indexing Strategy

Rules
- Every FK gets an index (Postgres does not auto-index FKs).
- Every tenant-scoped table has `(tenant_id, created_at desc)` or `(tenant_id, id)`.
- Soft delete uses partial index `WHERE deleted_at IS NULL`.
- JSONB fields indexed with GIN only when queried.
- Trigram GIN on user-searchable text (`name`, `slug`, `title`).
- pgvector `ivfflat` or `hnsw` per embedding column, tuned per corpus.

Index types
- B-tree: PKs, FKs, sort keys.
- GIN: `tsvector`, `jsonb_path_ops`, `pg_trgm`.
- GiST: exclusion constraints, ranges.
- BRIN: append-only time-series large tables (`ai_runs`, `analytics.events`) on `created_at`.
- Hash: rarely; only equality on very high cardinality where B-tree bloat matters.

Cost management
- No more than ~6 indexes per hot write table.
- Reviewed quarterly against `pg_stat_user_indexes`.

---

## 8. Composite Index Matrix (excerpt)

| Table | Composite | Rationale |
|---|---|---|
| `tools` | `(tenant_id, is_published, category_id, popularity desc)` | Catalog list |
| `tools` (partial) | `(slug)` WHERE `deleted_at IS NULL` | Public route |
| `ai_runs` | `(tenant_id, user_id, created_at desc)` | User history |
| `ai_runs` | `(tenant_id, status, created_at desc)` WHERE `status IN ('queued','running')` | Queue scan |
| `audit_logs` | `(tenant_id, entity_type, entity_id, created_at desc)` | Entity history |
| `notifications` | `(user_id, read_at NULLS FIRST, created_at desc)` | Inbox |
| `blog_posts` | `(status, published_at desc)` WHERE `deleted_at IS NULL` | Public feed |
| `invoices` | `(tenant_id, status, issued_at desc)` | Billing dashboards |
| `search_documents` | GIN on `tsv`; B-tree on `(tenant_id, kind)` | Hybrid search |
| `outbox_events` | `(dispatched_at NULLS FIRST, created_at)` | Pump scan |
| `webhook_deliveries` | `(webhook_id, created_at desc)` and `(next_retry_at)` WHERE `status='pending'` | Retry loop |

Every composite is justified by a real query in section 16 workload map.

---

## 9. Foreign Key Strategy

Rules
- `ON DELETE CASCADE`: only inside an aggregate (e.g. `ai_run_artifacts` -> `ai_runs`).
- `ON DELETE RESTRICT`: cross-aggregate, financial, or audit-relevant references (e.g. `invoices.subscription_id`).
- `ON DELETE SET NULL`: optional soft references (e.g. `blog_posts.author_id` when author is removed but content retained).
- No `ON UPDATE CASCADE`. Natural keys are stable slugs; updates require explicit migration.
- Circular deps forbidden. Break with an optional nullable side and defer to trigger validation if needed.

---

## 10. JSONB Strategy

Use JSONB for
- AI payloads: `ai_runs.input`, `ai_runs.output`, `ai_run_artifacts.metadata`.
- User preferences: `notification_preferences.channels`.
- Tool config: `tools.config`.
- Event payloads: `outbox_events.payload`, `audit_logs.diff`.
- Feature flag rollout rules: `feature_flags.rules`.

Do NOT use JSONB for
- Anything joined to more than once.
- Anything filtered in hot queries without a supporting expression index.
- PII (email, phone, address) - always structured columns for RLS and encryption.
- Foreign key surfaces - always explicit columns.

Guardrails
- Every JSONB column has a documented shape (schema file in `src/validation/schemas`).
- Every JSONB filter path has a matching GIN or expression index or is banned from hot paths.

---

## 11. Full-Text Search

- `search_documents` holds a canonical `tsvector` per indexed entity (tool, blog_post, doc_page, cms_page).
- Ranking uses `ts_rank_cd` with per-corpus weights (title A, body B, tags C, comments D).
- English dictionary default; per-tenant locale override via `tenant_regions`.
- Synonyms and stopwords: `search_synonyms`, `search_stopwords`, admin-editable.
- Trigram fallback for typo tolerance on titles and slugs.
- Vector search via pgvector on `ai_embeddings` (per corpus), fused with BM25/tsvector via reciprocal rank fusion in the query layer.
- Reindex is driven by `search_reindex_jobs` and CDC from source tables.

---

## 12. Audit Strategy

- Central `audit.audit_logs` (append-only, monthly partitions) plus per-domain `*_audit_log` tables when structured diffs are needed.
- Every row: `actor_user_id`, `actor_role`, `tenant_id`, `entity_type`, `entity_id`, `action`, `diff jsonb`, `ip`, `user_agent`, `request_id`, `created_at`.
- Writes only through server-side functions or triggers, never from clients.
- Retention: 1 year default hot; 7 years for finance and access-control changes; then archived to `audit_log_archives` (cold storage).
- Tamper resistance: append-only, no update or delete policies, verified by daily hash-chain job (optional; roadmap).

---

## 13. Soft Delete Strategy

- Columns: `deleted_at timestamptz`, `deleted_by uuid`.
- All read policies and views filter `WHERE deleted_at IS NULL` by default; admin views expose deleted rows.
- Cascade of soft delete is manual: a soft delete of an aggregate root schedules a `soft_delete_children` job through the outbox.
- Restore: setting `deleted_at = NULL` restores; audited.
- Hard delete only via compliance flow (DSR erasure) after retention window.

---

## 14. Versioning Strategy

- Optimistic locking via `version int NOT NULL DEFAULT 1`. All mutations increment atomically and reject on mismatch.
- Revision tables (`cms_revisions`, `tool_versions`, `ai_prompt_versions`, `listing_versions`, `doc_pages` history) capture full point-in-time snapshots.
- Temporal reads via revision tables; not via system-versioned tables (kept optional for future).
- Rollback: publish an older revision as the current version; never mutate historical rows.

---

## 15. Data Integrity

- Default isolation: READ COMMITTED. REPEATABLE READ for reporting queries. SERIALIZABLE for billing state transitions and refresh-token rotation.
- All multi-row financial operations wrapped in a single transaction with `SELECT ... FOR UPDATE` on the aggregate root.
- Deadlock prevention: consistent lock ordering by table then id; short transactions; no user I/O inside a transaction.
- Idempotency: `ops.idempotency_keys` guards POSTs. Outbox guarantees at-least-once event delivery; consumers are idempotent.
- Concurrency: optimistic (version) for user-driven edits, pessimistic (row locks) for money and quota changes.

---

## 16. Performance Strategy

Workload map
- Read-heavy: catalog browse, blog, docs, search, dashboards.
- Write-heavy: ai_runs, analytics events, notifications, outbox.
- Bulk: media imports, embedding backfills, sitemap regen.

Techniques
- Range partitioning by month on hot append-only tables; drop-partition retention.
- Read replicas for reporting and admin analytics.
- Materialized views for dashboards, refreshed by cron; concurrent refresh where feasible.
- Connection pooling via PgBouncer (transaction mode); Prisma configured with pooled URL for edge/serverless and direct URL for migrations.
- Statement timeout 5 s for API, 30 s for admin, unlimited for jobs.
- Autovacuum tuned per table class; aggressive on hot tables.
- Precomputed counters (e.g. `tool.popularity`) updated via triggers or scheduled rollups, never via `count(*)` on hot paths.

Capacity targets
- Storage growth budget reviewed monthly; partition drop as first lever, cold archive as second.
- Query budget: p95 tenant read <= 50 ms; p95 write <= 80 ms; long tail via async jobs.

---

## 17. Security Strategy

- RLS enabled on every `public` (and future `tenancy`-scoped) table.
- Every policy scoped to `auth.uid()` and/or `has_role()` / `has_org_role()`. Never to a client-supplied tenant id.
- Roles table is separate (`user_roles`); never on `profiles`.
- Column-level encryption via `pgcrypto` for API keys, SSO metadata, and PII where retrieval by app is rare.
- Data masking in non-prod via a sanitized snapshot pipeline.
- Secrets are never stored in application tables; managed via the platform secret store.
- Database roles: `authenticated`, `anon`, `service_role` (managed), plus internal `analytics_ro`, `backup_ro` for out-of-band access. Least privilege enforced with per-schema `GRANT`.
- Public schema requires explicit table `GRANT` per Cloud rules; no default grants.

---

## 18. Backup & Disaster Recovery

- Continuous WAL archiving. Base backup nightly. Retention 35 days.
- PITR to any second in retention window.
- Cross-region async standby; RPO <= 5 min, RTO <= 30 min.
- Monthly automated restore test into an isolated project; results stored in `evidence_artifacts`.
- Quarterly full DR drill with failover of read traffic.

---

## 19. Migration Strategy

- One migration per logical change. Idempotent where possible.
- Expand -> Migrate -> Contract for breaking changes (add nullable column, backfill, switch reads, drop old column in a later release).
- Every migration must include `GRANT`s for new public tables in the same file per Cloud DB rules.
- Backfills chunked (10k rows per batch) with progress logged and safe pause.
- Forward-only philosophy; rollback via forward-compatible reverse migration, not `pg_restore`.
- Zero-downtime rules: no `ALTER TABLE ... ADD COLUMN NOT NULL` without a default that is safe; use `SET NOT NULL` after backfill.

---

## 20. Monitoring & Observability

- `pg_stat_statements`, `pg_stat_activity`, `pg_stat_user_indexes`, `pg_stat_user_tables` exported to metrics store.
- Slow query threshold 200 ms logged; auto-explain enabled at 1 s.
- Lock waits and long transactions alarmed at 30 s.
- Replication lag alarmed at 30 s.
- Storage growth alarmed at 80 percent and 90 percent.
- Vacuum and analyze visibility via dashboards; bloat scanned weekly.
- SLOs published in `ops/slo/`.

---

## 21. Naming Conventions

- Schemas: singular, lowercase (`identity`, `billing`).
- Tables: plural, snake_case (`tool_versions`, `ai_run_artifacts`).
- Columns: snake_case; booleans as `is_*` or `has_*`; timestamps end in `_at`; counters end in `_count`.
- PK: `id`. FKs: `<referenced_singular>_id`.
- Enums: `<domain>_<concept>` (e.g. `ai_run_status`).
- Indexes: `ix_<table>_<cols>[__partial]`.
- Unique: `ux_<table>_<cols>`.
- FKs: `fk_<table>_<col>`.
- Checks: `ck_<table>_<rule>`.
- Sequences: `<table>_<col>_seq` (rare; UUIDs preferred).
- Views: `vw_<subject>`; MVs: `mv_<subject>`.
- Functions: verb-first snake_case (`has_role`, `rotate_refresh_token`).
- Triggers: `tg_<table>_<when>_<action>`.

---

## 22. Production Readiness Scorecard

| Dimension | Score /5 | Notes |
|---|---|---|
| Scalability | 4 | Partitioning plan defined, sharding deferred until needed |
| Security | 5 | RLS + separate roles + column encryption + audit |
| Reliability | 4 | HA + PITR + cross-region DR |
| Maintainability | 4 | Naming + migration standard + ADRs |
| Extensibility | 5 | DDD boundaries, JSONB guardrails |
| Performance | 4 | Index rules + workload map + MVs |
| AI readiness | 5 | pgvector + runs/prompt/versions/evals + credit ledger |
| Compliance | 5 | DSR + legal holds + evidence + retention |
| Operational excellence | 4 | Observability + DR drills |

Top risks
1. Multi-tenant hot spots on shared tables at extreme scale -> mitigate via hash partition by `tenant_id` when a single table crosses 250 GB or 5B rows.
2. JSONB drift -> enforced by validation schemas and CI checks.
3. Long-running migrations on hot tables -> Expand/Migrate/Contract policy plus off-peak windows.
4. Audit table growth -> monthly partition drop and cold archive.
5. Vector index rebuild cost -> per-corpus scheduling and dual-index cutover.

---

## Architecture Decision Records (index)

- ADR-DB-001: PostgreSQL 17 on managed Cloud, single physical DB with logical schemas.
- ADR-DB-002: UUID v4 primary keys everywhere.
- ADR-DB-003: RLS on every tenant-scoped table; roles table separate from profile.
- ADR-DB-004: Outbox + idempotency as the only cross-boundary write channel.
- ADR-DB-005: pgvector for embeddings; hybrid search via RRF at query layer.
- ADR-DB-006: Range partition by month on hot append-only tables.
- ADR-DB-007: Expand/Migrate/Contract for all breaking schema changes.
- ADR-DB-008: JSONB only for payloads, prefs, and dynamic rules; never for PII or hot filters without indexes.
- ADR-DB-009: Optimistic locking by default; pessimistic for money and quota.
- ADR-DB-010: Soft delete standard columns; hard delete only via compliance flow.

Each ADR will be expanded in `docs/adr/` as implementation lands.

---

## Production Readiness Checklist

- [ ] Every public table has GRANTs, RLS enabled, and policies.
- [ ] Every tenant-scoped table has `tenant_id` + composite index leading with it.
- [ ] Every FK indexed.
- [ ] Every hot append-only table partitioned by month.
- [ ] Every JSONB filter path indexed or banned from hot code.
- [ ] Every destructive change follows Expand/Migrate/Contract.
- [ ] PITR verified in last 30 days; DR drill in last 90 days.
- [ ] Slow-query dashboard green; no query > 1 s on p95.
- [ ] Backup restore tested against a fresh project.
- [ ] Audit retention policies enforced by partition drop jobs.
