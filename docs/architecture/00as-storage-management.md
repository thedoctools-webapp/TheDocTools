# Storage Management Architecture

Owner: Principal Cloud Storage Architecture
Audience: Senior backend, infra, SRE, security engineers
Horizon: 2026 to 2030
Stack of record: Lovable Cloud (Supabase Storage on S3-compatible backend), PostgreSQL 15, Deno Edge Functions, React 18 + TS clients. Future providers: AWS S3, Cloudflare R2, GCS, Azure Blob, MinIO.

This document defines the Storage Management module: the substrate that every other module (Media Library, CMS, Files, AI, Marketplace, Backups) writes to and reads from. It is deliberately one layer below the Media Library (`00ar-media-library.md`) and one layer above raw provider SDKs. Media Library owns "what the asset means"; Storage Management owns "where the bytes live and how they move".

---

## 1. Storage Management Overview

### 1.1 Purpose
Provide a single, provider-neutral abstraction over object storage so every module can `put`, `get`, `sign`, `move`, `copy`, `list`, `delete`, `version`, and `lifecycle` bytes without knowing which backend serves the request. It is the platform's storage kernel.

### 1.2 Business goals
- Zero vendor lock-in. Migrate providers without touching product code.
- Predictable unit economics ($/GB/month, $/GB egress, $/1k ops) with FinOps guardrails.
- Enterprise-grade durability (>= 11 nines), availability (>= 99.95%), and compliance (SOC 2, ISO 27001, GDPR, HIPAA-ready).
- Support white-label and multi-region residency (EU/US/APAC) by 2027.

### 1.3 Technical goals
- Provider-neutral `StorageDriver` contract, one adapter per backend.
- Deterministic key scheme: `{tenant}/{module}/{scope}/{yyyy}/{mm}/{ulid}[.ext]`.
- Exactly-once upload semantics via idempotency keys + checksums.
- Async lifecycle engine (tiering, expiration, replication) driven by rules, not cron scripts.
- p95 signed-URL mint < 30 ms; p95 upload complete < 400 ms for 5 MB.

### 1.4 Responsibilities
Owns: provider registry, bucket registry, object index, versioning, lifecycle, replication orchestration, signed-URL minting, storage quotas, storage-level audit, cost telemetry.
Does not own: business metadata, AI enrichment, content transforms (Media Library), auth (`GoTrue`), RBAC evaluation (`has_permission`), CDN config (infra), invoice math (Billing).

### 1.5 Module boundaries
Storage exposes a typed service API (`StorageService`) and a REST/RPC surface. Upstream modules never import provider SDKs directly. A hard architectural rule: `import { S3Client } from "@aws-sdk/*"` is forbidden outside `modules/storage/providers/*`.

### 1.6 Integration strategy
- Sync path: `StorageService.putObject / getSignedUrl` called from edge functions.
- Async path: `storage.*` domain events on Postgres LISTEN/NOTIFY (Phase 1) then Redis Streams (Phase 3), consumed by lifecycle, replication, audit, and analytics workers.

---

## 2. Storage Domain Model

| Entity | Responsibility |
|---|---|
| `StorageProvider` | Registered backend (supabase, s3, r2, gcs, azure, minio, local) with credentials ref and capability flags (versioning, lifecycle, object-lock, multipart, presign_put). |
| `StorageRegion` | Provider-scoped geographic region (`us-east-1`, `eu-central-1`) with residency tags used by placement policy. |
| `StorageBucket` | Logical bucket bound to (`provider_id`, `region_id`, physical_name). Owns visibility (private/public), class default, encryption mode, quota. |
| `StorageObject` | Canonical row per logical object. Points at `current_version_id`. Immutable key. |
| `StorageVersion` | Immutable physical record: `etag`, `size_bytes`, `checksum_sha256`, `storage_class`, `provider_path`, `created_by`. |
| `StoragePath` | Value object composed from tenant + module + scope + ULID. Never user-supplied. |
| `StorageClass` | Enum: `standard`, `infrequent`, `archive`, `deep_archive`, `glacier_instant`, `cold`. Provider-mapped. |
| `StoragePolicy` | Bucket-level policy set: retention, encryption, replication, versioning, public-read allow-list. |
| `StorageMetadata` | Small system-owned KV attached to object (content-type, cache-control, content-disposition, checksum). Domain metadata lives in Media Library. |
| `StorageReplica` | One row per (`version_id`, `target_provider`, `target_region`, status). Drives replication engine. |
| `StorageLifecycleRule` | Declarative rule: match (`bucket`, `prefix`, `tag`, `age_days`) -> action (`transition_class`, `expire`, `archive`, `soft_delete`, `permanent_delete`). |
| `StorageUsage` | Aggregate per (`tenant_id`, `bucket_id`, `day`): bytes stored, bytes egress, request counts, class-split. |
| `StorageStatistics` | Rolled-up dashboards fed from `StorageUsage`; also drives quota enforcement. |
| `StorageAccessGrant` | Short-lived signed grant record (mint audit + revocation). |

Aggregate roots: `StorageObject` (with versions), `StorageBucket` (with policies + lifecycle rules), `StorageProvider` (with regions).

---

## 3. Supported Storage Providers

Every backend implements `StorageDriver`:

```
interface StorageDriver {
  capabilities: DriverCapabilities;
  putObject(input): Promise<PutResult>;         // small objects
  initMultipart / uploadPart / completeMultipart / abortMultipart;
  headObject / getObjectStream / deleteObject / copyObject;
  presignGet(key, ttl, opts): Promise<string>;
  presignPut(key, ttl, opts): Promise<string>;
  listObjects(prefix, cursor);
  setLifecycle(bucket, rules);
  setObjectLock(key, mode, retainUntil);        // optional (capability-gated)
}
```

Registered adapters: `SupabaseStorageDriver`, `S3Driver`, `R2Driver` (S3-compatible with quirks), `GcsDriver`, `AzureBlobDriver`, `MinioDriver` (S3-compatible, self-host), `LocalFsDriver` (dev only), `NullDriver` (tests).

Adding a new provider:
1. Implement `StorageDriver` in `providers/<name>/`.
2. Declare `DriverCapabilities` (versioning, lifecycle, presign_put, object_lock, replication_native).
3. Register in `ProviderRegistry` with credential schema.
4. Add capability-gated tests to the shared conformance suite (`tests/providers/conformance.spec.ts`).

No business code changes. Placement, key scheme, signing, lifecycle, and events are provider-agnostic; capability gaps are emulated at the service layer (e.g. version emulation via key suffixing when the provider lacks native versioning).

---

## 4. Object Storage Architecture

- **Buckets** are the unit of policy (visibility, encryption, quota, lifecycle default).
- **Virtual folders** are pure key prefixes. There is no `mkdir`. Prefix enumeration is paginated and cached.
- **Objects** are addressed by immutable keys: `t/{tenant}/m/{module}/s/{scope}/{yyyy}/{mm}/{ulid}[.ext]`. Extension is derived from validated MIME.
- **Metadata**: system-owned only. Custom domain metadata lives in Media Library rows joined by `storage_object_id`.
- **Versioning**: native where available, emulated by `{ulid}/v/{n}` suffix otherwise. `StorageObject.current_version_id` always points at the served version.
- **Object Lock**: WORM mode via `governance` or `compliance` retention; used for immutable/legal-hold buckets. Backed by S3 Object Lock, GCS Bucket Lock, Azure Immutable Blobs.
- **Tags and labels**: `StorageObject.tags jsonb` (searchable via GIN) and `labels text[]` for policy matching (lifecycle rules, replication rules).
- **Storage classes**: canonical enum with provider-specific mapping table (`storage_class_mapping`) so lifecycle rules stay portable.

---

## 5. Storage Lifecycle

State machine per object: `uploading -> validating -> stored -> replicated -> archived -> soft_deleted -> purged`. Additional side transitions: `restoring`, `locked`, `quarantined`.

Flow:
1. **Upload**: client requests presigned PUT via `POST /storage/objects/presign`. Server validates quota, MIME allow-list, key derivation.
2. **Validation**: client `POST /storage/objects/complete` with `etag` + `sha256`. Server `HEAD`s object, verifies size and hash, moves row from `uploading` to `stored`.
3. **Storage allocation**: placement policy chooses (`provider`, `region`, `bucket`) using residency tags, cost tier, and module hints.
4. **Replication**: `StorageReplica` rows created per replication rule; workers copy async, update status, emit `storage.replication.completed`.
5. **Access**: signed URL minted through provider adapter; every mint audited.
6. **Metadata update**: only via `StorageService`; system metadata mutations bump `version` when they affect served bytes.
7. **Archive**: lifecycle rule transitions `storage_class` to `archive`/`deep_archive`; provider-native where possible.
8. **Restore**: async `restore` job re-hydrates object from cold class; state `restoring` until callback.
9. **Soft delete**: sets `soft_deleted_at`; object hidden from list APIs; recoverable within TTL (default 30 days).
10. **Permanent delete**: hard-delete worker removes bytes across all replicas, writes tombstone to `audit_logs`.

Every transition emits a domain event; no state changes bypass the state machine.

---

## 6. Bucket Management

Canonical bucket taxonomy (physical names namespaced by env):

| Logical bucket | Visibility | Purpose | Class default | Lifecycle default |
|---|---|---|---|---|
| `public-assets` | public read | logos, blog images, marketing | standard | none |
| `private-user` | private | user uploads (project files) | standard | archive @ 180d |
| `module-<name>` | private | per-module scratch (ai-outputs, exports) | infrequent | expire @ 24h/7d |
| `org-<tenant>` | private | enterprise tenant bytes | standard | per contract |
| `env-<env>` | private | dev/stage isolation | standard | expire @ 14d |
| `archive` | private, object-lock | legal hold, compliance | archive | retain 7y |
| `temp-upload` | private | multipart staging | standard | expire @ 24h |
| `backup` | private, object-lock | DB + config backups | deep_archive | retain 90d hot / 7y cold |

Buckets are declared in code (`buckets/registry.ts`), materialized via migration, and reconciled at boot. Ad-hoc bucket creation is forbidden.

---

## 7. Storage Policies

Policies are declarative rows evaluated by the lifecycle and access engines.

- **Retention**: `retain_for_days`, `legal_hold` boolean, `mode` = `governance | compliance`.
- **Expiration**: `expire_after_days` since `created_at | last_accessed_at`.
- **Lifecycle**: ordered rule list; first-match wins per (bucket, prefix).
- **Storage class**: default + transition rules (e.g. `standard -> infrequent @ 30d -> archive @ 180d`).
- **Compression**: allow-list of content types eligible for gzip/br at edge; no server-side rewrite of stored bytes (immutability).
- **Replication**: `{ source, targets[], sync: async|near_sync, on_conflict: keep_newer|keep_source }`.
- **Versioning**: `enabled`, `max_versions`, `retention_per_version_days`.
- **Encryption**: `mode` = `provider_managed | kms_customer | customer_supplied`, `key_ref` for KMS.

Policies are versioned; changes create a new `StoragePolicyVersion` and are activated atomically. This preserves auditability required for SOC 2.

---

## 8. File Access Management

- **Signed URLs**: default. Short TTL (60-900 s). Mint recorded in `storage_access_grants` with `actor_id`, `object_id`, `op`, `ttl`, `ip_hash`.
- **Public URLs**: only for objects in `public-*` buckets; served via CDN with long cache.
- **Private access**: gated by `has_permission(user, 'storage.read', object)` before mint.
- **Temporary access**: `StorageAccessGrant` with `expires_at` and optional `max_uses` (enforced via bearer token proxy for providers that lack use-count).
- **Download tokens**: opaque tokens for share links; resolved server-side to signed URL just-in-time.
- **Streaming**: Range requests supported for video/audio; multipart download coordinated by CDN.
- **Permission validation**: three-gate model (API guard, DB RLS on `storage_objects`, provider bucket policy).
- **Access logging**: every mint + every hit (via CDN log ingestion) written to `storage_access_logs`.

---

## 9. Relationships

| Module | Relationship |
|---|---|
| Media Library | Owns domain metadata; references `storage_object_id`. Storage is opaque to it. |
| Users | `storage_objects.created_by`, per-user quotas via `plan_features`. |
| Teams | Bucket scope `t/{tenant}/team/{team_id}/...`; RLS on team membership. |
| Organizations | Tenant residency drives placement; per-tenant quotas and lifecycle. |
| Modules | Each module owns its `module-<name>` bucket; keys namespaced by scope. |
| Analytics | Consumes `storage.usage.rolled_up`; drives dashboards + billing. |
| Administration | Bucket/provider CRUD, lifecycle rule editor, quota overrides. |
| API Platform | Public REST + signed-URL endpoints, rate-limited per API key. |
| AI Platform (future) | Reads model artifacts + writes AI outputs to `module-ai`. |
| Marketplace (future) | Assets in `public-marketplace`, receipts in `private-marketplace`. |

---

## 10. REST API Architecture

Namespace `/storage/v1`. All auth-gated except public reads.

| Endpoint | Method | Purpose |
|---|---|---|
| `/objects/presign` | POST | Mint presigned PUT; validates quota + MIME |
| `/objects/complete` | POST | Finalize upload (etag, checksum) |
| `/objects/:id` | GET | Object metadata |
| `/objects/:id/signed-url` | POST | Mint presigned GET |
| `/objects/:id/copy` | POST | Server-side copy |
| `/objects/:id/move` | POST | Rename (copy + delete + audit) |
| `/objects/:id/versions` | GET | List versions |
| `/objects/:id` | DELETE | Soft delete |
| `/objects/:id/restore` | POST | Restore soft-deleted or cold class |
| `/buckets` | GET/POST | List/create (admin) |
| `/buckets/:id/policy` | GET/PUT | Policy read/write (admin) |
| `/buckets/:id/lifecycle` | GET/PUT | Lifecycle rules (admin) |
| `/stats/usage` | GET | Usage rollups (tenant/bucket/day) |
| `/health` | GET | Provider + bucket health matrix |

All mutation endpoints accept `Idempotency-Key`. All list endpoints paginate by cursor. All responses include `x-storage-request-id` for trace correlation.

---

## 11. Database Design

Postgres is the system of record for object index and policy. Bytes live in providers.

```
storage_providers(id, kind, display_name, credentials_secret_ref, capabilities jsonb, status, created_at)
storage_regions(id, provider_id, code, residency_tag, is_default)
storage_buckets(id, provider_id, region_id, logical_name UNIQUE, physical_name, visibility, default_class, encryption_mode, quota_bytes, created_at)
storage_bucket_policies(id, bucket_id, version, policy jsonb, activated_at, activated_by)
storage_lifecycle_rules(id, bucket_id, priority, match jsonb, action jsonb, enabled, created_at)
storage_objects(id, tenant_id, bucket_id, key TEXT UNIQUE, current_version_id, content_type, size_bytes, checksum_sha256, tags jsonb, labels text[], state, soft_deleted_at, created_by, created_at, updated_at)
storage_versions(id, object_id, version_no, provider_path, etag, size_bytes, checksum_sha256, storage_class, created_by, created_at)
storage_replicas(id, version_id, provider_id, region_id, provider_path, status, last_error, updated_at)
storage_access_grants(id, object_id, actor_id, op, ttl_seconds, ip_hash, ua_hash, created_at)
storage_usage_daily(tenant_id, bucket_id, day, bytes_stored, bytes_egress, put_count, get_count, list_count, class_split jsonb, PRIMARY KEY (tenant_id, bucket_id, day))
storage_events(id, name, payload jsonb, occurred_at, processed_at)
storage_audit_logs -> reuse `audit_logs` with `entity_type='storage_object'`.
```

Indexes: `storage_objects(tenant_id, bucket_id, created_at desc)`, `storage_objects USING GIN (tags)`, `storage_versions(object_id, version_no desc)`, `storage_replicas(status) WHERE status in ('pending','failed')`, `storage_usage_daily(tenant_id, day desc)`.

RLS on every `storage_*` table: `USING (tenant_id = current_setting('app.tenant_id')::uuid)` for tenant-scoped tables; admin-only for provider/bucket/policy tables. GRANT + ENABLE RLS + POLICY in the same migration (project rule).

---

## 12. Folder Structure

```
modules/
  storage/
    controllers/       # REST handlers; thin, parse + delegate
    services/          # StorageService, PlacementService, LifecycleService, ReplicationService, AccessService
    repositories/      # Postgres access; no SQL outside this dir
    entities/          # Domain types + invariants
    dto/               # Request/response schemas
    validators/        # Zod schemas for keys, MIME, sizes, policies
    middleware/        # Idempotency, quota guard, permission guard
    providers/         # One folder per driver: supabase/, s3/, r2/, gcs/, azure/, minio/, local/, null/
    buckets/           # Bucket registry, physical-name mapper, reconciler
    lifecycle/         # Rule engine, transition workers, restore workers
    security/          # Signing, encryption helpers, KMS clients
    events/            # Emitters, subscribers, event schemas
    jobs/              # Cron/queue entrypoints (replication, hard-delete, usage rollup)
    routes/            # Route wiring
    config/            # Env, capability matrix, class mapping
    tests/             # Unit + conformance
shared/                # Cross-module utils (logger, tracing, errors)
```

Rule: `providers/` is the only place that imports vendor SDKs. `controllers/` never touches SQL. `services/` never touches HTTP.

---

## 13. Validation Rules

- **Bucket logical name**: `^[a-z][a-z0-9-]{2,40}$`, unique, immutable.
- **Object key**: server-derived only. Reject client-supplied keys. Max 1024 chars.
- **Path**: must start with `t/{tenant}/`. Reject `..`, `\\`, control chars, leading/trailing slashes.
- **Metadata**: keys `[a-z][a-z0-9-]{0,63}`, values <= 2 KB, total <= 8 KB.
- **Policies**: schema-validated via Zod; retention_days > 0; lifecycle rules ordered and non-conflicting (linter step).
- **Provider config**: required capabilities present, credentials reference exists in secrets store, region in provider allow-list.
- **Lifecycle rules**: `action` requires supported capability on target bucket's provider (fail-closed at write time).
- **Object size**: default 5 GB single PUT; > 5 MB routes through multipart; hard cap per plan (`plan_features.storage.max_object_bytes`).

---

## 14. Security

- **Encryption at rest**: provider-managed AES-256 default; customer-managed KMS per enterprise tenant (`encryption_mode='kms_customer'`).
- **Encryption in transit**: TLS 1.2+ enforced; internal calls to providers pinned.
- **Signed URLs**: short TTL, HMAC-signed, scoped to `GET` or `PUT` only, IP-bindable for enterprise.
- **Bucket policies**: private-by-default; public buckets require explicit allow-list of paths and workspace-policy approval.
- **Permission validation**: three-gate (API guard -> DB RLS -> bucket policy). Any single gate failing denies.
- **Malware protection**: async scan pipeline (ClamAV via connector). Objects `quarantined` until `clean`. Downloads blocked while `pending`/`infected`.
- **RBAC integration**: `storage.read`, `storage.write`, `storage.delete`, `storage.admin` permission slugs, resolved via `has_permission()`.
- **Audit logging**: every mutation + mint written via `log_audit()`; hash-chain optional for compliance tenants.
- **OWASP**: SSRF-safe URL fetchers, magic-byte MIME sniffing (never trust extension), content-disposition forced to `attachment` on private downloads, CSP `object-src 'none'`.

---

## 15. Performance

- **CDN**: public buckets fronted by CDN; long-cache immutable keys; instant purge on `move`/`delete`.
- **Storage caching**: Redis cache of `storage_objects` head metadata (5 min TTL, invalidated on write).
- **Multipart upload**: mandatory > 5 MB; server issues per-part presigned PUTs; concurrency 4-8.
- **Chunk upload**: TUS-compatible resumable path for browsers on flaky networks.
- **Parallel upload**: client SDK batches with backpressure; per-tenant concurrency cap enforced server-side.
- **Lazy loading**: list APIs cursor-paginate; no `COUNT(*)` on hot paths.
- **DB indexing**: as declared in section 11; partial indexes for `pending` replicas and `soft_deleted` sweeps.
- **Query optimization**: monthly partitioning of `storage_events` and `storage_usage_daily`; hot rollups materialized.
- **Placement**: keep bytes near consumers (residency-aware) to minimize egress.

Targets: presign p95 < 30 ms; complete p95 < 400 ms @ 5 MB; head p95 < 20 ms cached; list p95 < 150 ms @ 1k keys.

---

## 16. Monitoring

Metrics (Prometheus-style names, exported via OpenTelemetry):
- `storage_bytes_stored{tenant,bucket,class}` (gauge)
- `storage_bytes_egress_total{tenant,bucket}` (counter)
- `storage_ops_total{op,provider,status}` (counter)
- `storage_op_latency_ms{op,provider}` (histogram)
- `storage_replication_lag_seconds{source,target}` (gauge)
- `storage_lifecycle_transitions_total{action}` (counter)
- `storage_signed_url_mint_total{op,result}` (counter)
- `storage_provider_up{provider,region}` (gauge)
- `storage_cost_usd{provider,line_item}` (gauge, from cost exporter)

Alerts: provider error rate > 1% for 5 min; replication lag > 15 min; upload success < 99% for 5 min; egress cost anomaly (3-sigma); quota > 90% per tenant.

Health endpoint returns per-provider, per-region matrix: reachability, latency, error rate, last replication timestamp.

---

## 17. Logging and Auditing

- **Storage logs**: structured JSON per op with `request_id`, `tenant_id`, `bucket`, `key`, `provider`, `latency_ms`, `bytes`.
- **Bucket logs**: policy change, lifecycle change, quota change -> `audit_logs`.
- **Upload logs**: `presign_issued`, `upload_completed`, `checksum_mismatch`.
- **Download logs**: signed URL mint + CDN hit ingestion joined by grant id.
- **Access logs**: `storage_access_grants` is the mint index; CDN/proxy hit log is the delivery index.
- **Security logs**: quarantine, permission denials, SSRF blocks, oversize rejections.
- **Audit logs**: all mutations via `log_audit()`; immutable, partitioned monthly (see module 11).
- **Compliance logs**: retained per contract; exported to `audit-exports` bucket with SSE-KMS; retention 7 years default.

Redaction: never log signed-URL query strings; never log full object bodies; PII hashed.

---

## 18. Event-Driven Architecture

Canonical events (schema-versioned, JSON envelope):
- `storage.object.uploaded`
- `storage.object.updated`
- `storage.object.deleted`
- `storage.object.restored`
- `storage.object.quarantined`
- `storage.bucket.created`
- `storage.bucket.updated`
- `storage.bucket.policy_changed`
- `storage.signed_url.generated`
- `storage.quota.threshold_reached`
- `storage.lifecycle.executed`
- `storage.replication.started`
- `storage.replication.completed`
- `storage.replication.failed`
- `storage.provider.changed`

Consumers:
- Media Library: promote object to asset, extract metadata, generate variants.
- Analytics: usage rollups, cost dashboards.
- Notifications: quota threshold, replication failure alerts.
- Audit: immutable log write.
- Billing: usage export for metered plans.
- AI Platform (future): auto-tagging, embeddings, moderation.

Delivery: at-least-once with idempotent consumers keyed by `event.id`. Transport: Postgres LISTEN/NOTIFY (Phase 1), Redis Streams (Phase 3), managed queue (Phase 5).

---

## 19. Integration Strategy

- **Media Library**: consumes `storage.object.uploaded`; owns MediaAsset/MediaVersion; storage remains opaque.
- **Users**: `created_by` on every object; per-user quota rows in `plan_features`.
- **Teams**: team-scoped key namespace and RLS via `is_team_member()`.
- **Organizations**: tenant residency dictates placement; per-org buckets for enterprise isolation.
- **Administration**: bucket/provider/policy/lifecycle admin UI; break-glass restore.
- **Analytics**: `storage_usage_daily` powers dashboards; joined with billing.
- **API Platform**: exposes `/storage/v1` under scoped API keys with per-key rate limits and egress caps.
- **Notifications**: quota, replication, quarantine events -> user/admin notifications.
- **Future AI**: embeddings and moderation triggered on `storage.object.uploaded` for eligible MIME types.
- **Future Marketplace**: seller assets in dedicated buckets; DMCA-triggered `quarantine`.

---

## 20. Testing Strategy

- **Unit**: pure logic (key derivation, placement, policy evaluation, class mapping).
- **Integration**: against MinIO in Docker for S3-compat providers; Supabase Storage in a scratch project for supabase driver.
- **Provider conformance**: shared `tests/providers/conformance.spec.ts` runs the same suite against every driver; capability-gated skips.
- **Upload tests**: single, multipart, resume, checksum mismatch, oversize, MIME sniff.
- **Replication tests**: happy path, target outage, conflict resolution, catch-up.
- **Performance tests**: k6 scenarios for presign, complete, download; 100 rps sustained per pod.
- **Security tests**: SSRF, path traversal, permission escalation, quarantined-download denial, signed-URL replay after TTL.
- **Regression**: golden fixtures for lifecycle transitions and policy activation; snapshot audit logs.

CI budget: unit < 60 s, integration < 5 min, conformance nightly.

---

## 21. Scalability

- **Billions of objects**: Postgres object index partitioned by `tenant_id` hash (16 shards) at Phase 5; earlier by range on `created_at`.
- **Petabyte scale**: bytes never leave providers; DB stores only index rows.
- **Enterprise customers**: per-tenant buckets + dedicated regions + optional dedicated provider account (BYOB).
- **Multi-tenant**: RLS everywhere; `tenant_id` non-null on every storage row.
- **Global distribution**: placement policy picks region by residency tag + client geo; CDN handles read fanout.
- **Horizontal scaling**: services stateless; workers scaled by queue depth; DB scaled via read replicas and partitioning.
- **Multi-cloud**: driver abstraction + replication engine; migration tool copies + cutover with dual-read window.
- **Microservices migration**: modules/storage already boundary-clean; extractable as a service without contract change.

---

## 22. Common Anti-Patterns

| Anti-pattern | Why bad | Mitigation |
|---|---|---|
| Vendor lock-in | Blocks negotiation, cost control | Enforce `StorageDriver` boundary; no vendor SDK outside `providers/` |
| No provider abstraction | Rewrites on migration | Capability matrix + emulation layer |
| Poor bucket design (one giant bucket) | Blast radius, cost opacity | Canonical bucket taxonomy per section 6 |
| Weak security (public-by-default) | Data leaks | Private default; explicit public allow-list; three-gate access |
| Hardcoded paths | Breaks portability + tenancy | Server-derived keys via `StoragePath` value object |
| No lifecycle policies | Runaway cost | Declarative rules + linter + FinOps alerts |
| Improper metadata (mixing domain into storage) | Coupling, migration pain | System-only metadata in Storage; domain metadata in Media Library |
| Weak audit trail | Compliance failure | Trigger-based `log_audit` + hash-chain for enterprise |
| Client-chosen keys | Enumeration, tenancy escape | Reject client keys; ULIDs only |
| Sync replication in request path | Latency + coupling | Async replicas with SLO alerts |

---

## 23. Enterprise Best Practices

- **Cloud storage**: private default, KMS for enterprise, immutable buckets for compliance, region pinning for residency.
- **Object storage**: content-addressable keys (checksum-based dedupe optional), immutable versions, strict MIME allow-lists.
- **Security**: three-gate, short-lived signed URLs, quarantine-until-clean, per-tenant KMS keys.
- **Performance**: CDN for public, multipart for large, Redis cache for head, presign for direct-to-provider PUT.
- **Scalability**: partitioning, per-tenant quotas, per-provider circuit breakers.
- **Maintainability**: driver conformance suite, declarative policies, migrations own everything.
- **Developer experience**: single `StorageService` API, typed clients, local `LocalFsDriver` + MinIO for dev.
- **Operational excellence**: golden signals per provider, runbooks, chaos tests against provider outage.
- **Cost optimization**: intelligent tiering rules, egress budgets, per-tenant cost dashboards, storage-class linter, orphan reaper.

---

## 24. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-3)
- Objectives: `StorageDriver` contract, `SupabaseStorageDriver`, `LocalFsDriver`, `NullDriver`; canonical buckets; object index tables with RLS + GRANT; presign/complete/get/delete APIs.
- Deliverables: `modules/storage/{providers,services,controllers,repositories,entities,validators}`; migrations for `storage_providers/regions/buckets/objects/versions/access_grants`; conformance suite skeleton.
- Dependencies: Supabase Storage, Postgres, auth.
- Priority: P0. Complexity: M.
- Validation: upload/download/delete round-trip; RLS blocks cross-tenant; conformance passes for supabase + local.

### Phase 2 - Access, Versioning, Audit (Weeks 4-5)
- Objectives: signed URLs with mint audit; version table + emulation; audit integration; quota guard.
- Deliverables: `AccessService`, `security/`, quota middleware, `storage_access_grants`, audit triggers.
- Priority: P0. Complexity: M.
- Validation: mint audited; TTL enforced; quota rejects overflow with `429`.

### Phase 3 - Lifecycle and Events (Weeks 6-8)
- Objectives: declarative lifecycle rules; transition workers; soft/hard delete; event bus (LISTEN/NOTIFY -> Redis Streams).
- Deliverables: `lifecycle/`, `jobs/`, `events/`, `storage_lifecycle_rules`, `storage_events`.
- Priority: P1. Complexity: M.
- Validation: expiration and class transitions verified against MinIO; soft-delete reversible; events at-least-once.

### Phase 4 - Multi-Provider (Weeks 9-11)
- Objectives: `S3Driver`, `R2Driver`, `MinioDriver`; capability matrix; per-provider circuit breakers.
- Deliverables: adapters + conformance runs; provider health endpoint.
- Priority: P1. Complexity: L.
- Validation: conformance green on all three; failover-to-supabase drill.

### Phase 5 - Replication and Multi-Region (Weeks 12-15)
- Objectives: `StorageReplica` engine; async replication; residency-aware placement; partitioned object index.
- Deliverables: `ReplicationService`, `PlacementService`, replica dashboards.
- Priority: P1. Complexity: L.
- Validation: kill target region, verify catch-up; residency tag enforced.

### Phase 6 - Enterprise (Weeks 16-19)
- Objectives: KMS customer keys; object-lock buckets; BYOB (bring-your-own-bucket) per tenant; SSO-gated admin.
- Deliverables: `security/kms/`, object-lock policies, tenant-provider binding.
- Priority: P2. Complexity: L.
- Validation: WORM enforced; KMS rotation drill; tenant bytes never leave tenant provider.

### Phase 7 - GCS and Azure (Weeks 20-22)
- Objectives: `GcsDriver`, `AzureBlobDriver`.
- Deliverables: adapters, conformance, docs.
- Priority: P2. Complexity: M.
- Validation: conformance green; region matrix updated.

### Phase 8 - FinOps and Observability (Weeks 23-25)
- Objectives: cost exporters per provider; usage rollups; tenant cost dashboards; anomaly alerts.
- Deliverables: `jobs/cost-import`, `storage_usage_daily` rollups, dashboards.
- Priority: P2. Complexity: M.
- Validation: cost within 2% of provider invoices.

### Phase 9 - Intelligence and Edge (Weeks 26+)
- Objectives: AI-based tiering suggestions; edge storage (R2 + Workers); immutable compliance buckets with hash-chain; migration tool.
- Deliverables: tiering advisor, edge writer, migration CLI.
- Priority: P3. Complexity: L.
- Validation: shadow-run tiering advisor for 30 days; migration between S3 and R2 without downtime.

---

## 25. Future Readiness

- **Multi-cloud storage**: driver abstraction + replication engine already present; add drivers, not code paths.
- **Automatic provider failover**: circuit breaker + read-through fallback (`primary -> secondary_replica`); write failover requires eventual reconcile job.
- **Intelligent tiering**: advisor analyzes access patterns from `storage_access_logs` + `storage_usage_daily`, proposes class changes, one-click apply.
- **AI-based optimization**: predict cold vs hot per object; feed lifecycle engine; auto-quarantine anomalous access.
- **Global replication**: N-way replication with per-region residency filters; conflict policy configurable.
- **Edge storage**: R2 + Workers for write-close-to-user; async settle to primary.
- **Immutable storage**: object-lock + hash-chain manifests exported to WORM bucket for SOC 2 / SEC 17a-4.
- **Compliance storage**: retention modes (`governance`/`compliance`), legal hold API, discovery export.
- **Enterprise data governance**: DLP hooks on upload, classification tags driving lifecycle, sovereign-region enforcement, customer-managed keys with rotation.
- **Future providers**: Backblaze B2, Wasabi, iDrive e2, on-prem Ceph -> add adapter, register, done.

The module is designed so that a change in provider mix, residency regime, or compliance posture is a configuration and adapter change, never a rewrite. That is the point.
