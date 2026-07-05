# Database Layer Architecture Blueprint

> Companion to `README.md`, `00-project-initialization.md`, and `00b-environment-config-management.md`.
> Scope: the complete PostgreSQL + Supabase data tier for the DocTools SaaS platform. Production-ready through 2030.

---

## 1. Database Layer Overview

**Purpose.** The database layer is the single source of truth for every durable fact in the system: identity, authorization, content, files metadata, analytics rollups, billing state, audit history, and future modules (marketplace, plugins, AI, multi-tenancy). All other layers (edge functions, frontend, third parties) are transient consumers.

**Responsibilities.**
- Persist and version all business state.
- Enforce authorization at the row level (defense in depth beyond API).
- Guarantee ACID for transactional workloads and eventual consistency for analytics.
- Serve as the contract boundary between backend and frontend via typed views/RPCs.
- Emit change events (audit, notifications, webhooks) via triggers.

**Architectural goals.** Correctness first, then security, then performance, then developer velocity. Modularity via schema separation. Zero cross-tenant leakage. Every migration reversible in principle, forward-only in practice.

**Separation of concerns.**
- **Storage/state** in Postgres tables.
- **Invariants** in constraints + triggers (not application code).
- **Authorization** in RLS + `SECURITY DEFINER` helpers (not client filters).
- **Derived data** in materialized views / rollup tables (not ad-hoc queries).
- **Side effects** (email, webhooks) via outbox pattern, not inline in transactions.

**Why PostgreSQL.** ACID + JSONB + arrays + full-text + partial/GIN indexes + partitioning + logical replication + extensions (`pgcrypto`, `pg_trgm`, `pgvector`, `pg_partman`, `pg_cron`). It is the only OSS engine that covers OLTP, semi-structured, search, and vector without adding a second datastore.

**Why Supabase.** Provides managed Postgres with PITR, GoTrue (Auth), Storage, Realtime, Edge Functions, and a Data API (PostgREST) that respects RLS. Eliminates the need to build and operate five separate services while keeping raw SQL access. No vendor lock beyond standard Postgres.

---

## 2. Database Architecture

**Logical architecture.**
```
Client (React) ──► PostgREST (Data API) ──► Postgres (RLS enforced)
                 ▲                           │
Edge Functions ──┘                           ├─► Triggers ──► Outbox ──► Webhooks/Email
                                             ├─► pg_cron ──► Rollups / Archival
                                             └─► Logical replication ──► Warehouse (future)
```

**Physical architecture.**
- Primary Postgres instance (Supabase managed), with connection pooling via Supavisor (transaction mode for serverless, session mode for long-lived).
- PITR retention: 7 days (Pro), 30 days (Enterprise target).
- Read replicas added at ~50k MAU or when p95 read latency > 100 ms.
- Storage-heavy tables (events, page_views, audit_logs) partitioned by month.

**Data flow.**
- **Write path:** Client → PostgREST/Edge Fn → RLS check → constraint check → trigger (audit + outbox) → commit.
- **Read path:** Client → PostgREST → RLS-filtered SELECT → JSON.
- **Analytics:** raw events → nightly `pg_cron` rollup → `*_daily` tables → dashboards.
- **Archival:** `audit_logs` older than 90d → `audit_log_archives` → cold-storage export.

**Read/write patterns.** ~90% reads, 10% writes at scale. Hot reads: tools list, blog posts, user profile. Hot writes: analytics events, notifications. Isolate hot-write tables into their own tablespaces once volume warrants.

**Scalability strategy.**
1. Vertical scale Supabase compute first (cheapest lever).
2. Add read replicas for analytics/reporting.
3. Partition high-cardinality time-series tables.
4. Move cold data to `*_archives` schema, then to object storage as Parquet.
5. Extract a dedicated analytics warehouse (ClickHouse / BigQuery) via logical replication when Postgres analytics load exceeds 30% CPU.

---

## 3. Database Design Principles

- **ACID.** All business writes in a single transaction. No eventual consistency inside a request boundary.
- **Normalization to 3NF** for transactional entities (users, workspaces, tools, subscriptions).
- **Controlled denormalization** for read-heavy surfaces: cached counters (`likes_count`), materialized rollups (`tool_usage_daily`), search vectors (`tsvector` columns).
- **Referential integrity** enforced with `FOREIGN KEY` + explicit `ON DELETE` behavior. No orphan rows tolerated.
- **Consistency.** Enum types for finite state (`app_role`, `subscription_status`); check constraints for numeric bounds; triggers for cross-column invariants.
- **Performance.** Every foreign key indexed. Every RLS predicate indexed. `EXPLAIN ANALYZE` mandatory for any query > 50 ms.
- **Maintainability.** Snake_case, singular vs plural rule fixed (plural tables), no abbreviations, every column commented via `COMMENT ON`.
- **Extensibility.** JSONB `metadata` column on user-facing entities for schemaless extension; promote to typed columns once a pattern stabilizes.

---

## 4. Schema Organization

| Schema | Owner | Purpose | Client access |
|---|---|---|---|
| `public` | app | User-facing domain tables (tools, blog, workspaces) | via PostgREST + RLS |
| `auth` | Supabase | Users, sessions, identities | never modified directly |
| `storage` | Supabase | Buckets, objects metadata | via Storage API only |
| `analytics` | app | Raw events, rollups, funnels | server-side only (revoke from anon/authenticated) |
| `audit` | app | Immutable audit trail + archives | append-only via SECURITY DEFINER |
| `system` | app | Feature flags, site settings, rate limits, cron state | admin-only |
| `billing` | app (future) | Invoices, ledger entries, payouts | scoped to owner |
| `ai` | app (future) | Prompts, runs, credit ledger, embeddings (pgvector) | scoped to owner |
| `marketplace` | app (future) | Listings, versions, installs | mixed |
| `tenant` | app (future) | Tenants, domains, themes, SSO configs | admin + tenant-scoped |
| `staging` | app | Scratch space for ETL/imports | never exposed |

**Rules.**
- Every non-`public` schema starts with `REVOKE ALL ON SCHEMA <s> FROM anon, authenticated`.
- Cross-schema references are allowed but must be documented in the ADR for that migration.
- Never place a `SECURITY DEFINER` function in `public` without `SET search_path = public, pg_catalog`.

Current implementation lives mostly in `public`; the schemas above are the target end-state to be introduced as each module grows past ~10 tables.

---

## 5. Entity Relationship Design (ERD)

**Core entities and cardinalities (conceptual).**

```
auth.users (1) ──── (1) profiles
auth.users (1) ──── (M) user_roles ──── (M) role_permissions ──── (1) permissions
auth.users (1) ──── (M) workspace_members ──── (1) workspaces
workspaces (1) ──── (M) projects ──── (M) project_files
workspaces (1) ──── (1) workspace_subscriptions ──── (1) plans
categories (1) ──── (M) tools ──── (M) tool_ratings
tools (M) ──── (M) tags (via tool_tags — future junction)
blog_authors (1) ──── (M) blog_posts ──── (M) blog_comments
blog_posts (M) ──── (M) blog_tags (via blog_post_tags)
auth.users (1) ──── (M) notifications
auth.users (1) ──── (M) audit_logs
tools (1) ──── (M) tool_usage ──► (rollup) tool_usage_daily
events ──► (rollup) events_daily
page_views ──► (rollup) page_views_daily
plans (1) ──── (M) plan_features ──── (1) features
tenants (1) ──── (M) tenant_domains, tenant_themes, workspaces  (future FK)
```

**Relationship notes.**
- **1:1** — `profiles ↔ auth.users` (PK = FK), `workspace_subscriptions ↔ workspaces`.
- **1:M** — `workspaces → projects`, `blog_posts → blog_comments`.
- **M:M** — always via junction tables with composite PK (e.g. `blog_post_tags(post_id, tag_id)`); never Postgres arrays for relational data.
- **Recursive** — `blog_comments.parent_id → blog_comments.id` for threading; `categories.parent_id → categories.id` for hierarchy.
- **Future extensibility** — `tenant_id uuid` column reserved on every workspace-scoped table; nullable today, `NOT NULL` after tenants module ships.

---

## 6. Table Design Standards

| Concern | Standard |
|---|---|
| Table naming | `snake_case`, plural (`blog_posts`), no vendor prefixes |
| Column naming | `snake_case`, singular; boolean columns prefixed `is_`/`has_`; timestamps suffixed `_at` |
| Primary key | `id uuid PRIMARY KEY DEFAULT gen_random_uuid()` (never bigserial for user-visible entities) |
| Surrogate vs natural | Surrogate UUID always; natural keys enforced with `UNIQUE` (e.g. `slug`, `email`) |
| Foreign keys | `<entity>_id`, `REFERENCES public.<entity>(id) ON DELETE <explicit>` |
| Timestamps | `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()` + trigger `update_updated_at_column()` |
| Soft delete | `deleted_at timestamptz` (nullable) + partial indexes `WHERE deleted_at IS NULL`; RLS filters it out |
| Status | Enum type (`app_role`, `subscription_status`), never free-text |
| Metadata | `metadata jsonb NOT NULL DEFAULT '{}'::jsonb` for extensibility |
| Versioning | `version integer NOT NULL DEFAULT 1` for optimistic locking on mutable entities |
| Ownership | `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` for personal data |
| Money | Minor units, `_cents bigint` + `currency char(3)` (ISO 4217) |
| Comments | `COMMENT ON TABLE`/`COLUMN` for every non-obvious field |

**UUID strategy.** `gen_random_uuid()` (v4) for entropy. Move to UUIDv7 (`pg_uuidv7` extension) for time-ordered PKs on high-write tables (events, notifications) once volume justifies the reduced index bloat.

---

## 7. Data Types

| Domain | Type | Rationale |
|---|---|---|
| IDs | `uuid` | Non-guessable, mergeable across regions, safe in URLs |
| Short strings | `text` (with `CHECK (length(x) BETWEEN 1 AND N)`) | Postgres has no perf difference vs varchar; bound via check |
| Long text | `text` | Same |
| Small ints | `smallint`/`integer` | Save bytes on wide rows |
| Money | `bigint` (minor units) | Avoid floating-point rounding; `numeric` only for tax/FX calc |
| Percent/ratio | `numeric(6,4)` | Exact decimal |
| Timestamps | `timestamptz` **always** | UTC storage, TZ-aware client render |
| Dates only | `date` | Rollups, billing periods |
| Duration | `interval` | Trial length, rate-limit windows |
| JSON | `jsonb` (never `json`) | Binary, indexable, deduped keys |
| Arrays | `text[]`/`uuid[]` only for denormalized read caches | Never for relational data |
| Booleans | `boolean` | 1 byte, three-valued logic with NULL forbidden unless meaningful |
| Enums | `CREATE TYPE ... AS ENUM (...)` | Compact, sortable, type-safe |
| Binary | `bytea` sparingly; large blobs → Supabase Storage | Keep DB rows lean |
| Vectors | `vector(1536)` (pgvector) | For future AI embeddings |
| IP/CIDR | `inet`/`cidr` | Native operators |
| Full-text | `tsvector` generated column | GIN-indexable |

---

## 8. Constraints

- **Primary keys** — always single-column UUID unless a junction table (composite `(a_id, b_id)`).
- **Foreign keys** — always with explicit `ON DELETE` (`CASCADE` for owned children, `RESTRICT` for referenced masters, `SET NULL` for optional links). Never `NO ACTION` by default (it silently equals `RESTRICT` but obscures intent).
- **Unique constraints** — natural keys (`profiles.email`, `tools.slug`), and multi-column for scoping (`UNIQUE (workspace_id, slug)`).
- **Check constraints** — bound numeric ranges, enforce enum-like text, non-empty strings, `end_at > start_at`. **Never** put time-dependent predicates (`> now()`) in a CHECK — they must be immutable. Use triggers for those.
- **NOT NULL** — the default. Nullability requires justification in the migration description.
- **Defaults** — set for every operational column (`created_at`, counters, `metadata`, booleans).
- **Cascade behavior matrix.**
  - `auth.users` delete → cascade profile, roles, memberships, personal content owned by user.
  - `workspace` delete → cascade projects, files, subscription.
  - `tool` delete → cascade ratings, usage, screenshots.
  - `plan` delete → **RESTRICT** while subscriptions reference it.

---

## 9. Relationships

- **One-to-One.** Enforce by PK-as-FK (`profiles.id = auth.users.id`) or `UNIQUE` on the FK column. Prefer merging into the parent unless lifecycle, permissions, or growth patterns diverge.
- **One-to-Many.** FK on the many-side; never store child IDs as arrays on the parent.
- **Many-to-Many.** Explicit junction table with composite PK, its own `created_at`, and (when needed) a payload column (e.g. `role` in `workspace_members`).
- **Recursive.** `parent_id uuid REFERENCES self`. Guard against cycles via trigger or by ensuring UI-driven creation only. Use recursive CTEs (`WITH RECURSIVE`) to traverse.
- **Self-referencing.** Same as recursive; add `depth smallint` cache for deep trees.
- **Polymorphic references** — avoided. Use one FK per concrete type or a link table per relationship. Never a `(entity_type text, entity_id uuid)` pair without constraints (loses referential integrity).
- **Naming.** FK constraint name: `<child>_<column>_fkey`. Index name: `idx_<table>_<cols>`. Unique: `uq_<table>_<cols>`. Check: `chk_<table>_<rule>`.

---

## 10. Indexing Strategy

**Rules.**
1. Every FK gets an index (Postgres does not create one automatically).
2. Every column referenced in an RLS `USING`/`WITH CHECK` predicate gets an index.
3. Every `ORDER BY` used with pagination gets a supporting index (often composite with the tiebreaker `id`).
4. Index cost is real — audit unused indexes via `pg_stat_user_indexes` quarterly.

**Index types and when to use.**
| Type | Use for |
|---|---|
| B-tree (default) | Equality, range, ORDER BY |
| Composite B-tree | Multi-column filters; leftmost-prefix rule applies |
| Unique | Natural keys, `(workspace_id, slug)` |
| Partial | `WHERE deleted_at IS NULL`, `WHERE status = 'active'`, hot subsets |
| Covering (`INCLUDE`) | Index-only scans for hot read paths |
| GIN | `jsonb` (`jsonb_path_ops`), full-text `tsvector`, `text[]`, `pg_trgm` for fuzzy search |
| GiST | Geospatial, range types, exclusion constraints |
| BRIN | Very large append-only tables (events, page_views) ordered by time |
| Hash | Rarely; only exact equality without range needs |
| pgvector (HNSW/IVFFlat) | Semantic search on embeddings |

**Concrete recommendations for this project.**
- `notifications (user_id, created_at DESC) WHERE read_at IS NULL` — partial + composite for the unread inbox.
- `blog_posts USING gin (to_tsvector('english', title || ' ' || body))` — search.
- `tools USING gin (name gin_trgm_ops)` — fuzzy tool search.
- `events USING brin (created_at)` — cheap for time-series.
- `audit_logs (entity_type, entity_id, created_at DESC)` — for entity history views.
- `workspace_members (user_id) WHERE status = 'active'` — for `is_workspace_member` lookups.

**Anti-patterns.** Don't index low-cardinality booleans alone; combine as partial. Don't create redundant prefixes (`(a)` when `(a,b)` exists). Don't index columns updated on every write unless read benefit dominates.

---

## 11. Query Optimization

- **Pagination.** Keyset (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20`). Offset is banned beyond page 10.
- **Searching.** Full-text via generated `tsvector` column + GIN; trigram for typo tolerance; combine with `ts_rank` for relevance.
- **Filtering.** Push predicates into indexes; avoid `LOWER(col) = ...` unless a functional index exists.
- **Sorting.** Match index order (`ASC`/`DESC` matters for multi-column DESC/ASC combos).
- **Aggregations.** Precompute into `*_daily` rollup tables via `pg_cron`; never `COUNT(*)` on hot tables at request time.
- **Joins.** Prefer explicit `JOIN` over correlated subqueries. Use `EXISTS` over `IN` for large sets.
- **Materialized views.** For dashboards refreshed hourly; combine with `REFRESH MATERIALIZED VIEW CONCURRENTLY`.
- **Views.** Use for stable read contracts exposed to PostgREST (`security_invoker=true` so RLS still applies).
- **RPCs.** Prefer typed `SECURITY DEFINER` functions for multi-statement writes (idempotency, atomicity, single round trip).
- **EXPLAIN discipline.** Any query added to a hot path ships with `EXPLAIN (ANALYZE, BUFFERS)` output in the PR description.

---

## 12. Transactions

- **Strategy.** One business action = one transaction. Never leave transactions open across network I/O to third parties.
- **Isolation.** Default `READ COMMITTED`. Escalate to `REPEATABLE READ` for read-modify-write on counters, and `SERIALIZABLE` for financial ledger writes.
- **Concurrency.** Optimistic locking via `version` column: `UPDATE ... SET version = version + 1 WHERE id = $1 AND version = $2`. Retry once on `40001` (serialization failure).
- **Pessimistic locks.** `SELECT ... FOR UPDATE` inside SECURITY DEFINER functions for critical sections (credit ledger, rate limits). Always order lock acquisition consistently to avoid deadlocks.
- **Deadlock prevention.** Consistent lock order across functions; small, short transactions; index the columns you filter on inside `FOR UPDATE`.
- **Rollback.** All-or-nothing at the SQL boundary; edge functions catch, log to `error_reports`, and return RFC 7807.
- **Outbox pattern.** Side effects (webhooks, emails) inserted into an `outbox` table inside the same transaction; a worker drains it. Prevents "email sent but row not saved" bugs.

---

## 13. Security

- **RLS everywhere.** `ENABLE ROW LEVEL SECURITY` on every `public` table, with `FORCE` if the table has an owner different from the app role. No unpoliced tables in production — CI fails the build.
- **Grants.** Every `CREATE TABLE public.*` in a migration ships with explicit `GRANT` in the same file (see `README.md` invariants).
- **Roles.**
  - `anon` — public read only where policy explicitly allows.
  - `authenticated` — user-scoped access via `auth.uid()`.
  - `service_role` — edge functions and admin scripts only; never exposed to client.
  - Custom app roles (`admin`, `moderator`, `super_admin`) stored in `user_roles`, checked via `has_role()`/`has_permission()` SECURITY DEFINER functions.
- **Policies.**
  - Split into `SELECT`/`INSERT`/`UPDATE`/`DELETE` policies (not `FOR ALL`) so intent is auditable.
  - Never call the same table inside its own policy (infinite recursion — use SECURITY DEFINER helper).
- **Encryption.**
  - At rest: Supabase-managed AES-256.
  - In transit: TLS 1.2+ enforced.
  - Column-level: `pgcrypto` (`pgp_sym_encrypt`) for PII the app must decrypt; hashed with Argon2id (via edge function) for secrets the app never needs to read (API keys, MFA recovery codes).
- **Sensitive data.** Segregate PII into `profiles`; log access via audit; support GDPR erasure via `DELETE FROM auth.users` cascading downstream.
- **Least privilege.** Revoke `PUBLIC` on all functions; grant `EXECUTE` explicitly to `authenticated`/`service_role` per function.
- **Auditability.** `audit_logs` immutable (RLS forbids UPDATE/DELETE for all non-service roles); `log_audit()` function writes with `SECURITY DEFINER`.
- **OWASP mapping.**
  - A01 Broken Access Control → RLS + `has_permission`.
  - A02 Cryptographic Failures → Argon2id + pgcrypto.
  - A03 Injection → parameterized queries only (PostgREST/Supabase client does this; edge functions must never string-concat SQL).
  - A04 Insecure Design → this document.
  - A05 Misconfiguration → CI check for missing RLS, missing GRANT, missing `search_path` on functions.
  - A08 Data Integrity → constraints + triggers.
  - A09 Logging Failures → `audit_logs` + `error_reports` + Sentry.

---

## 14. Supabase Database Features

- **Auth (GoTrue).** Users live in `auth.users`; mirror into `public.profiles` via `handle_new_user` trigger. Roles seeded via `handle_new_user_role`. MFA and passkeys enabled once feature is user-facing.
- **RLS.** As above.
- **Storage.** Metadata in `storage.objects`; app-owned metadata (quotas, virus-scan status) in `project_files`. Signed URLs for private bucket `project-files`; TTL ≤ 1 hour.
- **Realtime.** Enabled only on tables that need it (`notifications`, collaborative editing surfaces). Publication limited to specific columns; RLS still applies.
- **Database functions.** Prefer SQL functions for simple lookups; PL/pgSQL for logic. All SECURITY DEFINER functions **must** `SET search_path = public` (already enforced in current codebase).
- **Triggers.** Used for: `updated_at`, audit writes, notification fan-out, `handle_new_user*`, rollup invalidation. Keep trigger bodies < 50 lines; delegate to functions.
- **Extensions.** `pgcrypto` (UUIDs, encryption), `pg_trgm` (fuzzy search), `pg_stat_statements` (perf), `pg_cron` (rollups/archival), `pg_partman` (partition maintenance), `pgvector` (future AI), `uuid-ossp` **not** used (superseded by `gen_random_uuid`).
- **Cron.** Schedule via `cron.schedule('rollup_daily', '5 0 * * *', $$SELECT public.rollup_events_daily(); SELECT public.rollup_page_views_daily();$$)`. Archival: `SELECT public.archive_old_audit_logs(90)` weekly.
- **Edge Functions.** For anything that (a) needs a secret, (b) calls a third party, (c) exceeds RLS expressiveness, or (d) coordinates multi-table writes not doable via a single RPC.

---

## 15. Data Integrity

- **Validation.** Two layers: Zod at the edge (rejects bad input fast, gives good errors), Postgres constraints as the ultimate gate (defense in depth).
- **Referential integrity.** FKs on every relationship; no "logical FKs" enforced only by app code.
- **Consistency.** Cross-column invariants via `CHECK` (immutable) or `BEFORE INSERT/UPDATE` triggers (time-dependent).
- **Duplicate prevention.** `UNIQUE` constraints; `INSERT ... ON CONFLICT` for idempotent upserts (rollups, rate limits).
- **Data quality.** Non-empty string checks (`CHECK (length(trim(x)) > 0)`); email regex at input, not DB (locale nightmare); currency ISO-4217 check.
- **Conflict resolution.** Last-writer-wins is the default; opt-in optimistic locking via `version` for editable content (blog posts, tools). CRDTs deferred until collaborative editing ships.

---

## 16. Performance Strategy

- **Connection pooling.** Supavisor in transaction mode for edge functions (short-lived, high-concurrency); session mode for long-lived server processes. Never open direct Postgres connections from client code.
- **Caching readiness.** Add `ETag`/`Cache-Control` at PostgREST for public reads (blog, tools). Introduce Redis (Upstash) as an app-layer cache once p95 read latency > 150 ms.
- **Partitioning.** Range partition by month for `events`, `page_views`, `audit_logs`, `email_logs`, `api_request_logs`, `webhook_deliveries`. Automate with `pg_partman`. Retention: drop partitions older than policy (90d hot, then archive).
- **Archiving.** Two-stage: hot table → `*_archives` table (same DB, cheaper storage class) → S3/GCS Parquet export for cold analytics.
- **Vacuum.** Rely on autovacuum; tune per-table `autovacuum_vacuum_scale_factor` down to 0.05 for high-write tables. Monitor bloat via `pgstattuple`.
- **Analyze.** Autoanalyze after 10% row change; manual `ANALYZE` after bulk imports.
- **Large tables.** Partition + BRIN + retention policy. Avoid `SELECT COUNT(*)` — keep counters in rollup tables.
- **High-volume writes.** Batch via `INSERT ... SELECT` from a JSON payload; use `COPY` for ETL; consider a queue (`pgmq` or external) for burst absorption.
- **Read optimization.** Materialized views for dashboards; covering indexes for API list endpoints; PostgREST resource embedding instead of N+1.

---

## 17. Backup & Recovery

- **Backups.** Supabase daily automated + WAL-based PITR (7d Pro, 30d target).
- **Point-in-time recovery.** Any second within the retention window. Drill quarterly on a staging clone.
- **Restore procedures.**
  1. Provision a fresh Supabase project.
  2. Restore latest base backup + WAL to target timestamp.
  3. Re-point `DATABASE_URL` in edge/functions; smoke-test with a `SELECT 1` and a canary RLS-protected read.
  4. DNS cutover (if primary lost).
- **Disaster recovery.** RPO 5 minutes (WAL streaming), RTO 2 hours. Runbooks stored in `docs/runbooks/`.
- **Replication readiness.** Logical replication publication defined for future warehouse; physical replicas via Supabase read replicas add-on.
- **Off-site export.** Weekly `pg_dump --format=custom` uploaded to a customer-owned bucket for BYO-key insurance.

---

## 18. Monitoring & Observability

- **Query performance.** `pg_stat_statements` enabled; weekly review of top-20 by total time.
- **Slow queries.** Log threshold `log_min_duration_statement = 500ms`; ship to Sentry/Logtail.
- **Locks.** `pg_locks` + `pg_blocking_pids()` alert when a lock waits > 5 s.
- **Connections.** Alert at 70% of pool; graph active vs idle-in-transaction.
- **Storage.** Alert at 70% disk; forecast growth from 30-day trend.
- **Growth.** Row counts per table exported daily to `system.table_growth`.
- **Replication lag.** Alert > 30 s.
- **Health.** External synthetic check every minute (`SELECT 1`), plus a business canary (`SELECT count(*) FROM public.tools`).
- **Dashboards.** Grafana on top of Supabase metrics + PostHog for product analytics. Sentry for errors.

---

## 19. Migration Strategy

- **Tooling.** Supabase migrations (SQL files with timestamped names); one logical change per file.
- **Versioning.** Timestamp prefix (`YYYYMMDDHHMMSS_*.sql`); never renamed after merge.
- **Rollback.** Forward-only in production; every migration must be conceptually reversible (avoid destructive changes without dual-write windows). Emergency rollback = new migration that reverts.
- **Deployment sequencing.**
  1. Expand (add nullable column, new table, new index `IF NOT EXISTS`).
  2. Backfill (idempotent, batched, off-peak).
  3. Migrate app code to read/write new shape.
  4. Contract (drop old column) — separate release, after monitoring.
- **Environment sync.** Local → Dev → QA → Staging → Prod, same SQL every time. CI runs `supabase db reset` on preview envs.
- **Data migration.** Prefer `INSERT ... SELECT` inside a transaction for < 1M rows; batch with `LIMIT/OFFSET` cursors for larger sets; log progress into `system.migration_runs`.
- **Schema evolution rules.** Additive first; renames = add-new + backfill + drop-old across three releases; type changes via new column + backfill + swap.
- **Zero-downtime constraints.** `CREATE INDEX CONCURRENTLY` cannot run inside a migration transaction — either accept brief lock or run out-of-band with recorded audit.

---

## 20. Documentation Standards

- **Schemas & tables.** `COMMENT ON SCHEMA` and `COMMENT ON TABLE` mandatory.
- **Columns.** `COMMENT ON COLUMN` for anything non-obvious (units, allowed values, invariants).
- **Relationships.** ERD auto-generated from `information_schema` monthly and committed to `docs/architecture/erd/`.
- **Indexes.** Justification comment in the migration ("supports RLS on notifications by user_id").
- **Constraints.** Named + commented.
- **Migration history.** Each migration file starts with a header block: intent, scope, risk, rollback plan.
- **ADRs.** Every non-trivial decision → `docs/adr/NNNN-title.md` using MADR format.
- **Data dictionary.** Generated from catalog + comments; published to internal docs site.

---

## 21. Scalability Roadmap

| Stage | Trigger | Actions |
|---|---|---|
| **0 – MVP** | < 10k MAU | Single Supabase instance, no partitions, autovacuum defaults |
| **1 – Growth** | 10k–100k MAU | Partition analytics tables, add BRIN indexes, enable pg_cron rollups, introduce Redis cache |
| **2 – Scale** | 100k–1M MAU | Add read replicas for analytics/dashboards, extract search to Meilisearch/Typesense if needed, tighten autovacuum |
| **3 – Multi-tenant** | First enterprise customer | Introduce `tenants` + `tenant_id` on all workspace-scoped tables, per-tenant RLS, per-tenant rate limits |
| **4 – Multi-region** | Latency SLA in APAC/EU | Read replicas per region, write forwarding, or Neon/Aurora-style split; asynchronous audit shipping |
| **5 – Marketplace + AI** | Modules ship | New schemas (`marketplace`, `ai`) with pgvector, credit ledgers with SERIALIZABLE transactions |
| **6 – Enterprise white-label** | Named accounts | Dedicated DBs per tenant behind same app; per-tenant KMS keys; SSO configs in `tenant.sso_configurations` |
| **7 – Warehouse split** | Analytics > 30% DB CPU | Logical replication → ClickHouse/BigQuery; Postgres becomes OLTP only |

**Design principles enabling this evolution.**
- `tenant_id` reserved on day one.
- All ID columns UUID → no coordination for merges/splits.
- Schemas per module → clean extraction path.
- Outbox pattern → decouple side effects from write path.
- Rollup pattern → analytics scale independently.

---

## 22. Common Database Mistakes (and how we avoid them)

| Mistake | Avoidance |
|---|---|
| Poor normalization (denorm too early) | Start at 3NF; denormalize only with a measured read hotspot |
| Over-indexing (write amplification) | Quarterly `pg_stat_user_indexes` audit; drop unused |
| Under-indexing (missing FK/RLS indexes) | CI check that every FK and every RLS-referenced column has an index |
| Improper relationships (polymorphic FKs) | One FK per concrete type; no `(entity_type, entity_id)` without link tables |
| Missing constraints (nullable everywhere) | Nullable requires justification in migration description |
| Hard deletes on shared entities | `deleted_at` + partial index; hard delete only for user erasure (GDPR) |
| Poor naming (mixed case, abbreviations) | Snake_case, plural tables, singular columns, no abbreviations |
| Security misconfigurations (missing RLS, `search_path`) | CI linter fails build; every SECURITY DEFINER function must `SET search_path` |
| Time-dependent CHECK constraints | Use triggers instead (Postgres requires CHECK to be immutable) |
| Storing money as float | Always `bigint` minor units + ISO currency code |
| Forgetting GRANT after CREATE TABLE | Migration template enforces the 4-step block |
| N+1 from client | PostgREST resource embedding, or purpose-built RPC |
| Uncontrolled JSONB sprawl | JSONB is for extension, not primary modeling; promote to columns when queried |
| Long-running transactions | Break into chunks; never hold across network I/O |
| Cron drift / duplicate runs | Advisory locks inside pg_cron jobs |

---

## 23. Enterprise Best Practices

- **Architecture.** Modular schemas, outbox pattern, RLS-first, immutable audit, contract-tested views/RPCs.
- **Performance.** Index every FK & RLS predicate, partition time-series, rollup analytics, keyset pagination, `EXPLAIN` gate for hot paths.
- **Security.** Least-privilege grants, SECURITY DEFINER with pinned `search_path`, secrets via Supabase Vault / env, PII column-encrypted where warranted, quarterly access review.
- **Maintainability.** Snake_case, comments on every column, ADRs for decisions, generated data dictionary, one change per migration.
- **Scalability.** UUID PKs, `tenant_id` reserved, schemas per module, logical replication publication ready.
- **Disaster recovery.** PITR + off-site dumps + quarterly restore drills + runbooks.
- **Operational excellence.** Blue/green migrations (expand → migrate → contract), SLO dashboards, error budgets, on-call rotation with paging on lock waits, connection saturation, and replication lag.

---

## 24. Implementation Roadmap

### Phase 1 — Foundation Hardening (Week 1–2) — Critical
- **Objectives:** Audit current `public` schema; ensure every table has RLS + GRANTs + FK indexes; add missing `updated_at` triggers.
- **Dependencies:** None.
- **Priority:** Critical.
- **Complexity:** Low–Medium.
- **Deliverables:** CI linter for RLS/GRANT/index/search_path; ADR-0001 (naming standards); generated data dictionary v1.
- **Validation:** `SELECT tablename FROM pg_tables WHERE schemaname='public' AND rowsecurity=false` returns zero rows; every FK has a matching index.

### Phase 2 — Schema Organization (Week 3–4) — Recommended
- **Objectives:** Introduce `analytics`, `audit`, `system` schemas; migrate existing rollup/audit/system tables; revoke direct client access.
- **Dependencies:** Phase 1.
- **Priority:** Recommended.
- **Complexity:** Medium.
- **Deliverables:** Three new schemas populated; PostgREST exposure limited to `public`; ADR-0002 (schema map).
- **Validation:** Client cannot query `analytics.*` directly; edge functions read via SECURITY DEFINER RPCs.

### Phase 3 — Partitioning & Retention (Week 5–7) — Critical for scale
- **Objectives:** Range-partition `events`, `page_views`, `audit_logs`, `email_logs`, `api_request_logs`, `webhook_deliveries` by month; install `pg_partman`; schedule retention via `pg_cron`.
- **Dependencies:** Phase 2.
- **Priority:** Critical (before 100k events/day).
- **Complexity:** High.
- **Deliverables:** Partitioned tables; retention job; monitoring for partition creation.
- **Validation:** `\d+ events` shows child partitions; oldest partition auto-detached per policy.

### Phase 4 — Observability (Week 6, parallel) — Critical
- **Objectives:** Enable `pg_stat_statements`; wire slow-query logs to Sentry; Grafana dashboards for connections, locks, storage, replication.
- **Dependencies:** None.
- **Priority:** Critical.
- **Complexity:** Low.
- **Deliverables:** Dashboards, alert rules, runbook links.
- **Validation:** Alerts fire in staging load test.

### Phase 5 — Performance Pass (Week 8–9) — Recommended
- **Objectives:** Add missing composite/partial/GIN indexes; convert hot search to `tsvector` + trigram; introduce keyset pagination on list endpoints.
- **Dependencies:** Phase 4 (need data to prioritize).
- **Priority:** Recommended.
- **Complexity:** Medium.
- **Deliverables:** Migration set with justified indexes; PR template requiring `EXPLAIN ANALYZE`.
- **Validation:** p95 read latency < 100 ms on top-10 endpoints.

### Phase 6 — Backup & DR Drill (Week 10) — Critical
- **Objectives:** PITR configured to 30 days; weekly off-site dump job; documented restore runbook; execute drill on staging clone.
- **Dependencies:** None.
- **Priority:** Critical.
- **Complexity:** Medium.
- **Deliverables:** Runbook, drill report, dump automation.
- **Validation:** Successful restore of staging to arbitrary timestamp within RTO.

### Phase 7 — Multi-tenancy Groundwork (Week 11–13) — Recommended
- **Objectives:** Add `tenant_id uuid` (nullable) to every workspace-scoped table; introduce `tenants`/`tenant_domains`/`tenant_themes` in `tenant` schema; add tenant-aware RLS templates behind a feature flag.
- **Dependencies:** Phase 2.
- **Priority:** Recommended.
- **Complexity:** High.
- **Deliverables:** Schema + policies + backfill script; ADR-0003 (tenancy model = shared DB, shared schema, `tenant_id` isolation).
- **Validation:** Toggle enables tenant filtering with zero cross-tenant reads in test.

### Phase 8 — Future-module Placeholders (Week 14+) — Optional
- **Objectives:** Stub `marketplace`, `ai` schemas with empty tables/enums; install `pgvector`.
- **Dependencies:** Phase 2.
- **Priority:** Optional.
- **Complexity:** Low.
- **Deliverables:** Empty schemas + extension installed; ADR-0004 (module extension policy).
- **Validation:** `SELECT * FROM pg_extension WHERE extname='vector'` returns a row.

### Phase 9 — Warehouse Split Readiness (Quarterly review) — Optional
- **Objectives:** Define logical replication publication; choose warehouse target when analytics CPU > 30%.
- **Dependencies:** Phase 3, sustained scale.
- **Priority:** Optional until trigger.
- **Complexity:** High when triggered.
- **Deliverables:** Publication SQL, sink prototype.
- **Validation:** Sink lag < 5 min under production load.

---

**End of blueprint.** Cross-reference: `README.md` (invariants), `00-project-initialization.md` (folder + workflow), `00b-environment-config-management.md` (env + secrets), `02-rbac.md` and `11-audit.md` (policy + audit specifics).
