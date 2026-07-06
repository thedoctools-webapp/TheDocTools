# Media Library & Digital Asset Management Architecture

**Document ID:** 00AR
**Status:** Implementation-Ready Specification
**Owners:** Principal Architect, DAM Architect, Storage Architect, Security Architect
**Consumers:** Users, Teams, Orgs, Modules, Admin, Analytics, API Platform, Notifications, AI Platform, Marketplace
**Related Modules:** 00AK Session, 00AL Plans, 00AM Subscriptions, 00AN Payments, 00AO Invoices, 00AP Coupons, 00AQ Usage Billing

---

## 1. Media Library Overview

### 1.1 Purpose
The Media Library is the **single, authoritative Digital Asset Management (DAM) system** for every binary file created, uploaded, or generated across the platform. Every profile avatar, tool export, blog image, PDF invoice attachment, AI-generated asset, and marketplace product image lives here. Nothing outside this module writes directly to object storage.

### 1.2 Business Goals
- Give users a consumer-grade experience for finding, organizing, and reusing their content across all products.
- Give enterprises DAM-grade governance: version control, permissions, retention, audit, brand controls.
- Enable rapid launch of new features that need file handling (never re-implement upload).
- Convert media into a data asset: enriched metadata powers search, recommendations, and AI features.

### 1.3 Technical Goals
- **Storage-agnostic:** Supabase Storage today, S3/R2/GCS tomorrow; adapters isolate providers.
- **Correctness:** exactly-once ingest, deterministic checksums, immutable versions.
- **Throughput:** support 100k concurrent uploads and billions of read requests via CDN.
- **Sub-100ms metadata queries** at p95; sub-1s presigned-URL issuance.
- **Zero data loss:** every asset has a provider-verified checksum and lifecycle-protected retention.
- **Auditable:** hash-chained activity log for every mutation and access.

### 1.4 Responsibilities
1. Accept uploads (single, multipart, resumable, direct-to-storage).
2. Validate, scan, checksum, extract metadata, generate previews/thumbnails/variants.
3. Store the object with a provider-neutral key; record the pointer in Postgres.
4. Serve reads via CDN with signed URLs and permission-aware caching.
5. Organize assets via folders, collections, tags, categories, favorites.
6. Enforce permissions at every access point; issue temporary share links.
7. Version assets and track full history.
8. Emit domain events for analytics, notifications, AI enrichment.

### 1.5 Module Boundaries
| In-scope | Out-of-scope |
|---|---|
| All binary file storage and metadata | Rendering PDFs, transcoding video (delegated to workers via events) |
| Access control on media | Business-level entitlements (Plans/Subscriptions) |
| Search over media metadata | Full-text search over document contents (delegated to Search) |
| Storage cost accounting hooks | Billing math (Usage Billing 00AQ consumes storage meters) |
| AI enrichment orchestration | AI model execution (AI Platform) |

### 1.6 Integration Strategy
Exposes:
- **Write port:** `MediaService.upload(request) -> Asset` (with resumable, direct-to-storage variants).
- **Read port:** `MediaQueryService.list/search/get(filter) -> Page<Asset>`.
- **URL port:** `UrlIssuer.sign(asset, mode, ttl) -> SignedUrl`.
- **Permission port:** `MediaAuthz.canAccess(user, asset, action)`.
- **Event stream:** `media.*` on the platform outbox.

Consumers (Blog, Tools, Admin, Marketplace) never touch storage directly; they always go through the Media Library.

---

## 2. Digital Asset Domain Model

All ids `uuid`. Sizes `bigint`. Times `timestamptz`. Checksums stored as `bytea` (SHA-256).

### 2.1 Aggregate: `MediaAsset`
Root entity representing a **logical asset** (not a physical file). Contains identity, current version pointer, owner scope, folder, status, checksum of head version, and derived summary fields (size, mime, dims). Physical bytes live in `MediaVersion`.

### 2.2 Entity: `MediaFolder`
Hierarchical container using `parent_id` + `materialized_path` (`/root/marketing/2026`). Supports move, rename, and permission inheritance. Path recomputed on move via trigger.

### 2.3 Entity: `MediaCollection`
Non-hierarchical grouping (playlists, campaigns, moodboards). Assets can belong to many collections; folders are exclusive parents.

### 2.4 Entity: `MediaCategory`
Admin-curated taxonomy (Brand, Product, UGC). Applied per-asset; drives access-policy templates.

### 2.5 Entity: `MediaTag`
User-defined label. Global namespace per-owner scope; tag suggestions come from history + AI auto-tagger.

### 2.6 Entity: `MediaVersion`
**Immutable** physical file record: `{ asset_id, version_no, storage_provider, storage_key, size_bytes, checksum_sha256, mime, dimensions, duration_ms, uploaded_by, uploaded_at, note, is_current }`. New upload of same asset appends a version, never overwrites.

### 2.7 Entity: `MediaVariant`
Derivative of a version: thumbnail, srcset image, transcoded MP4, extracted audio track, PDF page image, OCR text file. Referenced by `parent_version_id` and `kind` (`thumb_128`, `mp4_720p`, `ocr_txt`).

### 2.8 Value Object: `MediaMetadata`
Two layers:
- **Intrinsic:** extracted from file (EXIF, ID3, PDF info, dimensions, duration, color profile, dominant color, page count).
- **Extrinsic:** user or system supplied (title, description, alt text, caption, keywords, custom fields).
Stored as `jsonb` with a typed schema per mime family.

### 2.9 Entity: `MediaThumbnail` / `MediaPreview`
Specializations of `MediaVariant` for lightweight display. Thumbnail is small square; Preview is best-effort visual (first PDF page, video poster, waveform image for audio).

### 2.10 Value Object: `MediaStatus`
Lifecycle state (Section 4): `uploading`, `scanning`, `processing`, `ready`, `failed`, `archived`, `trashed`, `deleted`.

### 2.11 Value Object: `MediaOwnership`
`{ owner_type: user|team|org|system, owner_id, created_by }`. Determines default permission inheritance.

### 2.12 Entity: `MediaPermission`
ACL grant: `{ asset_or_folder_id, principal_type, principal_id, role (viewer|commenter|editor|owner), inherited, expires_at }`.

### 2.13 Entity: `MediaActivity`
Append-only log per asset: view, download, share, edit-metadata, add-tag, restore, delete. Powers activity feeds and audit.

### 2.14 Entity: `MediaHistory`
Snapshot-diff store of metadata and permission changes for undo/compare. Distinct from `MediaVersion` which stores binary changes.

---

## 3. Supported File Types

Every mime is registered in a `mime_registry` table with: family, allowed extensions, magic bytes, max size, allowed processors, variant recipes, retention default, and security posture.

| Family | Examples | Processors |
|---|---|---|
| **Images** | png, jpg, webp, avif, heic, gif, tiff, bmp | thumbnails, srcset, EXIF strip, dominant color, AI tagging, OCR |
| **Vector / SVG** | svg | sanitize (remove scripts), rasterize thumb |
| **Icons** | ico, svg | thumbnails |
| **Videos** | mp4, mov, webm, mkv | poster, transcode (720p/1080p), duration, HLS (future) |
| **Audio** | mp3, wav, flac, m4a, ogg | duration, waveform, ID3, transcription (future) |
| **PDF** | pdf | page count, page images, text extract, OCR |
| **Word** | doc, docx, rtf | preview, text extract |
| **Excel** | xls, xlsx, csv, tsv | sheet count, preview |
| **PowerPoint** | ppt, pptx | slide images |
| **Archives** | zip, tar, gz, 7z | manifest listing (no auto-extract) |
| **Data** | json, xml, yaml | pretty preview, schema detect |
| **Fonts** | woff, woff2, ttf, otf | glyph sample render |
| **Design files** | fig, sketch, xd, ai, psd | metadata + first-page preview when possible |
| **3D** | glb, gltf, stl, obj | thumbnail render (future) |
| **AI assets (future)** | safetensors, ckpt, gguf | manifest + size only, gated by policy |

Unknown mimes are rejected unless the workspace has `allow_arbitrary_binary=true` and the file is uploaded with an explicit `contentType`.

---

## 4. Asset Lifecycle

```text
   client -> presigned url -> uploaded -> scanning -> processing -> ready
                                     \-> failed
                                                       ready -> archived
                                                       ready -> trashed -> deleted (soft) -> purged (hard, after retention)
                                                       trashed -> ready (restore)
                                                       archived -> ready (restore)
```

### 4.1 Stages
1. **Upload:** client obtains presigned URL from `UrlIssuer` and PUTs bytes directly to storage. Small files (<5MB) may go through an edge function fallback.
2. **Validation:** magic-byte sniff, mime allowlist, extension match, size limits, filename sanitization.
3. **Virus Scan:** scanner adapter (ClamAV or provider like Cloudmersive/VirusTotal) run before publish; infected assets go straight to `failed` + `quarantined`.
4. **Optimization:** image re-encode (webp/avif), EXIF strip for public assets, PDF linearization.
5. **Metadata Extraction:** dimensions, duration, EXIF/ID3/PDF info; hash computed; dominant color for images.
6. **Thumbnail/Variant Generation:** async job builds registered variants.
7. **Storage:** original + variants persisted under `orgs/{org}/assets/{asset_id}/{version}/{filename}` and `.../variants/{kind}.{ext}`.
8. **Publishing:** status `ready`; searchable and returnable to consumers.
9. **Sharing:** temporary signed URLs or persistent public URLs (if allowed).
10. **Archiving:** removed from primary lists; moved to cold-tier storage class (S3 Glacier / R2 Infrequent).
11. **Deletion (soft):** `trashed`; 30 days default retention; recoverable.
12. **Permanent Removal:** background job purges physical bytes; metadata retained (tombstone) for audit.
13. **Recovery:** trashed -> ready with full history preserved.

### 4.2 Transition Guards
Illegal transitions rejected by aggregate + DB trigger `enforce_media_status_transition()`. Any transition writes to `MediaActivity`.

---

## 5. Folder & Organization System

- **Nested Folders:** `parent_id` + `materialized_path`; unique `(parent_id, lower(name))` prevents duplicates.
- **Collections:** many-to-many via `collection_assets`; useful for cross-folder curation.
- **Smart Collections:** saved queries evaluated on read (`type=image AND tag='hero' AND created_at>30d`); backed by the search index.
- **Favorites / Starred:** per-user `media_favorites (user_id, asset_id)`.
- **Recently Uploaded:** derived from `created_at desc` per owner scope, cached.
- **Shared with Me:** derived from `media_permissions` where `principal_id = user_id`.
- **Archive:** `status='archived'` with cold-tier storage.
- **Trash:** `status='trashed'` with `deleted_at`.
- **Custom Organization:** per-user views (grid/list, sort, columns) stored in `media_view_preferences`.

Folders and collections are complementary, not competing: folders express **hierarchy of ownership**, collections express **contextual grouping**.

---

## 6. Metadata Management

### 6.1 Extrinsic Fields
title, description, alt_text, caption, keywords, tags[], categories[], custom_fields (jsonb, schema per category), copyright, license, expiration, brand_status.

### 6.2 Intrinsic Fields
size_bytes, checksum_sha256, mime, dimensions {w,h}, duration_ms, page_count, dominant_color, color_profile, exif (`camera`, `lens`, `iso`, `gps` if not stripped for privacy), id3, pdf_info, font_info.

### 6.3 GPS / PII Handling
GPS EXIF stripped by default; retained only if `retain_exif=true` at upload and the owner is enterprise. Faces detected via AI (future) hashed and never stored as raw embeddings without consent.

### 6.4 Schema Governance
Enterprises can register custom-field schemas per category (e.g., product photography requires `sku`, `color`, `season`). Enforced at write via zod compiled from the registered schema.

### 6.5 Storage
Intrinsic in dedicated columns for indexing; everything else in `metadata_json` with GIN index. Custom-field values duplicated into a normalized `media_custom_field_values` table when they need to be filtered efficiently.

---

## 7. Search & Discovery

### 7.1 Query Surface
- **Full-Text:** title, description, alt, caption, extracted text (OCR/PDF/DOCX) via Postgres `tsvector` on `search_document`.
- **Tag Search:** GIN on `tags[]`.
- **Metadata Search:** typed filters on intrinsic columns; jsonb queries on custom fields.
- **Filename Search:** trigram (`pg_trgm`) index for partial matches.
- **File Type Filters:** by family and specific mime.
- **Owner Filters:** owner_type + owner_id + created_by.
- **Date Filters:** created, updated, taken (EXIF DateTimeOriginal).
- **Size Filters:** ranges via `size_bytes`.
- **Folder Filters:** by materialized_path prefix.
- **Advanced Search:** boolean composition via a small DSL parsed into a SQL builder.
- **Saved Searches:** stored per user; can be materialized as Smart Collections.

### 7.2 Ranking
Weighted BM25-like scoring: title >> tags >> description >> extracted body. Personalization: recent access boost, owner boost, favorites boost.

### 7.3 Future: Vector Search
`pgvector` column for embeddings from image/text models; hybrid search (BM25 + cosine) with reciprocal-rank fusion. Reserved column added now to avoid later migration pain.

---

## 8. Version Management

- **File Revisions:** each upload with same `asset_id` creates a new `MediaVersion` row and updates `assets.current_version_id`.
- **Version History:** `/assets/:id/versions` returns full list.
- **Version Comparison:** for text-like files, diff view via a Diff worker.
- **Rollback / Restore Previous:** sets `current_version_id` to a prior row; both remain stored.
- **Version Labels:** free-text label per version.
- **Version Notes:** required note when uploading v2+.
- **Draft vs Published:** an asset may pin `current_version_id` to a published version while a draft version exists under `draft_version_id`.
- **Retention:** N most recent versions kept live; older versions may auto-archive per policy.

Concurrency: uploads use optimistic concurrency on `assets.current_version_no` to prevent lost updates.

---

## 9. Permission Model

Layered evaluation, deny by default.

### 9.1 Principals
User, Team, Organization, Role, Anonymous (for public assets), Service (system accounts).

### 9.2 Roles per Grant
`viewer` (read + generate signed read URL), `commenter` (viewer + add comment), `editor` (viewer + metadata edit + new version), `manager` (editor + share + move), `owner` (all + delete + change permissions).

### 9.3 Sources of Truth
1. Direct grant in `media_permissions` (asset or folder).
2. Inherited from parent folder (evaluated via materialized_path).
3. Team/Org membership grants applied by `is_workspace_member`.
4. Category-derived defaults (e.g., "Brand" category is org-wide viewer).
5. Public flag on asset (guest access) or public folder.
6. Temporary share link (bearer token, TTL, optional password, scoped role).

### 9.4 Enforcement
Every read and write goes through `MediaAuthz.canAccess`. RLS on Postgres provides defense in depth: `USING has_media_access(auth.uid(), id, 'viewer')`. Signed URL issuance requires the same check; URLs carry a signature that binds to the resolved permission at issue time.

### 9.5 Download Permissions
Separate flag `allow_download`. Viewers may be able to preview without downloading; enforced by watermarking the preview variant and never issuing signed URLs for the original.

---

## 10. REST API Architecture

Base: `/api/v1/media`. All authenticated via Supabase JWT or API key. Idempotency-Key required for uploads.

| Method | Path | Purpose |
|---|---|---|
| POST | `/upload/init` | Begin upload; returns presigned URL(s) + `asset_id` |
| POST | `/upload/complete` | Confirm upload; triggers scan + processing |
| POST | `/upload/resumable/init` | TUS-style resumable upload session |
| PATCH | `/upload/resumable/:session` | Send chunk |
| POST | `/upload/batch` | Batch upload from URLs (server-side fetch) |
| GET | `/assets/:id` | Asset detail with current version + variants |
| GET | `/assets` | List with folder, filters, pagination |
| GET | `/assets/search` | Advanced search (JSON body via GET or POST) |
| PATCH | `/assets/:id/metadata` | Update extrinsic metadata |
| POST | `/assets/:id/move` | Change folder |
| POST | `/assets/:id/copy` | Duplicate to another location |
| POST | `/assets/:id/rename` | Rename asset |
| DELETE | `/assets/:id` | Soft-delete (trash) |
| POST | `/assets/:id/restore` | Restore from trash/archive |
| DELETE | `/assets/:id/permanent` | Hard delete (dual-control) |
| POST | `/assets/:id/versions` | Upload a new version |
| GET | `/assets/:id/versions` | List versions |
| POST | `/assets/:id/rollback` | Set current version |
| POST | `/assets/:id/share` | Generate share link |
| GET | `/download/:signed_token` | Redirect to signed storage URL |
| GET | `/assets/:id/preview` | Public-ish preview URL (permission-gated) |
| POST | `/folders` `PATCH /folders/:id` `DELETE` | Folder CRUD |
| POST | `/collections` etc | Collection CRUD |
| GET | `/activity` | Activity feed for user or asset |

Response caching: `ETag` on immutable resources; `Cache-Control: private, max-age=60` on lists.

---

## 11. Database Design

All in `public`. RLS on. GRANTs per project standard. Sizes `bigint`, checksums `bytea`, times `timestamptz`.

### 11.1 Tables
- **media_assets** — id, owner_type, owner_id, folder_id, name, current_version_id, draft_version_id, status, mime, size_bytes, checksum_sha256, dimensions, duration_ms, dominant_color, tags text[], categories text[], metadata_json, search_document tsvector, is_public, allow_download, deleted_at, timestamps.
- **media_folders** — id, parent_id, owner_type, owner_id, name, materialized_path, is_public, timestamps. Unique (parent_id, lower(name)).
- **media_collections** — id, owner_type, owner_id, name, description, is_smart, query_json.
- **collection_assets** — (collection_id, asset_id) PK.
- **media_categories** — id, name, custom_field_schema_json.
- **asset_categories** — (asset_id, category_id) PK.
- **media_versions** — id, asset_id, version_no, storage_provider, storage_bucket, storage_key, size_bytes, checksum_sha256, mime, dimensions, duration_ms, uploaded_by, uploaded_at, note, is_current.
- **media_variants** — id, parent_version_id, kind, storage_key, size_bytes, mime, dimensions, generated_at, generator_version.
- **media_permissions** — id, subject_type (asset|folder), subject_id, principal_type, principal_id, role, inherited, expires_at.
- **media_share_links** — id, asset_id, token_hash, role, expires_at, password_hash, max_views, view_count, created_by.
- **media_favorites** — (user_id, asset_id) PK.
- **media_activity** — id, asset_id, actor_id, action, meta_json, prev_hash, hash, created_at.
- **media_custom_field_values** — asset_id, field_key, value_text, value_num, value_ts.
- **media_view_preferences** — user_id, scope, prefs_json.
- **mime_registry** — mime, family, extensions[], max_size_bytes, processors[], variants_recipe_json.
- **storage_providers** — id, kind, region, bucket, config_json, is_default.
- **media_processing_jobs** — id, asset_id, kind, status, attempts, error, started_at, completed_at.

### 11.2 Indexes
- `media_assets (owner_id, folder_id, status)` composite.
- `media_assets (status) where status='ready'` partial.
- GIN on `tags`, `categories`, `metadata_json`, `search_document`.
- `pg_trgm` GIN on `name`.
- `media_folders (materialized_path text_pattern_ops)` for prefix scans.
- `media_versions (asset_id, version_no desc)` unique.
- `media_activity (asset_id, created_at desc)` BRIN + btree.
- `media_share_links (token_hash)` unique.

### 11.3 Concurrency
Version creation uses `SELECT current_version_no FROM assets WHERE id=$1 FOR UPDATE` inside a short transaction. Bulk moves use CTEs with row locks bounded per batch. Materialized_path updates on folder move done in a single recursive CTE.

### 11.4 RLS Summary
- `media_assets`: read allowed if `has_media_access(auth.uid(), id, 'viewer')` or `is_public`.
- Writes require `editor` or higher via the same predicate.
- `media_versions`, `media_variants`: same as parent asset.
- `media_activity`: readable to editors of the asset; admins see all.
- Storage-level RLS on `storage.objects` mirrors the same predicate keyed by prefix, ensuring signed URL issuance is the only path to bytes.

---

## 12. Folder Structure

```text
src/modules/media/
  controllers/           HTTP handlers (thin)
  services/              Application services
    MediaService.ts
    UploadService.ts
    UrlIssuer.ts
    ShareLinkService.ts
    MediaAuthz.ts
    FolderService.ts
    CollectionService.ts
    ProcessingOrchestrator.ts
  repositories/          Data access per aggregate
  entities/              Aggregates and value objects
  dto/                   zod request/response schemas
  validators/            File, filename, folder, metadata validators
  middleware/            AuthN, RBAC, rate-limit, idempotency, quota
  upload/                Presigned URL, resumable (TUS), batch-from-url
  storage/               Provider adapters (supabase, s3, r2, gcs)
    StorageAdapter.ts    Port
    adapters/
    keying/              Provider-neutral key generation
  thumbnails/            Variant recipes, workers, image/video/pdf processors
  search/                tsvector builder, DSL parser, ranker, saved searches
  permissions/           Predicate composition, share link tokenization
  events/                Outbox definitions and publishers
  jobs/                  Cron and queue workers (scan, process, purge, archive)
  routes/                Route registration + OpenAPI
  config/                Feature flags, limits, retention policies
  tests/                 unit/, integration/, upload/, storage/, permissions/, perf/
src/modules/shared/      FileSize, Mime, Checksum VOs
```

---

## 13. Validation Rules

- **File Types:** mime + magic-byte must match; extension must be in `mime_registry.extensions`; SVGs sanitized to remove `<script>`/`onload`.
- **Max Size:** per-mime cap; per-plan cap; per-org cap.
- **Min Size:** >0 bytes (reject empty).
- **Filename:** trimmed, no path separators, `[a-zA-Z0-9._ ()-]{1,255}`, no reserved names (`CON`, `NUL`), Unicode NFC normalized.
- **Folders:** name rules mirror filenames; max depth 32; unique per parent.
- **Metadata:** title <=255, description <=4000, alt <=1000, tags <=50 per asset, keywords <=100 per asset.
- **Tags:** `[a-z0-9-]{1,64}` lower-cased on save.
- **Versions:** monotonic version_no; note required from v2 onward for compliance.

All validated at zod ingress and DB CHECK constraints where safe.

---

## 14. Security

- **Malware Scanning:** every upload scanned before `ready`; results in `scan_result_json`; infected assets quarantined and reported.
- **File Validation:** magic-byte + mime allowlist + extension check + size + polyglot detection (reject files that satisfy multiple parsers).
- **Secure Upload:** direct-to-storage presigned URLs restricted by mime, size, and expiry (5 minutes default).
- **Access Control:** deny by default; every access via `MediaAuthz` + RLS.
- **Signed URLs:** short TTL (default 5 min for downloads, 60s for previews), signed with per-provider keys; binds to `user_id` when possible; single-use tokens for high-value assets.
- **Download Security:** watermarking and view-only previews for restricted assets; download counter enforced by share link.
- **Permission Enforcement:** consistent across API, RLS, and storage layer; three redundant gates.
- **Audit Logging:** every mutation and every download tracked in hash-chained `media_activity`.
- **OWASP File Upload:** content-disposition `attachment` for user-supplied downloads; `Content-Security-Policy` on preview endpoints; SVG sanitization; separate cookieless domain for serving raw user files.
- **Anti-abuse:** per-user upload quotas (via Usage Billing 00AQ meters `media.uploads`, `storage.bytes`), rate limits on `/upload/init`, share-link brute-force protection with password hashing (argon2id).

---

## 15. Performance

- **CDN Strategy:** all reads through a CDN in front of the storage provider; `Cache-Control: public, max-age=31536000, immutable` on version-scoped URLs; private assets served through short-lived signed URLs with edge-cache-key including permission hash.
- **Thumbnail Caching:** CDN edge cache + local browser cache; pre-warm on generation.
- **Metadata Caching:** Redis for hot asset detail and folder listings (TTL 60s, invalidated on `media.updated`).
- **Pagination:** cursor-based (`created_at, id`) rather than offset for scalability.
- **Lazy Loading:** clients use IntersectionObserver + LQIP (Low-Quality Image Placeholder) from the dominant color.
- **Bulk Upload:** parallel presigned URLs (up to 6 concurrent).
- **Chunk Upload:** TUS resumable protocol for files >20MB with 5MB chunks.
- **Query Optimization:** all list queries hit indexed paths; EXPLAIN required in code review.
- **Indexing:** see 11.2; verify with `pg_stat_statements`.

Targets: init-upload p95 <150ms, list p95 <100ms, search p95 <250ms, signed URL p95 <50ms.

---

## 16. Monitoring

Metrics:
- `media_uploads_total{result,mime}`
- `media_upload_bytes_total`
- `media_downloads_total{via}` (direct, signed, share_link)
- `storage_bytes_by_owner` (gauge)
- `media_scan_failures_total{reason}`
- `media_processing_queue_depth{kind}`
- `media_processing_duration_seconds{kind,quantile}`
- `media_search_latency_seconds{quantile}`
- `media_api_latency_seconds{endpoint,quantile}`
- `share_link_active_total`

Alerts: scan failure rate spike, queue depth growth, thumbnail SLA breach, unusual download volume by user (data exfiltration), quota near breach for enterprise tenants.

Dashboards: Ingest Health, Processing Pipeline, Storage Cost by Tenant, Top Assets, Security Events.

---

## 17. Logging & Auditing

Structured JSON with correlation ids.

- **Upload Logs:** init, complete, scan, processing outcome; include ip, ua, size, mime.
- **Download Logs:** every signed URL issue + every share-link view; retained 90 days hot.
- **Delete Logs:** who, when, soft vs hard, retention timers.
- **Permission Logs:** grant/revoke events with actor and target.
- **Version Logs:** create/rollback with notes.
- **Storage Logs:** provider-side move (archival, tier changes).
- **Security Logs:** infected uploads, blocked mimes, rate-limit hits, share-link password failures.
- **Audit Logs:** hash-chained `media_activity` + shared `audit_logs`, 7-year retention for enterprise.

---

## 18. Event-Driven Architecture

Outbox topics (v1):

| Event | Payload | Consumers |
|---|---|---|
| `media.uploaded` | asset_id, version_id, owner | Processing, Analytics, Notifications |
| `media.processed` | asset_id, variants[] | Cache warmers, Search index |
| `media.updated` | asset_id, diff | Cache invalidation, Analytics |
| `media.deleted` | asset_id, mode | Storage purge job, Search index |
| `media.restored` | asset_id | Search index |
| `metadata.updated` | asset_id, fields | Search index, Analytics |
| `thumbnail.generated` | version_id, kind, url | Cache warmers |
| `share_link.created` | asset_id, token_hash, ttl | Notifications, Security |
| `media.downloaded` | asset_id, actor, via | Analytics, Fraud, Usage Billing |
| `version.created` | asset_id, version_id | Notifications, Search index |
| `scan.completed` | asset_id, result | Publishing, Security |
| `storage.tier.changed` | version_id, from, to | FinOps, Analytics |

Consumers must be idempotent via `(event_id, consumer_id)` dedup.

---

## 19. Integration Strategy

- **Users:** owner_type=user; personal library scope.
- **Teams:** owner_type=team; team library with team roles determining defaults.
- **Organizations:** owner_type=org; org-wide brand assets and shared drives; enterprise custom-field schemas.
- **Modules (Blog, Tools, Projects):** consume media via `MediaService`; store `asset_id` references, never storage keys.
- **Administration:** admin UIs for retention policies, quotas, category schemas, quarantine review.
- **Analytics:** consumes `media.*` for engagement, popularity, and storage cost analytics.
- **API Platform:** exposes scoped read/write endpoints for partner integrations.
- **Notifications:** consumes `share_link.created`, `media.uploaded` for user notifications.
- **AI Platform (future):** subscribes to `media.processed` to enrich (auto-tag, OCR, transcribe, embed) and writes results back to metadata.
- **Marketplace (future):** stores listing images/assets via the same module with dedicated categories and moderation.
- **Usage Billing (00AQ):** meters `storage.bytes`, `media.uploads`, `media.downloads`, `media.transcode_seconds` for billable resource accounting.

---

## 20. Testing Strategy

- **Unit:** validators, permission predicates, key generators, DSL parser, variant recipe selection.
- **Integration:** upload -> scan -> process -> ready end-to-end against a real Supabase Storage bucket and Postgres with RLS enabled.
- **Upload:** presigned URL happy path, resumable with chunk failures, batch, polyglot rejection, oversized rejection.
- **Storage:** adapter contract tests run against all providers (Supabase, S3, R2, GCS) to guarantee interchangeability.
- **Permissions:** matrix test (owner_type × role × action) golden files; RLS bypass attempts.
- **Performance:** k6 100k concurrent inits; 1M asset list query; 10k/s CDN read.
- **Security:** upload of EICAR test file, mime spoofing, path traversal filenames, SVG script injection, share-link brute-force.
- **Regression:** every bug becomes a permanent test with fixture.

---

## 21. Scalability

- **Millions of Assets:** partition `media_activity` by month; archive to cold storage after 24 months; assets and versions kept unpartitioned but heavily indexed.
- **Billions of Requests:** CDN handles read fan-out; origin sees only cache misses and signed-URL issuance.
- **Enterprise Customers:** per-tenant storage bucket option for data residency and BYO KMS.
- **Multi-Tenant Architecture:** owner scoping enforced at RLS and storage-prefix level; noisy-neighbor isolation via per-tenant rate limits.
- **Global CDN:** multi-region origin buckets replicated via provider policies; geo-routed reads.
- **Horizontal Scaling:** stateless services; Postgres read replicas for search/list; Redis for hot caches.
- **Distributed Storage:** `storage_providers` registry allows spreading across providers/regions per policy (data residency, cost tier).
- **Microservices Migration:** the module boundary maps cleanly to a future `media-service` and `processing-service` split; storage adapters become network SDK calls, upload orchestration a dedicated service.

---

## 22. Common Anti-Patterns

| Anti-pattern | Consequence | Mitigation |
|---|---|---|
| **Storing files in the database** | Slow reads, expensive backups, bloated WAL | Only pointers + metadata in Postgres; bytes in object storage |
| **No version control** | Lost edits, disputes over source of truth | Immutable `media_versions`; new upload = new version |
| **Weak permissions** | Data leakage, compliance failure | Deny-by-default `MediaAuthz` + RLS + storage-level policies (three redundant gates) |
| **No metadata strategy** | Unsearchable library | Typed intrinsic columns + jsonb + tsvector + tag index; custom-field schemas per category |
| **Duplicate assets** | Wasted storage, brand chaos | Content-addressable dedup via `checksum_sha256` unique per owner; option to reuse or store-once |
| **Poor folder design** (unbounded depth, name collisions) | Confusion, broken UIs | Materialized_path + unique `(parent_id, lower(name))` + max depth cap |
| **Weak search** (LIKE queries) | Slow at scale, poor relevance | tsvector + trigram + BM25 ranking + future vector search |
| **No audit trail** | Failed audits, no forensics | Hash-chained `media_activity` + shared audit_logs |
| **Direct storage writes** from feature code | Bypasses scanning, permissions, metering | Feature code MUST call `MediaService`; storage SDKs are private to the module |
| **Public-by-default** | Accidental exposure of sensitive files | Private by default; explicit `is_public=true` gated by policy |
| **Long-lived signed URLs** | Sharing risk, cache poisoning | TTL <=5 min for downloads; single-use tokens for sensitive assets |

---

## 23. Enterprise Best Practices

- **Digital Asset Management:** categories with typed custom-field schemas; brand governance workflows; approval states for hero assets.
- **Storage Architecture:** provider-neutral adapters; hot/warm/cold tiers; automatic archival policy; per-tenant residency options.
- **Security:** three-gate access (API + RLS + storage); scanning on every write; watermarking for restricted previews; hash-chained audit.
- **Performance:** CDN-first read path; LQIP + responsive srcset; async processing pipeline with backpressure.
- **Scalability:** partition activity; cursor pagination; cache invalidation on events; dedicated queues per processor kind.
- **Maintainability:** every mime family owns a processor with a defined recipe; adding a mime is registry + recipe + test.
- **Developer Experience:** typed SDK generated from OpenAPI; React uploader component with resumable support; `/upload/init` returns everything needed for direct upload.
- **Operational Excellence:** runbooks for quarantine review, mass-restore, provider failover; feature flags for new processors; storage cost dashboards visible to FinOps.
- **Revenue/Cost:** feed usage meters into 00AQ; enable tenant-visible storage utilization to justify plan upgrades.

---

## 24. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-3)
- **Objectives:** upload, store, retrieve.
- **Deliverables:** `media_assets`, `media_versions`, `media_folders`, storage adapter for Supabase Storage, presigned URL flow, basic list/get APIs, RLS baseline.
- **Dependencies:** Users, RBAC.
- **Priority:** P0. **Complexity:** M.
- **Checklist:** upload+download works with permission enforcement; RLS blocks cross-tenant access.

### Phase 2 - Processing Pipeline (Weeks 4-5)
- **Deliverables:** virus scan adapter, mime registry, magic-byte validation, thumbnail/preview workers, EXIF strip, `media_variants` table, event outbox.
- **Priority:** P0. **Complexity:** M.
- **Checklist:** EICAR blocked; thumbnails generated for images/PDFs/videos.

### Phase 3 - Search & Metadata (Weeks 6-7)
- **Deliverables:** tsvector search_document, tag/category/custom-field schema, `pg_trgm` filename search, list filters, cursor pagination.
- **Priority:** P0. **Complexity:** M.

### Phase 4 - Versioning & Collections (Weeks 8-9)
- **Deliverables:** version upload/rollback, draft/published, collections, smart collections, favorites, activity log with hash chain.
- **Priority:** P1. **Complexity:** M.

### Phase 5 - Sharing & Permissions v2 (Weeks 10-11)
- **Deliverables:** share links (password + TTL + view cap), granular ACLs, inherited folder permissions, team/org grants, three-gate enforcement.
- **Priority:** P1. **Complexity:** L.

### Phase 6 - Scale & CDN (Weeks 12-13)
- **Deliverables:** CDN in front of storage, Redis caches, resumable (TUS) uploads, LQIP + srcset, partitioning of activity.
- **Priority:** P1. **Complexity:** M.

### Phase 7 - Multi-Provider Storage (Weeks 14-15)
- **Deliverables:** S3, R2, GCS adapters; `storage_providers` registry; per-tenant residency; adapter contract test suite; migration tooling between providers.
- **Priority:** P2. **Complexity:** L.

### Phase 8 - Enterprise DAM (Weeks 16-17)
- **Deliverables:** category schemas, brand approval workflows, retention/legal-hold policies, cold-tier archival, watermarking, dual-control hard delete.
- **Priority:** P2. **Complexity:** L.

### Phase 9 - AI Enrichment & Future (Weeks 18+)
- **Deliverables:** OCR pipeline, image auto-tagging, face detection (opt-in), audio transcription, video transcoding to HLS, `pgvector` embeddings, hybrid search, marketplace and white-label wiring.
- **Priority:** P3. **Complexity:** L.

---

## 25. Future Readiness

- **AI Image Recognition:** processor subscribes to `media.processed`, writes labels to `metadata_json.ai.labels[]` and embeddings to `embedding vector(1536)`.
- **AI Auto Tagging:** confidence-scored tag suggestions surfaced in UI; user accepts to promote to real tags.
- **OCR Processing:** extracted text appended to `search_document`; searchable text file stored as a variant (`kind=ocr_txt`).
- **Face Detection:** opt-in per org; face embeddings stored in a separate `media_faces` table with strict access controls and easy erasure.
- **Object Detection:** bounding boxes stored per version to power visual search.
- **Video Transcoding:** HLS/DASH ladder generation; adaptive streaming served via CDN.
- **Audio Transcription:** VTT/SRT captions stored as variants; searchable and displayable.
- **Multi-Cloud Storage:** already first-class via `storage_providers` and adapter port.
- **Edge CDN:** provider-native edge functions can resize/transform on the fly; module signs transformation URLs.
- **Enterprise DAM Features:** rights management, embargoes, watermarking policies, brand portals, external reviewer share links, DAM connectors (Adobe, Frontify) via API Platform.

Every future capability is additive: a new processor, a new variant kind, a new metadata schema, or a new storage adapter. The core aggregate, permission model, event contract, and storage abstraction remain stable, protecting the module through 2030.

---

**End of Document 00AR.**
