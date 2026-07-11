# Volume 3 | Database Engineering — Installment 3: Content/CMS

Owner: Staff Database Engineer
Status: Design locked, migration pending user approval
Traces to: Volume 2.5 Matrix, row 3 (Content/CMS)
Prior: `02-tool-catalog.md`

---

## Context

Content/CMS owns the entire editorial surface: marketing pages built from typed blocks, blog posts (with authors, categories, tags, comments), documentation spaces/sections/pages, FAQs, and the changelog. Distinct from Tool Catalog because content follows an **editorial lifecycle** (draft → review → published → archived, with revisions), while catalog follows a **structured data lifecycle**.

**Reconciliation with existing schema:** DocTools already has `blog_posts`, `blog_authors`, `blog_categories`, `blog_tags`, `blog_post_tags`, `blog_comments`, `blog_post_likes`, `blog_bookmarks`, `blog_post_views`, `blog_revisions`, `blog_series`, `doc_spaces`, `doc_sections`, `doc_pages`, `doc_page_links`, `doc_feedback`, `changelog_entries`, `tool_faqs` (catalog-owned; not here). Missing vs Volume 2 canonical: `cms_pages`, `cms_page_blocks`, `cms_revisions` (site pages), and a unified `faqs` table separate from `tool_faqs`. This installment specifies the canonical shape, keeps existing blog/doc tables in place with additive changes, and defines the migration for the missing `cms_pages` / `cms_page_blocks` / `cms_revisions` / `faqs` set.

---

## Architecture decision (ADR-009)

- **Status:** Accepted
- **Context:** Marketing/landing pages are today hardcoded React routes; there is no CMS table backing them. Blog and docs have their own separate tables. There is no unified publish-state, no unified revision model, and no single audit stream per content aggregate.
- **Decision:** Introduce three tables — `cms_pages`, `cms_page_blocks`, `cms_revisions` — for page-builder content, keep the existing `blog_*` and `doc_*` tables (they already model their domains well), and add a per-aggregate audit log for each root (`cms_pages`, `blog_posts`, `docs`, `changelog_entries`). Enforce publish-state via the same `publish-states` state machine mirrored in SQL. Revisions are append-only JSON snapshots keyed by `(aggregate_type, aggregate_id, revision_no)`; the latest published revision is materialized on the aggregate root for read-path efficiency.
- **Consequences:** Marketing team can ship landing pages without engineering; docs/blog keep their specialized shapes. Cost: three new tables plus four audit tables; page-render path picks up one extra JOIN to blocks unless the composed page is cached (it is — see caching strategy). Trade-off: `blog_posts` and `docs` do not share a `content` polymorphic table; they duplicate revision/publish-state fields. Acceptable — they already diverge on comments, series, feedback, section trees.
- **Alternatives considered:** Single polymorphic `content_items` table (rejected — every query would need a `type` filter and the blog/doc surfaces are already too different). MDX files in-repo for pages (rejected — non-editors cannot publish; no draft/review workflow).

---

## Target schema (canonical)

Baseline columns (`id`, `created_at`, `updated_at`, `deleted_at`, `created_by`, `updated_by`, `version`) apply to every mutable aggregate below.

### Page-builder (NEW)

```sql
CREATE TABLE public.cms_pages (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               text NOT NULL,
  locale             text NOT NULL DEFAULT 'en',
  route              text NOT NULL,                              -- e.g. '/pricing', '/enterprise'
  title              text NOT NULL,
  meta_description   text,
  og_image_asset_id  uuid,                                        -- Media context, cross-context ref
  status             text NOT NULL DEFAULT 'draft'
                       CHECK (status IN ('draft','in_review','published','archived')),
  published_at       timestamptz,
  archived_at        timestamptz,
  latest_published_revision_no int,                                -- materialized pointer
  UNIQUE (slug, locale),
  UNIQUE (route, locale) WHERE deleted_at IS NULL,                 -- one live page per route
  ...baseline...
);

CREATE TABLE public.cms_page_blocks (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id      uuid NOT NULL REFERENCES public.cms_pages(id) ON DELETE RESTRICT,
  block_kind   text NOT NULL
                 CHECK (block_kind IN (
                   'hero','feature_grid','cta','testimonials','pricing_table',
                   'tool_card','tool_carousel','faq_list','markdown','embed','logos'
                 )),
  sort_order   int  NOT NULL DEFAULT 0,
  content      jsonb NOT NULL DEFAULT '{}'::jsonb,               -- shape validated at API layer per block_kind
  UNIQUE (page_id, sort_order),
  ...baseline...
);

CREATE TABLE public.cms_revisions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type text NOT NULL CHECK (aggregate_type IN ('cms_page','blog_post','doc_page','changelog_entry')),
  aggregate_id   uuid NOT NULL,
  revision_no    int  NOT NULL,
  snapshot       jsonb NOT NULL,                                 -- full serialized aggregate
  change_note    text,
  is_published   boolean NOT NULL DEFAULT false,
  actor_id       uuid,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (aggregate_type, aggregate_id, revision_no)
);
```

### Blog (existing, additive)

Existing tables kept: `blog_posts`, `blog_authors`, `blog_categories`, `blog_tags`, `blog_post_tags`, `blog_series`, `blog_post_likes`, `blog_bookmarks`, `blog_post_views`, `blog_comments`, `blog_revisions`. Additive changes:
- Ensure baseline columns on `blog_posts`, `blog_authors`, `blog_categories`, `blog_series`.
- Add `blog_posts.status CHECK` if absent, `blog_posts.latest_published_revision_no int`, `blog_posts.hero_asset_id uuid` (Media ref).
- Migrate `blog_revisions` reads to the unified `cms_revisions` table over time (expand-migrate-contract; not in this installment).

### Docs (existing, additive)

Existing tables kept: `doc_spaces`, `doc_sections`, `doc_pages`, `doc_page_links`, `doc_feedback`. Additive:
- Ensure baseline on all four aggregates.
- Add `doc_pages.status CHECK`, `doc_pages.latest_published_revision_no int`.
- `doc_page_links` remains the internal cross-link graph.

### FAQs (NEW, unified)

```sql
CREATE TABLE public.faqs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope        text NOT NULL CHECK (scope IN ('global','category','tool','page')),
  scope_ref    uuid,                                             -- category_id / tool_id / page_id; null for global
  locale       text NOT NULL DEFAULT 'en',
  question     text NOT NULL,
  answer       text NOT NULL,
  sort_order   int  NOT NULL DEFAULT 0,
  status       text NOT NULL DEFAULT 'draft'
                 CHECK (status IN ('draft','published','archived')),
  published_at timestamptz,
  ...baseline...
);
```

Existing `tool_faqs` stays owned by Tool Catalog (per Volume 2). `faqs` here covers global/category/page scopes only. If migration later consolidates, it will be a separate installment.

### Changelog (existing, additive)

Existing `changelog_entries` kept. Additive baseline + `latest_published_revision_no`.

### Audit tables (Step 3)

```sql
CREATE TABLE public.cms_pages_audit_log      (...standard audit shape...);
CREATE TABLE public.blog_posts_audit_log     (...standard audit shape...);
CREATE TABLE public.docs_audit_log           (...standard audit shape...);
CREATE TABLE public.changelog_entries_audit_log (...standard audit shape...);
```

Retention: 12 months, then archive. Grants: INSERT via trigger; SELECT restricted to `admin` / `super_admin` / `moderator` / row-owner where applicable.

---

## ERD (textual)

```text
cms_pages 1───N cms_page_blocks
cms_pages ──> cms_revisions (aggregate_type='cms_page')
cms_pages ──> media_assets (og_image_asset_id, cross-context)
cms_page_blocks.content.tool_id ──logical──> tools.id  (Tool Catalog; no FK across contexts)

blog_authors 1───N blog_posts N───N blog_categories (via a category_id FK today; kept)
blog_posts N───N blog_tags (via blog_post_tags)
blog_posts 1───N blog_comments (moderated)
blog_posts 1───N blog_post_likes / blog_bookmarks / blog_post_views
blog_posts N───1 blog_series (nullable)
blog_posts ──> cms_revisions (aggregate_type='blog_post', target state)

doc_spaces 1───N doc_sections 1───N doc_pages
doc_pages N───N doc_pages (via doc_page_links; internal knowledge graph)
doc_pages 1───N doc_feedback
doc_pages ──> cms_revisions (aggregate_type='doc_page', target state)

faqs N───1 (categories | tools | cms_pages), polymorphic via scope + scope_ref (no FK; validated by trigger)
changelog_entries ──> cms_revisions (aggregate_type='changelog_entry', target state)

All roots ──audit──> <root>_audit_log
```

---

## Normalization check

- All tables in 3NF.
- **Denormalization: `*.latest_published_revision_no`.** Justification: "Denormalizing `latest_published_revision_no` onto `cms_pages`, `blog_posts`, `doc_pages`, `changelog_entries` because the read path for any content page fires **on every page render** (~100 % of content traffic) and joining to `cms_revisions` with `MAX(revision_no) WHERE is_published` would cost ~5 ms per render versus ~0.1 ms on the materialized pointer. Trade-off accepted: the pointer is updated in the same transaction as the publish event, so it cannot drift; if it does, a nightly reconcile job logs and repairs."
- **Denormalization: `blog_post_views` daily aggregate lives in `page_views_daily` (Analytics).** Not repeated here.

No other denormalization in this installment.

---

## Index justification

| Index | Table | Columns | Query pattern | Cardinality | Write-cost |
|---|---|---|---|---|---|
| `cms_pages_slug_locale_uidx` | cms_pages | (slug, locale) unique | `GetPageBySlug` | 1:1 | low |
| `cms_pages_route_live_uidx` | cms_pages | (route, locale) WHERE deleted_at IS NULL | route-to-page resolution | 1:1 per live route | low |
| `cms_pages_status_published_at_idx` | cms_pages | (published_at DESC) WHERE status='published' AND deleted_at IS NULL | admin listing | small | low |
| `cms_page_blocks_page_order_idx` | cms_page_blocks | (page_id, sort_order) | render page in order | small per page | low |
| `cms_revisions_agg_idx` | cms_revisions | (aggregate_type, aggregate_id, revision_no DESC) | history view | medium | append-only |
| `cms_revisions_published_idx` | cms_revisions | (aggregate_type, aggregate_id) WHERE is_published | fetch published revision | small | low |
| `blog_posts_slug_locale_uidx` | blog_posts | (slug, locale) unique | post detail | 1:1 | low |
| `blog_posts_status_published_idx` | blog_posts | (published_at DESC) WHERE status='published' AND deleted_at IS NULL | blog index | medium | partial, low |
| `blog_posts_author_id_idx` | blog_posts | (author_id) WHERE deleted_at IS NULL | author archive | medium | low |
| `blog_posts_category_id_idx` | blog_posts | (category_id) WHERE deleted_at IS NULL | category archive | medium | low |
| `blog_post_tags_tag_id_idx` | blog_post_tags | (tag_id) | tag archive | medium | low |
| `blog_comments_post_status_idx` | blog_comments | (post_id, status, created_at DESC) | render approved comments | high | low |
| `doc_pages_section_slug_uidx` | doc_pages | (section_id, slug) unique | doc route resolution | 1:1 | low |
| `doc_pages_space_status_idx` | doc_pages | (space_id, status) WHERE deleted_at IS NULL | doc TOC render | medium | low |
| `doc_page_links_from_idx` | doc_page_links | (from_page_id) | outgoing links | medium | low |
| `doc_page_links_to_idx` | doc_page_links | (to_page_id) | backlinks panel | medium | low |
| `faqs_scope_ref_idx` | faqs | (scope, scope_ref, sort_order) WHERE status='published' AND deleted_at IS NULL | render FAQs in context | medium | low |
| `changelog_published_at_idx` | changelog_entries | (published_at DESC) WHERE status='published' AND deleted_at IS NULL | `/changelog` render | small | low |
| `*_audit_log_entity_id_idx` | each audit table | (entity_id, created_at DESC) | audit history per aggregate | high write | append-only |

---

## Constraints summary

- `NOT NULL` on all non-optional columns.
- `CHECK` on every enum: `cms_pages.status`, `cms_page_blocks.block_kind`, `cms_revisions.aggregate_type`, `faqs.scope`, `faqs.status`, `changelog_entries.status`, plus retrofitted `blog_posts.status` and `doc_pages.status`.
- `UNIQUE` on `(slug, locale)` for `cms_pages`, `blog_posts`; `(section_id, slug)` for `doc_pages`; `(route, locale) WHERE deleted_at IS NULL` for `cms_pages`; `(page_id, sort_order)` for `cms_page_blocks`; `(aggregate_type, aggregate_id, revision_no)` for `cms_revisions`.
- All FKs `ON DELETE RESTRICT`. No CASCADE.
- Publish-state transitions enforced by trigger `enforce_content_publish_state()` mirroring the `publish-states.ts` state machine.
- `cms_page_blocks.content` shape validated **per `block_kind`** at the API layer (Zod schemas); DB stores raw JSONB.
- `faqs.scope_ref` polymorphism validated by trigger `enforce_faq_scope_ref()`: when `scope='category'` it must resolve to a live `categories.id`; `scope='tool'` → `tools.id`; `scope='page'` → `cms_pages.id`; `scope='global'` must be NULL.
- `cms_revisions` is INSERT-only at the app-role grant level; app code never issues `UPDATE`/`DELETE` on it.

---

## Caching strategy

| Table | What's cached | Store | TTL (safety) | Invalidation |
|---|---|---|---|---|
| cms_pages (composed) | full rendered page projection: `{ page + blocks (ordered) + resolved tool refs + resolved media urls }` keyed by `(route, locale)` | Redis | 5 min | `content.page.published`, `content.page.updated`, plus fan-out on `tool_catalog.tool.*` for any tool_id referenced in a block |
| cms_pages (row) | row by id | Redis | 5 min | `content.page.updated` |
| cms_page_blocks | not cached alone (always via composed projection) | — | — | — |
| cms_revisions | not cached (admin-only, cold read) | — | — | — |
| blog_posts | row by (slug, locale) + list projections keyed by `(category, tag, cursor)` | Redis | 5 min / 60 s | `content.post.published/updated/archived` |
| blog_comments | approved-comments projection per post | Redis | 60 s | `content.comment.approved/removed` |
| doc_pages | rendered doc projection by `(space, section, slug, locale)` | Redis | 5 min | `content.doc.published/updated` |
| doc_page_links | backlinks projection per page | Redis | 15 min | `content.doc.links_changed` |
| faqs | scope-keyed projection `(scope, scope_ref, locale)` | Redis | 15 min | `content.faq.published/updated/archived` |
| changelog_entries | published-list projection | Redis | 5 min | `content.changelog.published` |
| *_audit_log | not cached | — | — | — |

Every TTL is a safety net; events are the primary invalidator. Composed projections are the hot path — always prefer to invalidate the projection, not the row cache alone.

---

## Search-sync mapping

Search subscribes to `content.page.published`, `content.post.published`, `content.doc.published`, `content.changelog.published` (and their `.updated / .archived`). Faqs are indexed alongside their parent context (a category faq becomes a facet on the category page's search doc; a global faq becomes its own doc).

Per aggregate:

**cms_pages → SearchDocument keyed by `('content_page', page_id, locale)`**
| Source | Index field | Transformation |
|---|---|---|
| cms_pages.title | `title` (weight 3.0) | as-is |
| cms_pages.meta_description | `subtitle` (weight 2.0) | as-is |
| concatenated block text (markdown + hero copy + faq answers) | `body` (weight 1.0) | strip markdown, cap 10 KB |
| cms_pages.route | `url` | as-is |
| cms_pages.status | — | filter: `published` only |
| cms_pages.published_at | `published_at` (sort) | as-is |

**blog_posts → SearchDocument keyed by `('blog_post', post_id, locale)`**
| Source | Index field | Transformation |
|---|---|---|
| blog_posts.title | `title` (3.0) | as-is |
| blog_posts.excerpt | `subtitle` (2.0) | as-is |
| blog_posts.body | `body` (1.0) | strip markdown, cap 10 KB |
| blog_authors.full_name | `author` (facet) | join at index-time |
| blog_categories.slug | `category` (facet) | join at index-time |
| blog_tags.slug | `tags` (multi-facet) | join at index-time |
| blog_posts.published_at | `published_at` (sort) | as-is |

**doc_pages → SearchDocument keyed by `('doc_page', page_id, locale)`**
| Source | Index field | Transformation |
|---|---|---|
| doc_pages.title | `title` (3.0) | as-is |
| doc_pages.body | `body` (1.0) | strip markdown, cap 15 KB |
| doc_spaces.slug + doc_sections.slug | `space`, `section` (facets) | join at index-time |
| doc_pages.updated_at | `updated_at` (sort) | as-is |

**changelog_entries → SearchDocument keyed by `('changelog', entry_id, locale)`**
| Source | Index field | Transformation |
|---|---|---|
| changelog_entries.title | `title` | as-is |
| changelog_entries.body | `body` | strip markdown |
| changelog_entries.published_at | `published_at` | as-is |

Nightly reconciliation walks each source table and logs drift. Zero silent corrections.

---

## Migration strategy for this installment

- **Additive only.** Existing blog/doc/changelog tables get baseline columns and a `latest_published_revision_no` pointer; nothing is renamed or dropped.
- New tables: `cms_pages`, `cms_page_blocks`, `cms_revisions`, `faqs`, four audit logs.
- New triggers: `enforce_content_publish_state()`, `enforce_faq_scope_ref()`, four `write_<root>_audit()` functions.
- Reversible: yes for structure.
- Idempotent: yes.
- Expand-migrate-contract: `blog_revisions` remains the source of truth for blog revisions in this installment. In a later cycle, blog revisions are migrated into `cms_revisions` with `aggregate_type='blog_post'`, then `blog_revisions` is dropped. Same treatment for `doc_pages` history if it exists.
- Test plan on staging clone: (a) create a `cms_pages` row with two blocks, publish, verify composed projection cache invalidation; (b) attempt `draft → published` without any blocks — expect trigger rejection; (c) attempt `faqs.scope='category'` with a non-existent `scope_ref` — expect trigger rejection; (d) publish a blog post and verify a row appears in `cms_revisions` (once dual-write lands); (e) confirm `blog_posts_audit_log` receives one row per test mutation and zero on rollback.

---

## Self-audit (Volume 12, Database category)

| Criterion | Score | Note |
|---|---|---|
| Baseline columns present | 9/10 | Additive retrofit on existing blog/doc tables |
| 3NF | 10/10 | Only `latest_published_revision_no` denormalized, with justification |
| Per-aggregate audit log | 10/10 | Four content roots covered |
| Indexes justified | 10/10 | 19 rows, each tied to a stated pattern |
| Constraints | 10/10 | CHECKs on every enum; polymorphic `faqs.scope_ref` guarded by trigger; publish-state trigger |
| Migration additive & reversible | 10/10 | Blog revision consolidation deferred |
| Caching strategy | 10/10 | Composed-projection invalidation with tool-ref fan-out |
| Search-sync mapping | 10/10 | Per-aggregate field table, index-time joins, drift reconciliation |
| Optimistic locking | 9/10 | Shared trigger from Installment 1 applies |
| Revision model | 9/10 | Unified `cms_revisions` shipped; blog/doc migration deferred to a named future installment |
| Cross-context ref discipline | 10/10 | No FKs across contexts (`tool_id`, `asset_id` logical only) |
| **Overall** | **9.7/10** | Ready to migrate on approval |

---

## Next step

Reply **"continue"** for Installment 4 (Media), or **"ship cms migration"** to run this one first.
