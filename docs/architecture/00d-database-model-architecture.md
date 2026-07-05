# Database Model Architecture Blueprint

> Companion to `README.md`, `00-project-initialization.md`, `00b-environment-config-management.md`, and `00c-database-layer.md`.
> Scope: the logical/domain model layer. `00c` covers the physical database (schemas, indexes, RLS, ops); this document covers what entities exist, what they mean, how they relate, and how they evolve. No SQL, no app code.

---

## 1. Database Model Overview

**Purpose.** Define the durable domain vocabulary of the platform: the entities, their invariants, and their relationships, independent of storage mechanics. The model layer is the contract between product intent and physical persistence.

**Responsibilities.**
- Name every business concept once and precisely.
- Encode invariants (ownership, cardinality, lifecycle) that are true regardless of transport or UI.
- Describe aggregate boundaries so writes are transactionally consistent within, eventually consistent across.
- Provide a stable target for API contracts, edge functions, and generated TypeScript types.

**Relationship to the database layer (00c).** 00c decides *how* models are stored (schemas, indexes, partitioning, RLS predicates, GRANTs). 00d decides *what* is stored and *why*. A change here forces a migration there; a change there without an entry here is a smell.

**Relationship to business logic.** Business rules that are invariant across all callers live on the model (constraints, triggers, aggregate rules). Rules that are workflow- or role-specific live in edge functions or the frontend. When in doubt, push toward the model to avoid duplication.

**Relationship to APIs.** PostgREST auto-exposes tables and views; RPCs expose aggregate operations. The model shape is the API shape by default, so model naming and normalization decisions have public consequences. Use views/RPCs to decouple internal shape from external contract when they need to diverge.

---

## 2. Domain Modeling Strategy

The platform is decomposed into bounded contexts. Each context owns its models, publishes a narrow contract, and depends only on upstream contexts (never on peers' internals).

| Context | Purpose | Ownership | Depends on | Boundary rule |
|---|---|---|---|---|
| Identity | Who the actor is | Auth team | Supabase `auth.*` | Never store credentials outside Supabase Auth |
| Access Control | What the actor may do | Platform | Identity | Roles/permissions never stored on Identity records |
| Tenancy (future) | Which organization owns the data | Platform | Identity | Every workspace-scoped model reserves `tenant_id` |
| Collaboration | Workspaces, teams, members, invites | Product | Identity, Access Control | Workspace = aggregate root for team assets |
| Content (CMS) | Blog, docs, revisions, comments | Content | Identity, Taxonomy, Media | Publish workflow drives visibility, not deletion |
| Taxonomy | Categories, tags, related links | Content | none | Shared vocabulary; owns no domain entities |
| Media | Files, screenshots, storage refs | Product | Identity, Storage | Metadata in DB, bytes in Storage |
| Tool Catalog | Tools, versions, screenshots, ratings, usage | Product | Taxonomy, Identity | Public reads, authored writes |
| Notifications | User-facing messages + prefs | Platform | Identity | Fan-out via triggers; never inline in request path |
| Activity / Audit | Immutable action history | Platform | all | Append-only; RLS forbids UPDATE/DELETE |
| Analytics | Events, page views, rollups | Platform | all (read) | Never joined into request-time queries |
| Public API | API keys, scopes, request logs, webhooks | Platform | Identity, Access Control | Keys hashed, never rendered after creation |
| Administration | Admin actions, feature flags, site settings | Platform | all | Elevated policies only via SECURITY DEFINER |
| Billing (future) | Plans, subscriptions, invoices, coupons | Commerce | Identity, Collaboration | Ledger is append-only |
| Marketplace (future) | Listings, versions, installs, payouts | Commerce | Identity, Billing | Listing = aggregate root |
| Plugins (future) | Registered plugins, config, install state | Platform | Identity, Marketplace | Sandboxed, contract-typed |
| AI (future) | Prompts, runs, credits, embeddings | Product | Identity, Billing | Adapter layer; providers swappable |
| Enterprise (future) | SSO configs, quotes, tenant themes | Sales | Tenancy | Per-tenant isolation |

Cross-context references use IDs only. No context reaches into another context's tables directly from the client; server-side joins are permitted for read models exposed via views.

---

## 3. Core Models

One-line purpose per model. Grouped by context. Existing tables in the project are marked `[live]`; planned models are `[planned]`.

### Identity
- `profile` `[live]` - Public-facing user data mirrored from `auth.users`.
- `user_preference` `[planned]` - Locale, timezone, theme, notification opt-ins.

### Access Control
- `role` (enum `app_role`) `[live]` - `user | moderator | admin | super_admin`.
- `user_role` `[live]` - Assignment of a role to a user (never on `profile`).
- `permission` `[live]` - Fine-grained capability slugs (`tools.publish`, `users.impersonate`).
- `role_permission` `[live]` - Junction: which role grants which permission.

### Collaboration
- `workspace` `[live]` - Team container and aggregate root for shared assets.
- `workspace_member` `[live]` - Membership with role and status.
- `workspace_invite` `[planned]` - Pending invitation with token.
- `project` `[live]` - Grouping of files/work inside a workspace.
- `project_file` `[live]` - File metadata (bytes in Storage).
- `project_version` `[live]` - Snapshot of a project state.
- `project_run` `[live]` - Execution record for a project.
- `project_share` `[live]` - Shareable link with scope.

### Content (CMS)
- `blog_author` `[live]`, `blog_post` `[live]`, `blog_revision` `[live]`, `blog_series` `[live]`, `blog_comment` `[live]`, `blog_post_like` `[live]`, `blog_bookmark` `[live]`, `blog_post_view` `[live]`.
- `doc_space` `[live]`, `doc_section` `[live]`, `doc_page` `[live]`, `doc_page_link` `[live]`, `doc_feedback` `[live]`.
- `seo_metadata` `[live]`, `redirect` `[live]`.

### Taxonomy
- `category` `[live]` (recursive), `tag` (`blog_tag` `[live]`, tool-tag `[planned]`).
- `blog_post_tag` `[live]`, `tool_related` `[live]`.

### Media
- `storage_bucket` (managed by Supabase), `project_file` `[live]`, `tool_screenshot` `[live]`.

### Tool Catalog
- `tool` `[live]`, `tool_version` `[live]`, `tool_faq` `[live]`, `tool_rating` `[live]`, `tool_usage` `[live]`, `tool_usage_daily` `[live]`, `tool_related` `[live]`, `tool_screenshot` `[live]`, `favorite` `[live]`, `recent_tool` `[live]`.

### Community
- `forum_category` `[live]`, `forum_thread` `[live]`, `forum_post` `[live]`, `forum_post_vote` `[live]`.
- `follow` `[live]`, `badge` `[live]`, `user_badge` `[live]`, `user_reputation` `[live]`.
- `feature_request` `[live]`, `feature_request_vote` `[live]`, `roadmap_item` `[live]`.
- `bug_report` `[live]`, `error_report` `[live]`.

### Notifications
- `notification` `[live]`, `notification_preference` `[live]`.

### Activity / Audit
- `audit_log` `[live]` (append-only), `audit_log_archive` `[live]`, `service_log` `[live]`, `email_log` `[live]`.

### Analytics
- `event` `[live]`, `event_daily` `[live]`, `page_view` `[live]`, `page_view_daily` `[live]`.

### Public API
- `api_key` `[live]`, `api_scope` `[live]`, `api_request_log` `[live]`, `openapi_spec` `[live]`, `webhook` `[live]`, `webhook_delivery` `[live]`.

### Administration
- `feature_flag` `[live]`, `feature_flag_override` `[live]`, `site_setting` `[live]`, `request_rate_limit` `[live]`, `email_template` `[live]`.

### Billing
- `plan` `[live]`, `plan_feature` `[live]`, `feature` `[live]`, `subscription` `[live]`, `workspace_subscription` `[live]`, `invoice` `[live]`, `payment_method` `[live]`, `coupon` `[live]`, `usage_record` `[live]`, `enterprise_quote` `[live]`, `developer_application` `[live]`, `developer_payout` `[live]`.

### Marketplace
- `marketplace_listing` `[live]`, `listing_version` `[live]`, `listing_install` `[live]`, `listing_review` `[live]`.

### AI (future-ready surface)
- `ai_model` `[live]`, `ai_prompt` `[live]`, `ai_run` `[live]`, `ai_credit` `[live]`, `ai_credit_ledger` `[live]`.

### Enterprise / Tenancy
- `tenant` `[live]`, `tenant_domain` `[live]`, `tenant_theme` `[live]`, `sso_configuration` `[live]`.

### Plugins (future)
- `plugin` `[planned]`, `plugin_version` `[planned]`, `plugin_install` `[planned]`, `plugin_config` `[planned]`.

---

## 4. Model Responsibilities

Representative aggregates (not every model). Each entry: purpose, lifecycle, ownership, dependencies, invariants.

### `profile`
- Purpose: canonical public identity for a user.
- Lifecycle: created by `handle_new_user` trigger on `auth.users` insert; deleted via cascade on user delete (GDPR).
- Ownership: the user (`id = auth.uid()`).
- Dependencies: `auth.users`.
- Invariants: `id` equals the auth user id; `email` mirrors auth; role never stored here.

### `user_role`
- Purpose: assign a role to a user.
- Lifecycle: seeded by `handle_new_user_role` with `user`; mutated only by admins.
- Ownership: platform.
- Dependencies: `auth.users`, enum `app_role`.
- Invariants: `(user_id, role)` unique; role changes emit audit.

### `workspace`
- Purpose: aggregate root for team assets.
- Lifecycle: auto-created on first sign-in by `handle_new_user_workspace`; soft-delete on off-boarding.
- Ownership: `owner_id`; members via `workspace_member`.
- Dependencies: `auth.users`.
- Invariants: exactly one active `owner` member at all times; deleting owner requires ownership transfer.

### `blog_post`
- Purpose: editorial content unit.
- Lifecycle: draft -> in_review -> published -> archived; hard delete forbidden after publish.
- Ownership: `author_id`; editorial changes tracked in `blog_revision`.
- Dependencies: `blog_author`, `blog_categories`, `blog_tags` (via junction).
- Invariants: slug unique per space; published post must have `published_at` and non-null `body`.

### `tool`
- Purpose: catalog entry surfaced in discovery.
- Lifecycle: created by editors, versioned via `tool_version`, deprecated (never hard-deleted).
- Ownership: platform.
- Dependencies: `category`, `tag`.
- Invariants: slug unique globally; must belong to exactly one primary category.

### `audit_log`
- Purpose: immutable record of privileged actions.
- Lifecycle: insert-only; archived to `audit_log_archive` after 90 days.
- Ownership: platform.
- Dependencies: `auth.users` (actor, nullable for system).
- Invariants: RLS forbids UPDATE/DELETE for all roles except a controlled archival function.

### `subscription`
- Purpose: state of a paid relationship.
- Lifecycle: trialing -> active -> past_due -> canceled/expired.
- Ownership: user or workspace.
- Dependencies: `plan`, `payment_method`.
- Invariants: at most one active per (owner, plan_scope); status transitions logged.

### `ai_credit_ledger`
- Purpose: append-only credit accounting.
- Lifecycle: insert-only entries; balances derived by `ai_credits` aggregate.
- Ownership: user.
- Dependencies: `ai_run`, `subscription`.
- Invariants: sum(ledger) equals `ai_credits.balance`; ledger writes inside SERIALIZABLE transactions.

Other models follow the same template; documented alongside each migration per Section 17.

---

## 5. Model Attributes

Every model conforms to a uniform attribute contract. Specifics per model live in the schema; the pattern below is invariant.

| Category | Attribute | Default expectation |
|---|---|---|
| Identity | `id uuid` | Primary key, `gen_random_uuid()`; UUIDv7 for high-write tables |
| Ownership | `user_id` / `workspace_id` / `tenant_id` | Present on any user-scoped or tenant-scoped model; NOT NULL where lifecycle demands |
| Required | Domain-specific | Enforced by NOT NULL + CHECK |
| Optional | Domain-specific | Nullable requires justification in migration |
| Computed | `search_tsv`, denormalized counters | Generated columns or maintained via triggers |
| Metadata | `metadata jsonb` | Default `'{}'::jsonb`; schemaless extension only |
| Status | Enum column | Finite state machine; transitions validated by trigger |
| Timestamps | `created_at`, `updated_at timestamptz` | NOT NULL defaults `now()`; `updated_at` maintained by trigger |
| Soft delete | `deleted_at timestamptz` | Nullable; partial indexes filter it; RLS hides deleted rows |
| Version | `version integer` | Default 1; optimistic locking on mutable content |
| Audit | Actor + action via `audit_log` | Never mixed into the model itself |
| Money | `amount_cents bigint` + `currency char(3)` | Never float |
| Localization | `locale text` (BCP-47) | Only on user-visible strings that vary by language |

Every column carries a `COMMENT ON COLUMN` describing units, allowed values, and invariants.

---

## 6. Relationships

**Cardinalities.**
- 1:1 - `profile <-> auth.users` (PK = FK), `workspace_subscription <-> workspace`.
- 1:M - `workspace -> project`, `blog_post -> blog_comment`, `tool -> tool_version`.
- M:M - `blog_post <-> blog_tag` via `blog_post_tag`; `role <-> permission` via `role_permission`; `user <-> workspace` via `workspace_member`; `user <-> tool` via `favorite`.
- Recursive - `category.parent_id`, `blog_comment.parent_id`, `doc_section.parent_id`.
- Self-reference - `follow(follower_id, followee_id)`.
- Junctions - always explicit tables with composite PK and own `created_at`; payload columns allowed (`workspace_member.role`, `workspace_member.status`).

**Ownership arrows (aggregate roots).**
```text
auth.users --> profile, user_role, notification, favorite, follow
workspace  --> workspace_member, project, workspace_subscription
project    --> project_file, project_version, project_run, project_share
blog_post  --> blog_revision, blog_comment, blog_post_like, blog_post_tag, blog_bookmark, blog_post_view
tool       --> tool_version, tool_faq, tool_rating, tool_usage, tool_screenshot, tool_related
plan       --> plan_feature
subscription --> invoice, usage_record
tenant (future) --> workspace, tenant_domain, tenant_theme, sso_configuration
listing (future) --> listing_version, listing_install, listing_review
```

**Cascade matrix.**
| Parent delete | Children | Behavior |
|---|---|---|
| `auth.users` | `profile`, `user_role`, `workspace_member`, personal content | CASCADE |
| `workspace` | `project*`, `workspace_member`, `workspace_subscription` | CASCADE (after off-boarding checks) |
| `project` | `project_file`, `project_version`, `project_run`, `project_share` | CASCADE |
| `plan` | `subscription` referencing it | RESTRICT |
| `tool` | `tool_*` children | CASCADE (but tools are archived, not deleted) |
| `blog_post` | `blog_revision`, `blog_comment`, `blog_post_*` | CASCADE for drafts, RESTRICT after publish |
| `category` | children (recursive) | RESTRICT until reparented |
| `tenant` | tenant-scoped rows | RESTRICT (explicit off-boarding pipeline) |

Polymorphic references (a single `(entity_type, entity_id)` pair) are forbidden. Use one FK per concrete type or a dedicated link table.

---

## 7. Shared Models

Reuse by composition (embedded columns or child tables), never by table inheritance.

| Shared model | Shape | Applied to |
|---|---|---|
| Address | `line1, line2, city, region, postal_code, country_iso2` | Billing, enterprise quote |
| Contact | `email, phone_e164, contact_name` | Enterprise quote, developer application |
| Metadata | `metadata jsonb DEFAULT '{}'` | Every user-facing entity |
| Attachment | `bucket, path, mime, size_bytes, checksum_sha256` | `project_file`, `tool_screenshot`, future plugin assets |
| Localization | `locale text` + i18n JSONB `translations` when needed | CMS, notifications, emails |
| Preferences | `notification_preference`, `user_preference` | Cross-cutting |
| Configuration | `site_setting`, `feature_flag`, `tenant_theme` | Runtime tunables |
| Money | `amount_cents bigint`, `currency char(3)`, optional `fx_rate numeric(12,6)` | Billing, marketplace, payouts, ai credits |
| AuditStamp | `created_at`, `updated_at`, `created_by`, `updated_by` | Editable domain models |

**Reuse strategy.** Encode as a small set of columns copied into each model (composition), not as a `base_entity` table joined at read time. Duplication of a handful of columns is cheaper than join fan-out and preserves per-model index freedom.

---

## 8. Enums

Enterprise-grade enums declared as Postgres `ENUM` types (compact, sortable, type-safe). Adding values is additive; removing values requires expand/contract.

| Enum | Values | Notes |
|---|---|---|
| `app_role` | `user, moderator, admin, super_admin` | Existing |
| `entity_status` | `draft, in_review, published, archived, deleted` | Content lifecycle |
| `visibility` | `private, workspace, unlisted, public` | Shareable resources |
| `member_role` | `owner, admin, member` | Workspace membership |
| `member_status` | `pending, active, removed` | Workspace membership |
| `permission_action` | `read, create, update, delete, publish, moderate, admin` | Composes with resource slug |
| `notification_type` | `system, follow, forum_upvote, blog_comment, ai_run_success, ai_run_failed, billing, invite` | Extensible |
| `audit_action` | `create, update, delete, login, logout, impersonate, export, import, permission_change` | |
| `log_level` | `debug, info, warn, error, fatal` | Service logs |
| `module_type` | `core, cms, tools, community, billing, marketplace, ai, plugin` | Module registry |
| `plan_tier` | `free, pro, team, business, enterprise` | Billing |
| `subscription_status` | `trialing, active, past_due, canceled, expired` | Billing state machine |
| `invoice_status` | `open, paid, void, uncollectible` | |
| `webhook_status` | `pending, success, failed, dead_letter` | Delivery |
| `entity_kind` | `user, workspace, project, tool, blog_post, doc_page, listing, plugin` | For polymorphic link tables when unavoidable |

**Extensibility rules.**
- Add values via `ALTER TYPE ... ADD VALUE`. Never re-order.
- Deprecate by convention (comment + code stop using it) before removal in a contract migration.
- Any value crossing a public API boundary must be documented in the API spec.

---

## 9. Validation Rules

Two layers, both mandatory.

1. **Zod at the edge.** Fast rejection, human-readable errors, single source of TypeScript types.
2. **Database constraints.** Ultimate authority; catch anything that bypasses the edge (RPC direct calls, admin scripts).

**Per-model checklist.**
- Required data: NOT NULL + Zod `.required()`.
- Length limits: `CHECK (length(col) BETWEEN min AND max)` + Zod `.min/.max`.
- Formats: slugs `^[a-z0-9-]+$`, currency ISO-4217, locale BCP-47, e164 phone, IANA TZ. Email format validated at Zod, stored as text.
- Uniqueness: `UNIQUE` (single or composite). Case-insensitive uniqueness via functional index on `lower(col)`.
- Business validation: time-dependent invariants (`starts_at < ends_at`, `expires_at > now()` at insert) via triggers, not CHECK.
- Referential validation: FK with explicit `ON DELETE`; no logical FKs.
- Enumerations: Postgres enum types, never free-text.
- JSON payloads: Zod schema per known shape; store validated JSON only.

---

## 10. Naming Standards

| Element | Convention | Example |
|---|---|---|
| Table | snake_case, plural | `blog_posts` |
| Column | snake_case, singular | `published_at` |
| Boolean | `is_` / `has_` prefix | `is_featured` |
| Timestamp | `_at` suffix | `deleted_at` |
| Foreign key | `<entity>_id` | `workspace_id` |
| Primary key | `id` | |
| Junction | `<a>_<b>` alphabetical | `blog_post_tags` |
| Enum type | `<domain>_<name>` snake_case | `subscription_status` |
| Index | `idx_<table>_<cols>` | `idx_notifications_user_created` |
| Unique index | `uq_<table>_<cols>` | `uq_workspaces_slug` |
| Partial index | `idx_..._active` | `idx_workspace_members_user_active` |
| Check constraint | `chk_<table>_<rule>` | `chk_invoices_amount_positive` |
| Foreign key constraint | `<child>_<col>_fkey` | `workspace_members_user_id_fkey` |
| Trigger | `<verb>_<table>_<event>` | `set_updated_at_blog_posts` |
| Function | `snake_case`, verb-first | `has_permission`, `rollup_events_daily` |
| View | `v_<purpose>` | `v_workspace_overview` |
| Materialized view | `mv_<purpose>` | `mv_tool_leaderboard` |

Reserved: no abbreviations (`usr`, `wsp`, `cfg` forbidden), no vendor prefixes, no Hungarian notation.

---

## 11. Soft Delete Strategy

**When appropriate.**
- User-generated content that supports "trash" UX (blog drafts, projects, comments).
- Referenced entities where hard delete would orphan history (published posts, tools with usage records).
- Anything an admin might need to restore within a policy window.

**When not appropriate.**
- GDPR erasure of PII: hard delete the auth user; downstream CASCADE.
- Junction rows: hard delete; the relationship either exists or does not.
- High-write, high-churn transient data (events, page_views, request logs): drop old partitions.

**Mechanics.**
- Column: `deleted_at timestamptz NULL`.
- Filter: RLS policies include `AND deleted_at IS NULL` for standard reads.
- Index: partial `WHERE deleted_at IS NULL` on hot access paths.
- Recovery window: 30 days for user-triggered soft delete; nightly purge job hard-deletes after the window.
- Auditability: every soft delete emits an `audit_log` entry.
- Archival: purged rows optionally copied to `*_archive` tables before removal, then to object storage as Parquet.

---

## 12. Versioning Strategy

- **Model versioning (optimistic locking).** `version integer` incremented on every UPDATE; clients send prior version; conflict returns 409. Applied to editable content (`blog_post`, `tool`, `doc_page`, `workspace`).
- **Revision history.** Content models keep a sibling `*_revision` table with the full snapshot per publish/save (`blog_revisions` already live). Enables diff, rollback, and legal retention.
- **Event-sourced audit.** `audit_log` is the append-only journal for privileged mutations; never rewritten.
- **Schema evolution.** Expand -> Migrate -> Contract per 00c Section 19. Renames = add-new + backfill + dual-read + drop-old across three releases. Type changes via new column + backfill + swap.
- **API versioning.** Views/RPCs are versioned (`v1_blog_posts`) when the model shape must change but the public contract must not.

---

## 13. Security Considerations

Per-model classification.

| Field class | Examples | Handling |
|---|---|---|
| Public | `blog_post.title`, `tool.name` | RLS may allow `anon` SELECT |
| Owner-only | `notification.body`, `favorite.tool_id` | RLS scoped to `auth.uid()` |
| Workspace-scoped | `project_file.*` | RLS via `is_workspace_member` |
| Sensitive PII | `profile.email`, `profile.full_name` | Owner-only; export/erase paths |
| Regulated | Billing addresses, tax IDs | Owner + billing admin; audit on read |
| Secrets | `api_key.key_hash`, MFA recovery codes | Stored hashed (Argon2id) only; never returned after creation |
| Credentials | Passwords, OAuth tokens | Never in `public`; owned by Supabase Auth |

**Encryption tiers.**
- None: fully public columns.
- Column-level (`pgcrypto`): PII the app must decrypt (rare).
- Hash-only (Argon2id + pepper): API keys, recovery codes.
- Managed at rest: everything else via Supabase disk encryption.

**RLS predicate templates.**
- Owner: `USING (user_id = auth.uid())`.
- Workspace member: `USING (public.is_workspace_member(workspace_id, auth.uid()))`.
- Role-gated: `USING (public.has_role(auth.uid(), 'admin'))`.
- Permission-gated: `USING (public.has_permission(auth.uid(), 'tools.publish'))`.
- Public read: `USING (visibility = 'public' AND deleted_at IS NULL)`.

**Audit requirement flag.** Every model declares in its doc header whether mutations must emit `audit_log` (default yes for privileged, no for high-volume analytics inserts).

---

## 14. Performance Considerations

- **Index hints per model.** Every FK, every RLS-referenced column, every `ORDER BY` target on list endpoints. Partial indexes for hot subsets (`WHERE deleted_at IS NULL`, `WHERE status='active'`).
- **Denormalized counters.** `likes_count`, `comments_count` on `blog_post`; `members_count` on `workspace`. Maintained by triggers; reconciled by nightly job.
- **Caching readiness.** Stable public reads (blog, tools, docs) carry `updated_at` for ETag; PostgREST honors `If-None-Match`.
- **Relationship loading.** PostgREST embedding for 1-hop reads; RPCs for multi-hop aggregates. Never client-side N+1.
- **Large datasets.** Time-series models (`event`, `page_view`, `audit_log`, `api_request_log`, `webhook_delivery`) partitioned by month per 00c.
- **Hot writes.** `notification`, `event`, `page_view` -> UUIDv7 PKs, BRIN on `created_at`, no unnecessary indexes.
- **Read models.** Dashboards read from `*_daily` rollups or materialized views, never from raw event tables.

---

## 15. Scalability

- **`tenant_id uuid` reserved** on every workspace-scoped model from day one; nullable until multi-tenancy ships, then NOT NULL with backfill.
- **UUID PKs** everywhere -> painless merges, splits, and multi-region ID generation.
- **Module-per-schema** target: extract cohesive contexts into their own schemas (`analytics`, `audit`, `system`, `billing`, `ai`, `marketplace`, `tenant`) per 00c Section 4.
- **Aggregate roots** own their invariants; cross-aggregate coordination via outbox events, not distributed transactions.
- **Rollup pattern** isolates analytics from OLTP; enables warehouse split (ClickHouse/BigQuery) without app changes.
- **Read replicas** target: analytics + admin dashboards first.
- **Sharding readiness**: any table above ~500M rows uses `tenant_id` (or `workspace_id`) as the natural shard key.

---

## 16. Migration Readiness

- **Expand -> Migrate -> Contract** as the default rhythm. Additive changes ship first, code migrates, destructive changes ship last.
- **Backward compatibility rules.** No column rename in-place; no type narrowing without a backfill window; no enum value removal without a full deprecation cycle.
- **Deprecation policy.** Mark deprecated in `COMMENT ON`, log usages via `pg_stat_user_tables`, remove after two release trains with zero usage.
- **Rollback posture.** Forward-only in production. Every migration reviewed for "how do we revert" before merge; emergency rollback = a new forward migration.
- **Data migrations** are idempotent, batched, and logged to `system.migration_runs`.
- **Preview environments** run `supabase db reset` per PR to catch destructive drift early.

---

## 17. Documentation Standards

Each model ships with a doc block (in the migration and in `docs/models/<name>.md`) containing:

```text
Purpose:        one sentence business definition
Aggregate:      root or child; if child, name the root
Fields:         table of name, type, required, description, invariants
Relationships:  incoming, outgoing, junctions
Business rules: invariants enforced by DB, invariants enforced by app
Lifecycle:      state machine or CRUD scope
Security:       classification, RLS predicate, audit requirement
Examples:       one create, one read, one update payload
```

The data dictionary is regenerated monthly from `information_schema` + `pg_description` and committed to `docs/architecture/data-dictionary/`.

---

## 18. Common Modeling Mistakes (and their counter-patterns)

| Mistake | Symptom | Counter-pattern |
|---|---|---|
| Overloaded model | 40-column "user" holding profile, prefs, billing, roles | Split by lifecycle and owner; one aggregate per concern |
| Duplicate data | Same address on user and invoice, drifts over time | Reference a canonical address; snapshot only where immutability is required (invoices) |
| Circular dependencies | A -> B -> A FKs | Introduce a link table or break the cycle with an event |
| Improper normalization | Denorm before measuring, or 6NF everywhere | 3NF baseline; denormalize with a written justification |
| Missing constraints | Nullable everywhere, no CHECKs, logical FKs | NOT NULL by default; FK on every relationship |
| Excessive relationships | God table joined from everywhere | Aggregates with narrow public IDs; internal detail hidden |
| Polymorphic FK abuse | `(entity_type, entity_id)` without integrity | One FK per concrete type or dedicated link tables |
| EAV sprawl | Attribute-value tables replacing schema | JSONB with a validated Zod schema, promoted to columns when queried |
| Hard deletes on shared entities | Broken foreign keys, lost audit | Soft delete + partial index + purge policy |
| Poor naming | `usr_tbl`, `flg1`, mixed cases | Section 10 standards, enforced by CI linter |
| Enum-as-text | Typos, no compile-time safety | Postgres enum types |
| Time-dependent CHECK | Migration fails on restore | Use triggers for `now()`-based rules |
| Money as float | Rounding errors in totals | `amount_cents bigint` + currency |
| Missing audit on sensitive ops | Compliance failures | `audit_log` write in the same transaction |

---

## 19. Enterprise Best Practices

- **DDD bounded contexts** map 1:1 to schemas as they mature; cross-context references are IDs only.
- **Aggregate roots** own their invariants; child models never mutated without going through the root's rules.
- **Invariants in the model**: constraints and triggers, not "we always check in the app".
- **Event outbox** decouples side effects (webhooks, emails, search index updates) from write transactions.
- **Contract-first views/RPCs** stabilize the API even when internal tables refactor.
- **Least privilege**: every function `SECURITY DEFINER` with pinned `search_path`; no `GRANT` to `PUBLIC`.
- **Immutable history**: audit and ledger tables append-only, enforced by RLS.
- **Documentation as code**: every table and non-obvious column carries `COMMENT ON`.
- **Test data isolation**: fixtures in a `staging` schema, never in `public`.
- **Blue/green schema changes**: expand/contract, backfill idempotent, migrations reviewed for revert path.

---

## 20. Implementation Roadmap

Aligned to the current state of `public` (most models already exist).

### Phase 1 - Model Hygiene (Week 1-2) - Critical
- Objectives: Audit existing tables against Sections 5, 8, 10; add missing `COMMENT ON`, standardize enums, remove any nullable ownership columns.
- Models: all `[live]` models.
- Dependencies: none.
- Priority: Critical.
- Complexity: Low.
- Validation: linter reports zero naming violations; every table has table + column comments; every FK indexed.

### Phase 2 - Aggregate Documentation (Week 2-3) - Recommended
- Objectives: Publish `docs/models/<name>.md` for each aggregate root using Section 17 template.
- Models: `profile`, `workspace`, `project`, `blog_post`, `tool`, `subscription`, `audit_log`, `ai_credit_ledger`.
- Dependencies: Phase 1.
- Priority: Recommended.
- Complexity: Low.
- Validation: every aggregate has a doc page linked from `docs/architecture/README.md`.

### Phase 3 - Shared Model Extraction (Week 3-4) - Recommended
- Objectives: Introduce reusable shapes (Address, Contact, Attachment) as embedded column sets; deduplicate current definitions.
- Models: billing, enterprise_quote, developer_application, project_file, tool_screenshot.
- Dependencies: Phase 1.
- Priority: Recommended.
- Complexity: Medium.
- Validation: one canonical Zod schema per shared shape; no drift across consumers.

### Phase 4 - Soft Delete + Versioning Rollout (Week 4-6) - Critical for content
- Objectives: Add `deleted_at` and `version` to editable content models missing them; add revision triggers; wire optimistic locking through PostgREST clients.
- Models: `blog_post`, `tool`, `doc_page`, `workspace`, `project`.
- Dependencies: Phase 1.
- Priority: Critical.
- Complexity: Medium.
- Validation: concurrent update test returns 409; soft-deleted rows invisible to standard reads.

### Phase 5 - Tenancy Reservation (Week 6-8) - Recommended
- Objectives: Add nullable `tenant_id uuid` to every workspace-scoped model; add `tenant` aggregate wiring; keep RLS unchanged until feature flag flips.
- Models: `workspace`, `project*`, `tool*`, `blog_*` (author-scoped), `notification`.
- Dependencies: Phase 3.
- Priority: Recommended.
- Complexity: High.
- Validation: backfill sets `tenant_id` for existing rows; RLS templates ready but not enforced.

### Phase 6 - Notification + Outbox (Week 8-9) - Recommended
- Objectives: Introduce `outbox` model; migrate trigger-driven side effects (webhooks, emails) to drain from outbox.
- Models: `outbox`, `webhook_delivery`, `email_log`.
- Dependencies: Phase 1.
- Priority: Recommended.
- Complexity: Medium.
- Validation: side effects survive worker restart; no lost deliveries under load.

### Phase 7 - AI + Marketplace Model Firming (Week 10-12) - Optional
- Objectives: Solidify `ai_*` and `marketplace_*` aggregates; add `pgvector` embedding columns for future semantic search.
- Models: `ai_prompt`, `ai_run`, `ai_credit_ledger`, `marketplace_listing`, `listing_version`.
- Dependencies: Phase 2.
- Priority: Optional until modules ship.
- Complexity: Medium.
- Validation: aggregate docs published; ledger sum equals balance in property test.

### Phase 8 - Plugin Model Stubs (Week 12+) - Optional
- Objectives: Introduce `plugin`, `plugin_version`, `plugin_install`, `plugin_config` as empty aggregates with locked-down RLS.
- Models: plugin domain.
- Dependencies: Phase 7.
- Priority: Optional.
- Complexity: Low.
- Validation: models exist; no client access until plugin runtime lands.

---

## 21. Future Readiness

Concrete extension points designed in from day one.

- **Billing**: `subscription` and `usage_record` already model metered usage; adding new plan tiers or providers requires only new rows and a payment adapter, not schema changes.
- **Marketplace**: `marketplace_listing` + `listing_version` + `listing_install` mirror app-store patterns; payouts route through `developer_payout` and reuse the Money shared shape.
- **Plugin system**: `plugin` aggregate stubs (Phase 8) plus a `plugin_config jsonb` per install cover runtime configuration without further schema work.
- **AI platform**: `ai_prompt`, `ai_run`, `ai_credit_ledger`, and an adapter layer over `ai_model` decouple providers; `pgvector` embedding columns can be added to any content model incrementally.
- **Workflow automation**: an `automation` aggregate (`trigger`, `action`, `run`) can be layered on top of the existing outbox and audit primitives without touching domain models.
- **Enterprise features**: `tenant`, `tenant_domain`, `tenant_theme`, `sso_configuration` already live; enabling them is a matter of flipping RLS to tenant-scoped and enforcing `tenant_id`.
- **Multi-tenancy**: shared DB + shared schema + `tenant_id` isolation today; per-tenant schemas or per-tenant databases for named accounts later, without changing aggregate boundaries.
- **Multi-region**: UUID PKs, outbox-based side effects, and logical replication publications make regional read replicas and write forwarding tractable.
- **White-label**: `tenant_theme` + configurable domains + per-tenant `email_template` cover branding surfaces already.

The through-line: aggregates are stable, contexts have clear boundaries, and every future module attaches at a known seam (new schema, new aggregate, adapter behind a stable interface) rather than reshaping the core.

---

**End of blueprint.** See also: `00-project-initialization.md` (project structure), `00b-environment-config-management.md` (env + secrets), `00c-database-layer.md` (physical storage, RLS, ops), and per-module docs `01`-`17`.
