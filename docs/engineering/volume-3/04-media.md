# Volume 3 | Database Engineering — Installment 4: Media

Owner: Staff Database Engineer
Status: Design locked, migration pending user approval
Traces to: Volume 2.5 Matrix, row 4 (Media)
Prior: `03-content-cms.md`

---

## Context

Media owns every binary asset in DocTools: tool thumbnails and screenshots, blog hero images, OG images, doc illustrations, user avatars, marketplace listing art, uploaded project files. It owns storage placement, MIME/extension safety, variant generation (thumbnails, WebP, blur placeholders), and CDN URL resolution. Every other context references media by `asset_id` and never touches storage directly.

**Reconciliation with existing schema:** DocTools already has Supabase Storage buckets `project-files` (user uploads for the workspace) and `audit-archives`, and the `public.project_files` table (workspace file metadata) plus the storage validators `validate_storage_upload()` and `rate_limit_storage_upload()`. What is **missing** is a first-class media registry: no `media_assets` table, no per-asset variants, no folders, no tags, no per-asset provenance and CDN URL cache. Tool thumbnails today live as URL strings inside `tools.thumbnail_url`.

This installment introduces the canonical `media_*` tables, keeps `project_files` in place (it's a workspace-scoped file registry, semantically distinct from platform media), and defines the migration path that lets Tool Catalog and Content/CMS reference `media_assets.id` while their legacy URL columns remain for the expand-migrate-contract cycle.

---

## Architecture decision (ADR-010)

- **Status:** Accepted
- **Context:** Tool thumbnails and blog hero images are stored as free-text URLs, which prevents (a) re-processing (regenerating variants when we change breakpoints), (b) deduping (same image uploaded twice), (c) provenance (who uploaded, when, from where), (d) CDN URL rotation. Storage buckets are policed by triggers but there is no application-layer registry.
- **Decision:** Introduce `media_assets` as the single registry for platform media, `media_variants` for derived renditions (thumb, small, medium, large, webp, avif, blur placeholder), `media_folders` for admin organization, `media_tags` + `media_asset_tags` for search/filter. Assets are keyed by SHA-256 `checksum` (unique) so dedupe is automatic. Every other context references `asset_id`. Storage keys and provider secrets are never exposed via the public API — clients call `GetCdnUrl(asset_id, variant)` which resolves via a cached lookup.
- **Consequences:** Uniform media lifecycle, safe reprocessing, dedupe, audit. Cost: extra table on every image render (mitigated by caching `asset_id → { variants: cdn_urls }` in Redis with event-driven invalidation on `media.asset.optimized`). Tool Catalog and Content/CMS pick up a new `thumbnail_asset_id` / `hero_asset_id` / `og_image_asset_id` column alongside the legacy URL string during the expand-migrate-contract cycle.
- **Alternatives considered:** Keep URL strings and rely on the CDN for everything (rejected — no dedupe, no reprocess, no provenance). Use Supabase Storage's `objects` table directly as the registry (rejected — it is storage-scoped, not media-scoped; no variants concept; no cross-bucket assets; querying it from the app is discouraged).

---

## Target schema (canonical)

Baseline columns apply to every mutable aggregate below.

```sql
CREATE TABLE public.media_folders (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id   uuid REFERENCES public.media_folders(id) ON DELETE RESTRICT,
  slug        text NOT NULL,
  name        text NOT NULL,
  UNIQUE (parent_id, slug),
  ...baseline...
);

CREATE TABLE public.media_assets (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  folder_id         uuid REFERENCES public.media_folders(id) ON DELETE RESTRICT,
  bucket            text NOT NULL DEFAULT 'media'
                      CHECK (bucket IN ('media','project-files','avatars')),
  storage_key       text NOT NULL,                                      -- provider-relative path
  checksum          text NOT NULL,                                       -- SHA-256 hex, lowercase
  mime_type         text NOT NULL,
  size_bytes        bigint NOT NULL CHECK (size_bytes >= 0),
  width_px          int,
  height_px         int,
  duration_ms       int,                                                 -- for audio/video
  original_filename text,
  alt_text          text,
  caption           text,
  processing_status text NOT NULL DEFAULT 'pending'
                      CHECK (processing_status IN ('pending','optimizing','ready','failed')),
  processing_error  text,
  uploaded_by       uuid REFERENCES public.users(id),
  UNIQUE (bucket, checksum),                                             -- automatic dedupe per bucket
  UNIQUE (bucket, storage_key),
  ...baseline...
);

CREATE TABLE public.media_variants (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id    uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT,
  kind        text NOT NULL
                CHECK (kind IN ('original','thumb','small','medium','large','webp','avif','blur')),
  width_px    int,
  height_px   int,
  size_bytes  bigint CHECK (size_bytes >= 0),
  storage_key text NOT NULL,
  cdn_url     text NOT NULL,
  UNIQUE (asset_id, kind),
  ...baseline...
);

CREATE TABLE public.media_tags (
  id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  ...baseline...
);

CREATE TABLE public.media_asset_tags (
  asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT,
  tag_id   uuid NOT NULL REFERENCES public.media_tags(id)   ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.users(id),
  PRIMARY KEY (asset_id, tag_id)
);
```

### Audit table (Step 3)

```sql
CREATE TABLE public.media_assets_audit_log (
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
CREATE INDEX media_assets_audit_log_entity_id_idx
  ON public.media_assets_audit_log(entity_id, created_at DESC);
```

Retention: 12 months, then archive. Grants: INSERT via trigger only; SELECT restricted to `admin` / `super_admin`. Uploads by owner also surface in the owner's own asset history via `uploaded_by` filter — no separate personal audit.

`project_files` (existing, workspace-scoped) retains its own separate audit stream inside `public.audit_logs` and is not consolidated in this installment.

---

## ERD (textual)

```text
media_folders 1───N media_folders (self, tree)
media_folders 1───N media_assets
media_assets 1───N media_variants          (kind ∈ original|thumb|small|medium|large|webp|avif|blur)
media_assets N───N media_tags (via media_asset_tags)
media_assets ──audit──> media_assets_audit_log

Cross-context references (logical, no cross-schema FKs):
  tools.thumbnail_asset_id           ──> media_assets.id
  tool_screenshots.asset_id          ──> media_assets.id
  blog_posts.hero_asset_id           ──> media_assets.id
  cms_pages.og_image_asset_id        ──> media_assets.id
  doc_pages block content.asset_id   ──> media_assets.id
  users.avatar_asset_id              ──> media_assets.id (bucket='avatars')
```

Workspace files remain in `public.project_files` and Supabase Storage bucket `project-files`. They are **not** promoted into `media_assets` in this installment; that consolidation is a later expand-migrate-contract if needed.

---

## Normalization check

- All tables in 3NF.
- **Denormalization: `media_variants.cdn_url`.** Justification: "Denormalizing the resolved `cdn_url` onto `media_variants` because every image render fires `GetCdnUrl(asset_id, variant)` (**effectively every page view**, tens of images per page) and reconstructing the URL from bucket + storage_key + a CDN base at read-time would cost a per-lookup config read plus string assembly (~0.3 ms per image, 3-6 ms per page). Trade-off accepted: when the CDN base changes we run a one-shot backfill (batched migration) to rewrite `cdn_url` for every variant; the frontend also cache-busts by asset `version`, so stale URLs age out within the safety-net TTL."
- **Denormalization: `media_assets.width_px / height_px / duration_ms` cached from the `original` variant.** Justification: "Denormalizing intrinsic dimensions onto the parent asset because layout code needs them **before** it has selected a variant (to compute aspect-ratio boxes and avoid CLS). The values are immutable per asset (a new upload is a new asset id thanks to checksum dedupe), so there is no drift risk."

No other denormalization in this installment.

---

## Index justification

| Index | Table | Columns | Query pattern | Cardinality | Write-cost |
|---|---|---|---|---|---|
| `media_assets_checksum_uidx` | media_assets | (bucket, checksum) unique | dedupe on upload | 1:1 per upload | low |
| `media_assets_storage_key_uidx` | media_assets | (bucket, storage_key) unique | provider webhook reconciliation | 1:1 | low |
| `media_assets_folder_id_idx` | media_assets | (folder_id) WHERE deleted_at IS NULL | admin folder listing | medium | low |
| `media_assets_uploaded_by_idx` | media_assets | (uploaded_by, created_at DESC) WHERE deleted_at IS NULL | user's uploads | medium per user | low |
| `media_assets_processing_status_idx` | media_assets | (processing_status) WHERE processing_status IN ('pending','optimizing','failed') | worker queue scan | small at steady state | partial, low |
| `media_assets_mime_idx` | media_assets | (mime_type) WHERE deleted_at IS NULL | filter by type in admin | medium | low |
| `media_variants_asset_kind_uidx` | media_variants | (asset_id, kind) unique | `GetCdnUrl(asset, kind)` | 1:1 per pair | low |
| `media_variants_asset_id_idx` | media_variants | (asset_id) | list all variants of an asset | small per asset | low |
| `media_asset_tags_tag_id_idx` | media_asset_tags | (tag_id) | list assets by tag | medium | low |
| `media_folders_parent_id_idx` | media_folders | (parent_id) WHERE deleted_at IS NULL | render folder tree | small | negligible |
| `media_assets_audit_log_entity_id_idx` | media_assets_audit_log | (entity_id, created_at DESC) | audit view per asset | high write | append-only |

PK indexes implicit.

---

## Constraints summary

- `NOT NULL` on every non-optional column.
- `CHECK` on `media_assets.bucket`, `media_assets.processing_status`, `media_variants.kind`, `size_bytes >= 0`.
- `UNIQUE` on `(bucket, checksum)`, `(bucket, storage_key)`, `(asset_id, kind)`, `(parent_id, slug)` on folders.
- All FKs `ON DELETE RESTRICT`. No CASCADE.
- **MIME / extension / size safety** stays enforced by the existing `validate_storage_upload()` trigger on `storage.objects` for `project-files`. A parallel trigger `validate_media_upload()` is added for the new `media` and `avatars` buckets with an aligned but stricter allowlist: images (`image/png`, `image/jpeg`, `image/webp`, `image/avif`, `image/gif`), video for changelog demos (`video/mp4`, `video/webm`), max 25 MB for `media`, 2 MB for `avatars`. No SVG in `media` (SVG can carry scripts); SVG allowed only in a locked `logos` folder under `media` behind a `sanitize-svg` post-processor.
- **Rate limit** on uploads: `rate_limit_storage_upload()` is extended to cover the new buckets (`media`: 30/min per user; `avatars`: 5/min per user).
- **Provenance:** `media_assets.uploaded_by` is populated by the upload edge function from `auth.uid()`; direct client insert into `media_assets` is denied by RLS.
- **Immutability:** once `media_assets.processing_status='ready'`, `checksum`, `storage_key`, `bucket`, `size_bytes`, `mime_type`, `width_px`, `height_px`, `duration_ms` are frozen (enforced by trigger `enforce_media_asset_immutability()`); only `alt_text`, `caption`, `folder_id`, tags, and `deleted_at` may change.
- **Orphan protection:** RESTRICT FKs already prevent deleting an asset while any variant exists; deleting a `media_folders` row while assets or child folders reference it is rejected. Cross-context refs (`tools.thumbnail_asset_id`, etc.) are logical only — a nightly `media_reference_reconcile` job scans consumer contexts for dangling ids and flags them; it does not auto-delete.

---

## Caching strategy

| Table | What's cached | Store | TTL (safety) | Invalidation |
|---|---|---|---|---|
| media_assets | asset row by id | Redis | 15 min | `media.asset.optimized`, `media.asset.updated`, `media.asset.deleted` |
| media_variants | `{ asset_id → { kind: cdn_url, w, h } }` projection | Redis | 1 h | `media.asset.optimized` (whole projection for that asset) |
| media_folders | folder tree | Redis | 30 min | admin bust on folder create/rename |
| media_tags | full list | Redis | 30 min | admin bust |
| media_asset_tags | not cached alone (queried via projections) | — | — | — |
| media_assets_audit_log | not cached | — | — | write-heavy, admin read only |

Every TTL is a safety net; the event is the primary invalidator. The variants projection is the single hottest cache in Media; `media.asset.optimized` must invalidate it atomically before publishing the event (dispatcher enforces this order).

---

## Search-sync mapping

Media does **not** ship documents into the primary Search index. Admin-side media search (find asset by filename / tag / uploader / mime) is served by direct Postgres queries against `media_assets` with the indexes above; it is a low-QPS admin surface and does not warrant an external index.

**Cross-context contribution:** when a Tool Catalog or Content/CMS SearchDocument is built, `thumbnail_asset_id` is resolved at index-time to its `webp` or `medium` variant's `cdn_url` and stored on the document as `thumb_url`. This resolution happens once at index-time (not query-time), consistent with Volume 2's search-sync rule. Search invalidates and re-indexes the parent document on `media.asset.optimized` when the referenced asset changes.

---

## Migration strategy for this installment

- **Additive only.** Existing `project_files`, `tools.thumbnail_url`, `blog_posts.hero_image_url`, etc. remain in place.
- New tables: `media_folders`, `media_assets`, `media_variants`, `media_tags`, `media_asset_tags`, `media_assets_audit_log`.
- New Supabase Storage bucket: `media` (private; served through a CDN edge function that verifies read access) and `avatars` (public read, private write).
- New triggers: `validate_media_upload()` on `storage.objects` scoped to `media` and `avatars`; `enforce_media_asset_immutability()`; `write_media_assets_audit()`.
- New RLS: `media_assets` INSERT restricted to service_role (upload edge function); SELECT open to `authenticated` for own uploads and to `anon` for assets whose parent context is publicly readable (resolved via a security-definer helper `can_read_media(asset_id)` that consults the referencing table set).
- Expand-migrate-contract for consumers:
  1. Expand: add `thumbnail_asset_id`, `hero_asset_id`, `og_image_asset_id`, `avatar_asset_id` columns as nullable on their target tables. Do **not** drop the URL columns.
  2. Migrate: a batched backfill job imports each existing URL into `media_assets` (dedupe on checksum by fetching + hashing), then sets the `*_asset_id` on the consumer row. Dual-write from the app.
  3. Contract: after all consumers read from the asset id path, remove the URL columns in a later migration.
- Reversible for structure; the backfill is idempotent.
- Test plan on staging clone: (a) upload the same file twice → assert one `media_assets` row and one `media_variants` original; (b) SVG upload to `media` → rejected; (c) 30 MB image upload to `media` → rejected; (d) freeze test: attempt to change `checksum` on a `ready` asset → trigger rejects; (e) delete a folder that still has assets → RESTRICT rejects; (f) `media.asset.optimized` event fires exactly once per asset lifecycle transition to `ready`.

---

## Self-audit (Volume 12, Database category)

| Criterion | Score | Note |
|---|---|---|
| Baseline columns present | 10/10 | All new tables born with baseline |
| 3NF | 10/10 | Two denormalizations (`cdn_url`, intrinsic dimensions) both justified with reasoning + drift-management |
| Per-aggregate audit log | 10/10 | `media_assets` covered; folders/tags are configuration and use shared `audit_logs` |
| Indexes justified | 10/10 | 11 rows; every index tied to an explicit pattern |
| Constraints | 10/10 | CHECKs on every enum; immutability trigger; SVG containment |
| MIME / size / rate safety | 10/10 | Existing storage validators extended to new buckets |
| Migration additive & reversible | 10/10 | Consumer URL columns kept; backfill deferred and batched |
| Caching strategy | 10/10 | Event-driven; variants projection ordering enforced |
| Search-sync mapping | 10/10 | Explicit "no primary index"; cross-context thumb resolution at index-time |
| Cross-context ref discipline | 10/10 | No cross-schema FKs; nightly orphan reconcile |
| Provenance / immutability | 10/10 | `uploaded_by`, checksum-based dedupe, frozen intrinsic fields |
| **Overall** | **9.9/10** | Ready to migrate on approval |

---

## Next step

Reply **"continue"** for Installment 5 (Search), or **"ship media migration"** to run this one first.
