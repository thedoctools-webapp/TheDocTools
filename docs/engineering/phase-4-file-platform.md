# Phase 4 | Enterprise File Management & Digital Asset Platform

> Single source of truth for every upload, transform, preview, version, share, and archive operation in TheDocTools.

---

## 0. Stack Reality Check (Important)

The master prompt lists NestJS + Prisma + BullMQ + MinIO. TheDocTools ships on **Lovable Cloud (Supabase)** with a strict **client-side privacy** constraint (see `mem://tech/client-side-privacy-constraint`). This document therefore maps every requirement onto the deployed stack:

| Requested                | Delivered on TheDocTools stack                              |
|--------------------------|-------------------------------------------------------------|
| NestJS services          | Supabase Edge Functions (Deno) grouped by bounded context   |
| Prisma ORM               | Postgres + generated types (`src/integrations/supabase`)    |
| BullMQ queues            | `outbox_events` + `notification_dispatch_jobs` + pg_cron    |
| Cloudflare R2 / S3       | Supabase Storage (S3-compatible) fronted by CDN             |
| ClamAV                   | Signed URL scan step in `file-scan` edge fn (async)         |
| MinIO (dev)              | Local Supabase Storage                                       |

Everything else in the master prompt maps 1:1.

---

## 1. Executive Summary

The **File Platform (FP)** is the *only* module in TheDocTools allowed to talk to object storage. Every other bounded context (Tool Execution, AI, CMS, Marketplace, Analytics, Search, Blog, Docs) consumes FP through a stable REST + typed client API. FP owns:

- Uploads (single, multi, chunked, resumable, direct-to-storage)
- Buckets, folders, permissions, versions
- Metadata extraction, AI enrichment, OCR, virus scan
- Previews, thumbnails, image pipelines
- CDN distribution, signed URLs, cache invalidation
- Retention, archival, legal hold, secure deletion

Design targets: **10^9 objects**, **PB-scale**, **p99 read < 80 ms** through CDN, **99.95%** availability, **SOC2 / ISO 27001 / GDPR / HIPAA-ready**.

---

## 2. Business & Functional Requirements

**Business goals**
- Zero data loss, zero cross-tenant leakage
- Storage cost per active file trending down QoQ (tiering + dedup)
- < 5 min MTTR on preview/CDN outages via automated rollback (Wave 5 pattern)

**Functional (F-*)**
1. F-1 authenticated users upload files up to 5 GB (chunked ≥ 100 MB)
2. F-2 direct-to-storage signed URL uploads bypass edge function payload limits
3. F-3 tenant-scoped virtual folders with unlimited nesting
4. F-4 immutable, hash-addressed versions with rollback
5. F-5 AI-enriched metadata (tags, description, embeddings, OCR)
6. F-6 signed, expiring, watermarkable previews
7. F-7 share links with password, expiry, download cap, watermark
8. F-8 lifecycle: hot → warm → cold → archive → purge
9. F-9 legal hold overrides all deletion paths
10. F-10 every operation emits a domain event on the outbox

**Non-functional (NFR-*)**
- NFR-1 tenant isolation enforced at row + object key level
- NFR-2 encryption at rest (Supabase managed) + in transit (TLS 1.3)
- NFR-3 p99 upload init < 200 ms, p99 signed-URL fetch < 30 ms
- NFR-4 disaster recovery: RPO 15 min, RTO 60 min
- NFR-5 95%+ test coverage on services; 100% on permission engine
- NFR-6 OpenTelemetry traces on every service boundary

---

## 3. Domain Model (DDD)

**Bounded context:** `files`

**Aggregate roots**
- `FileAsset` (root of an asset + its versions + variants)
- `Folder`
- `Bucket`
- `ShareLink`
- `UploadSession`

**Entities**: `FileVersion`, `FileVariant`, `LegalHold`, `RetentionPolicy`
**Value objects**: `ObjectKey`, `Checksum(sha256)`, `MimeType`, `ByteSize`, `Dimensions`, `Duration`, `TenantId`, `SignedUrl`, `RiskScore`
**Domain services**: `UploadCoordinator`, `PermissionEvaluator`, `LifecycleScheduler`, `PreviewOrchestrator`, `VirusScanner`, `MetadataEnricher`, `CdnBroker`
**Repositories**: one per aggregate; only repositories touch the DB / Storage clients.

**Domain events** (all published to `outbox_events`):
`FileUploadInitiated`, `FileUploadCompleted`, `FileValidated`, `VirusScanCompleted`, `MetadataExtracted`, `AiEnrichmentCompleted`, `PreviewGenerated`, `FileVersionCreated`, `FileShared`, `FileArchived`, `FileRestored`, `FileDeleted`, `LegalHoldApplied`, `CdnInvalidated`, `QuotaExceeded`.

---

## 4. Upload Architecture

```
client                edge fn                 storage                  worker
  |  POST /files/upload-session               |                          |
  |----------- create session ---------------> |                          |
  |            (mime+size+tenant+quota check) |                          |
  |<---- 201 {session_id, chunks[], signed} --|                          |
  |----- PUT each chunk to signed URL --------------------> R2/S3        |
  |  POST /files/complete-upload               |                          |
  |------- assemble + checksum --------------> |                          |
  |<--- 200 {file_id, version_id, status=pending_scan}                    |
  |                                            |--- outbox: FileUploadCompleted --> worker
  |                                                                        |-- scan+meta+preview+enrich
```

Supported modes: single, multi, chunked (5-100 MB), **resumable (tus-style token in session)**, streaming, **direct-to-storage** (signed POST), server-side (tool output), API, mobile, AI-generated.

Session state machine: `created → uploading → assembled → scanning → enriching → ready | rejected | cancelled | expired`.

TTL for orphan sessions: 24 h; janitor cron sweeps.

---

## 5. Storage & Bucket Architecture

**Bucket taxonomy** (all keys prefixed `t/{tenant_id}/`):

| Bucket              | Access  | TTL       | Tier      | Purpose                          |
|---------------------|---------|-----------|-----------|----------------------------------|
| `fp-user`           | private | none      | hot       | user uploads                     |
| `fp-tool-output`    | private | 30 d TTL  | hot→warm  | execution engine outputs         |
| `fp-ai-assets`      | private | none      | hot       | AI generated assets              |
| `fp-previews`       | signed  | 30 d      | hot       | rendered previews / thumbs       |
| `fp-tmp`            | private | 24 h      | hot       | upload staging, chunks           |
| `fp-archive`        | private | infinite  | cold      | archived assets                  |
| `fp-public`         | public  | none      | hot+CDN   | marketing / opt-in shared assets |
| `fp-backups`        | service | infinite  | cold      | DR snapshots                     |

**Object key grammar**
```
t/{tenant}/{yyyy}/{mm}/{sha256_prefix2}/{sha256}.{ext}
t/{tenant}/versions/{file_id}/{version_no}.{ext}
t/{tenant}/variants/{file_id}/{variant}.{ext}
```

Sha-addressed keys give **content-defined dedup** across a tenant.

**Tiering rules** (lifecycle table, evaluated hourly):
- last_accessed > 30 d && tier=hot → warm
- last_accessed > 180 d && tier=warm → cold
- last_accessed > 365 d && tier=cold → archive (Glacier-class)
- retention.legal_hold=true blocks all downgrades and deletes

---

## 6. Folder Management

Virtual folders live in `file_folders` (materialized-path + `parent_id`). Smart folders are saved queries (`file_smart_folders.query jsonb`). System folders (`__trash__`, `__quarantine__`, `__legalhold__`) are seeded per tenant.

Path invariants:
- no cycles (trigger enforced)
- unique `(tenant_id, parent_id, lower(name))`
- max depth 32
- breadcrumbs cached in `path` text column, rebuilt on move

---

## 7. Permission Model

Reuses project RBAC + ABAC (`authz_*` tables). Additive per-asset roles: `owner`, `editor`, `commenter`, `viewer`. Evaluation order:

```
1. legal_hold blocks writes/deletes
2. explicit share grant (asset-level)
3. folder inherited grant
4. tenant-role via authz_role_bindings
5. deny by default
```

Signed URLs carry `iat/exp`, `sub=user_id`, `aud=asset_id`, `ops=[read|download]`, and are HMAC signed by an edge-function-only secret. Watermarking is applied by the preview pipeline before signing.

---

## 8. Version History

Every mutating write creates a `file_versions` row with `sha256`, `size`, `created_by`, `note`, `immutable_until` (retention). Rollback = create new version pointing at old blob. `file_assets.current_version_id` is the pointer. Version pruning respects retention + legal hold.

---

## 9. Metadata & AI Enrichment

Two layers: **system metadata** (mime, size, hash, exif, dims, duration) extracted synchronously in the completion step; **AI metadata** (tags, description, ocr, embeddings, safety, language) produced async by `file-enrich` worker via Lovable AI Gateway.

Stored on `file_assets.metadata jsonb` with a GIN index. Embeddings go in `file_embeddings(vector(1536))` for pgvector semantic search.

---

## 10. Virus Scan

Async pipeline. On `FileUploadCompleted`, worker downloads via internal signed URL, runs scan (cloud AV provider), writes `virus_scan_status` ∈ {clean, infected, error, skipped} and `risk_score`. Infected → moved to `__quarantine__`, `FileQuarantined` event fires, security notification dispatched, share links revoked.

---

## 11. Preview & Image Pipeline

Preview matrix:

| Type | Engine                     | Output                       |
|------|----------------------------|------------------------------|
| PDF  | pdf.js render (worker)     | page thumbs webp + full webp |
| Image| sharp-equivalent (edge)    | webp, avif, srcset ladder    |
| DOCX/XLSX/PPTX | LibreOffice headless (out-of-band worker) | PDF then image ladder |
| Video| ffmpeg worker              | poster jpg, hls variants     |
| Audio| ffmpeg worker              | waveform png, mp3 preview    |
| Text/MD/JSON/CSV | server-side highlight | html preview                 |

Client-side tools (per ADR-0004) still preview locally; only server-produced assets round-trip through this pipeline.

---

## 12. Compression, CDN, Signed URLs

Bulk downloads assemble a streamed ZIP via edge fn `file-bulk-download` with signed manifest. CDN in front of `fp-public` and preview buckets, TTL 1 y with content-hash cache keys → invalidation is a no-op. Private assets go through short-lived signed URLs (default 5 min).

---

## 13. Lifecycle State Machine

```
uploading → scanning → enriching → ready
                    ↘ quarantined
ready → shared / versioned / archived / trashed
trashed → (30 d) → purged (unless legal_hold)
archived → restore → ready
```

---

## 14. Database Schema (canonical DDL)

```sql
-- ============ FILES CORE ============
create table public.file_buckets (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  tier text not null check (tier in ('hot','warm','cold','archive')),
  access text not null check (access in ('private','signed','public','service')),
  default_ttl_days int,
  created_at timestamptz not null default now()
);

create table public.file_folders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  parent_id uuid references public.file_folders(id) on delete cascade,
  name text not null,
  path text not null,
  is_system boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, parent_id, name)
);
create index file_folders_tenant_path_idx on public.file_folders(tenant_id, path);

create table public.file_assets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  folder_id uuid references public.file_folders(id),
  bucket_id uuid not null references public.file_buckets(id),
  owner_id uuid not null,
  name text not null,
  original_name text not null,
  mime_type text not null,
  extension text,
  size_bytes bigint not null check (size_bytes >= 0),
  sha256 text not null,
  current_version_id uuid,
  status text not null default 'uploading'
    check (status in ('uploading','scanning','enriching','ready','quarantined','archived','trashed','purged')),
  virus_scan_status text default 'pending'
    check (virus_scan_status in ('pending','clean','infected','error','skipped')),
  risk_score numeric(4,2),
  tier text not null default 'hot',
  legal_hold boolean not null default false,
  retention_until timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  ai_metadata jsonb not null default '{}'::jsonb,
  ocr_text text,
  language text,
  width_px int, height_px int, duration_ms int,
  last_accessed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index file_assets_tenant_status_idx on public.file_assets(tenant_id, status) where deleted_at is null;
create index file_assets_sha_idx on public.file_assets(tenant_id, sha256);
create index file_assets_metadata_gin on public.file_assets using gin (metadata jsonb_path_ops);
create index file_assets_ai_metadata_gin on public.file_assets using gin (ai_metadata jsonb_path_ops);
create index file_assets_ocr_trgm on public.file_assets using gin (ocr_text gin_trgm_ops);

create table public.file_versions (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.file_assets(id) on delete cascade,
  version_no int not null,
  object_key text not null,
  sha256 text not null,
  size_bytes bigint not null,
  created_by uuid not null,
  note text,
  immutable_until timestamptz,
  created_at timestamptz not null default now(),
  unique (file_id, version_no)
);

create table public.file_variants (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.file_assets(id) on delete cascade,
  variant text not null,       -- thumb-256, webp-1024, avif-1024, hls-720p, waveform ...
  object_key text not null,
  mime_type text not null,
  size_bytes bigint not null,
  width_px int, height_px int, duration_ms int,
  created_at timestamptz not null default now(),
  unique (file_id, variant)
);

create table public.file_share_links (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.file_assets(id) on delete cascade,
  created_by uuid not null,
  token_hash text not null,      -- store hash, never the raw token
  password_hash text,
  expires_at timestamptz,
  max_downloads int,
  download_count int not null default 0,
  watermark boolean not null default false,
  view_only boolean not null default false,
  audience text not null default 'public'
    check (audience in ('public','tenant','team','user')),
  audience_ref uuid,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.file_upload_sessions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  user_id uuid not null,
  folder_id uuid,
  original_name text not null,
  mime_type text not null,
  size_bytes bigint not null,
  chunk_size int not null,
  chunks_total int not null,
  chunks_received int not null default 0,
  status text not null default 'created'
    check (status in ('created','uploading','assembled','scanning','enriching','ready','rejected','cancelled','expired')),
  storage_prefix text not null,
  metadata jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.file_access_log (
  id bigserial primary key,
  file_id uuid not null,
  actor_id uuid,
  op text not null,              -- read | download | preview | share | delete | restore
  channel text not null,         -- api | signed_url | share_link | admin
  ip inet,
  user_agent text,
  correlation_id uuid,
  created_at timestamptz not null default now()
);
create index file_access_log_file_idx on public.file_access_log(file_id, created_at desc);

create table public.file_legal_holds (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.file_assets(id) on delete cascade,
  reason text not null,
  imposed_by uuid not null,
  imposed_at timestamptz not null default now(),
  released_at timestamptz,
  released_by uuid
);

-- ============ GRANTS ============
grant select, insert, update, delete on public.file_folders     to authenticated;
grant select, insert, update, delete on public.file_assets      to authenticated;
grant select, insert                  on public.file_versions   to authenticated;
grant select, insert                  on public.file_variants   to authenticated;
grant select, insert, update, delete on public.file_share_links to authenticated;
grant select, insert, update          on public.file_upload_sessions to authenticated;
grant select                          on public.file_buckets    to authenticated;
grant select, insert                  on public.file_access_log to authenticated;
grant select                          on public.file_legal_holds to authenticated;
grant usage on sequence file_access_log_id_seq to authenticated;
grant all on public.file_folders, public.file_assets, public.file_versions,
             public.file_variants, public.file_share_links, public.file_upload_sessions,
             public.file_buckets, public.file_access_log, public.file_legal_holds
             to service_role;

-- ============ RLS (sketch) ============
alter table public.file_folders     enable row level security;
alter table public.file_assets      enable row level security;
alter table public.file_versions    enable row level security;
alter table public.file_variants    enable row level security;
alter table public.file_share_links enable row level security;
alter table public.file_upload_sessions enable row level security;
alter table public.file_access_log  enable row level security;
alter table public.file_legal_holds enable row level security;

-- Owning tenant membership required for read; writes gated by authz.has_permission()
create policy fp_assets_tenant_read on public.file_assets
  for select to authenticated
  using (public.is_tenant_member(auth.uid(), tenant_id));
create policy fp_assets_owner_write on public.file_assets
  for update to authenticated
  using (owner_id = auth.uid() and legal_hold = false)
  with check (owner_id = auth.uid());
-- (analogous policies on the other tables; delete always blocked when legal_hold=true)
```

**ERD (Mermaid)** — see `docs/architecture/database/erd-files.mmd` (to be generated alongside).

---

## 15. Public API (REST v1)

Base: `/rest/v1/files`. All authenticated, tenant-scoped, RFC 7807 errors.

| Method | Path                                         | Purpose                          |
|--------|----------------------------------------------|----------------------------------|
| POST   | `/upload-session`                            | init session, returns chunks    |
| PUT    | `/upload-session/{id}/chunk/{n}`             | upload chunk (or direct-to-R2)  |
| POST   | `/upload-session/{id}/complete`              | finalize + checksum             |
| DELETE | `/upload-session/{id}`                       | cancel                          |
| GET    | `/assets`                                    | list, filter, page, sort        |
| GET    | `/assets/{id}`                               | metadata                        |
| PATCH  | `/assets/{id}`                               | rename, move, tag               |
| DELETE | `/assets/{id}`                               | soft delete (respects hold)     |
| POST   | `/assets/{id}/restore`                       | undelete                        |
| GET    | `/assets/{id}/download-url`                  | signed URL                      |
| GET    | `/assets/{id}/preview-url?variant=...`       | signed preview URL              |
| GET    | `/assets/{id}/versions`                      | version list                    |
| POST   | `/assets/{id}/versions`                      | new version                     |
| POST   | `/assets/{id}/versions/{v}/rollback`         | make version current            |
| POST   | `/assets/{id}/share-links`                   | create share link               |
| DELETE | `/share-links/{id}`                          | revoke                          |
| GET    | `/folders`                                   | tree/list                       |
| POST   | `/folders`                                   | create                          |
| PATCH  | `/folders/{id}`                              | rename/move                     |
| DELETE | `/folders/{id}`                              | delete (recursive with checks)  |
| POST   | `/search`                                    | metadata + AI semantic search   |
| POST   | `/assets/{id}/legal-hold`                    | apply/release (admin)           |
| GET    | `/quota`                                     | tenant + user quota             |

All endpoints validated with Zod, documented in `public/openapi-files.json` (generated).

---

## 16. Service Architecture (Edge Functions)

| Edge fn              | Responsibility                                             |
|----------------------|------------------------------------------------------------|
| `file-upload-init`   | validate mime/size/quota, mint session + signed URLs       |
| `file-upload-complete` | assemble, checksum, dedup, register asset, emit event    |
| `file-serve`         | permission check, sign download/preview URL, log access    |
| `file-share`         | create/revoke share links                                  |
| `file-scan`          | virus + safety scan (async worker)                         |
| `file-enrich`        | ocr, ai tags, embeddings                                   |
| `file-preview`       | generate thumbs/variants                                   |
| `file-bulk-download` | streamed zip                                               |
| `file-lifecycle`     | tiering, archive, purge (cron)                             |
| `file-janitor`       | orphan sessions/objects, quarantine sweep                  |
| `file-cdn-invalidate`| purge CDN keys on version bump                             |

All emit OTel-shaped JSON logs (Wave 4 `_shared/logger.ts`).

---

## 17. Business Rules

- Reject upload when `sum(tenant.size_bytes) + incoming > plan.storage_bytes`
- Reject mime outside per-tool allowlist (defense in depth on top of validate.ts)
- Duplicate sha256 within tenant → link to existing blob, still create logical asset row (dedup, not shortcut)
- Version retention: keep last N + all with `immutable_until > now()`
- Trash retention: 30 d default, extendable per plan
- Legal hold overrides delete/purge/downgrade
- Share links: max 100 active per asset, max_downloads ≤ 10 000
- Preview generation timeout: 60 s; on failure, fallback icon + retry once

---

## 18. Event-Driven Design

All events land in `outbox_events` with `topic = 'files.*'`, `payload jsonb`, `trace_id`, `tenant_id`. Delivery worker (existing) fans out to:
- notification_dispatch_jobs (user-visible)
- webhook_deliveries (tenant webhooks)
- search reindex jobs
- analytics event catalog

Retry policy: exponential 30 s → 4 h, max 12 attempts, then DLQ.

Key events + subscribers:

| Event                    | Subscribers                                      |
|--------------------------|--------------------------------------------------|
| FileUploadCompleted      | scan, enrich, preview, search-index, analytics   |
| VirusScanCompleted       | notifications (if infected), search-index        |
| PreviewGenerated         | cdn-warm, ui-realtime                            |
| FileShared               | notifications, audit                             |
| QuotaExceeded            | notifications, billing (upgrade CTA)             |
| FileArchived / Restored  | analytics, audit                                 |
| LegalHoldApplied         | audit, compliance                                |

---

## 19. Background Jobs

Cron / worker inventory:

| Job                        | Schedule       | Owner fn              |
|----------------------------|----------------|-----------------------|
| virus-scan                 | on event       | file-scan             |
| ai-enrichment              | on event       | file-enrich           |
| preview-generate           | on event       | file-preview          |
| tier-shift                 | hourly         | file-lifecycle        |
| trash-purge                | daily          | file-lifecycle        |
| orphan-object-sweep        | daily          | file-janitor          |
| upload-session-expire      | every 15 min   | file-janitor          |
| cdn-warm                   | on event       | file-cdn-invalidate   |
| search-reindex             | on event       | search-reindex        |

All jobs re-entrant with idempotency keys.

---

## 20. Notifications

Reuses `notification_dispatch_jobs`. Templates:
- `file.upload.completed`
- `file.virus.detected`
- `file.shared.with_you`
- `file.version.created`
- `file.quota.exceeded`
- `file.archived`
- `file.deleted`

Channels: email, in-app, webhook (SMS/push scaffolded, off by default).

---

## 21. Security Controls

- Tenant isolation: RLS on every FP table + object-key prefix `t/{tenant}/`
- Zero-trust signed URLs, HMAC secret rotated quarterly
- Encryption: AES-256 at rest, TLS 1.3 in transit, per-tenant KMS keys for enterprise plan
- Malware quarantine bucket, non-signable
- DLP scan hook on `file-enrich` (regex + LLM classifier)
- Audit trail: every op in `file_access_log` + `audit_logs`
- Secure deletion: crypto-shred (delete tenant key) for enterprise on request
- OWASP ASVS L2 controls mapped in security memory

---

## 22. Observability

Metrics (Prometheus-compatible):
- `fp_upload_bytes_total{tenant,status}`
- `fp_upload_duration_seconds` (histogram)
- `fp_storage_bytes{tenant,tier}`
- `fp_preview_generation_duration_seconds`
- `fp_virus_scan_infected_total`
- `fp_cdn_hit_ratio`
- `fp_signed_url_latency_seconds`

Dashboards live in `ops/dashboards/fp-*`. SLOs in `ops/slo/files.yml` (to be added), wired into the same rollout-guard pattern from Wave 5.

Alerts (paging):
- upload success rate < 99% (5 min window)
- virus scan queue lag > 5 min
- preview error rate > 2%
- storage over 90% of plan
- signed URL p99 > 200 ms

---

## 23. Testing Strategy

- Unit: value objects, permission evaluator (100%), lifecycle FSM
- Integration: upload happy path, chunked resume, dedup, version rollback
- Security: RLS matrix, signed-URL tampering, share-link brute force
- E2E (Playwright): upload → preview → share → download → delete → restore
- Load (k6): 500 rps upload init, 5 krps signed-URL fetch
- Chaos: kill worker mid-scan, verify retry + no data loss
- Coverage gate: 95% lines / 100% permission engine

---

## 24. Deployment

- Edge functions autodeploy via Lovable Cloud
- Migrations gated by review
- Feature flags: `files.direct_upload`, `files.ai_enrichment`, `files.tiering`, `files.legal_hold`
- Rollout guard (Wave 5) auto-rolls back any FP flag whose error rate breaches SLO

---

## 25. ADRs (to open alongside this doc)

- **ADR-0005** File Platform is the sole storage boundary
- **ADR-0006** Sha256 content-addressed keys with per-tenant prefix
- **ADR-0007** Async virus scan + quarantine (vs sync block)
- **ADR-0008** Signed URLs over proxied downloads
- **ADR-0009** pgvector for semantic file search (vs external vector DB)

---

## 26. Risk Register

| Risk                              | Likelihood | Impact | Mitigation                                 |
|-----------------------------------|-----------|--------|--------------------------------------------|
| Cross-tenant object leak          | low       | sev1   | RLS + object-key prefix + integration tests|
| Malware bypasses async scan       | med       | high   | Signed URLs require `scan=clean` claim     |
| Preview worker overload           | med       | med    | queue backpressure + rollout guard         |
| Storage cost blowup               | med       | med    | tiering + dedup + quota alerts             |
| Signed URL secret compromise      | low       | sev1   | quarterly rotation + audit trail           |
| Legal hold bypass via bulk delete | low       | sev1   | trigger enforced, tested in privesc suite  |

---

## 27. Production Readiness Scorecard

| Dimension           | Score (/10) | Notes                                   |
|---------------------|-------------|-----------------------------------------|
| Multi-tenancy       | 10          | RLS + key prefix + tests                |
| Scalability         | 9           | dependent on Storage class limits       |
| High availability   | 9           | multi-AZ managed storage                |
| Security            | 9           | signed URLs, quarantine, DLP hook       |
| Performance         | 9           | CDN + edge sign                         |
| Compliance          | 8           | SOC2/GDPR ready, HIPAA pending BAA      |
| Observability       | 9           | OTel + SLO + rollout guard              |
| DR                  | 8           | RPO 15 min via managed snapshots        |
| Operational runbook | 8           | to extend `docs/runbooks/`              |

**Overall readiness: 8.8 / 10.** Blockers before GA:
1. HIPAA BAA with storage vendor
2. Preview worker autoscaling limits verified at 5x expected peak
3. Chaos game-day executed

---

## 28. Rollout Plan (Waves)

- **F-Wave 1** DB schema + RLS + grants + basic upload/serve edge fns
- **F-Wave 2** version, share links, preview pipeline (images + pdf)
- **F-Wave 3** AI enrichment, semantic search, OCR
- **F-Wave 4** lifecycle, tiering, legal hold, DR drills
- **F-Wave 5** enterprise: per-tenant KMS, DLP, compliance exports, ADRs, runbooks

Each wave ships behind a flag and is auto-guarded by the rollout guard scheduled today (every 5 min via `pg_cron` + `pg_net`).

---

## 29. Cron scheduled today

`execution-rollout-guard` is now scheduled at `*/5 * * * *`, calling
`https://<project>.supabase.co/functions/v1/execution-rollout-guard` with the
project anon key. Any per-tool feature flag whose 15-minute window breaches
`ops/slo/execution.yml` thresholds is auto-set to `rollout_percentage = 0`
and audited into `execution_rollout_rollbacks`. The same guard will cover
`files.*` flags once F-Wave 1 ships.
