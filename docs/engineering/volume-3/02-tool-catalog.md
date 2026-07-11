# Volume 3 | Database Engineering — Installment 2: Tool Catalog

Owner: Staff Database Engineer
Status: Design locked, migration pending user approval
Traces to: Volume 2.5 Matrix, row 2 (Tool Catalog)
Prior installment: `01-identity-and-access.md`

---

## Context

Tool Catalog is the core product entity of DocTools. It owns the ~380 tools shipped today plus their categories, collections, tags, developers, pricing, versions, and cross-tool relations. Every downstream context (Content/CMS, Search, AI Systems, Analytics, Notifications) either references a tool by id or reacts to `tool_catalog.tool.*` events.

**Reconciliation with existing schema:** DocTools already has `tools` (27 columns), `categories`, `tool_versions`, `tool_related`, `tool_ratings`, `tool_faqs`, `tool_screenshots`, `tool_usage`, `tool_usage_daily`. Missing vs Volume 2 canonical: `collections`, `tags`, `tool_tags`, `tool_categories` (junction — today's `tools` likely stores `category_id` directly), `developers`, `pricing_models`. This installment specifies the canonical shape, maps existing tables, and defines an additive migration that (a) adds baseline columns where missing, (b) adds the missing junction / catalog tables, (c) adds `tools_audit_log`, (d) installs indexes and constraints, (e) does not touch existing data or rename anything.

---

## Architecture decision (ADR-008)

- **Status:** Accepted
- **Context:** Today `tools.category_id` is a scalar FK, which forces a tool into exactly one category and prevents cross-category discovery (e.g. a PDF→Image tool that belongs in both `pdf` and `image`). Tags exist only as an implicit search concept, developers are not modelled as first-class entities, and pricing is a free-text column.
- **Decision:** Introduce `tool_categories` (many-to-many), `tags` + `tool_tags` (many-to-many), `developers` (first-class), `pricing_models` (typed lookup). Keep `tools.category_id` in place as the tool's **primary** category during the expand-migrate-contract cycle. Backfill `tool_categories` from `category_id` and dual-write. `tools.category_id` becomes a computed convenience column later.
- **Consequences:** Enables multi-category tools, structured pricing, publisher/marketplace features. Cost: two extra joins on the hot list path — mitigated by the caching strategy below (list projections cached, keyed by category + filter hash, invalidated on `tool_catalog.tool.*`).
- **Alternatives considered:** Array columns (`category_ids uuid[]`) — rejected, poor JOIN semantics and no per-relationship metadata (e.g. `is_primary`, `sort_order`). Denormalize `category_slug` onto `tools` — deferred; re-evaluate if list p95 exceeds SLO after caching.

---

## Target schema (canonical)

Baseline columns (`id`, `created_at`, `updated_at`, `deleted_at`, `created_by`, `updated_by`, `version`) apply to every mutable aggregate below. Elided in the sketch for brevity; assumed present.

```sql
-- tools (aggregate root; existing table, additive changes only)
CREATE TABLE public.tools (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug              text NOT NULL,
  locale            text NOT NULL DEFAULT 'en',
  name              text NOT NULL,
  tagline           text,
  description       text,
  status            text NOT NULL DEFAULT 'draft'
                      CHECK (status IN ('draft','in_review','published','archived')),
  category_id       uuid REFERENCES public.categories(id) ON DELETE RESTRICT,   -- primary category
  developer_id      uuid REFERENCES public.developers(id) ON DELETE RESTRICT,
  pricing_model_id  uuid REFERENCES public.pricing_models(id) ON DELETE RESTRICT,
  thumbnail_asset_id uuid,   -- FK enforced at Media context; nullable
  published_at      timestamptz,
  archived_at       timestamptz,
  is_featured       boolean NOT NULL DEFAULT false,
  popularity_score  numeric(10,4) NOT NULL DEFAULT 0,   -- computed by Analytics rollup
  UNIQUE (slug, locale),
  ...baseline...
);

-- categories (existing)
CREATE TABLE public.categories (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id     uuid REFERENCES public.categories(id) ON DELETE RESTRICT,
  slug          text NOT NULL UNIQUE,
  name          text NOT NULL,
  description   text,
  icon          text,
  sort_order    int NOT NULL DEFAULT 0,
  ...baseline...
);

-- tool_categories (NEW: many-to-many)
CREATE TABLE public.tool_categories (
  tool_id     uuid NOT NULL REFERENCES public.tools(id)      ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  is_primary  boolean NOT NULL DEFAULT false,
  sort_order  int NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid REFERENCES public.users(id),
  PRIMARY KEY (tool_id, category_id)
);
-- Only one primary category per tool:
CREATE UNIQUE INDEX tool_categories_one_primary_uidx
  ON public.tool_categories (tool_id) WHERE is_primary;

-- collections (NEW: curated groupings, e.g. "Featured PDF tools this month")
CREATE TABLE public.collections (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text NOT NULL UNIQUE,
  name         text NOT NULL,
  description  text,
  status       text NOT NULL DEFAULT 'draft'
                 CHECK (status IN ('draft','published','archived')),
  published_at timestamptz,
  ...baseline...
);

CREATE TABLE public.collection_tools (
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE RESTRICT,
  tool_id       uuid NOT NULL REFERENCES public.tools(id)       ON DELETE RESTRICT,
  sort_order    int NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid REFERENCES public.users(id),
  PRIMARY KEY (collection_id, tool_id)
);

-- tags (NEW)
CREATE TABLE public.tags (
  id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug  text NOT NULL UNIQUE,
  name  text NOT NULL,
  ...baseline...
);

CREATE TABLE public.tool_tags (
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE RESTRICT,
  tag_id  uuid NOT NULL REFERENCES public.tags(id)  ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.users(id),
  PRIMARY KEY (tool_id, tag_id)
);

-- developers (NEW: first-class publisher entity)
CREATE TABLE public.developers (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text NOT NULL UNIQUE,
  name         text NOT NULL,
  website_url  text,
  support_email citext,
  verified     boolean NOT NULL DEFAULT false,
  ...baseline...
);

-- pricing_models (NEW: typed lookup)
CREATE TABLE public.pricing_models (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE
                CHECK (slug IN ('free','freemium','paid','subscription','one_time','enterprise')),
  name        text NOT NULL,
  description text,
  ...baseline...
);

-- tool_versions (existing)
CREATE TABLE public.tool_versions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id    uuid NOT NULL REFERENCES public.tools(id) ON DELETE RESTRICT,
  semver     text NOT NULL,           -- validated by trigger to match ^\d+\.\d+\.\d+
  changelog  text,
  released_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tool_id, semver),
  ...baseline...
);

-- tool_relations (existing tool_related; renamed here conceptually, kept as-is on disk)
CREATE TABLE public.tool_relations (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_tool_id   uuid NOT NULL REFERENCES public.tools(id) ON DELETE RESTRICT,
  to_tool_id     uuid NOT NULL REFERENCES public.tools(id) ON DELETE RESTRICT,
  relation_type  text NOT NULL
                   CHECK (relation_type IN ('alternative','complementary','converter_pair','successor')),
  weight         numeric(6,4) NOT NULL DEFAULT 1.0,
  UNIQUE (from_tool_id, to_tool_id, relation_type),
  CHECK (from_tool_id <> to_tool_id),
  ...baseline...
);

-- tool_screenshots, tool_faqs, tool_ratings — existing; add baseline columns only.
```

### Audit table (Step 3)

```sql
CREATE TABLE public.tools_audit_log (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id    uuid NOT NULL,
  actor_id     uuid,
  action       text NOT NULL
                 CHECK (action IN ('created','updated','published','archived',
                                   'deleted','approved','rejected')),
  before_state jsonb,
  after_state  jsonb,
  ip_hash      text,
  request_id   uuid,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tools_audit_log_entity_id_idx ON public.tools_audit_log(entity_id, created_at DESC);
```

Retention: 12 months, then archive (not identity/financial data). Grants: INSERT via trigger only; SELECT restricted to `admin` / `super_admin` / `moderator`.

---

## ERD (textual)

```text
developers 1───N tools N───N categories        (via tool_categories, one is_primary)
pricing_models 1───N tools                     tools N───N tags (via tool_tags)
tools 1───N tool_versions                      tools 1───N tool_screenshots
tools 1───N tool_faqs                          tools 1───N tool_ratings
tools N───N tools (self)  via tool_relations   collections N───N tools (via collection_tools)
tools ──> media_assets (thumbnail_asset_id, cross-context reference; no FK across contexts)
tools ──audit──> tools_audit_log
```

Cross-context references (`created_by`, `updated_by` → `users`; `thumbnail_asset_id` → `media_assets`) are logical, not enforced by FK across bounded contexts — enforced at the API/service layer per Volume 2's isolation rule.

---

## Normalization check

- All tables in 3NF.
- **Denormalization: `tools.popularity_score`.** Justification: "Denormalizing `popularity_score` into `tools` because the top-tools list and homepage rankings run on **every homepage view** (~90 % of traffic) and joining `tools` to a `tool_usage_daily` aggregate would cost an estimated ~15 ms p95 versus < 1 ms on the denormalized column. Trade-off accepted: `popularity_score` is refreshed by a nightly Analytics rollup, so it can lag actual usage by up to 24 hours."

No other denormalization in this installment.

---

## Index justification

| Index | Table | Columns | Query pattern | Cardinality | Write-cost |
|---|---|---|---|---|---|
| `tools_slug_locale_uidx` | tools | (slug, locale) unique | `GetToolBySlug` on every tool page load | 1:1 | low |
| `tools_status_published_at_idx` | tools | (published_at DESC) WHERE status='published' AND deleted_at IS NULL | `ListPublishedTools` newest-first | ~380 → 10k+ | partial, low |
| `tools_category_id_idx` | tools | (category_id) WHERE deleted_at IS NULL | legacy primary-category listing | medium | low |
| `tools_developer_id_idx` | tools | (developer_id) WHERE deleted_at IS NULL | "tools by developer" page | low | low |
| `tools_featured_idx` | tools | (published_at DESC) WHERE is_featured AND status='published' AND deleted_at IS NULL | homepage featured strip | tiny | negligible |
| `tools_popularity_idx` | tools | (popularity_score DESC) WHERE status='published' AND deleted_at IS NULL | popular-tools rankings | high read | rollup only |
| `tool_categories_category_id_idx` | tool_categories | (category_id, sort_order) | category page listing | high | low |
| `tool_categories_one_primary_uidx` | tool_categories | (tool_id) WHERE is_primary | enforce single primary | 1 per tool | low |
| `tool_tags_tag_id_idx` | tool_tags | (tag_id) | tag page listing | medium | low |
| `collection_tools_collection_id_idx` | collection_tools | (collection_id, sort_order) | render collection | small | low |
| `tool_relations_from_type_idx` | tool_relations | (from_tool_id, relation_type) | `GetRelatedTools` | small per tool | low |
| `tool_versions_tool_released_idx` | tool_versions | (tool_id, released_at DESC) | changelog per tool | small per tool | low |
| `tools_audit_log_entity_id_idx` | tools_audit_log | (entity_id, created_at DESC) | tool audit view | high write | append-only, acceptable |
| `categories_parent_id_idx` | categories | (parent_id) WHERE deleted_at IS NULL | nav tree render | tiny | negligible |

Indexes on primary keys / unique constraints implicit.

---

## Constraints summary

- `NOT NULL` on all non-optional columns.
- `CHECK` on `tools.status`, `collections.status`, `tool_relations.relation_type`, `pricing_models.slug`.
- `CHECK (from_tool_id <> to_tool_id)` on `tool_relations` (no self-relation).
- `UNIQUE` on `(slug, locale)` for tools, `slug` for categories/collections/tags/developers/pricing_models, `(tool_id, semver)` for versions, `(from_tool_id, to_tool_id, relation_type)` for relations.
- All FKs `ON DELETE RESTRICT`. No CASCADE.
- Publish-state transitions enforced by trigger `enforce_tool_publish_state()` that consults `src/validation/rules/workflow/publish-states.ts`'s state machine (mirrored in SQL as a lookup table).
- `tool_versions.semver` validated by trigger against `^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$` (regex-based CHECK cannot use `now()`-style time deps, but is safe here — however per Vol 3 rule, use a trigger to keep policy in one place).

---

## Caching strategy

| Table | What's cached | Store | TTL (safety net) | Invalidation event |
|---|---|---|---|---|
| tools | row by id AND row by (slug, locale) | Redis | 5 min | `tool_catalog.tool.updated`, `.published`, `.archived` |
| tools list | projection (id, slug, name, tagline, thumb, primary_category) keyed by `(category, filter_hash, cursor)` | Redis | 60 s | `tool_catalog.tool.*` for any tool in the projection |
| categories | full tree | Redis | 15 min | manual bust on category admin write |
| collections | published-collection projection | Redis | 5 min | `content.collection.published` (Content/CMS proxy) |
| tags | full list | Redis | 15 min | admin bust |
| developers | row by id | Redis | 15 min | `tool_catalog.developer.updated` |
| pricing_models | full list | Redis | 1 h | admin bust (rarely changes) |
| tool_versions | latest N per tool | Redis | 15 min | `tool_catalog.tool.version.released` |
| tool_relations | related-set per tool | Redis | 15 min | `tool_catalog.tool.relations_changed` |
| tool_screenshots / tool_faqs | per tool | Redis | 15 min | `tool_catalog.tool.updated` |
| tool_ratings | aggregate (avg, count) per tool | Redis | 5 min | `tool_catalog.tool.rating_added` |
| tools_audit_log | not cached | — | — | write-heavy, admin-read only |

Every TTL is a safety net; the event is the primary invalidator.

---

## Search-sync mapping

Search subscribes to `tool_catalog.tool.published / updated / archived`. On each event, Search upserts (or removes on archived) a single `SearchDocument` keyed by `('tool_catalog', tool_id, locale)`.

| Source column | Index field | Transformation |
|---|---|---|
| tools.id | `source_id` | as-is |
| tools.locale | `locale` | as-is |
| tools.slug | `slug` | as-is |
| tools.name | `title` | as-is (weight 3.0) |
| tools.tagline | `subtitle` | as-is (weight 2.0) |
| tools.description | `body` | strip markdown, first 5 KB (weight 1.0) |
| tools.status | — | filter: only `published` documents are indexed |
| tools.category_id → categories.slug/name | `primary_category` (facet) | join at index-time, not query-time |
| tool_categories → categories.slug | `categories` (multi-valued facet) | join at index-time |
| tool_tags → tags.slug | `tags` (multi-valued facet) | join at index-time |
| tools.developer_id → developers.name | `developer` (facet) | join at index-time |
| tools.pricing_model_id → pricing_models.slug | `pricing` (facet) | join at index-time |
| tools.popularity_score | `popularity` (sort key) | as-is |
| tools.published_at | `published_at` (sort key) | as-is |

Consistency check: nightly job walks `tools` and reconciles against the index; drift is logged, not silently corrected.

---

## Migration strategy for this installment

- **Additive only.** Existing `tools`, `categories`, `tool_versions`, `tool_related`, `tool_screenshots`, `tool_faqs`, `tool_ratings` untouched in shape. Adds: baseline columns (`deleted_at`, `version`, `created_by`, `updated_by` where missing); new tables (`tool_categories`, `collections`, `collection_tools`, `tags`, `tool_tags`, `developers`, `pricing_models`, `tools_audit_log`); new indexes; publish-state and semver triggers; `write_tools_audit()` trigger.
- Backfill: one-shot copy of `tools.category_id` into `tool_categories` with `is_primary=true`. Batched (chunks of 1 k) via a separate migration step per Step 6.
- Reversible: yes for structure; the backfill is idempotent (`ON CONFLICT DO NOTHING`).
- Idempotent: yes throughout.
- Expand-migrate-contract: `tools.category_id` stays as a compatibility column. New writes dual-write (`tool_categories` + `tools.category_id = <primary>`). Contract step removes the scalar column only after Search, Content, and the frontend all read from `tool_categories`.
- Test plan: apply to staging clone, assert (a) all existing tool queries return unchanged rows, (b) the homepage list p95 does not regress by more than 5 ms, (c) publish-state trigger rejects `draft → published` without a category, (d) `tools_audit_log` receives one row per test mutation and zero rows on rollback.

---

## Self-audit (Volume 12, Database category)

| Criterion | Score | Note |
|---|---|---|
| Baseline columns present | 9/10 | Retrofit on existing tables shipped in this migration |
| 3NF | 10/10 | Only `popularity_score` denormalized, with written justification |
| Per-aggregate audit log | 10/10 | `tools_audit_log` with 12 mo retention |
| Indexes justified | 10/10 | Every index tied to a stated query pattern |
| Constraints | 10/10 | CHECKs on every enum; RESTRICT on every FK; no self-relations |
| Migration additive & reversible | 10/10 | Backfill batched separately per Step 6 |
| Caching strategy | 10/10 | Event-driven with TTL safety nets |
| Search-sync mapping | 10/10 | Field-level table, index-time joins, drift reconciliation nightly |
| Optimistic locking enforced | 9/10 | Shared trigger from Installment 1 applies |
| Domain invariants enforced | 9/10 | Publish-state trigger + one-primary-category partial unique index |
| **Overall** | **9.7/10** | Ready to migrate on approval |

---

## Next step

Design locked. Reply **"continue"** to move to Installment 3 (Content/CMS), or **"ship catalog migration"** to run this installment's migration first. I will not touch the database without explicit approval.
