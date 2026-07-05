# Import & Export Architecture

Owner: Principal Architecture | Data Platform
Audience: Senior engineers, tech leads, data ops, security, SRE
Horizon: 2026 -> 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase: Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | Zod validation | Sentry + PostHog | future Redis + queue workers

The Import & Export Engine is the single, reusable data-mobility layer. Every module (CMS, Forms, Templates, Media, RBAC, Settings, plugins, future billing/marketplace) plugs into one metadata-driven pipeline to move data in and out of the platform at scale, with validation, mapping, background execution, audit, and rollback.

---

## 1. Import & Export Overview

### 1.1 Purpose
Provide a **unified, metadata-driven** engine for bulk data movement in every module - one pipeline, one API surface, one job runner, one audit trail, N resource types.

### 1.2 Business value
- Frictionless onboarding: enterprise customers migrate from legacy CMS/CRM in hours, not weeks.
- Interop: CSV/XLSX/JSON/XML/YAML/ZIP cover 99% of external systems.
- Compliance: full export for GDPR Article 20 (data portability) and SOC 2 evidence collection.
- Reversibility: rollback and versioned import history reduce migration risk.

### 1.3 Technical value
- Removes duplicated CSV/XLSX code per module.
- Isolates memory-hungry parsing in workers.
- Standardizes validation, mapping, and error reporting.
- Turns "import a spreadsheet" into declarative metadata, not new code.

### 1.4 Enterprise migration strategy
Phased playbook: **Discover -> Sample -> Map -> Dry-run -> Chunked import -> Reconcile -> Cut-over**. Every phase is a first-class engine operation with its own history row and permission slug.

### 1.5 Supported use cases
- Content migration (WordPress, Contentful, Sanity -> platform).
- Bulk user provisioning (CSV/SCIM-adjacent).
- Bulk taxonomy load (categories/tags).
- Recurring exports (nightly warehouse snapshots).
- Template/plugin package install (ZIP with manifest).
- GDPR data export per user/tenant.
- Cross-environment promotion (staging -> prod configuration).

### 1.6 Platform-wide reusability
Modules opt in by registering a **ResourceDescriptor** (schema, mapper, validator, writer, exporter). The engine handles files, jobs, chunks, progress, retries, notifications, history.

---

## 2. Overall Architecture

```
+-------------------------------------------------------------------------+
|                              Frontend                                    |
|  Import Wizard | Export Builder | Mapping UI | Progress Drawer | History |
+-------------------------------------------------------------------------+
                    |                                   ^
                    v                                   |
+-------------------------------------------------------------------------+
|                        REST API (PostgREST + Edge Fns)                   |
|  /imports /exports /mappings /templates /history /downloads              |
+-------------------------------------------------------------------------+
                    |
                    v
+-------------------------------------------------------------------------+
|                     Import/Export Engine (Application Layer)             |
|  FileIngestor | SchemaDetector | MapperResolver | Validator |            |
|  Transformer  | ImportRunner   | ExportRunner   | ChunkOrchestrator      |
+-------------------------------------------------------------------------+
     |             |               |                |             |
     v             v               v                v             v
+---------+  +-----------+  +--------------+  +----------+  +-----------+
| Postgres|  | Storage    |  | Publishing   |  | Version  |  | Audit +  |
| (jobs,  |  | (raw files,|  | Workflow     |  | Control  |  | Activity |
| history)|  | archives)  |  | (00s)        |  | (00c/04) |  | (11/00l) |
+---------+  +-----------+  +--------------+  +----------+  +-----------+
                    |
                    v
+-------------------------------------------------------------------------+
| Background: pg_cron + edge fn `import-worker` / `export-worker` |        |
| Future: Redis + queue workers | Event Bus | Webhooks (13)                |
+-------------------------------------------------------------------------+
```

Integration contracts:
- **CMS / Forms / Templates / Media / RBAC** register `ResourceDescriptor`s.
- **Publishing Workflow (00s)**: imports create resources in `draft` and enqueue their workflow instances; exports may filter by workflow state.
- **Version Control (00c)**: every imported/updated row snapshots a new version; rollback replays the pre-import snapshot.
- **Notifications (08)**: job lifecycle events.
- **Activity Timeline (00l) + Audit Logs (11)**: structured events per job and per row.
- **Analytics**: dashboards over `import_jobs` / `export_jobs` and `mv_import_success_rate`.
- **Future Workflow Automation**: import jobs are addressable nodes in automation graphs.

---

## 3. Import / Export Lifecycle

| Phase | Trigger | Outcome |
|---|---|---|
| File Upload | User selects file | Uploaded to Storage `imports/{tenant}/{job_id}/source.ext`; row in `import_jobs` state=`uploaded` |
| Validation (file) | Auto | MIME/size/AV scan; state -> `validating_file` |
| Schema Detection | Auto | Header sniff + type inference; produces `detected_schema` JSON |
| Field Mapping | User confirms or auto-applies saved template | `mapping_id` bound; state -> `mapped` |
| Transformation | Preview | Row-level transforms applied to sample (first N rows) |
| Preview | User reviews | Dry-run report: valid, warnings, errors, dedup hits |
| Import | User confirms | State -> `queued` -> `running`; chunked worker execution |
| Background Processing | Worker | Chunks streamed; per-row outcomes recorded |
| Error Handling | Worker | Failed rows persisted to `import_row_errors`; job continues per policy |
| Completion | Worker | State -> `succeeded` \| `partial` \| `failed`; summary + downloadable report |
| Export | User/schedule triggers | Query -> chunked writer -> Storage `exports/{tenant}/{job_id}/output.zip` |
| Archive | Retention job | Raw files moved to cold bucket after 30d, deleted per policy |
| History | Always | `import_jobs` / `export_jobs` immutable rows + row-level logs |
| Rollback | User acts | Engine restores affected resources from version snapshots taken at job start |

Every phase writes a `job_events` row for the Activity Timeline.

---

## 4. Supported Resources

Every resource is declared via a `ResourceDescriptor` (metadata) - no engine changes needed to add a new one.

| Resource | Import | Export | Notes |
|---|---|---|---|
| Users | yes | yes | Password never exported; invite flow on import |
| Roles / Permissions | yes | yes | Slug-based idempotency |
| Teams | yes | yes | Membership as sub-relation |
| Pages | yes | yes | With slug uniqueness + workflow start |
| Posts | yes | yes | Categories/tags via lookup |
| Categories / Tags | yes | yes | Tree preserved via `parent_slug` |
| Media metadata | yes | yes | Binary via ZIP package |
| Dynamic Forms | yes | yes | Form schema + versions |
| Templates | yes | yes | Template + versions |
| Settings | yes | yes | Key/value; scoped by tenant |
| Menus / Navigation | yes | yes | Tree structure |
| Modules | yes | yes | Enabled state + config |
| Plugin configurations | yes | yes | Signed packages |
| Marketplace data (future) | yes | yes | Listings, versions |
| Billing data (future) | yes | yes | Invoices/quotes export; import for backfill only |
| Custom resources | yes | yes | Any module registering a descriptor |

---

## 5. Supported File Formats

| Format | Reader | Best for | Notes |
|---|---|---|---|
| CSV | streaming parser | Flat tabular data, universal | UTF-8 with BOM detect; RFC 4180 |
| XLSX | streaming (SAX-style) | Business users, formatting | First sheet default; multi-sheet supported |
| JSON | streaming (JSONL preferred) | Nested/relational | JSONL for large; array-of-objects for small |
| XML | SAX streaming | Legacy CMS (WP WXR) | XSD optional |
| YAML | full-load with size cap | Config / templates | Small files only |
| ZIP package | archive walker | Multi-file bundles + media | Contains `manifest.json` + resource files + binaries |
| Media archive | ZIP/TAR | Bulk media with metadata sidecar | Binaries streamed to Storage |
| DB dumps (future) | pg_restore-friendly | Full-tenant migration | Admin-only, sandboxed |
| Custom package (`.dtpkg`) | signed ZIP | Marketplace/plugin distribution | Ed25519 signature, manifest, checksums |

Selection rationale:
- CSV/XLSX cover 90% of user-facing imports.
- JSONL is the internal canonical for streaming large datasets.
- ZIP package is the only format that carries relational + binary payloads coherently.

---

## 6. Data Mapping Engine

- **Automatic mapping**: header -> field via exact match, then normalized match (lowercase, strip punctuation), then fuzzy (Levenshtein) above threshold with confidence score.
- **Manual mapping**: UI drag-drop overrides auto suggestions; unmapped columns skipped or routed to `metadata` JSONB.
- **Column matching**: for tabular formats; **field matching**: for JSON/XML (JSONPath / XPath).
- **Custom mapping rules**: per-field transform pipeline (`trim`, `lowercase`, `parse_date(tz)`, `split(sep)`, `regex(pattern)`, `lookup(table)`, `default(value)`, `script(slug)`).
- **Transformation rules**: composed as a DAG per field; pure functions; typed input/output.
- **Default values**: applied when source cell empty.
- **Lookup tables**: tenant-scoped key/value maps (e.g., legacy status -> canonical status).
- **Relationship mapping**: parent/child via natural keys (`parent_slug`, `author_email`) resolved at write time; unresolved refs fail per policy.

Storage: `import_mappings(id, tenant_id, resource_type, name, definition jsonb, version, created_by, created_at)`. Mappings are versioned, taggable, and reusable across jobs. Templates library ships default mappings for common sources (WordPress, Contentful, Shopify).

---

## 7. Validation Engine

Two layers: **file-level** and **row-level**.

File-level:
- MIME sniff (magic bytes) + extension agreement.
- Size caps (default 500 MB per file; ZIP 2 GB; overridable per tenant).
- AV scan on upload.
- Structural: CSV parses cleanly; XLSX not encrypted; JSON valid.

Row-level (per resource, Zod-backed):
- Required fields.
- Data types + coercion rules.
- Unique values (natural key uniqueness within batch and vs DB).
- Relationships (FK resolution).
- Business rules (module-specific guards, same grammar as workflow guards 00s).
- Duplicate detection: hash of natural keys; policy `skip | update | fail`.
- Invalid formats (email, url, phone, ISO date).
- Missing data (nullability per field).
- Permission validation: actor's `import.<resource>` slug + per-row ownership constraint.

Errors carry `{ row, column, code, message, hint, sample }` and land in `import_row_errors` for post-run download.

---

## 8. Import Strategies

| Strategy | Behavior | When to use |
|---|---|---|
| Create only | Insert new; skip if key exists | First-time seeding, forbid updates |
| Update only | Update existing; skip if key missing | Bulk edits, no new rows |
| Upsert | Insert or update on natural key | Recurring sync from external system |
| Replace | Truncate resource scope, then insert | Full re-import of a controlled dataset |
| Merge | Field-level merge with conflict policy | Combining sources with overlap |
| Append | Always insert new row (no key dedup) | Log-like resources (events, comments) |
| Incremental | Filter by `updated_after` cursor | Nightly sync jobs |
| Full | Entire dataset | Initial migration, weekly reconciliation |

Every strategy is a policy on the writer; the pipeline is the same. Replace is guarded by an extra `import.destructive` permission.

---

## 9. Export Strategies

- **Full**: entire resource for tenant.
- **Filtered**: server-side filters (status, category, date range, ids).
- **Incremental**: `updated_after` cursor persisted per export config.
- **Scheduled**: cron expressions -> `pg_cron` -> edge fn `export-scheduler`.
- **Compressed**: gzip for single-file, ZIP for multi-file.
- **Encrypted**: AES-256-GCM with tenant-provided passphrase or KMS-managed key; output includes IV + auth tag.
- **Template export**: package with `manifest.json` for re-import.
- **Backup export**: signed manifest + checksums; qualifies as evidence for compliance.

Delivery: signed Storage URL (15-min TTL) or push to configured destination (S3, GCS, SFTP, Webhook) via Integrations (module 13).

---

## 10. Folder Structure

```
src/modules/import-export/
  controllers/          # Thin HTTP/edge fn adapters
  services/             # Use cases: StartImport, StartExport, RollbackImport
  repositories/         # Postgres access (jobs, mappings, history)
  validators/           # Zod schemas: file, mapping, per-resource rows
  mappers/              # Auto-mapper, manual mapper, mapping DSL
  transformers/         # Pure transform functions + composition
  importers/            # Per-resource writer implementations (ResourceDescriptor)
  exporters/            # Per-resource reader implementations
  jobs/
    orchestrator/       # ChunkOrchestrator, retry, backoff
    workers/            # Edge fn entrypoints
    schedulers/         # pg_cron bindings
  history/              # Read models over import_jobs, export_jobs
  templates/            # Built-in mapping templates (WP, Contentful, etc.)
  storage/              # Storage bucket helpers, signed URLs
  api/                  # REST route wiring
  database/             # Migrations, RLS, indexes, partitions
  tests/                # Unit + integration + fixtures
  shared/               # Types, errors, event schemas, constants
  config/               # Feature flags, size caps, per-resource defaults
```

Rationale: mirrors Publishing Workflow (00s) layering so operators learn one structure. Pure layers (`validators/`, `mappers/`, `transformers/`) are 100% testable without I/O.

---

## 11. Background Processing

- **Large imports**: chunk size default 500 rows; workers stream from Storage, never load whole file into memory.
- **Large exports**: cursor pagination on `(updated_at, id)`; write chunks to a growing archive.
- **Chunk processing**: each chunk = one transaction; per-row errors captured without aborting the batch (savepoints).
- **Retry logic**: exponential backoff (30s, 2m, 10m, 1h) with jitter; max 5 attempts per chunk; permanent failures move to DLQ.
- **Progress tracking**: `import_jobs.progress_pct`, `rows_ok`, `rows_failed`, `bytes_processed`; updated per chunk with debounce.
- **Job queue**: outbox pattern in Postgres now; Redis + workers later. Priority lanes: `interactive` (< 10k rows), `bulk` (larger), `scheduled`.
- **Notifications**: on start, on 50%, on completion, on failure.
- **Cancellation**: user sets `cancel_requested=true`; worker checks between chunks; state -> `cancelled`.
- **Resume**: on worker crash, next tick picks up job at `last_offset`; idempotent via `Idempotency-Key` per chunk.
- **Recovery**: DLQ items surfaced in Admin UI with one-click retry.

---

## 12. REST API Architecture

Base: `/api/v1/io`. Cursor pagination on lists. Idempotency-Key on all mutations.

| Method + Path | Purpose |
|---|---|
| `POST /imports` | Register upload intent, return signed upload URL |
| `POST /imports/:id/detect-schema` | Run detection |
| `POST /imports/:id/mapping` | Attach mapping (id or inline definition) |
| `POST /imports/:id/preview?rows=100` | Dry-run first N rows |
| `POST /imports/:id/validate` | Full pre-flight validation |
| `POST /imports/:id/start` | Enqueue import |
| `GET /imports/:id` | Job status + progress |
| `GET /imports/:id/errors?cursor=` | Row error report |
| `POST /imports/:id/cancel` | Request cancel |
| `POST /imports/:id/retry` | Retry from last checkpoint |
| `POST /imports/:id/rollback` | Rollback to pre-job snapshot |
| `POST /exports` | Create export config + start |
| `GET /exports/:id` | Status |
| `GET /exports/:id/download` | Signed URL |
| `POST /exports/:id/schedule` | Attach cron |
| `GET /mappings` `POST /mappings` `PUT /mappings/:id` | CRUD |
| `GET /templates` | Built-in mapping templates |
| `GET /history?resource=&type=&status=&cursor=` | Job history |
| `POST /imports/bulk-cancel` | Bulk (max 100) |

All uploads use resumable multi-part to Supabase Storage; the API never proxies file bytes.

---

## 13. Permissions & Security

RBAC slugs (module 02):

| Slug | Meaning |
|---|---|
| `import.<resource>` | Import a specific resource type |
| `export.<resource>` | Export a specific resource type |
| `import.destructive` | Use Replace strategy |
| `import.manage_templates` | CRUD built-in/tenant mapping templates |
| `import.manage_mappings` | CRUD mappings |
| `import.download_files` | Download raw uploads and error reports |
| `import.delete_history` | Delete job history rows (soft) |
| `import.view_history` | List/read job history |
| `import.bulk` | Trigger bulk operations |
| `export.encrypt` | Enable customer-key encryption |

Ownership + tenant rules:
- Every job has `tenant_id` + `created_by`; RLS: `USING (tenant_id = current_setting('app.tenant_id')::uuid)`.
- Non-admins see their own jobs; admins see tenant-wide.
- Raw files stored in per-tenant, per-job Storage paths with strict RLS; downloads are signed short-lived URLs.
- AV scan required before any downstream processing.
- PII fields flagged in descriptor; export requires `export.pii` extra slug and is watermarked with actor id + timestamp.

---

## 14. Version Control Integration

- **Pre-job snapshot**: for update/upsert/replace/merge, engine records a `version` for every touched resource (or a bulk snapshot manifest) before writing.
- **Rollback**: replay snapshots in reverse; new version rows record the rollback (audit-safe, no data loss).
- **Restore**: user-initiated from history; behaves like an import with `Replace` strategy scoped to the manifest.
- **Publishing Workflow (00s)**: imported resources land in the target state (default `draft`); a workflow instance is started per row per template binding.
- **Activity Timeline (00l)**: job start, chunk completion, cancel, rollback, retry.
- **Audit Logs (11)**: `log_audit('import.completed', 'import_job', job_id, { summary })` and per destructive action.

---

## 15. Performance

- **Streaming**: never load full file in memory; parsers push rows to a bounded channel.
- **Chunk processing**: 500 rows/chunk default; auto-tuned by row size.
- **Caching**: descriptors, mappings, lookup tables cached per (tenant, version) with SWR.
- **Compression**: gzip on the wire; zstd for archive storage.
- **Pagination**: cursor-based; forbid offset > 10k on hot endpoints.
- **Query optimization**: writers use `INSERT ... ON CONFLICT` batched; exports use covering indexes and `COPY (...) TO STDOUT` for large tabular.
- **Parallel processing**: chunks within a job parallel up to `max_parallelism` (default 4, per-tenant cap); jobs across tenants unbounded.
- **Storage optimization**: raw source archived after 30d to cold bucket; error reports kept 90d.

Targets:
- Import throughput: 5k rows/sec sustained per worker for CSV of 10 cols.
- Export: 20k rows/sec for tabular.
- Preview latency: < 3 s for 100-row sample.
- Job scheduling lag p95 < 30 s.

---

## 16. Monitoring

Metrics (PostHog + Sentry + optional Prometheus):

| Metric | Type |
|---|---|
| `io.import.success_rate{resource}` | ratio |
| `io.export.success_rate{resource}` | ratio |
| `io.validation.errors{code}` | counter |
| `io.import.duration_seconds` | histogram |
| `io.export.duration_seconds` | histogram |
| `io.storage.bytes_used{tenant}` | gauge |
| `io.api.requests{route,status}` | counter |
| `io.queue.depth{lane}` | gauge |
| `io.queue.oldest_pending_seconds` | gauge |

Alerts:
- Success rate < 95% (10-min window).
- Queue depth > 500 for 10 min.
- Oldest pending > 15 min.
- Storage usage > 80% of tenant quota.

---

## 17. Logging & Auditing

| Log | Store | Retention |
|---|---|---|
| Import job lifecycle | `import_jobs` + `job_events` | 12 months hot |
| Export job lifecycle | `export_jobs` + `job_events` | 12 months hot |
| Row-level errors | `import_row_errors` (partitioned monthly) | 90 days hot |
| Validation summaries | `job_events` | with job |
| Security events (destructive, encrypted, PII export) | `audit_logs` (11) | 90d hot / 7y archive |
| Activity feed | derived read model | 90 days |
| Downloads | `job_downloads(job_id, actor_id, at)` | 12 months |

Every log carries `correlation_id` propagated from the originating request.

---

## 18. Testing Strategy

- **Unit**: parsers, mappers, transformers, validators - 100% branch coverage on pure layers.
- **Integration**: services + repositories against a test Postgres; fixtures per resource.
- **Import tests**: golden file -> golden result (CSV, XLSX, JSON, ZIP) per resource.
- **Export tests**: seed DB -> export -> parse -> assert structural equality.
- **Validation tests**: negative-path suite; every error code covered.
- **Performance tests**: k6 + synthetic 1M-row CSV; assert throughput targets.
- **Security tests**: RLS matrix in pgTAP; oversized file, malicious ZIP (zip-slip), SSRF via URL importer.
- **Regression tests**: recorded manifests replayed on every PR.

---

## 19. Scalability

- **Millions of records**: streaming + chunked writes + partitioned error table.
- **Large media libraries**: binaries never touch DB; direct Storage multipart; metadata rows batched.
- **Thousands of concurrent jobs**: per-tenant fair-share scheduler; global cap; Redis + workers when > 1k concurrent.
- **Enterprise customers**: dedicated priority lane, per-tenant quotas, per-tenant encryption keys.
- **Marketplace**: signed `.dtpkg` package importer.
- **Workflow Automation**: import/export jobs are addressable steps.
- **White-label**: per-tenant template library and branding on exported archives.
- **Multi-tenancy**: `tenant_id` on every row, RLS enforced, Storage paths partitioned per tenant.
- **Microservices migration**: engine is a bounded context; stable REST contract lets it be lifted to a standalone service.

---

## 20. Common Anti-Patterns

| Anti-pattern | Symptom | Avoidance |
|---|---|---|
| No validation | Corrupt rows land in prod | Zod at row level + pre-flight dry-run required |
| Blocking imports | UI freezes on 100k CSV | Everything > 1k rows goes to worker; sync only for preview |
| Memory overload | OOM on XLSX | Streaming parsers only; hard size caps |
| Duplicate records | Natural keys not enforced | Batch dedup + DB unique constraints + upsert strategy |
| No rollback | Bad import is unrecoverable | Pre-job version snapshot; single-click rollback |
| Poor error reporting | "Import failed" with no detail | Per-row error store + downloadable CSV report |
| No background jobs | Timeouts, retries impossible | Outbox + worker + resume from checkpoint |
| Hardcoded mappings | Every source is a code change | Metadata-driven `ResourceDescriptor` + mapping DSL |
| Zip-slip | Archive escapes destination | Canonicalize paths; reject `..` and absolute paths |
| SSRF via URL import | Worker fetches internal IP | Deny-list private ranges; DNS pinning |

---

## 21. Enterprise Best Practices

- **Architecture**: metadata-driven descriptors; engine ignorant of resources.
- **Migration**: mandatory dry-run + reconcile report before destructive strategies.
- **Performance**: measure per-descriptor throughput; publish playbooks.
- **Security**: AV, size caps, PII flags, encrypted exports, signed URLs, tenant isolation, audit on every destructive op.
- **Scalability**: partition error tables; cold-tier raw files; per-tenant quotas.
- **Maintainability**: descriptors live with their module; engine changes rarely.
- **Developer experience**: `io.simulate(descriptor, file)` returns full trace without side effects.
- **Operational excellence**: runbook per alert; DLQ + retry console; nightly reconciliation report for scheduled syncs.

---

## 22. Disaster Recovery

| Failure | Recovery |
|---|---|
| Failed import (partial) | Rollback to pre-job snapshot; retry after fixing source; DLQ for permanently bad rows |
| Failed export | Resume from cursor checkpoint; regenerate archive; signed URL reissued |
| Corrupted file | Detected by MIME/parse; job -> `failed`; user re-uploads; original retained 30d |
| Interrupted job (worker crash) | Job stays `running`; watchdog marks stale after 5x heartbeat; scheduler resumes from `last_offset` |
| Rollback | Replays version snapshots in reverse; produces new versions (audit-safe) |
| Backup recovery | Storage cross-region replication; Postgres PITR up to 7d (Supabase default); export archives kept per retention |
| Retry strategy | Exponential backoff with jitter; per-chunk idempotency; DLQ after N attempts |

Every recovery path is a first-class API action and audit event.

---

## 23. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-2)
- Objectives: schema, RLS, Storage buckets, descriptor registry.
- Deliverables: `import_jobs`, `export_jobs`, `job_events`, `import_row_errors`, `import_mappings`; policies.
- Dependencies: RBAC (02), Audit (11).
- Priority: P0. Complexity: M.
- Validation: pgTAP passes; upload -> job row created via engine only.

### Phase 2 - CSV/XLSX Import Core (Weeks 3-4)
- Objectives: streaming parsers, auto-mapping, Zod validation, single-tenant writer.
- Deliverables: `ResourceDescriptor` API + Users descriptor.
- Priority: P0. Complexity: M.
- Validation: import 100k-row CSV of users.

### Phase 3 - Job Runner + Preview (Weeks 5-6)
- Objectives: chunk orchestrator, edge fn worker, preview endpoint, progress.
- Priority: P0. Complexity: M.

### Phase 4 - Mapping UI + Templates (Weeks 7-8)
- Objectives: wizard, manual mapping, saved mapping templates.
- Dependencies: Phase 3.
- Priority: P0. Complexity: M.

### Phase 5 - Export Core (Weeks 9-10)
- Objectives: cursor exports, ZIP/gzip, signed download.
- Priority: P0. Complexity: M.

### Phase 6 - JSON/XML/YAML + ZIP Packages (Weeks 11-12)
- Objectives: additional parsers + package manifest.
- Priority: P1. Complexity: M/H.

### Phase 7 - Version Snapshots + Rollback (Weeks 13-14)
- Dependencies: Version Control (00c).
- Priority: P1. Complexity: H.

### Phase 8 - Scheduled Exports + Incremental (Weeks 15-16)
- Objectives: pg_cron bindings, cursor persistence, retries.
- Priority: P1. Complexity: M.

### Phase 9 - Media Archives (Weeks 17-18)
- Objectives: multipart binaries + sidecar metadata.
- Priority: P1. Complexity: H.

### Phase 10 - Encryption + PII Controls (Weeks 19-20)
- Priority: P1. Complexity: M.

### Phase 11 - Observability + DLQ Console (Weeks 21-22)
- Priority: P1. Complexity: M.

### Phase 12 - Publishing Workflow + Automation Hooks (Weeks 23-24)
- Priority: P2. Complexity: M.

### Phase 13 - Marketplace Package Importer (Weeks 25-26)
- Objectives: signed `.dtpkg`, sandboxed execution.
- Priority: P2. Complexity: H.

### Phase 14 - Scale-out (Weeks 27-28)
- Redis + workers, partitioning, cross-region replication.
- Priority: P2. Complexity: H.

### Phase 15 - Cloud Connectors + Cross-platform (Weeks 29-30)
- S3/GCS/SFTP destinations; WordPress/Contentful presets.
- Priority: P2. Complexity: M.

Each phase ships behind a feature flag with a validation checklist: pgTAP green, golden files replayed, k6 targets met, security review signed.

---

## 24. Future Readiness

- **Marketplace packages**: `.dtpkg` importer with signature verification, dependency resolution, install workflow (00s).
- **Plugin installers**: same package format + activation hooks.
- **Workflow definitions**: templates from 00s exported as packages, importable per tenant.
- **AI configuration import**: model registry snapshots (00r) exportable and re-importable.
- **Cross-platform migration**: adapters for WordPress, Contentful, Sanity, Ghost, Notion; each is a mapping template + optional custom transformer.
- **Cloud storage connectors**: S3/GCS/Azure/SFTP as both source and destination.
- **Scheduled synchronization**: bidirectional sync configs with conflict resolution policy.
- **Multi-tenancy**: baked in from Phase 1; per-tenant quotas and keys.
- **Enterprise customers**: dedicated lanes, custom encryption, SLA reporting.
- **Event-driven architecture**: job events emitted via outbox; future bus (Kafka/Redis Streams) consumers add zero engine coupling.

---

**Guiding principle**: the engine moves bytes; the module descriptors define meaning. That separation is what lets one team ship a stable pipeline while every module (and every future plugin) evolves its own data model without touching import/export code.
