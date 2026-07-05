# 00o. Categories Module Architecture

Status: Architectural blueprint. No implementation code. Sibling to 00-series blueprints (00 through 00n). Cross-references: 00c (database layer), 00d (data model), 00e (service layer), 00f (REST API), 00g (validation), 00h (exceptions), 00i (logging), 00j (queues), 00k (statistics), 00l (activity timeline), 00m (health), 00n (module architecture), 02 (RBAC), 04 (CMS), 16 (multi-tenancy).

---

## 1. Categories Overview

### 1.1 Purpose
The Categories module provides a **single, reusable taxonomy engine** for classifying every polymorphic content type on the platform (posts, pages, media, docs, marketplace listings, workflows, future AI artifacts). It is a horizontal capability — not owned by CMS — surfaced to every module via a stable service contract (see 00n).

### 1.2 Business Value
- Consistent navigation, filtering, and discovery across the product.
- Marketing/SEO leverage through canonical hierarchical URLs.
- Merchandising and personalization surfaces (featured categories, curated feeds).
- Governance: editorial control over how content is organized at enterprise scale.

### 1.3 Technical Value
- Eliminates per-module taxonomy duplication.
- One canonical hierarchy algorithm, cache, and index strategy.
- Uniform RBAC, audit, and API surface reduces attack surface and cognitive load.
- Extraction-ready: designed as a bounded context that can graduate to its own service (00n).

### 1.4 Taxonomy Concepts
- **Category**: a named node in a typed tree.
- **Taxonomy (namespace)**: a logical partition (`blog`, `docs`, `media`, `marketplace`, custom) so trees never collide.
- **Path**: materialized ancestor chain (`root/parent/child`) for O(1) breadcrumb and prefix queries.
- **Assignment**: a polymorphic link between a category and a resource.
- **Tag** (out of scope here): flat, folksonomic. Categories are curated and hierarchical; tags are user-driven and flat. See 04.

### 1.5 Responsibilities
- CRUD, hierarchy management, ordering, publishing lifecycle.
- Polymorphic assignment to any resource with a stable `(entity_type, entity_id)` pair.
- Enforce invariants: acyclicity, unique slug per (taxonomy, parent, locale), depth cap.
- Emit domain events for activity/audit/analytics (00l, 00k).
- Expose read models for tree, breadcrumb, and faceted filter counts.

### 1.6 Platform-Wide Usage
Every module that classifies content consumes `CategoriesService` via its public contract (00n). Direct table access from other modules is forbidden.

---

## 2. Categories Architecture

Layered per Clean Architecture (00e). Boundaries enforced by module contract (00n).

```
┌─────────────────────────────────────────────────────────────┐
│  Frontend (React / Lovable)                                  │
│  - Tree explorer, picker, breadcrumb, faceted filter widget  │
│  - React Query hooks: useCategoryTree, useCategoryPicker     │
└──────────────────────────┬──────────────────────────────────┘
                           │ REST /api/v1/categories/*
┌──────────────────────────▼──────────────────────────────────┐
│  API Layer (00f)  →  Controller  →  Service  →  Repository   │
│  Zod validators (00g) │ Policies (RBAC, 02) │ Domain events  │
└──────────────────────────┬──────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────┐
│  PostgreSQL (Supabase)                                       │
│  categories, category_closure, category_assignments,         │
│  category_revisions, category_translations                   │
│  RLS + GRANT per 02 / cloud-db-workflow                      │
└──────────────────────────┬──────────────────────────────────┘
                           │
        ┌──────────────────┼─────────────────────────┐
        ▼                  ▼                          ▼
   Activity (00l)     Audit (11)                Analytics (00k)
   Outbox events → projectors → read models → dashboards
```

- **Dashboard**: admin surfaces (tree editor, merge/move dialogs, bulk ops) live in `/admin/categories` and reuse the same service contract as public reads.
- **Search**: Postgres `tsvector` over `name || description` with GIN; optional external index (Meilisearch/Typesense) fed by outbox for scale > 10M nodes.
- **Filtering**: faceted counts served from a materialized view refreshed by trigger/outbox.
- **Permissions**: gated by RBAC slugs (§11) and multi-tenant scope (16).
- **Activity/Audit**: every mutation emits `categories.<resource>.<action>` events (00l) and writes to `audit_logs` (11).
- **Analytics**: category growth, assignment counts, orphan nodes rolled up via 00k pipelines.
- **Plugins**: future plugins register custom taxonomies via the module manifest (00n) without schema changes — they receive a namespaced taxonomy key.

---

## 3. Category Types

All types share one schema, discriminated by `taxonomy` (namespace) plus a `type_config` JSONB envelope for type-specific validation.

| Taxonomy key      | Owner module      | Responsibilities |
|-------------------|-------------------|------------------|
| `content`         | CMS               | Generic content classification when no finer taxonomy fits. |
| `blog`            | CMS/Blog          | Editorial sections powering `/blog/category/:slug`. |
| `media`           | Media Library     | Asset folders/collections; may map 1:1 to storage prefixes. |
| `product` (future)| Commerce          | Product catalog tree with merchandising attributes. |
| `marketplace`     | Marketplace (14)  | Listing categories, drives discovery + commission rules. |
| `docs`            | Docs (04)         | Doc space sections; per-space scope layered on top. |
| `knowledge_base`  | Support           | KB articles, feeds help center search. |
| `workflow`        | Workflow (future) | Grouping automations by domain. |
| `custom:<slug>`   | Any plugin/module | Registered via module manifest; validated per type_config schema. |

Isolation: `taxonomy` participates in every uniqueness constraint. Trees never mix; assignments carry the taxonomy for defense-in-depth checks.

---

## 4. Category Hierarchy

### 4.1 Model choice: Adjacency List + Closure Table + Materialized Path
- **Adjacency list** (`parent_id`) — natural writes, referential integrity.
- **Closure table** (`category_closure(ancestor, descendant, depth)`) — O(1) subtree queries, ancestor lookups, and analytics joins.
- **Materialized path** (`path ltree`) — cheap breadcrumb rendering, prefix search, sort-by-path.

Rationale: Postgres `ltree` alone struggles with heavy re-parenting; pure adjacency requires recursive CTEs on every read. Combining all three yields fast reads, correct writes, and simple invariants. Storage overhead is linear in tree size and negligible vs. the read gains.

### 4.2 Invariants
- **Acyclicity**: enforced by trigger — reject any insert/update where the new parent is a descendant of the node.
- **Depth cap**: configurable per taxonomy (default 6). Enforced in validation and DB check.
- **Single root per (tenant, taxonomy, locale)** is *not* enforced; multiple roots are allowed and represent top-level siblings.
- **Sibling uniqueness**: `(tenant_id, taxonomy, parent_id, slug, locale)` unique.

### 4.3 Operations
- **Tree traversal**: subtree via `category_closure WHERE ancestor = :id`.
- **Breadcrumb**: `SELECT ... WHERE descendant = :id ORDER BY depth DESC` or split `path`.
- **Move**: transactionally rewrite closure rows for the moved subtree; update `path` and `level`; emit `categories.node.moved`.
- **Merge**: reassign all `category_assignments` from source to target, reparent source's children under target (or a chosen node), soft-delete source, write revision.
- **Reorder**: `sort_order` integer with sparse spacing (multiples of 1024) plus periodic rebalance job.

### 4.4 Recommended Hierarchy Model
Adopt the hybrid above. Provide a `TreeService` façade so consumers never touch closure/path directly — future storage swaps (e.g., graph DB) remain transparent.

---

## 5. Category Data Model

Logical fields (physical column choices in migrations, not shown here):

| Field | Type | Purpose |
|---|---|---|
| `id` | bigint identity | Internal FK-friendly PK for closure joins. |
| `uuid` | uuid v7 | External stable identifier for APIs and events. |
| `tenant_id` | uuid | Multi-tenant scope (16); nullable for global system taxonomies. |
| `taxonomy` | text | Namespace discriminator (§3). |
| `parent_id` | bigint null | Adjacency edge; null = root. |
| `name` | text | Display name (localized via `category_translations`). |
| `slug` | text | URL-safe, unique per `(tenant, taxonomy, parent, locale)`. |
| `description` | text | Long-form editorial description. |
| `level` | smallint | Cached depth for cheap filtering. |
| `path` | ltree | Materialized ancestor path. |
| `sort_order` | integer | Sibling ordering, sparse. |
| `status` | enum | `draft | published | archived`. |
| `visibility` | enum | `public | internal | private`. |
| `icon` | text | Icon token (design system, not raw asset). |
| `color` | text | Hex or design token key. |
| `thumbnail_media_id` | uuid | Ref to Media Library (05). |
| `cover_media_id` | uuid | Ref to Media Library. |
| `seo` | jsonb | `{ title, description, keywords[], canonical_url, og:{...} }`. |
| `type_config` | jsonb | Taxonomy-specific attributes validated per registered schema. |
| `feature_flag` | text null | Gate visibility behind a flag (12). |
| `metadata` | jsonb | Extension bag; never used for query predicates. |
| `created_by` / `updated_by` | uuid | Actor refs (auth.users). |
| `created_at` / `updated_at` | timestamptz | Standard timestamps. |
| `deleted_at` | timestamptz null | Soft delete tombstone. |

Companion tables:
- `category_closure(ancestor, descendant, depth)` — hierarchy index.
- `category_translations(category_id, locale, name, description, seo)` — i18n.
- `category_assignments(id, tenant_id, taxonomy, category_id, entity_type, entity_id, position, assigned_by, assigned_at)` — polymorphic links; unique `(category_id, entity_type, entity_id)`.
- `category_revisions(id, category_id, actor_id, diff jsonb, created_at)` — immutable history.

Field rationale highlights:
- Both `id` (bigint) and `uuid` — internal joins stay compact; external IDs stay opaque.
- `path` + `level` are denormalized caches; the closure table is the source of truth for correctness.
- `type_config` and `metadata` are separated: `type_config` is schema-validated; `metadata` is free-form and never queried.

---

## 6. Folder Structure

Per module layout (00n). Path: `src/modules/categories/`.

```
categories/
├── manifest.ts                # Module manifest (id, version, deps, permissions, routes)
├── config/                    # Per-taxonomy limits, defaults, feature flags
├── controllers/               # HTTP entrypoints, thin, delegate to services
├── services/                  # Domain logic: CategoryService, TreeService, AssignmentService, MergeService
├── repositories/              # DB access; only place that touches tables
├── validators/                # Zod schemas: create, update, move, merge, assign
├── policies/                  # RBAC + ownership checks, tenant scoping
├── routes/                    # REST route registration for the API layer (00f)
├── api/                       # PUBLIC contract exported to other modules (00n)
├── database/
│   ├── migrations/            # Schema, closure trigger, RLS, GRANTs
│   └── seeders/               # System taxonomies (blog, docs, media) baseline
├── events/                    # Domain event definitions and payload schemas
├── listeners/                 # Reactions to external events (e.g., entity deleted → cleanup assignments)
├── hooks/                     # Frontend React Query hooks (useCategoryTree, usePicker)
├── tests/                     # unit, integration, api, hierarchy, permission
├── documentation/             # Module-level docs, ADRs
└── shared/                    # DTOs, mappers, constants, error codes
```

Purpose recap:
- `api/` is the ONLY surface other modules import (00n boundary rule).
- `repositories/` is the ONLY layer running SQL.
- `services/` is stateless, dependency-injected, framework-free — extractable to a service.

---

## 7. Category Lifecycle

State machine on `status` with soft-delete overlay on `deleted_at`.

```
[create draft] → draft ──publish──▶ published ──archive──▶ archived
                   │                    │                    │
                   └── edit ────────────┴── edit ────────────┘
                                                              │
                                            soft_delete ──────┴──▶ deleted (tombstone)
                                                              │
                                                        restore│    purge
                                                              ▼        ▼
                                                         published  (row removed after N days)
```

- **Creation**: validate schema, resolve parent, check depth, allocate `sort_order`, write revision #1, emit `categories.node.created`.
- **Validation**: see §12.
- **Draft**: not visible to non-editors; excluded from public tree endpoints.
- **Publishing**: transitions to `published`, updates search index, invalidates tree cache, emits `categories.node.published`.
- **Editing**: creates a revision entry per change; concurrent edit protection via `updated_at` optimistic lock.
- **Moving**: `TreeService.move(node, new_parent)`; enforces acyclicity + depth; rewrites closure and path atomically; emits `categories.node.moved`.
- **Merging**: `MergeService.merge(source, target, child_strategy)`; migrates assignments, reparents or deletes children, soft-deletes source; irreversible except via restore + manual reassignment.
- **Archiving**: hides from pickers but keeps assignments intact; distinguishes retired taxonomies from deletions.
- **Soft Delete**: sets `deleted_at`; assignments soft-detached (nullable retention window); nodes hidden from all reads except admin trash.
- **Restore**: clears `deleted_at`, restores assignments within retention window, validates parent still exists (else re-parents to root with review flag).
- **Permanent Delete**: background job after retention (default 30d) via queue (00j); hard-deletes closure rows, assignments, revisions per policy; audit-logged.

---

## 8. Relationships

All resource links flow through `category_assignments` (polymorphic) — no per-resource pivot tables.

| Resource | Relationship | Notes |
|---|---|---|
| Posts (04) | N:M via assignments (taxonomy=`blog`) | Primary category flag via `position=0`. |
| Pages (04) | N:M | Optional; drives navigation. |
| Media (05) | N:M (taxonomy=`media`) | Categories act as collections; do not replace storage paths. |
| Tags | Sibling concept, not parent/child. Both may coexist on a resource. |
| Users | Categories may reference `created_by`/`updated_by`; users are not categorized. |
| Teams (03) | Categories may be scoped to a team via `tenant_id` + team policy. |
| Dynamic Modules (00n) | Any module registers a taxonomy; assignments key on `entity_type`. |
| Marketplace (14, future) | Listings assigned to `marketplace` taxonomy; drives fees and discovery. |
| Billing (07, future) | Plans/features may be classified for reporting; not a hard dep. |
| AI Modules (15, future) | Prompts/models categorized by capability; enables curated catalogs. |

Referential integrity: `category_assignments` has FK to `categories(id)` with `ON DELETE RESTRICT` (soft delete first); `entity_id` is intentionally not FK-constrained — polymorphism enforced by a validation trigger keyed on `entity_type` registry.

---

## 9. Category APIs

REST base: `/api/v1/categories`. All routes tenant-scoped and RBAC-gated (§11). Standard error envelope (00h), pagination (00f).

| Method | Path | Purpose |
|---|---|---|
| POST | `/categories` | Create node. |
| GET | `/categories/:id` | Fetch single (by uuid). |
| PATCH | `/categories/:id` | Partial update (optimistic-locked). |
| DELETE | `/categories/:id` | Soft delete. |
| POST | `/categories/:id/restore` | Restore from trash. |
| POST | `/categories/:id/archive` | Archive. |
| POST | `/categories/:id/move` | `{ new_parent_id, position }`. |
| POST | `/categories/:id/merge` | `{ target_id, child_strategy }`. |
| GET | `/categories/tree?taxonomy=blog&locale=en` | Full or partial tree (max_depth, root_id). |
| GET | `/categories/:id/breadcrumb` | Ancestor chain. |
| GET | `/categories/:id/descendants` | Subtree. |
| GET | `/categories?search=&status=&parent=&page=` | List + filter + paginate. |
| POST | `/categories/bulk` | Batched create/update/delete with per-item results. |
| POST | `/categories/reorder` | `{ parent_id, ordered_ids[] }`. |
| POST | `/categories/:id/assignments` | Attach entity. |
| DELETE | `/categories/:id/assignments/:assignment_id` | Detach. |
| GET | `/categories/:id/assignments` | Paginated resources. |
| GET | `/categories/facets?taxonomy=&filter=...` | Faceted counts for search UIs. |

Cache headers: `ETag` on tree endpoints; `Cache-Control: private, max-age=60, stale-while-revalidate=300`.

---

## 10. Search & Filtering

- **Keyword**: `tsvector` on `name || description`, weighted (name > description); GIN index.
- **Hierarchy filter**: `ancestor_id` → closure join; `path <@ 'root.a'` for ltree prefix.
- **Status/visibility**: enum indexes.
- **Date filters**: `created_at`, `updated_at` btree.
- **Creator filter**: `created_by` btree, partial where not deleted.
- **Sorting**: `sort_order`, `name`, `created_at`, `assignment_count` (from materialized view).
- **Pagination**: keyset default (`(sort_order, id)`), offset only for admin list ≤ 10k.
- **Saved filters**: stored per user in `user_preferences.category_filters`; portable via export.
- **Scale strategy**: at > 10M nodes or > 100M assignments, mirror to external search index via outbox; Postgres remains system of record.

---

## 11. Permissions & Security

RBAC slugs (02) registered by the module manifest:

| Slug | Description |
|---|---|
| `categories.view` | Read published/visible nodes within scope. |
| `categories.view_all` | Read drafts, archived, trashed. |
| `categories.create` | Create nodes. |
| `categories.update` | Update non-hierarchical fields. |
| `categories.delete` | Soft delete. |
| `categories.restore` | Restore from trash. |
| `categories.archive` | Archive/unarchive. |
| `categories.manage_hierarchy` | Move, merge, reorder. |
| `categories.bulk` | Bulk operations. |
| `categories.export` | Export tree + assignments. |
| `categories.assign` | Attach/detach assignments. |
| `categories.taxonomy.manage` | Create/retire taxonomies (super_admin default). |

Rules:
- Every mutation checks tenant scope, then permission, then policy (ownership if module opts in).
- RLS on all tables scoped to `tenant_id = auth.jwt() -> tenant`. Public reads restricted to `status='published' AND visibility='public' AND deleted_at IS NULL`.
- Service role bypass for background jobs (rebalance, purge) with explicit audit entries.
- Rate limits at API layer (00f) per user + per taxonomy for write endpoints.

---

## 12. Validation

Zod at the API boundary (00g); DB constraints as last line of defense.

- **Duplicate name**: warning (not error) if a sibling shares a name; error if same slug.
- **Duplicate slug**: unique on `(tenant_id, taxonomy, parent_id, slug, locale)`; on collision, auto-suggest `slug-2` in admin UI.
- **Hierarchy loops**: trigger + service check — reject if `new_parent_id ∈ descendants(id)`.
- **Invalid parent**: parent must exist, share tenant + taxonomy, not be deleted/archived.
- **Max depth**: config per taxonomy (default 6); reject with `E_CATEGORY_MAX_DEPTH`.
- **Required fields**: `name`, `taxonomy`; `slug` auto-derived if omitted.
- **Reserved slugs**: `new`, `edit`, `trash`, `admin`, `api`, `assets`; deny-list per taxonomy.
- **Business rules**: e.g., `marketplace` requires `commission_rate` in `type_config`; validated by taxonomy-registered schema.
- **Optimistic concurrency**: `If-Match: <updated_at>` header, `E_CATEGORY_STALE` on mismatch.

---

## 13. SEO & Metadata

- `seo.title` (≤60), `seo.description` (≤160), `seo.keywords[]`, `seo.canonical_url`, `seo.og{title,description,image}`.
- Auto-defaults derived from `name`/`description` when unset.
- **Friendly URLs**: `/{taxonomy}/{path-slugs}` (e.g., `/blog/engineering/backend`); path built from ancestor slugs to preserve hierarchy.
- **Slug management**: on rename, keep old slug alive via `redirects` table (04) with 301; audit-logged.
- **Structured data**: expose JSON-LD `BreadcrumbList` and `CollectionPage` builder helpers from the module's public API.
- **i18n**: per-locale slug and SEO via `category_translations`; canonical points to primary locale.

---

## 14. Performance

- **Caching**: two-tier — in-memory LRU per instance (tree by `(tenant, taxonomy, locale)`, TTL 60s) and Redis (future) with pub/sub invalidation on outbox events.
- **Tree optimization**: precomputed adjacency-list JSON per taxonomy stored in a `category_tree_cache` table, refreshed by projector; single query for full tree.
- **Lazy loading**: tree endpoint supports `depth` and `root_id` for large trees; pickers use virtualized rendering.
- **Pagination**: keyset for list/subtree, cursor is `(sort_order, id)`.
- **Indexes**: `categories(tenant_id, taxonomy, parent_id)`, `categories(path GIST)`, `categories USING gin (search_tsv)`, `category_closure(ancestor, depth)`, `category_closure(descendant)`, `category_assignments(entity_type, entity_id)`, `category_assignments(category_id, position)`.
- **Bulk processing**: bulk endpoints stream via queue jobs (00j) with per-item outcome; capped at N items per request (default 500).
- **Hierarchy optimization**: rebalance `sort_order` job when spacing < 8; runs off-hours.
- **Query optimization**: no recursive CTEs at request time — always closure join; `EXPLAIN` budget enforced in CI perf tests.

---

## 15. Monitoring

Instrument per 00m and 00k.

- **Growth**: nodes per taxonomy per day; alert on abnormal spikes (possible import loop).
- **API usage**: RPS + latency per endpoint; error rate.
- **Errors**: `E_CATEGORY_*` counters routed to Sentry (00h).
- **Hierarchy health**: orphan detector (nodes whose `parent_id` is deleted), cycle detector (should always be 0), depth-cap breaches.
- **Performance**: p50/p95/p99 for tree, list, move, merge. Health signal contribution to 00m composite score.
- **Database usage**: table sizes, index bloat, unused indexes, hot query patterns.
- **User activity**: top mutators per day; unusual bulk operations flagged for review.

---

## 16. Logging & Auditing

- **Activity logs** (00l): `categories.node.created|updated|moved|merged|archived|deleted|restored|purged`, `categories.assignment.created|deleted`, `categories.bulk.executed`.
- **Audit logs** (11): every mutation writes actor, before/after diff, IP, user agent, correlation ID; immutable per 11.
- **Security logs**: RBAC denials, RLS violations, cross-tenant access attempts (fed to security memory pipeline).
- **Hierarchy changes**: moves and merges log full subtree fingerprint (hash of `(id, parent_id, sort_order)` set) for forensic replay.
- **Bulk changes**: single audit row with attached JSON manifest of per-item outcomes.
- **Deletion / restore history**: retained beyond purge horizon in audit log archives (per 11 retention policy).

---

## 17. Testing Strategy

- **Unit**: services and validators — pure functions, no DB.
- **Integration**: repositories against a real Postgres (Supabase local); closure trigger, RLS matrix, unique constraints.
- **API**: contract tests for every endpoint, including error envelopes, pagination cursors, ETag semantics.
- **Hierarchy**: property-based tests (fast-check) — random tree ops must preserve invariants (acyclic, depth ≤ cap, closure consistent).
- **Performance**: k6/Grafana harness — tree endpoint p95 < 150 ms at 1M nodes; move p95 < 300 ms for subtree ≤ 10k.
- **Permission**: matrix tests per RBAC slug × role; RLS assertions via pgTAP.
- **Regression**: golden-file trees before/after migrations; snapshot serialized tree JSON.

Coverage target: 90% lines in `services/`, 100% in `validators/` and hierarchy invariants.

---

## 18. Scalability

- **Millions of nodes**: closure table grows O(N × avg_depth) — with depth cap 6 and 10M nodes, ~60M closure rows, well within Postgres headroom on a small cluster. Partition `category_closure` by `taxonomy` if any single taxonomy exceeds 5M nodes.
- **Unlimited hierarchies**: taxonomies are cheap; add as many as needed. Per-taxonomy limits (depth, node count) configurable.
- **Thousands of admins**: RBAC + rate limits + optimistic locking prevent write contention; move/merge serialize per subtree via advisory locks.
- **Marketplace / workflow / plugins**: register new taxonomies via manifest — no schema change.
- **Enterprise customers**: multi-tenant scoping baked in from day one (16). Tenant-level export/import supported.
- **Multi-tenancy**: `tenant_id` on every row, RLS enforced, cross-tenant read explicitly forbidden except for system taxonomies (`tenant_id IS NULL`).
- **Extraction path**: module boundary (00n) allows lifting Categories to a dedicated service with its own DB; consumers keep using the same contract.

---

## 19. Common Anti-Patterns

| Anti-pattern | Consequence | Mitigation |
|---|---|---|
| **Circular hierarchies** | Infinite loops in traversal, corrupted UI. | Cycle-check trigger + service-level guard; property tests. |
| **Duplicate slugs** | Broken routing, SEO cannibalization. | Composite unique index; auto-suggest on collision. |
| **Deep nesting** | Slow reads, unusable UI. | Depth cap per taxonomy; enforced in validation and DB. |
| **Hardcoded categories in code** | Brittle features; can't rename or restructure. | All references by `uuid`; UI labels via translations; taxonomies registered, not hardcoded. |
| **No soft deletes** | Accidental data loss, no restore, broken FKs. | `deleted_at` + retention + purge job. |
| **Poor search** | Users can't find nodes; admin frustration. | tsvector + GIN; external index at scale. |
| **Missing indexes** | Table scans on trees. | Index checklist enforced in migration review; CI EXPLAIN gate. |
| **Tight coupling to CMS** | Other modules copy taxonomy code. | Public service contract (00n); direct-table access lint. |
| **Per-resource pivot tables** | N pivots to maintain. | Single polymorphic `category_assignments`. |
| **Reads via recursive CTE at request time** | Latency + query plan instability. | Closure table + cache table. |

---

## 20. Enterprise Best Practices

- **Architecture**: strict layer boundaries; module contract is the only import surface; no cross-module DB access.
- **Taxonomy design**: fewer, deeper taxonomies over many shallow ones; every taxonomy has a written editorial policy.
- **Performance**: cache trees, index everything predicate-touched, keyset pagination, background heavy ops.
- **Security**: RBAC + RLS + tenant scope defense in depth; audit every mutation; deny by default.
- **Maintainability**: revisions on every change; ADRs for schema decisions; contract versioning via SemVer per manifest.
- **Scalability**: design for extraction; partition-ready; external search-ready; queue-backed bulk ops.
- **Developer experience**: strongly typed public API (Zod-derived types); hooks that mirror service methods; golden examples in `documentation/`.
- **Operational excellence**: dashboards for growth/health/errors; runbooks for merge rollback, cycle repair, orphan cleanup; on-call alerts wired to 00m.

---

## 21. Implementation Roadmap

Each phase includes objectives, deliverables, dependencies, priority, complexity, validation.

### Phase 1 — Foundations (P0, M)
- **Objectives**: schema, closure trigger, RLS, GRANTs, basic CRUD.
- **Deliverables**: migrations for `categories`, `category_closure`, `category_translations`; module scaffold per 00n; unit + integration tests.
- **Dependencies**: 00c, 00n, 02.
- **Validation**: acyclicity property tests pass; RLS matrix pass; create/read/update/delete via API.

### Phase 2 — Hierarchy Operations (P0, M)
- **Objectives**: move, reorder, breadcrumb, subtree, tree endpoint with cache table.
- **Deliverables**: `TreeService`, `category_tree_cache` projector, endpoints, k6 perf baseline.
- **Dependencies**: Phase 1, 00j (projector queue).
- **Validation**: p95 tree < 150 ms @ 1M nodes; move preserves invariants.

### Phase 3 — Assignments (P0, S)
- **Objectives**: polymorphic assignments, primary category, faceted counts view.
- **Deliverables**: `category_assignments`, `AssignmentService`, facet materialized view.
- **Dependencies**: Phase 1.
- **Validation**: attach/detach flows for posts + media; facet counts correct under concurrent writes.

### Phase 4 — Lifecycle & Governance (P1, M)
- **Objectives**: draft/publish/archive/soft-delete/restore/merge, revisions, audit + activity.
- **Deliverables**: `MergeService`, `category_revisions`, event definitions, listeners.
- **Dependencies**: Phase 1-3, 00l, 11.
- **Validation**: merge is atomic; audit diffs verifiable; restore round-trip clean.

### Phase 5 — Search, SEO, i18n (P1, M)
- **Objectives**: tsvector search, saved filters, translations, redirects on rename.
- **Deliverables**: search index, `category_translations` UI, redirect writer.
- **Dependencies**: Phase 1-4, 04 (redirects table).
- **Validation**: multi-locale trees render; old slugs 301 correctly.

### Phase 6 — Bulk & Admin UX (P1, M)
- **Objectives**: bulk API + queue workers, admin tree editor, merge/move dialogs, trash view.
- **Deliverables**: bulk endpoints, admin routes under `/admin/categories`.
- **Dependencies**: Phase 1-5, 00j.
- **Validation**: 10k-row bulk import completes; UI supports 50k-node trees via virtualization.

### Phase 7 — Observability & Scale (P2, M)
- **Objectives**: dashboards, alerts, external search readiness, partitioning plan.
- **Deliverables**: 00m widgets, 00k rollups, outbox → external index adapter, partitioning migration guide.
- **Dependencies**: Phase 1-6, 00k, 00m.
- **Validation**: alerts fire on synthetic cycle/orphan; adapter dry-run against Meilisearch.

### Phase 8 — Extensibility (P2, S)
- **Objectives**: taxonomy registration via module manifest, custom `type_config` schemas, plugin hooks.
- **Deliverables**: registration API, schema registry, docs.
- **Dependencies**: Phase 1-7, 00n.
- **Validation**: sample plugin registers a taxonomy end-to-end without core changes.

### Phase 9 — Enterprise (P3, L)
- **Objectives**: multi-tenant hardening, white-label theming per taxonomy, export/import, service extraction blueprint.
- **Deliverables**: tenant export/import CLI, SLA docs, extraction ADR.
- **Dependencies**: 16, all prior.
- **Validation**: tenant export/import restores a taxonomy byte-identical; contract test suite runs against extracted service.

---

## 22. Future Readiness

- **Marketplace Categories**: taxonomy already provisioned; `type_config` carries commission rules, review flow.
- **Billing Categories**: plans/features tagged; reporting reuses facet views.
- **Plugin Categories**: plugins register taxonomies via manifest; no schema changes.
- **Workflow Categories**: automations organized by domain; enables per-category triggers.
- **AI Module Categories**: prompts, models, agents classified for curated catalogs and cost attribution.
- **Dynamic Content Types**: any new entity type registers itself in the polymorphic assignment registry; categories immediately available.
- **Multi-tenancy**: `tenant_id` first-class; RLS default; system taxonomies via `NULL` tenant.
- **Enterprise customers**: import/export, per-tenant depth caps, dedicated taxonomy quotas.
- **White-label**: icon/color/thumbnail per category + per-tenant theme tokens power branded navigation without code changes.
- **Extraction to microservice**: the module contract (00n) is the seam; DB can be split; consumers unchanged.

---

**End of blueprint.** Ready for implementation without further architectural clarification.
