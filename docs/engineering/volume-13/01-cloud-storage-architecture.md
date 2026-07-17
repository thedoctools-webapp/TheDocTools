# Enterprise Cloud Storage Architecture

Status: Draft v1.0 | Owner: Platform / Storage | Last updated: 2026-07-17

This document defines the **unified storage foundation** for TheDocTools. Every
file, object, backup, AI artifact, generated document, and binary asset in the
platform is stored, secured, replicated, and served through the abstraction
layer described here. No application module talks to a cloud storage provider
directly.

Prompt origin: `PHASE 4 • MASTER PROMPT 11`. The prompt names NestJS + Prisma +
BullMQ as the reference stack. TheDocTools runs on **Supabase (Postgres +
Storage + Edge Functions) on Lovable Cloud**, so this document maps every
concept in the prompt onto the actual stack and calls out the deltas
explicitly. The abstraction layer itself is stack-neutral: the same
`StorageProvider` interface is implemented by the Supabase adapter today and
by future S3 / R2 / MinIO adapters without touching business logic.

---

## 1. Executive Summary

TheDocTools needs one storage substrate that can:

- Hold **billions of objects** across the File Platform, execution artifacts,
  AI outputs, CMS media, backups, and archives.
- Enforce **tenant isolation, encryption, retention, and legal holds** by
  policy, not by ad-hoc code in each feature.
- Be **cloud-agnostic**: today Supabase Storage (S3-compatible under the
  hood), tomorrow Cloudflare R2 for zero-egress delivery, MinIO for
  self-hosted / dev, and AWS S3 for enterprise / compliance tenants.
- Support **multi-region, cross-cloud replication** and disaster recovery
  with published RPO / RTO targets.
- Optimize cost through **intelligent tiering, deduplication, and lifecycle
  automation** at petabyte scale.

The design is a **hexagonal storage core** (`packages/storage-core` in code,
`public.storage_*` tables in Postgres, `storage-*` edge functions at the edge)
with pluggable **provider adapters**. Business modules depend only on the
core; adapters are swapped by configuration.

---

## 2. Business & Functional Requirements

### 2.1 Business

- Store 100% of platform binary state in one governed system.
- Enable per-tenant residency (EU / US / APAC) without code forks.
- Support white-label deployments where the tenant supplies their own S3 /
  R2 / MinIO credentials — bring-your-own-bucket (BYOB).
- Meet SOC 2, GDPR, HIPAA-ready, ISO 27001 controls for storage.
- Keep unit cost per GB-month within 20% of raw provider list price after
  overhead.

### 2.2 Functional

- Upload (direct-to-provider signed URL, multipart, resumable).
- Download (signed URL, streaming, range requests, CDN-fronted).
- Versioning, object lock, tagging, custom metadata, retention.
- Lifecycle transitions: hot | warm | cold | archive | delete.
- Cross-region and cross-cloud replication.
- Backups: scheduled full, incremental, point-in-time restore.
- Legal hold, compliance mode (WORM), audit-grade event log.
- Bulk operations (copy, move, delete, re-tag, re-encrypt).
- Health, cost, and capacity analytics per bucket / tenant / provider.

### 2.3 Non-Functional

| Attribute       | Target                                                       |
| --------------- | ------------------------------------------------------------ |
| Availability    | 99.95% for reads, 99.9% for writes (per region)              |
| Durability      | 11 nines (provider-backed, plus cross-region replica)        |
| RPO             | 15 min for tenant data, 1 h for archives                     |
| RTO             | 1 h regional, 4 h cross-cloud                                |
| p95 upload init | < 250 ms                                                     |
| p95 signed URL  | < 100 ms                                                     |
| Max object size | 5 TB (multipart), 5 GB single PUT                            |
| Throughput      | 10k object ops / sec per region, burst 50k                   |
| Encryption      | AES-256 at rest, TLS 1.3 in transit, KMS-managed keys        |
| Tenant leak     | Zero cross-tenant reads (RLS + path prefix + policy enforced)|

---

## 3. Architecture Principles

- **Hexagonal / Ports & Adapters** — business core defines `StorageProvider`,
  `KeyManager`, `ReplicationTarget`, `LifecycleEngine` ports; adapters
  implement them.
- **Cloud-agnostic by contract** — every provider adapter passes the same
  conformance test suite (upload, resume, version, lock, signed URL, delete,
  metadata, multipart, error taxonomy).
- **Zero Trust** — every request re-authenticates, re-authorizes, and is
  audited; no ambient trust between services.
- **Policy-as-data** — retention, encryption, replication, and lifecycle are
  rows in Postgres, not `if` statements in code.
- **Event-driven** — every state change emits a domain event through the
  Outbox; downstream systems (Search, Analytics, AI, Notifications) subscribe.
- **Multi-tenant by construction** — `tenant_id` on every row and every
  object key prefix; RLS is the primary enforcement.
- **Infrastructure as Code** — buckets, lifecycle rules, replication
  configs, and IAM are declared in Terraform and reconciled by CI.

---

## 4. Technology Stack (Mapped to TheDocTools)

| Prompt reference   | TheDocTools implementation                                    |
| ------------------ | ------------------------------------------------------------- |
| NestJS + Prisma    | Supabase Edge Functions (Deno) + `postgres.js` via PostgREST  |
| Redis queues       | Postgres advisory locks + `pg_cron` + Outbox table            |
| BullMQ workers     | Edge functions triggered by `pg_cron` / `pg_net`              |
| S3                 | Adapter `providers/s3.ts` (AWS SDK v3)                        |
| Cloudflare R2      | Adapter `providers/r2.ts` (S3-compatible endpoint)            |
| MinIO              | Adapter `providers/minio.ts` (S3-compatible)                  |
| Supabase Storage   | Adapter `providers/supabase.ts` (default; wraps storage API)  |
| Prometheus / Loki  | Structured logs (OTel JSON) + `execution-health` + analytics  |
| Terraform          | `infra/terraform/storage/*.tf` (buckets, IAM, replication)    |
| Kubernetes         | Not used at runtime; only for MinIO self-hosted option        |

The abstraction is deliberately narrower than "run our own NestJS microservice"
because we already have edge functions co-located with Postgres. If a future
enterprise SKU requires a dedicated storage microservice, the same
`StorageProvider` port is lifted verbatim into a NestJS module.

---

## 5. Domain Model

### 5.1 Aggregates

- **StorageAccount** — a tenant's contract with one or more providers.
  Root of billing, quota, and residency policy.
- **Bucket** — a logical container. Maps 1:1 to a provider bucket, but the
  logical name is stable across provider migrations.
- **Object** — a versioned, tagged, access-controlled blob. Identity is
  `(bucket_id, key, version_id)`.
- **UploadSession** — a resumable / multipart upload in flight.
- **ReplicationRule** — declarative "copy objects matching X from bucket A
  to bucket B on provider P".
- **LifecycleRule** — declarative "transition / expire objects matching X".
- **BackupSet** — a point-in-time capture of one or more buckets.
- **LegalHold** — an immutable marker preventing deletion.
- **AccessGrant** — a signed URL, share link, or IAM binding.

### 5.2 Ports (interfaces)

```ts
// packages/storage-core/src/ports.ts
export interface StorageProvider {
  readonly id: 'supabase' | 's3' | 'r2' | 'minio';
  putObject(cmd: PutObjectCmd): Promise<PutResult>;
  getObject(cmd: GetObjectCmd): Promise<Readable>;
  headObject(cmd: HeadCmd): Promise<ObjectHead>;
  deleteObject(cmd: DeleteCmd): Promise<void>;
  createMultipart(cmd: MultipartInit): Promise<MultipartHandle>;
  uploadPart(h: MultipartHandle, part: PartUpload): Promise<PartETag>;
  completeMultipart(h: MultipartHandle, parts: PartETag[]): Promise<PutResult>;
  abortMultipart(h: MultipartHandle): Promise<void>;
  listObjects(cmd: ListCmd): AsyncIterable<ObjectSummary>;
  signUrl(cmd: SignCmd): Promise<SignedUrl>;
  copyObject(cmd: CopyCmd): Promise<PutResult>;
  putBucketLifecycle(rules: LifecycleRule[]): Promise<void>;
  putBucketReplication(cfg: ReplicationCfg): Promise<void>;
  putObjectLock(cmd: LockCmd): Promise<void>;
  health(): Promise<ProviderHealth>;
}

export interface KeyManager {
  encryptDataKey(plaintext: Uint8Array, ctx: KmsCtx): Promise<EncryptedKey>;
  decryptDataKey(blob: EncryptedKey, ctx: KmsCtx): Promise<Uint8Array>;
  rotateMasterKey(id: string): Promise<void>;
}
```

Adapters implement `StorageProvider` and pass a shared conformance suite in
`packages/storage-core/tests/conformance/*.test.ts`.

### 5.3 Domain Events

`ObjectUploaded`, `ObjectVersionCreated`, `ObjectDeleted`, `ObjectRestored`,
`BucketCreated`, `BucketPolicyChanged`, `LifecycleTriggered`,
`BackupStarted`, `BackupCompleted`, `RestoreStarted`, `RestoreCompleted`,
`ReplicationStarted`, `ReplicationLagWarning`, `ReplicationFailed`,
`EncryptionKeyRotated`, `LegalHoldPlaced`, `LegalHoldReleased`,
`QuotaExceeded`, `ProviderDegraded`, `ProviderFailover`.

All events are written through the **Outbox** (`public.storage_outbox`) in
the same transaction as the state change and delivered by
`storage-outbox-drain` (edge function on 30 s `pg_cron`).

---

## 6. Storage Abstraction Layer

### 6.1 Request path

```
app / edge fn
   │
   ▼
StorageFacade  ── policy check (RLS + ABAC) ──► deny
   │
   ▼
ProviderRouter ── picks StorageAccount + Provider + Region
   │
   ▼
StorageProvider adapter (supabase | s3 | r2 | minio)
   │
   ▼
Cloud object store
```

`StorageFacade` is the only symbol imported by feature modules:

```ts
import { storage } from '@doctools/storage';

const url = await storage.upload.initSession({
  tenantId, bucket: 'files-private', key, mime, sizeHint,
});
```

### 6.2 Provider selection algorithm

Inputs: tenant residency, bucket class (hot/warm/cold/archive), object size,
current provider health, cost weights.

```
select provider P for (tenant, bucket_class) such that
  P.regions ⊇ tenant.allowed_regions
  and P.health = 'green'
  and P.capabilities ⊇ bucket_class.required_caps
  and minimize (cost_weight * $/GB + egress_weight * $/GB_egress
                + latency_weight * p95_latency)
fallback = next-best provider in same residency set
```

Weights live in `public.storage_provider_policy` and can be tuned per tenant
without a deploy.

### 6.3 Failover

- Health checks every 30 s per (provider, region), stored in
  `storage_provider_health`.
- Two consecutive red checks flip the router; new writes route to fallback;
  in-flight multipart uploads finish on the original provider.
- Reads use the primary; on 5xx / timeout, retry once, then read from replica
  bucket if `ReplicationRule` marks the replica `read_served=true`.

---

## 7. Bucket & Object Architecture

### 7.1 Bucket taxonomy

| Logical name       | Class    | Public | Versioning | Lock  | Default provider |
| ------------------ | -------- | ------ | ---------- | ----- | ---------------- |
| `files-private`    | hot      | no     | yes        | opt   | Supabase → R2    |
| `files-public`     | hot      | yes    | yes        | no    | Supabase → R2    |
| `files-temp`       | hot      | no     | no         | no    | Supabase         |
| `files-archive`    | cold     | no     | yes        | yes   | S3 Glacier IR    |
| `ai-artifacts`     | warm     | no     | yes        | no    | R2               |
| `cms-media`        | hot      | yes    | yes        | no    | R2               |
| `execution-io`     | hot      | no     | no         | no    | Supabase         |
| `backups`          | cold     | no     | yes        | yes   | S3 Glacier Deep  |
| `logs-cold`        | archive  | no     | no         | yes   | S3 Glacier Deep  |

### 7.2 Naming strategy

Provider bucket = `dtt-{env}-{class}-{region}-{shard}` (e.g.
`dtt-prod-hot-eu-west-1-a`). Logical name is stable; the mapping table
`storage_bucket_bindings` records logical → physical for each provider.

### 7.3 Object key grammar

```
{tenant_id}/{owner_uuid}/{yyyy}/{mm}/{content_hash_prefix}/{object_uuid}[.ext]
```

- `tenant_id` first so RLS + bucket policy both prefix-match cheaply.
- `content_hash_prefix` = first 2 chars of sha256 → avoids hot partitions.
- `object_uuid` = canonical id; `.ext` is cosmetic (never trusted).

### 7.4 Metadata

Native provider metadata is limited (2 KB on S3). We store the source of
truth in Postgres (`storage_objects.metadata jsonb`) and mirror only what the
CDN or provider must see (content-type, cache-control, content-disposition).

---

## 8. Encryption Architecture

### 8.1 At rest

- Every object is encrypted with **AES-256-GCM** using a per-object data key.
- Data keys are wrapped by a **tenant master key** (envelope encryption).
- Master keys live in the provider KMS (AWS KMS, R2 uses SSE-C with our KMS,
  Supabase uses managed encryption + our envelope on top).
- BYOK (customer-managed keys) is supported per StorageAccount.

### 8.2 In transit

- TLS 1.3 everywhere; HSTS on all public endpoints.
- mTLS between edge functions and the provider when the provider supports it
  (S3 VPC endpoints, MinIO).

### 8.3 Key rotation

- Master keys rotate every 90 days automatically; data keys are re-wrapped
  lazily on next write.
- On rotation, `EncryptionKeyRotated` is emitted; audit records old key id.

### 8.4 Client-side encryption (optional)

For the highest-tier tenants, the browser encrypts with a tenant-derived key
before upload; the server never sees plaintext. Preserves search on
metadata only (never object contents).

---

## 9. Lifecycle Management

Rules are rows in `storage_lifecycle_rules`:

```
match: { bucket, prefix?, tag?, age_days?, older_than_version_no? }
action: transition_to | expire | archive | delete_marker
```

The `storage-lifecycle-tick` edge function runs every 15 min, evaluates due
rules, and either delegates to native provider lifecycle (S3, R2) or executes
transitions itself (Supabase). Every action emits `LifecycleTriggered`.

Default rules:

| Bucket         | Rule                                                      |
| -------------- | --------------------------------------------------------- |
| `files-temp`   | expire objects after 24 h                                 |
| `files-private`| soft-deleted → hard-delete after 30 d                     |
| `ai-artifacts` | transition to cold after 30 d, delete after 180 d         |
| `execution-io` | expire after 7 d                                          |
| `logs-cold`    | delete after 400 d                                        |
| `backups`      | keep 35 daily + 12 monthly + 7 yearly                     |

Legal hold overrides every rule; expiry is blocked while a hold exists.

---

## 10. Backup & Recovery

### 10.1 Layers

1. **Provider-native** — S3 versioning + Object Lock; R2 automatic durability.
2. **Cross-region replica** — every hot bucket replicates to a second region
   asynchronously (< 15 min lag target).
3. **Cross-cloud snapshot** — nightly full inventory + weekly full-object
   copy from R2 → S3 (or reverse) for the highest tier.
4. **Postgres-side manifest** — `storage_objects` snapshot in
   `backups` bucket every 6 h so we can rebuild the index if the DB is lost
   but objects survive.

### 10.2 Restore

- **Point-in-time**: pick a `taken_at`, get the manifest closest ≤ that time,
  replay outbox events forward to compute object versions to expose.
- **Single-object undelete**: previous version is promoted; audit event.
- **Whole-bucket**: run `storage-restore` job; concurrency-limited copy from
  replica to primary; emits progress every 1000 objects.

### 10.3 RPO / RTO

| Scope                   | RPO    | RTO    |
| ----------------------- | ------ | ------ |
| Single object (delete)  | 0      | < 1 min|
| Bucket (region loss)    | 15 min | 1 h    |
| Region (all buckets)    | 15 min | 1 h    |
| Cloud (provider loss)   | 6 h    | 4 h    |
| Full DR (region + DB)   | 6 h    | 8 h    |

Every quarter a **restore drill** runs against staging and the outcome is
recorded in `storage_dr_drills`.

---

## 11. Replication

- **Rules table**: `storage_replication_rules(source_bucket, dest_bucket,
  dest_provider, mode ('async'|'sync'), filter jsonb, priority)`.
- **Sync mode** is reserved for < 1 MB objects on the same provider (used by
  `execution-io` where readers may hit the replica immediately).
- **Async mode** is the default; a per-object job is enqueued on
  `ObjectUploaded` and processed by `storage-replicate` workers.
- **Lag SLO**: p95 replication lag < 5 min, p99 < 15 min. Breach emits
  `ReplicationLagWarning` and pages the SRE on call.

Topology: active-active for hot buckets in EU/US, active-passive for
`files-archive` and `backups`.

---

## 12. Access Control

### 12.1 Layers

1. **Postgres RLS** on `storage_objects` — tenant + owner + share grants.
2. **Bucket policy** — provider-level allow-list of prefixes per role.
3. **Signed URL** — short-lived (default 5 min, max 24 h), IP-bound optional,
   single-use optional (nonce table).
4. **ABAC** — attributes: sensitivity label, classification, jurisdiction,
   evaluated by `authz.can(subject, action, object)`.

### 12.2 Sharing

A `storage_shares` row mints a token; `storage-share-resolve` edge function
resolves token → object, checks expiry / max_uses / password / IP, and
returns a fresh signed URL. Tokens are opaque and rotated on revoke.

### 12.3 Audit

Every read and write writes to `storage_audit_events` with
`(who, action, bucket, key, version, provider, ip, ua, request_id,
correlation_id, decision, reason)`. Retained 400 days, exported nightly to
`logs-cold`.

---

## 13. Database Schema (Postgres)

Tables (all in `public`, all with `tenant_id`, `created_at`, `updated_at`,
RLS enabled, `service_role` grants + `authenticated` grants scoped by RLS):

- `storage_accounts` — tenant ↔ provider credentials (secrets kept in Vault).
- `storage_providers` — catalog of enabled providers per environment.
- `storage_provider_health` — rolling health per (provider, region).
- `storage_provider_policy` — cost / latency / residency weights.
- `storage_buckets` — logical buckets.
- `storage_bucket_bindings` — logical → physical mapping per provider.
- `storage_objects` — canonical object index (see §7.3).
- `storage_object_versions` — version history, checksum, size, kms key id.
- `storage_object_tags` — flat tag key/value.
- `storage_object_locks` — WORM / legal hold rows.
- `storage_upload_sessions` — resumable / multipart in flight.
- `storage_lifecycle_rules` — declarative rules (see §9).
- `storage_replication_rules` — see §11.
- `storage_replication_jobs` — per-object replication queue with attempts.
- `storage_backups` — backup sets, manifest pointer.
- `storage_restore_jobs` — restore progress.
- `storage_shares` — share tokens.
- `storage_audit_events` — append-only audit.
- `storage_outbox` — domain events awaiting delivery.
- `storage_quota` — bytes and object counts per tenant + bucket class.

Indexes: `(tenant_id, bucket_id, key)`, `(tenant_id, created_at desc)`,
GIN on `metadata jsonb`, partial `where deleted_at is null`.

Full ERD lives at `docs/architecture/database/erd-storage.mmd` and is
generated from Prisma-style schema comments (see §26 ADR-3).

---

## 14. API Specification (excerpt)

All endpoints are edge functions under `supabase/functions/storage-*`. Full
OpenAPI 3.1 spec is generated to `public/openapi-storage.json`.

| Method | Path                                    | Purpose                        |
| ------ | --------------------------------------- | ------------------------------ |
| POST   | `/storage/upload/init`                  | start upload (single/multipart)|
| PUT    | `/storage/upload/:sessionId/part/:n`    | upload multipart part          |
| POST   | `/storage/upload/:sessionId/complete`   | finalize                       |
| DELETE | `/storage/upload/:sessionId`            | abort                          |
| GET    | `/storage/objects/:id`                  | metadata                       |
| GET    | `/storage/objects/:id/download-url`     | signed URL                     |
| POST   | `/storage/objects/:id/copy`             | copy                           |
| POST   | `/storage/objects/:id/restore`          | undelete / promote version     |
| DELETE | `/storage/objects/:id`                  | soft / hard delete             |
| POST   | `/storage/buckets`                      | create logical bucket          |
| PUT    | `/storage/buckets/:id/lifecycle`        | replace lifecycle rules        |
| PUT    | `/storage/buckets/:id/replication`      | replace replication rules      |
| POST   | `/storage/shares`                       | mint share token               |
| DELETE | `/storage/shares/:id`                   | revoke share                   |
| POST   | `/storage/backups`                      | trigger backup                 |
| POST   | `/storage/restore`                      | trigger restore                |
| GET    | `/storage/health`                       | provider + queue health        |
| GET    | `/storage/analytics/usage`              | usage per tenant / bucket      |

Every endpoint: JWT + tenant claim, Zod-validated DTO, RFC 7807 errors,
correlation id echoed in `x-request-id`, structured OTel log line per call.

---

## 15. Services

- **StorageFacade** — public entry point.
- **ProviderRouter** — chooses adapter (see §6.2).
- **BucketService** — CRUD logical buckets, binds physical, applies policy.
- **ObjectService** — versioning, tagging, metadata, delete semantics.
- **UploadService** — session lifecycle, multipart orchestration, quota.
- **DownloadService** — signed URL mint, share resolution, range brokering.
- **EncryptionService** — envelope wrap/unwrap, KMS calls, key rotation.
- **ReplicationService** — enqueues + supervises replication jobs.
- **LifecycleService** — evaluates rules, delegates to native or executes.
- **BackupService** — snapshot orchestration, manifest management.
- **RestoreService** — point-in-time and bulk restore.
- **QuotaService** — atomic bytes / count accounting.
- **AuditService** — writes audit rows, streams to cold storage.
- **AnalyticsService** — usage, cost, hot-object detection.
- **HealthService** — provider probes, SLO gauges, alert routing.

---

## 16. Business Rules

- A bucket cannot switch class without a lifecycle migration job.
- Objects in `files-archive` and `backups` are always versioned and locked.
- Delete of a locked object requires a legal-hold-release event + admin role.
- Quota is enforced pre-upload (`init`) and reconciled post-complete; any
  drift > 1% pages FinOps.
- Replication rules can only target providers the tenant's residency set
  allows.
- BYOK master keys can be rotated by the tenant, not by DocTools ops.
- Public buckets are opt-in per bucket; workspace policy can forbid them.

---

## 17. Event-Driven Design (Outbox)

- `storage_outbox(id, aggregate_type, aggregate_id, event_type, payload,
  created_at, delivered_at, attempts, last_error)`.
- `storage-outbox-drain` (30 s cron) publishes to internal event bus
  (`public.event_bus`) and to external webhooks (via existing
  `webhook-dispatcher`).
- Delivery is at-least-once; consumers must be idempotent via
  `(event_id, consumer)` dedup key.
- Failed events retry with exponential backoff up to 24 h, then move to
  `storage_outbox_dead_letter`.

---

## 18. Background Jobs

Cron in `supabase/config.toml`:

| Function                       | Schedule       | Purpose                       |
| ------------------------------ | -------------- | ----------------------------- |
| `storage-outbox-drain`         | `*/1 * * * *`  | publish domain events         |
| `storage-lifecycle-tick`       | `*/15 * * * *` | evaluate lifecycle rules      |
| `storage-replicate`            | `*/1 * * * *`  | drain replication queue       |
| `storage-backup-nightly`       | `17 2 * * *`   | nightly full backup           |
| `storage-backup-hourly-incr`   | `7 * * * *`    | incremental                   |
| `storage-manifest-snapshot`    | `*/360 * * * *`| DB manifest to cold           |
| `storage-health-probe`         | `*/30 * * * * *`| provider health              |
| `storage-integrity-verify`     | `0 3 * * 0`    | weekly checksum audit         |
| `storage-cost-rollup`          | `0 4 * * *`    | usage + cost per tenant       |
| `storage-dr-drill`             | `0 5 1 */3 *`  | quarterly restore drill       |

---

## 19. Notifications

Uses the existing Notifications system (`notification-dispatch`). Categories:

- `storage.quota.warn` (80%), `storage.quota.exceeded` (100%).
- `storage.backup.failed`, `storage.restore.completed`.
- `storage.replication.lag`, `storage.replication.failed`.
- `storage.provider.degraded`, `storage.provider.failover`.
- `storage.legal_hold.placed`, `storage.legal_hold.released`.

Channels: in-app, email, webhook, Slack/Teams (via webhook connector).
Quota and DR events are **mandatory** (bypass user preferences).

---

## 20. Security Controls

- Zero Trust: every function re-verifies JWT and RLS; no service-role reads
  from the browser.
- Bucket policies deny `s3:*` by default; explicit allows per role.
- Signed URLs default 5 min TTL; > 1 h requires ABAC attribute `long_lived`.
- Object Lock in compliance mode for `backups` and `logs-cold` (30 y).
- Anti-malware: `file-virus-scan` (already deployed) is invoked on
  `ObjectUploaded` for user-facing buckets; infected objects are quarantined
  and downloads return 423.
- Anti-abuse: per-IP + per-tenant rate limits at the edge; upload burst
  detection alerts.
- Audit tamper-evidence: `storage_audit_events` is append-only and hash-
  chained (each row stores `prev_hash`).

---

## 21. Monitoring & Observability

### 21.1 Metrics (Prometheus-style names, emitted as OTel from edge fns)

- `storage_ops_total{op,provider,bucket_class,outcome}`
- `storage_op_latency_ms_bucket{op,provider}` (histogram)
- `storage_bytes_in_total{tenant,provider}`
- `storage_bytes_out_total{tenant,provider}` (egress cost driver)
- `storage_objects_gauge{tenant,bucket_class}`
- `storage_replication_lag_ms{rule}` (histogram)
- `storage_backup_success_total`, `storage_backup_duration_ms`
- `storage_provider_health{provider,region}` (0/1)
- `storage_quota_usage_ratio{tenant,bucket_class}`

### 21.2 Dashboards

- **Ops**: op latency, error rate, provider health, queue depth.
- **DR**: replication lag, backup age, drill status.
- **FinOps**: $/tenant, egress $/day, hot object list, cold tier ratio.
- **Security**: signed-URL abuse, quarantine count, audit tamper alarms.

### 21.3 Alerts (routed via existing alerting)

- Any op error rate > 1% for 5 min.
- Replication lag p95 > 15 min.
- Backup missed by > 2 h.
- Provider health red for > 5 min → auto-failover + page.
- Quota > 95% → notify tenant admin.

---

## 22. Testing Strategy

- **Unit** — services, policy evaluators, key wrap/unwrap.
- **Conformance** — every provider adapter runs the shared suite in
  `tests/storage/conformance/*.ts` (upload, resume, version, lock,
  signed-URL, delete, list, metadata, error taxonomy, concurrency).
- **Integration** — edge function ↔ Postgres ↔ MinIO in CI (docker-compose).
- **Replication** — inject latency + partial failure, assert eventual
  consistency and lag SLO.
- **Restore** — every migration includes a rollback + restore test.
- **DR** — quarterly automated drill against staging replica.
- **Load** — k6 scenarios: 10k ops/s sustained, 50k burst; upload of 5 TB
  multipart; 1M small-object listing.
- **Security** — signed-URL fuzzing, path-traversal, tenant-crossing,
  KMS-outage.
- **E2E** — Playwright: user uploads → scans → downloads → shares →
  restores → deletes.
- Target ≥ 95% branch coverage on `packages/storage-core`.

---

## 23. Deployment Considerations

- Adapters are tree-shakable; production bundle for Supabase-only tenants
  excludes AWS SDK.
- Terraform modules under `infra/terraform/storage/` create buckets, IAM,
  KMS, lifecycle, and replication in each provider account.
- CI pipeline steps: `plan` → `conformance` → `apply staging` → `drill` →
  `apply prod` → `post-deploy verify`.
- Migrations are gated behind feature flag `storage.v2` and dark-launched
  read-shadowed for 14 days before cutover.
- Rollback: adapters keep dual-write for 30 days after cutover; a single
  flag re-routes reads to the previous provider.

---

## 24. Infrastructure as Code Strategy

- **Terraform** owns provider-side resources (buckets, IAM, KMS, replication,
  lifecycle, CloudFront/R2 workers, VPC endpoints).
- **Supabase migrations** own all Postgres schema + RLS + cron.
- **`.lovable/storage.yaml`** owns the logical bucket catalog, class
  definitions, and residency sets; a CI job diffs it against
  `storage_buckets` and fails on drift.
- Secrets flow: Terraform writes provider credentials to Vault → Vault sync
  to Supabase secrets → edge functions read via `Deno.env.get`.

---

## 25. Documentation Set

- `docs/architecture/21-cloud-storage.md` — public architecture overview.
- `docs/runbooks/cloud-storage.md` — on-call runbook.
- `docs/runbooks/storage-dr.md` — DR + restore playbook.
- `docs/guides/storage-sdk.md` — developer guide for `@doctools/storage`.
- `docs/guides/storage-admin.md` — tenant admin guide (BYOK, quotas, holds).
- `public/openapi-storage.json` — generated API contract.
- `CHANGELOG-storage.md` — semver-tagged.

---

## 26. Architecture Decision Records

- **ADR-1** — Adopt hexagonal storage core over per-feature client code.
- **ADR-2** — Default provider is Supabase Storage; R2 for public CDN,
  S3 for archive/backup. MinIO for dev only.
- **ADR-3** — Postgres is the source of truth for object metadata; provider
  metadata is a mirror, not a system of record.
- **ADR-4** — Envelope encryption with per-object data keys and tenant
  master keys (KMS-wrapped). BYOK supported.
- **ADR-5** — Outbox pattern for domain events; no direct provider → app
  notifications (avoids provider-lock and race conditions).
- **ADR-6** — Signed URLs are short-lived (5 min default); long-lived
  requires ABAC attribute and audit reason.
- **ADR-7** — Compliance-mode Object Lock (WORM) for backups and cold logs;
  never for user objects (would break GDPR right to erasure).
- **ADR-8** — Client-side encryption is opt-in per tenant, incompatible with
  server-side thumbnailing and AI enrichment (documented trade-off).

---

## 27. Risk Assessment

| Risk                                  | Likelihood | Impact | Mitigation                              |
| ------------------------------------- | ---------- | ------ | --------------------------------------- |
| Provider outage (single region)       | Medium     | High   | Cross-region replica + failover         |
| Provider outage (whole cloud)         | Low        | High   | Cross-cloud replica + weekly drill      |
| KMS outage                            | Low        | High   | Cached data keys (5 min) + break-glass  |
| Silent data corruption                | Very low   | High   | Weekly integrity verify + checksum on read |
| Ballooning egress cost                | Medium     | Medium | R2 for public + CDN + hot-object caps   |
| Tenant key loss (BYOK)                | Low        | High   | Documented irrecoverable; require 2 keys per tenant |
| Signed-URL leakage                    | Medium     | Medium | Short TTL, IP bind option, revoke list  |
| Insider misuse                        | Low        | High   | Append-only audit, hash-chain, 4-eyes   |
| Legal hold vs GDPR erasure conflict   | Low        | High   | Legal review workflow + documented ADR-7|
| Runaway lifecycle rule                | Low        | High   | Dry-run mode + max-delete-per-tick cap  |

---

## 28. Cost Optimization Strategy

- **Class routing**: hot to Supabase/R2 (zero egress), cold to S3 IA/Glacier.
- **Tiering**: age-based transition; access-based promotion for hot cold
  objects (> 5 reads / 24 h auto-promotes).
- **Dedup**: content-hash keying enables opportunistic dedup within a
  tenant (never across tenants).
- **Compression**: gzip/zstd for text-like MIME on upload (opt-out).
- **CDN**: Cloudflare in front of `files-public` and `cms-media`.
- **Egress caps**: per-tenant soft cap → warn, hard cap → 429.
- **Cost dashboard**: daily $/tenant, $/bucket, $/provider; anomaly
  detection alerts FinOps.
- **Reserved capacity**: S3 Storage Lens + committed-use once volume
  passes 500 TB.

---

## 29. Production Readiness Checklist

| Area                    | Target | Current | Gap owner |
| ----------------------- | ------ | ------- | --------- |
| Multi-cloud adapters    | 4      | 1 (SB)  | Platform  |
| Cross-region replica    | yes    | no      | SRE       |
| Cross-cloud replica     | yes    | no      | SRE       |
| BYOK                    | yes    | no      | Security  |
| Envelope encryption     | yes    | partial | Security  |
| Object Lock (WORM)      | yes    | no      | Platform  |
| Legal hold workflow     | yes    | no      | Legal+Eng |
| Lifecycle engine        | yes    | v1      | Platform  |
| Signed-URL revoke list  | yes    | no      | Platform  |
| Hash-chained audit      | yes    | no      | Security  |
| DR drill automation     | quarterly | never | SRE     |
| Cost dashboard          | yes    | partial | FinOps    |
| Conformance suite       | yes    | no      | Platform  |
| Load test 10k ops/s     | pass   | untested| SRE       |
| SOC 2 controls mapped   | yes    | partial | Compliance|

Readiness score today: **File Platform layer 8/10, Cloud Storage foundation
3/10**. The plan above closes the gap in four waves (see roadmap).

---

## 30. Roadmap (four waves)

**CS-Wave 1 — Core abstraction**

- `packages/storage-core` with ports + Supabase adapter.
- Postgres schema §13, RLS + GRANTs, outbox, audit hash chain.
- Migrate existing File Platform to `StorageFacade`.

**CS-Wave 2 — Second provider (R2)**

- R2 adapter + conformance suite.
- Public / CMS buckets moved to R2, Cloudflare CDN.
- Cost dashboard v1.

**CS-Wave 3 — Enterprise controls**

- S3 adapter for `files-archive` + `backups` (Glacier IR / Deep).
- KMS + envelope + BYOK.
- Object Lock, legal hold, hash-chained audit.
- Replication engine + DR drill automation.

**CS-Wave 4 — Scale + FinOps**

- Multi-region, active-active for hot buckets.
- Tiering + dedup + compression.
- MinIO adapter for self-hosted / enterprise on-prem SKU.
- Load test to 50k ops/s burst; SOC 2 sign-off.

Each wave ends with a restore drill, a cost report, and a readiness
re-score.
