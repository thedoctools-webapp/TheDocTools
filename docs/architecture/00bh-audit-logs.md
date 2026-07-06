# Audit Logs Platform Architecture

Status: Specification | Owner: Security & Platform Engineering | Target: GA through 2030
Related: `11-audit.md` (initial GA baseline), `01-auth-session.md`, `02-rbac.md`, `10-admin.md`, `17-observability.md`

---

## 1. Audit Logs Overview

### 1.1 Purpose
The Audit Logs module is the **single, authoritative, immutable record** of every security-, compliance-, and governance-relevant event that occurs across the SaaS platform. It exists so the business can answer, at any moment and with cryptographic confidence: *who did what, to what, from where, when, and why*.

### 1.2 Business Goals
- Pass SOC 2 Type II, ISO 27001, GDPR, and PCI DSS audits without evidence gaps.
- Reduce mean-time-to-investigate (MTTI) security incidents from days to minutes.
- Enable enterprise contracts that require tamper-evident logging and legal hold.
- Provide customer-facing "activity" surfaces that increase trust and reduce support load.
- Unlock data-residency and long-retention SKUs as revenue drivers.

### 1.3 Technical Goals
- **Immutable-by-construction**: no `UPDATE`/`DELETE` from application code, hash-chained rows.
- **Complete coverage**: every state-changing action across all modules produces an event.
- **Low-latency writes** (< 20 ms p95) that never block user-facing operations.
- **High-cardinality search** across billions of rows with sub-second p95.
- **Deterministic retention** driven by policy, not manual cleanup.
- **Multi-tenant isolation** enforced at row, query, and export layers.

### 1.4 Responsibilities
Owns: event ingestion, normalization, enrichment, storage, indexing, search, retention, archival, export, integrity verification, compliance reporting, and legal hold.

Does **not** own: business analytics (module 6), application error tracing (module 17), operational metrics (module 17), or user-facing activity feeds beyond providing the read API.

### 1.5 Module Boundaries
```
[Producers]  →  [Ingest API / DB triggers]  →  [Normalizer]
     →  [Append-only store + hash chain]  →  [Indexer]
     →  [Search / Investigation]   [Retention]   [Export]   [Verification]
```
Producers integrate via one contract (`log_audit`/CloudEvent). Consumers integrate via one contract (search API + event stream). Everything in between is owned by this module.

### 1.6 Integration Strategy
Two-way, event-driven:
- **In**: SECURITY DEFINER SQL function `log_audit()`, edge-function ingest endpoint, and DB triggers on watched tables.
- **Out**: `audit.event.created` CloudEvent on the internal bus, consumed by SIEM exporter, notification rules, anomaly detector, and compliance reporter.

---

## 2. Audit Domain Model

| Entity | Responsibility |
|---|---|
| **AuditEvent** | Immutable domain fact: an action occurred. Value object emitted by producers. |
| **AuditRecord** | Persisted, enriched, hash-chained representation of an AuditEvent in Postgres. |
| **AuditCategory** | Coarse taxonomy (auth, authz, admin, billing, api, security, system, ai, ...). |
| **AuditAction** | Fine-grained verb (`user.role.granted`, `payment.captured`, `api_key.rotated`). Reverse-DNS naming. |
| **Actor** | Identity that performed the action: `user`, `service`, `system`, `api_key`, `impersonator`. Includes `actor_id`, `actor_type`, `on_behalf_of`. |
| **TargetResource** | Entity acted upon: `{resource_type, resource_id, tenant_id, workspace_id}`. |
| **ResourceType** | Enum registry (user, workspace, tenant, subscription, api_key, tool, ...). |
| **Session** | Auth session id linking correlated actions from one login. |
| **IPAddress** | Client IP (v4/v6) plus geolocation snapshot at time of event. |
| **DeviceInformation** | UA-parsed device/browser/OS + client fingerprint hash. |
| **RequestMetadata** | HTTP method, route, request id, latency, status. |
| **ChangeSet** | `{before, after}` JSONB diff, size-capped and PII-redacted. |
| **CorrelationId** | Cross-service business correlator (e.g. checkout id). |
| **TraceId** | W3C traceparent id linking to distributed traces. |
| **RetentionPolicy** | Per category/tenant rules: hot days, warm days, cold years, legal hold flag. |
| **CompliancePolicy** | Framework tags (SOC2, ISO27001, GDPR, PCI) applied to categories. |
| **ExportJob** | Async request to produce a signed, encrypted export bundle. |
| **AuditArchive** | Cold-storage manifest referencing objects in Object Storage. |

Invariants:
- `AuditRecord` is append-only; `row_hash = sha256(prev_hash || canonical(row))`.
- Every record carries `tenant_id` (default tenant for platform-scoped events).
- `actor_id` may be null only for `system` actor_type.

---

## 3. Audit Event Categories

Category is required and drives retention, RBAC visibility, and SIEM routing.

| Category | Examples | Default Retention (hot / cold) |
|---|---|---|
| **Authentication** | `auth.login.success`, `auth.mfa.enrolled`, `auth.password.reset` | 180d / 7y |
| **Authorization** | `authz.role.granted`, `authz.permission.denied` | 180d / 7y |
| **User Activity** | `user.profile.updated`, `user.export.requested` | 90d / 2y |
| **Administrative** | `admin.tenant.suspended`, `admin.user.impersonated` | 365d / 7y |
| **Configuration** | `config.flag.updated`, `settings.branding.changed` | 365d / 7y |
| **API Requests** | `api.request` (sampled), `api.key.created` | 30d / 1y (sampled) |
| **Billing** | `billing.plan.changed`, `invoice.issued` | 365d / 10y |
| **Payments** | `payment.captured`, `payment.refunded` | 365d / 10y (PCI) |
| **Notifications** | `notification.sent`, `notification.suppressed` | 90d / 1y |
| **Storage** | `storage.object.deleted`, `storage.bucket.acl.changed` | 180d / 2y |
| **Media** | `media.asset.published` | 90d / 1y |
| **Security** | `security.tamper.detected`, `security.mfa.bypass` | 730d / 10y |
| **Integrations** | `integration.connected`, `webhook.delivery.failed` | 90d / 2y |
| **AI Platform (future)** | `ai.run.completed`, `ai.prompt.blocked` | 90d / 2y |
| **System** | `system.migration.applied`, `system.job.failed` | 90d / 2y |

Each event declares category, action, severity (`info|notice|warning|critical`), and compliance tags.

---

## 4. Audit Lifecycle

1. **Generation** | Producer builds an `AuditEvent` from domain context. Never blocks the user path — writes go through a durable queue when possible.
2. **Validation** | Schema check (Zod/JSON Schema): required fields, taxonomy membership, size limits (`diff` ≤ 32 KB, spillover to object store with `$ref`).
3. **Enrichment** | Add server-side fields: `tenant_id`, `session_id`, geo-IP, UA parse, `trace_id`, actor role snapshot.
4. **Normalization** | Canonicalize JSON (sorted keys, UTC ISO-8601 timestamps, hashed PII) so `row_hash` is reproducible.
5. **Storage** | INSERT into monthly partition of `audit_logs`. Compute `row_hash` from `prev_hash` in trigger.
6. **Indexing** | Partition-local B-tree and GIN indexes; optional external search index (OpenSearch/Meilisearch) built from CDC.
7. **Search** | Cursor-paginated API with tenant-scoped RLS.
8. **Retention** | Nightly job classifies rows by policy (hot/warm/cold/hold).
9. **Archiving** | Weekly job moves > 90d rows to `audit_log_archives`, then to Object Storage as signed Parquet bundles.
10. **Export** | On-demand `ExportJob` produces encrypted bundle with manifest + signature.
11. **Deletion (policy-based)** | Only cold-tier rows past retention AND not under legal hold are purged. Deletion itself is audited (`audit.retention.purged`).

Each stage is idempotent and re-runnable.

---

## 5. Search & Investigation Engine

- **Global search** | free-text over `action`, `entity_type`, `entity_id`, actor email hash, IP.
- **Advanced filters** | category, action, severity, actor_id, tenant_id, workspace_id, resource_type, resource_id, ip_cidr, time range, compliance tag.
- **Saved searches** | per-user, shareable within tenant with RBAC.
- **Time-based queries** | native partition pruning; presets (last 15m/1h/24h/7d/30d/custom).
- **Actor-based queries** | pivot on user, service, or api_key; shows full session timeline.
- **Organization filtering** | mandatory `tenant_id` predicate injected by RLS.
- **Correlation ID search** | resolves all events sharing a business correlator or trace id.
- **Timeline view** | chronological reconstruction with grouping by session and correlation.
- **Change history** | per-entity view: `WHERE entity_type = ? AND entity_id = ?` with rendered diffs.
- **Investigation workspace** | pinned events, notes, attachments, exportable report; itself audited.

Query engine: PostgreSQL for hot partitions (< 90d), optional OpenSearch mirror for cross-tier search and full-text at scale, Object-Storage + DuckDB for cold Parquet.

---

## 6. Compliance & Retention

- **Retention policies** | declarative rows in `retention_policies(category, tenant_id?, hot_days, warm_days, cold_years, legal_hold_default)`. Evaluated by the retention job.
- **Legal hold** | `legal_holds(id, scope_json, reason, created_by, active_from, released_at?)`. While active, matching rows are exempt from any deletion.
- **GDPR** | Article 15 export via `v_my_audit`; Article 17 handled by *pseudonymization*, not deletion (actor id replaced by tombstone, hash chain preserved).
- **SOC 2** | evidence packs generated quarterly (`compliance.pack.generated`).
- **ISO 27001** | control-mapped views (A.12.4 logging, A.16 incident mgmt).
- **HIPAA (future)** | enable BAA-scoped tenants with 6-year retention floor and PHI redaction rules.
- **PCI DSS** | payment category kept 1 year online, 10 years cold; card data never enters logs (redaction filter enforced by test).
- **Data export** | signed, AES-256-GCM encrypted bundles; customer-supplied KMS key for enterprise.
- **Data integrity verification** | scheduled recomputation of hash chain per partition; mismatch raises `security.tamper.detected` at critical severity.

---

## 7. Relationships

| Module | Relationship |
|---|---|
| Users | Every user action produces events; `v_my_audit` view for self-service. |
| Organizations / Tenants | `tenant_id` mandatory; RLS enforces isolation. |
| Teams / Workspaces | `workspace_id` captured; workspace admins see workspace-scoped view. |
| Roles | Role grants/revocations always audited; snapshot of role at event time. |
| Permissions | Denials audited (`authz.permission.denied`) with policy id. |
| Site Settings | All setting changes audited with before/after diff. |
| Branding | Theme/logo changes audited. |
| Localization | Translation approvals audited. |
| Notifications | Send/suppress/opt-out events audited. |
| Billing / Payments | Plan changes, invoices, refunds fully audited (long retention). |
| Analytics | Read-only consumer for volume metrics; does not write here. |
| API Platform | Every admin API request audited; data-plane sampled. |
| Webhooks / Integrations | Connect, rotate, delivery failures audited. |
| Administration | Impersonation, suspension, force-logout audited at critical severity. |
| Future AI Platform | Model runs, prompt injections blocked, guardrail hits audited. |

---

## 8. REST API Architecture

Base: `/api/v1/audit`.

| Method | Path | Purpose | AuthZ |
|---|---|---|---|
| GET | `/logs` | Search with filters + cursor | `audit.read` |
| GET | `/logs/:id` | View single record with rendered diff | `audit.read` |
| POST | `/exports` | Create export job | `audit.export` |
| GET | `/exports/:id` | Poll job status; signed download URL | `audit.export` |
| GET | `/retention-policies` | List | `audit.retention.read` |
| PUT | `/retention-policies/:id` | Update (audited) | `audit.retention.write` |
| POST | `/compliance/reports` | Generate SOC2/ISO/GDPR/PCI pack | `audit.compliance` |
| GET | `/stats` | Volume, category breakdown, tamper status | `audit.read` |
| GET | `/saved-searches` / `POST` | CRUD | `audit.read` |
| POST | `/archives/:id/restore` | Restore cold partition to warm | `audit.admin` |
| POST | `/verify` | Trigger integrity verification | `audit.admin` |
| POST | `/legal-holds` | Create hold | `audit.legal_hold` |

All responses cursor-paginated; no offset pagination. All mutating endpoints themselves produce audit events.

---

## 9. Database Design

Tables (Postgres, `public` schema, all with RLS + GRANTs to `authenticated` and `service_role`, no `anon` grant):

```
audit_logs (
  id uuid pk, tenant_id uuid not null,
  category text not null, action text not null, severity text not null,
  actor_type text not null, actor_id uuid, on_behalf_of uuid,
  entity_type text, entity_id text,
  session_id uuid, correlation_id text, trace_id text,
  ip inet, ip_hash bytea, ua text, device_hash bytea, geo jsonb,
  request jsonb, diff jsonb, diff_ref text,
  compliance_tags text[],
  prev_hash bytea, row_hash bytea not null,
  created_at timestamptz not null default now()
) partition by range (created_at);

audit_event_taxonomy (category, action pk, severity, description, compliance_tags[])
audit_actors_cache (actor_id pk, actor_snapshot jsonb, refreshed_at)
audit_resources_cache (resource_type, resource_id pk, snapshot jsonb, refreshed_at)
audit_sessions (session_id pk, user_id, started_at, ended_at, ip, ua)
retention_policies (id pk, category, tenant_id nullable, hot_days, warm_days, cold_years, legal_hold_default, updated_at)
legal_holds (id pk, scope jsonb, reason, created_by, active_from, released_at)
export_jobs (id pk, requested_by, tenant_id, filters jsonb, status, bundle_url, manifest_sha256, kms_key_ref, created_at, completed_at)
audit_log_archives (same schema as audit_logs; monthly partitions, moved by job)
audit_archive_manifests (id pk, partition_range, object_url, sha256, signature, row_count, created_at)
integrity_checks (id pk, partition_range, computed_at, status, mismatch_count, details jsonb)
```

Indexes on hot partitions:
- `(tenant_id, created_at desc)`
- `(tenant_id, actor_id, created_at desc)`
- `(tenant_id, entity_type, entity_id, created_at desc)`
- `(tenant_id, category, action, created_at desc)`
- GIN on `diff`, GIN on `compliance_tags`, GIN trigram on `entity_id`.

No `UPDATE` or `DELETE` policies. Only `INSERT` via `log_audit()` SECURITY DEFINER function. `SELECT` gated by `has_permission(auth.uid(), 'audit.read')` plus tenant scope.

---

## 10. Folder Structure

```
modules/audit-logs/
├── controllers/         REST handlers (search, export, retention, compliance, holds)
├── services/            Application services orchestrating use cases
├── repositories/        Postgres + OpenSearch + Object Storage adapters
├── entities/            Domain entities and value objects (AuditEvent, ChangeSet, ...)
├── dto/                 Request/response DTOs, versioned
├── validators/          Zod/JSON Schema validators for events and API input
├── middleware/          RBAC guards, tenant resolver, rate limiter, PII redactor
├── search/              Query planner, filter compiler, saved-search manager
├── retention/           Policy evaluator, hot/warm/cold classifier, purge worker
├── compliance/          Framework mappers (SOC2/ISO/GDPR/PCI), report generators
├── export/              Bundle builder, KMS encryptor, signer, manifest writer
├── archive/             Parquet writer, uploader, restore workflow
├── events/              CloudEvent emitter/consumer, SIEM exporter
├── routes/              HTTP routing table
├── config/              Category registry, default retention, feature flags
├── tests/               Unit, integration, tamper, compliance, perf suites
└── shared/              Hashing, canonicalization, redaction, geo/UA utils
```

---

## 11. Validation Rules

- **AuditEvent** | required: `category`, `action`, `severity`, `actor_type`, `tenant_id`. Action must exist in taxonomy. Severity ∈ enum.
- **Actor** | `actor_id` required unless `actor_type='system'`. `on_behalf_of` requires impersonation flag from auth.
- **Resource** | `entity_type` from registry; `entity_id` length ≤ 128.
- **Metadata** | `request.method` ∈ HTTP verbs; `request.status` 100-599; `request.latency_ms` ≥ 0.
- **IP** | valid `inet`; both v4 and v6 accepted; private ranges tagged.
- **Retention** | `hot_days` ≥ 7, `hot_days ≤ warm_days*365`, `cold_years` ≤ 25.
- **Exports** | filter time window ≤ 366 days per job (larger = chunked jobs).
- **Archives** | manifest sha256 must match on restore or restore aborts.
- **Diff size** | ≤ 32 KB inline; larger → spilled to object store, `diff_ref` set, sensitive fields redacted before spill.

---

## 12. Security

- **Immutable records** | no policies for `UPDATE`/`DELETE`; direct table `REVOKE ALL` from non-service roles; writes via SECURITY DEFINER only.
- **RBAC** | permissions: `audit.read`, `audit.export`, `audit.retention.read/write`, `audit.compliance`, `audit.legal_hold`, `audit.admin`. `super_admin` may cross tenants; all cross-tenant reads audited.
- **Encryption** | TLS in transit; Postgres encrypted at rest; archive bundles AES-256-GCM with customer or platform KMS key.
- **Tamper detection** | per-row hash chain; nightly full-partition recompute; alert on mismatch.
- **Organization isolation** | RLS `USING (tenant_id = current_setting('app.tenant_id')::uuid OR has_role(auth.uid(), 'super_admin'))`.
- **Audit integrity** | archive manifests signed with platform Ed25519 key; public key published for external verification.
- **Secure exports** | pre-signed URLs ≤ 15 min TTL; download itself audited; bundle contains manifest with hashes and signature.
- **OWASP** | ASVS L2 baseline: input validation, output encoding, rate limiting on search API, log-injection prevention (canonical JSON, no raw newline in fields).

---

## 13. Performance

- **Partitioned tables** | monthly range partitions on `created_at`; 12-month rolling online window.
- **Index optimization** | partition-local composite indexes; BRIN on `created_at` for cold partitions.
- **Search indexes** | optional OpenSearch mirror via logical replication + CDC; used only when free-text or cross-tier queries are needed.
- **Compression** | archives written as Zstd-compressed Parquet (typ. 8-20× vs raw JSON).
- **Archiving** | rows > 90d moved out of hot store; Parquet snapshots uploaded to Object Storage.
- **Caching** | Redis LRU cache for actor and resource snapshots to accelerate render; saved-search result cache for 30 s per tenant.
- **Horizontal scaling** | ingest via edge functions is stateless; DB writes are append-only, benefit from partition parallelism; downstream Kafka topic sharded by tenant.
- **Distributed storage** | Object Storage (S3-compatible) for archives; per-region buckets for residency SKUs.

Targets: ingest p95 < 20 ms, search p95 < 800 ms over 90-day window, archive job throughput ≥ 50k rows/sec/worker.

---

## 14. Monitoring

- **Audit volume** | events/sec by category and tenant; anomaly alerts on ±3σ.
- **Storage growth** | bytes/day per partition and per archive bucket.
- **Export jobs** | queue depth, success rate, p95 duration; alert on failure.
- **Search performance** | p50/p95/p99 by filter shape; slow-query log.
- **Tamper attempts** | any `UPDATE`/`DELETE` attempt on `audit_logs` (should always be zero) triggers pager.
- **Compliance status** | dashboard of retention coverage, hold count, integrity check results.
- **Retention jobs** | rows classified, moved, purged; time to complete.
- **System health** | ingest lag (queue → DB), CDC lag (DB → search index), archive lag.

All metrics exported to Grafana; alert routes defined in on-call rotation.

---

## 15. Logging & Auditing (self-observability)

The audit system itself emits structured operational logs (in `service_logs`, not `audit_logs`):

- **Security logs** | tamper detections, unauthorized read attempts.
- **Compliance logs** | report generation, framework mapping changes.
- **Export logs** | job lifecycle, download events (also mirrored as audit events).
- **Retention logs** | job runs, rows affected, holds respected.
- **Archive logs** | uploads, verifications, restores.
- **Integrity logs** | per-partition hash recomputation results.
- **Access logs** | who searched what, with filter fingerprints.
- **Administrative logs** | policy changes, hold creation, super_admin cross-tenant access.

Self-audit rule: every mutating audit-module API call also writes an audit event tagged `category='administrative'`.

---

## 16. Event-Driven Architecture

CloudEvents emitted on the internal bus (topic: `audit.*`):

| Event | Consumers |
|---|---|
| `audit.event.created` | SIEM exporter, anomaly detector, notification rules, real-time dashboards |
| `audit.log.archived` | Storage cost tracker, compliance reporter |
| `audit.export.requested` | Export worker, notification (email link when ready) |
| `audit.export.completed` | Notification, download analytics |
| `audit.retention.applied` | Compliance reporter, storage tracker |
| `audit.integrity.check.failed` | PagerDuty, security incident workflow, tenant admins |
| `audit.compliance.report.generated` | GRC dashboard, evidence vault |
| `audit.legal_hold.applied` | Retention worker (blocks purge), legal ops UI |
| `audit.verification.completed` | Compliance reporter, status page |

Bus: Postgres LISTEN/NOTIFY today; Kafka/Redpanda when volume > 5k events/sec sustained. Consumers are idempotent by event `id`.

---

## 17. Integration Strategy

Every module integrates via **one of three** patterns, chosen by criticality:

- **DB trigger** (highest guarantee) — used for `user_roles`, `subscriptions`, `feature_flags`, `tenants`, `api_keys`. The trigger calls `log_audit()`; the write and the audit share the same transaction.
- **Edge-function pass-through** — used for administrative APIs; the handler calls `log_audit` after the operation succeeds.
- **CloudEvent producer** — used for background jobs, integrations, and future AI Platform. Producer emits `domain.event`; the audit ingester subscribes and normalizes.

Module mapping is registered in `config/producers.ts` so coverage is discoverable and enforced by a CI check (every new watched table must have either a trigger or an ingester binding).

---

## 18. Testing Strategy

- **Unit** | validators, canonicalizer, hash chain, redaction, retention classifier.
- **Integration** | producer → ingest → store → search → export end-to-end per category.
- **Search tests** | filter matrix, RLS matrix (tenant A cannot see tenant B), cursor stability.
- **Compliance tests** | evidence pack contains required fields for each framework; PII redaction verified.
- **Retention tests** | simulated 5-year clock advance; hold overrides purge; purge itself audited.
- **Performance tests** | k6 ingest at 10k events/sec sustained; search benchmark over 1B synthetic rows.
- **Security tests** | attempted UPDATE/DELETE fails; unauthorized reads blocked; log-injection payloads neutralized.
- **Tamper resistance** | mutate a row via superuser out-of-band; integrity checker must flag next run.
- **Regression** | snapshot tests on canonical JSON so hash chain remains stable across releases.

CI gate: coverage ≥ 90% on `audit-logs` module; tamper test mandatory in release pipeline.

---

## 19. Scalability

- **Billions of events** | monthly partitioning + BRIN on cold partitions keeps storage and query costs linear.
- **Millions of users** | ingest is stateless; DB writes append-only with no contention.
- **Enterprise customers** | dedicated retention policies, KMS keys, and export SLAs per tenant.
- **Multi-tenant** | RLS + `tenant_id` in every index; noisy-neighbor mitigated by per-tenant token buckets on search API.
- **Global regions** | per-region ingest and storage; cross-region replication for DR only; residency SKU pins tenant to region.
- **Horizontal scaling** | Kafka partitions by `tenant_id`; workers scale on consumer lag.
- **Distributed storage** | Object Storage for archives with lifecycle rules (Standard → IA → Glacier).
- **Microservices migration** | current in-app module exposes a stable HTTP + event contract, so extraction to a standalone `audit-service` is a lift-and-shift, not a rewrite.

---

## 20. Common Anti-Patterns

| Anti-pattern | Consequence | Mitigation |
|---|---|---|
| Mutable audit records | Loss of forensic value, audit failure | Revoke UPDATE/DELETE; hash chain; SECURITY DEFINER writes only |
| Incomplete event logging | Blind spots during incidents | CI-enforced producer registry; DB triggers for critical tables |
| Poor search capabilities | Investigations take days | Composite + GIN indexes, saved searches, optional OpenSearch mirror |
| Weak retention policies | Compliance fines, storage blowup | Declarative policies, automated jobs, legal hold |
| No correlation IDs | Cannot reconstruct workflows | Mandatory `correlation_id` + `trace_id` propagation |
| Ignoring compliance | Failed audits, lost enterprise deals | Framework mappers, evidence packs, integrity verification |
| Weak access controls | Insider data leaks | Fine-grained permissions, cross-tenant reads audited |
| Poor performance | Ingest backpressure impacts UX | Async ingest, partitioning, backpressure metrics, autoscaled workers |
| Logging PII/secrets | Regulatory breach | Redaction middleware + unit tests that fail on leaked patterns |
| Blocking user path on audit write | Latency spikes | Producer writes to durable queue; DB trigger path stays lean |

---

## 21. Enterprise Best Practices

- **Architecture** | one contract in, one contract out; append-only storage; hash-chained integrity.
- **Compliance** | map every category to controls; generate evidence continuously, not at audit time.
- **Security** | zero-trust ingestion (validate producer identity), least-privilege reads, KMS-encrypted exports.
- **Forensic readiness** | correlation + trace ids mandatory; investigation workspace preserves chain of custody.
- **Performance** | partition early, index for actual query shapes, offload full-text to a purpose-built engine.
- **Scalability** | design ingest as horizontally scalable from day one, even if v1 is single-node.
- **Maintainability** | taxonomy stored as data, not code; new events require only a row + a producer binding.
- **Operational excellence** | pager on tamper detection and ingest lag; runbooks for every alert.
- **Governance** | policy changes reviewed by security + legal; every policy change audited.

---

## 22. Implementation Roadmap

### Phase 1 | Foundation (GA baseline exists)
- Objectives: harden immutable store, formalize taxonomy, tenant-scoped RLS.
- Deliverables: `audit_logs` partitioned monthly, `log_audit()` SECURITY DEFINER, taxonomy table, RBAC permissions, `v_my_audit`.
- Dependencies: RBAC (module 2), Tenants (module 16).
- Priority: P0 | Complexity: M.
- Validation: pgTAP tamper tests pass; RLS matrix green; ingest p95 < 20 ms.

### Phase 2 | Search & Investigation
- Objectives: advanced filters, saved searches, timeline, change history.
- Deliverables: search API, saved-search table, investigation workspace UI hooks.
- Dependencies: Phase 1.
- Priority: P0 | Complexity: M.
- Validation: search p95 < 800 ms over 90 days; RLS enforced in every query path.

### Phase 3 | Retention, Archive, Legal Hold
- Objectives: automated tiering and holds.
- Deliverables: `retention_policies`, `legal_holds`, archive worker to Parquet+Object Storage, manifest signing.
- Dependencies: Object Storage, KMS.
- Priority: P0 | Complexity: L.
- Validation: 5-year clock simulation; hold blocks purge; manifests verify.

### Phase 4 | Compliance & Export
- Objectives: SOC2/ISO/GDPR/PCI evidence + customer exports.
- Deliverables: report generators, export job pipeline, encrypted bundles, download endpoint.
- Dependencies: Phase 3.
- Priority: P1 | Complexity: M.
- Validation: sample packs reviewed by external auditor; PII redaction tests pass.

### Phase 5 | Event Bus & SIEM
- Objectives: real-time downstream consumers.
- Deliverables: CloudEvent emitter, SIEM exporter (Splunk HEC / Datadog), Kafka option.
- Dependencies: Phase 1.
- Priority: P1 | Complexity: M.
- Validation: end-to-end lag < 5 s p95; consumer idempotency verified.

### Phase 6 | AI & Advanced Governance
- Objectives: anomaly detection, predictive risk, governance dashboard.
- Deliverables: streaming detector, risk scoring, GRC dashboard, cross-region replication.
- Dependencies: Phase 5, AI Platform.
- Priority: P2 | Complexity: L.
- Validation: benchmarked detection precision/recall; DR failover exercise.

---

## 23. Future Readiness

- **AI-powered threat detection** | stream `audit.event.created` into a detector emitting `security.anomaly.detected` with confidence scores; feedback loop from analyst dispositions.
- **SIEM integration** | pluggable exporters (Splunk, Datadog, Sentinel, Chronicle) via the event bus; per-tenant routing.
- **Distributed event streaming** | migrate bus to Kafka/Redpanda with tenant-partitioned topics when > 5k events/sec sustained.
- **Cross-region replication** | logical replication of hot partitions to a DR region; residency-aware routing.
- **Compliance automation** | continuous control monitoring; auto-generated evidence for Vanta/Drata-style tools.
- **Enterprise governance dashboard** | tenant-facing view of coverage, integrity, holds, exports.
- **Real-time security analytics** | materialized views + Grafana Live for ops; per-tenant analyst UI.
- **Blockchain-based verification (optional)** | anchor daily manifest hashes to a public chain for tamper-evident third-party proof; opt-in per tenant.
- **Advanced forensic tools** | timeline reconstruction, graph view of actor↔resource relationships, exportable case files.
- **Predictive risk detection** | per-actor risk score derived from behavior baselines; feeds adaptive step-up auth.

The module's stable contracts (ingest function, event schema, search API) make each of these additive without breaking existing consumers.
