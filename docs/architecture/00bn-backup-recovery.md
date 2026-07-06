# Backup & Recovery Platform Architecture

Owner: Principal DR / SRE Architecture
Audience: SRE, Platform, DBA, Security, Compliance, DevOps
Horizon: 2026 -> 2030
Stack of record: Supabase (Postgres 15, Storage, Edge Functions) | Vercel | future Docker/Kubernetes, Redis, Kafka, S3-compatible object storage, multi-region.

Companion to `00bl-production-deployment.md` and `00bm-monitoring-observability.md`. Every decision below is chosen for a specific reason: reduce Recovery Point Objective (RPO), reduce Recovery Time Objective (RTO), or reduce blast radius during a disaster. No decorative complexity.

---

## 1. Backup Platform Overview

### 1.1 Purpose
Guarantee that every piece of business-critical state (relational data, object storage, configuration, secrets, code, infrastructure definitions, audit trails, AI artifacts) can be restored, in a known-good, integrity-verified, cryptographically-attested form, within contractual RPO/RTO, from at least two geographically independent locations, even when the primary provider, region, or an attacker have compromised the live environment.

### 1.2 Business Goals
- Enterprise trust: pass SOC 2 CC7.5, ISO 27001 A.12.3, GDPR Art. 32, PCI DSS 12.10 evidence with automated proof.
- Contractual continuity: meet published SLA (99.9% -> 99.99% road-mapped) with defined RPO/RTO tiers per data class.
- Ransomware resilience: recover from destructive events (mass delete, encryption attack, malicious admin) without paying.
- Customer confidence: per-tenant, self-serve, point-in-time restore for enterprise plans.

### 1.3 Technical Goals
- Automated, immutable, encrypted, verified backups for every stateful surface.
- Cross-region, cross-account, cross-provider replication (avoid single-vendor blast radius).
- Continuous restore validation (a backup that has never been restored does not exist).
- Declarative policy: retention, cadence, geography, encryption class are code, not clicks.
- Zero-trust operator model: no single human can both mutate and delete backups.

### 1.4 Responsibilities
| Responsibility | Owner |
|---|---|
| Snapshot orchestration | Backup control plane |
| Encryption + KMS | Security platform |
| Object placement + immutability | Storage platform |
| Restore + DR drills | SRE |
| Policy authorship | Data owners + Compliance |
| Runbooks + on-call | SRE + Incident Command |

### 1.5 Module Boundaries
The Backup platform OWNS: snapshot workflow, catalog, restore engine, validation, DR orchestration, retention.
The Backup platform CONSUMES: KMS (Security), object storage (Storage platform), Postgres primitives (Database), event bus (Kafka future), IAM (RBAC), observability (Monitoring).
The Backup platform DOES NOT own: business schema, application deployment, tenant lifecycle, audit log write-path (only its restore).

### 1.6 Integration Strategy
- Today (managed phase): Supabase PITR + logical dumps + Storage object versioning replicated to an independent S3-compatible bucket in a different provider/region; secrets snapshotted via encrypted export; IaC in Git (already durable).
- Tomorrow (self-hosted phase): pgBackRest for physical + WAL streaming, Velero for Kubernetes state, MinIO/S3 with Object Lock (WORM), Vault for KMS, Argo Workflows for orchestration, all wired into Kafka events.
- The control-plane API is stable across both phases so tooling, runbooks, and DR drills survive the migration.

---

## 2. Backup Domain Model

Every entity is normalized so policies can be authored once and reused across resource classes.

```
BackupPolicy 1---N BackupSchedule
BackupPolicy 1---1 RetentionPolicy
BackupPolicy 1---1 ReplicationPolicy
BackupPolicy 1---N BackupJob
BackupJob    1---1 BackupSnapshot
BackupSnapshot 1---N BackupArchive        (per storage location)
BackupSnapshot 1---N IntegrityCheck
BackupSnapshot 1---N RestorePoint         (PITR granularity)
RestoreJob   N---1 RestorePoint
RecoveryPlan 1---N RecoveryStep
RecoveryPlan 1---N DisasterRecoverySite
RecoveryValidation N---1 RestoreJob
BackupCatalog 1---N BackupSnapshot        (searchable index)
RecoveryAuditRecord N---1 (BackupJob | RestoreJob | RecoveryPlan)
```

Entity responsibilities:
- **BackupJob** — a single execution instance of a policy against a resource at a point in time. Has status, timing, bytes, checksum, KMS key id, error.
- **BackupPolicy** — declarative contract: what to protect, how often, how long, where, encryption class, RPO/RTO tier.
- **BackupSchedule** — cron-like trigger under a policy; supports jitter and blackout windows.
- **BackupSnapshot** — the immutable logical artifact produced by a job; addressed by content hash.
- **BackupArchive** — a physical copy of a snapshot in one storage location (region/provider/tier). Multiple archives per snapshot enforce the 3-2-1 rule.
- **RestoreJob** — an execution of a restore against a target environment; parameterized by RestorePoint.
- **RestorePoint** — the addressable "when" of recovery — for PITR this is a timestamp within a WAL window; for snapshot-only classes it maps 1:1 to a BackupSnapshot.
- **RecoveryPlan** — ordered playbook binding resources, policies, dependencies, RTO/RPO targets, and failover topology.
- **RecoveryPolicy** — automation rules: auto-failover conditions, approvals required, notification routing.
- **RetentionPolicy** — Grandfather-Father-Son style rules + legal-hold overrides.
- **ReplicationPolicy** — geography, providers, minimum copies, sync vs async, Object Lock mode.
- **DisasterRecoverySite** — a target environment (region, cloud, on-prem) with capability metadata (hot/warm/cold).
- **RecoveryValidation** — automated proof a restore succeeded (row counts, checksums, application smoke).
- **IntegrityCheck** — periodic cryptographic re-verification of stored archives.
- **BackupCatalog** — the searchable index (by tenant, resource, time, policy) enabling self-serve restore.
- **RecoveryAuditRecord** — immutable audit event for every backup/restore/policy mutation, sinked to the audit module.

---

## 3. Protected Resources

Each resource gets a **Data Class** (Tier 0 mission-critical -> Tier 3 ephemeral) which drives RPO/RTO/geography.

| Resource | Class | Mechanism | RPO | RTO | Notes |
|---|---|---|---|---|---|
| PostgreSQL (transactional) | T0 | PITR (WAL) + daily logical dump + weekly physical base | <= 1 min | <= 30 min | Two-region replica; pgBackRest in self-host phase |
| Supabase Storage buckets | T0/T1 | Versioning + async replication to independent provider, Object Lock | <= 5 min | <= 1 h | Server-side encryption + client-side envelope for T0 tenant assets |
| User uploads (media) | T1 | Same as Storage; per-tenant prefixes | <= 15 min | <= 4 h | Hash on ingest; dedupe on cold tier |
| Application config (site_settings, tenant_themes) | T1 | Included in Postgres backups + nightly JSON export to object store | <= 1 h | <= 1 h | Human-readable exports simplify DR bootstrap |
| Secrets & env vars | T0 | Vault snapshots (future); today: encrypted export of secret manifest signed by DR key held offline | <= 24 h | <= 30 min | Never in same KMS scope as data |
| Audit logs | T0 (compliance) | Postgres PITR + monthly Storage archive (already spec'd in 11-audit.md) with Object Lock 7y | <= 1 min | <= 1 h | Legal hold overrides retention |
| Notification templates | T2 | Postgres backups + Git mirror | <= 1 h | <= 4 h | Templates also in code repo |
| Branding assets | T2 | Storage replication | <= 1 h | <= 4 h | |
| Localization bundles | T2 | Git + Storage | <= 24 h | <= 4 h | Source of truth is Git |
| Analytics rollups (events_daily, page_views_daily) | T2 | Postgres backups; raw events T3 | <= 24 h | <= 24 h | Raw events reproducible from rollup + logs |
| Infrastructure (Terraform, Helm, K8s manifests) | T0 | Git + signed release artifacts + state file backups in object store with versioning | <= 5 min | <= 2 h | State file is the crown jewel; encrypt separately |
| AI models & prompts (future) | T1 | Model registry snapshots (S3), prompts in Postgres | <= 1 h | <= 4 h | Content-addressed by SHA256 |

Rationale: separating classes lets us spend money proportional to risk instead of paying T0 costs for T2 data.

---

## 4. Backup Lifecycle

```
   Policy Assignment
        |
        v
   Scheduling  --(cron + jitter, blackout windows)
        |
        v
   Snapshot Creation --(app-quiesce hook, consistent read)
        |
        v
   Compression (zstd) --(ratio vs CPU tradeoff, tunable per class)
        |
        v
   Encryption (AES-256-GCM, per-snapshot DEK wrapped by KMS CMK)
        |
        v
   Integrity Validation (SHA-256 + Merkle tree per chunk)
        |
        v
   Replication (async fan-out to N locations; sync for T0 to secondary region)
        |
        v
   Catalog Registration (searchable, tenant-scoped)
        |
        v
   Retention Evaluation (GFS + legal hold)
        |
        v
   Restore Testing (scheduled sample restore -> throwaway env)
        |
        v
   Archival (transition to cold tier by age)
        |
        v
   Deletion (policy-driven, two-person + delay for T0, audited)
```

Stage notes:
- **Quiesce hook**: for Postgres we rely on MVCC + WAL; for application state we call a `pre-backup` webhook to flush buffers (analytics batches, notification outbox).
- **Encryption**: envelope encryption is mandatory. DEK generated per snapshot, wrapped by a KMS Customer Master Key that is region-scoped; secondary region has its own CMK, and archives are re-wrapped on replication.
- **Integrity**: chunk-level Merkle tree stored alongside archive; enables partial restore + tamper localization.
- **Retention**: GFS defaults — 7 daily, 4 weekly, 12 monthly, 7 yearly for T0; tunable per policy. Legal hold overrides deletion and is set/cleared only by Compliance role.
- **Deletion**: two-person rule for T0 deletions; a mandatory 7-day soft-delete grace on immutable tier gives an "undo" against insider threat.

---

## 5. Backup Engine

Design supports every backup mode; policies pick.

- **Full backups** — periodic (weekly baseline for Postgres physical), used as restore anchor.
- **Incremental** — changed blocks since last incremental; smallest footprint, longest restore chain.
- **Differential** — changes since last full; balances footprint and restore time.
- **Continuous** — WAL streaming for Postgres, CDC (Debezium via Kafka in future) for other stores.
- **PITR** — recovery to any second within retention window using base + WAL replay. Target: <= 1 min RPO for T0.
- **Snapshot backups** — filesystem/volume snapshots (EBS, CSI VolumeSnapshot) for Kubernetes stateful sets in self-host phase; used for fast local rollback, never as sole DR.
- **Application-aware backups** — pre/post hooks per service (e.g., flush AI run queue, checkpoint webhook outbox) to guarantee referential consistency across systems.
- **Cross-region replication** — async by default (RPO tunable), sync for T0 audit logs where regulatory RPO=0 required. Prefer cross-provider (Supabase primary + independent S3-compatible secondary) to defeat provider-level failures.
- **Immutable storage** — Object Lock in Compliance mode (or Governance for lower tiers) with configurable retention; prevents ransomware and rogue-admin deletion.

---

## 6. Disaster Recovery

### 6.1 Objectives (published, per class)
| Class | RPO | RTO | Availability target |
|---|---|---|---|
| T0 | 1 min | 30 min | 99.99% |
| T1 | 15 min | 4 h | 99.95% |
| T2 | 24 h | 24 h | 99.9% |
| T3 | 7 d | 72 h | best-effort |

### 6.2 Topology
- **Hot standby** (T0 write-path in Phase 3+): active-passive Postgres logical replica in secondary region, promoted by orchestrator on failover.
- **Warm standby** (default now): infrastructure declared in IaC, data restorable in < RTO; not running.
- **Cold standby**: archives only; used for T2/T3 and for a third, cross-provider copy of T0.

### 6.3 Failover
- Triggered by SLO breach (multi-signal: synthetic + provider status + internal health) with human confirm for automatic promotion (T0), fully automated for stateless tiers.
- DNS steering via low-TTL provider-level failover; feature flags cut traffic gradually.
- Application enters read-only maintenance mode (see `00bi-maintenance-mode.md`) during promotion.

### 6.4 Failback
- Never automatic. Requires: primary healthy for >= 24 h, delta replayed, reconciliation report signed by SRE + Data owner. Failback is a scheduled maintenance event, not an incident response.

### 6.5 Regional Recovery
- Full runbook per region pair (primary/secondary), rehearsed quarterly.
- Bootstrap order codified: KMS -> Networking -> Postgres -> Storage -> Secrets -> App -> Async workers -> Public API -> DNS.

### 6.6 Disaster Simulation
- **GameDay** every quarter: full region loss simulated in staging with production-shaped data.
- **Chaos schedule**: monthly targeted faults (WAL corruption, single-tenant delete, KMS key rotation failure).
- Every drill produces a scored report; failed drills block the next release train.

### 6.7 Recovery Automation
- Argo Workflows (self-host phase) or dedicated orchestrator edge functions (now) execute Recovery Plans; every step is idempotent and emits events. Manual approvals are first-class steps, not out-of-band chats.

---

## 7. Relationships

- **Monitoring** — every job emits metrics; alerts are SLO-driven, never per-run.
- **Audit Logs** — every mutation (policy edit, restore, deletion) writes to `audit_logs` via `log_audit()`; audit logs are themselves T0 backed up.
- **Notifications** — backup failures, DR activations, drill results routed via the notification platform (`00bg`).
- **Administration** — admin UI is a read-heavy surface over the catalog; destructive actions require step-up auth + two-person approval for T0.
- **Users / Organizations** — self-serve tenant restore is scoped by tenant_id, guarded by RBAC + step-up MFA.
- **API Platform** — a stable REST + webhook surface for enterprise customers to trigger and observe restores.
- **Storage** — the Backup platform is the largest single consumer; lifecycle rules live under Backup ownership.
- **Analytics** — backup KPIs (success rate, RTO/RPO adherence, restore drill pass rate) surfaced in the SRE dashboard.
- **Maintenance Mode** — restores of T0 primary force read-only; coordinated via the maintenance module's kill-switch.
- **Future AI Platform** — model registry and prompt store are first-class protected resources; recovery includes provenance re-attestation.

---

## 8. REST API Architecture

Namespace `/api/v1/backup`. All endpoints require `backup.*` permission slugs (see `02-rbac.md`); destructive endpoints additionally require step-up MFA and two-person approval for T0.

| Verb | Path | Purpose | Permission |
|---|---|---|---|
| POST | `/policies` | Create backup policy | `backup.policies.write` |
| GET  | `/policies` | List policies | `backup.policies.read` |
| PATCH| `/policies/{id}` | Update policy | `backup.policies.write` |
| POST | `/jobs` | Trigger ad-hoc backup | `backup.jobs.run` |
| GET  | `/jobs/{id}` | Job status | `backup.jobs.read` |
| GET  | `/catalog` | Search snapshots (tenant, resource, time) | `backup.catalog.read` |
| POST | `/restores` | Create restore job (target env + point) | `backup.restore.run` |
| GET  | `/restores/{id}` | Restore status | `backup.restore.read` |
| GET  | `/replication` | Replication lag + copy health | `backup.replication.read` |
| POST | `/recovery-plans` | Author recovery plan | `backup.plans.write` |
| POST | `/recovery-plans/{id}/execute` | Execute plan (drill or real) | `backup.plans.execute` |
| GET  | `/validations` | Validation reports | `backup.validation.read` |
| POST | `/legal-holds` | Apply/clear legal hold | `compliance.legalhold` |

Cross-cutting: cursor pagination, `Idempotency-Key` mandatory on all POST, webhook notifications on job state transitions, RFC 7807 problem responses, per-tenant rate limits.

---

## 9. Database Design

Only the Backup control-plane tables live in application Postgres. Archives live in object storage; the DB just indexes them.

Tables (all in `public`, tenant-scoped where applicable, standard `created_at/updated_at`, RLS on):

- `backup_policies (id, tenant_id, name, resource_type, data_class, encryption_key_id, config jsonb)`
- `backup_schedules (id, policy_id, cron, timezone, jitter_seconds, blackout jsonb, enabled)`
- `backup_jobs (id, policy_id, tenant_id, resource_ref, status, started_at, finished_at, bytes, sha256, error, kms_key_id)`
- `backup_snapshots (id, job_id, content_hash UNIQUE, size_bytes, chunk_manifest_ref, engine, engine_version)`
- `backup_archives (id, snapshot_id, provider, region, bucket, object_key, storage_class, immutable_until, encryption_key_id)`
- `restore_jobs (id, restore_point_id, target_env, requested_by, status, started_at, finished_at, verification_ref)`
- `restore_points (id, snapshot_id, pit_timestamp, resource_ref)`
- `recovery_plans (id, name, tenant_id, definition jsonb, version, approved_by, approved_at)`
- `retention_policies (id, policy_id, gfs jsonb, legal_hold bool, min_copies int, min_geographies int)`
- `replication_policies (id, policy_id, destinations jsonb, mode enum(sync|async), object_lock_mode enum(compliance|governance|none))`
- `validation_reports (id, restore_job_id, checks jsonb, passed bool, notes)`
- `recovery_audit (id, actor_id, action, entity_type, entity_id, diff jsonb, created_at)` — mirrored to global `audit_logs`.

Indexing highlights: `backup_jobs(policy_id, started_at desc)`, `backup_archives(snapshot_id)`, `backup_archives(immutable_until) WHERE immutable_until IS NOT NULL`, `restore_points(resource_ref, pit_timestamp desc)`, `backup_snapshots(content_hash)` for dedupe.

RLS: tenant-scoped SELECT; write restricted to `backup.*` slugs; DELETE forbidden from client — deletion happens only via SECURITY DEFINER function under two-person approval.

Every `CREATE TABLE` ships with GRANT + ENABLE RLS + policies in the same migration (repo convention).

---

## 10. Folder Structure (infrastructure repository)

```
infra/backup/
  backup/            # snapshot orchestration workflows (Argo, edge functions)
  recovery/          # recovery plan definitions + orchestrators
  restore/           # restore workers, adapters per resource type
  replication/       # cross-region/provider replicators + reconciliation
  policies/          # declarative YAML policies per resource class
  scheduler/         # cron authority, jitter, blackout windows
  catalog/           # catalog service + search indexers
  validation/        # restore verifiers, checksum walkers, smoke suites
  encryption/        # KMS adapters, envelope helpers, key rotation jobs
  storage/           # object-store abstraction, lifecycle rules, Object Lock config
  retention/         # GFS evaluators, legal-hold service, deletion approvals
  automation/        # DR playbooks, failover controllers, GameDay drivers
  monitoring/        # metrics exporters, SLO burn dashboards, alerts
  scripts/           # break-glass tools (offline restore, key recovery)
  tests/             # unit, integration, drill scenarios, chaos suites
  documentation/     # runbooks, RTO/RPO catalog, evidence artifacts
  shared/            # types, event schemas, IAM policy modules, IaC modules
```

Rationale: mirrors runtime responsibilities so ownership boundaries are obvious in code review; policies are declarative and diff-able; `scripts/` is tightly scoped and access-controlled because it contains break-glass tooling.

---

## 11. Validation Rules

Enforced at policy-authoring time (CI + admission controller) so bad policies never ship:

- **Backup Policy** — must reference a known resource_type; must specify data_class; encryption_key_id must exist and be in the correct region; schedule must exist.
- **Schedule** — cron parses; jitter <= 25% of interval; blackouts do not exceed 12h; at least one execution per RPO window.
- **Recovery Plan** — every referenced resource has an active policy; step DAG has no cycles; total estimated RTO <= target RTO; approvals recorded.
- **Retention** — min_copies >= 2 for T0/T1; min_geographies >= 2 for T0; legal_hold cannot be shortened; GFS math yields at least the class-mandated minimum history.
- **Restore Points** — timestamp within an available WAL window; resource still exists or target env accepts create.
- **Replication** — at least one destination in a distinct provider for T0; sync mode only permitted where latency budget < 20 ms.
- **Integrity** — every archive has a Merkle root; checks scheduled at least monthly for cold, weekly for warm.
- **Encryption Keys** — CMK must have rotation enabled; access policy limited to the Backup service principal + break-glass role; DEKs never persisted unwrapped.

---

## 12. Security

- **Encrypted at rest**: AES-256-GCM per-snapshot DEK, wrapped by KMS CMK; separate CMK per region and per tenant class for T0.
- **Encrypted in transit**: TLS 1.3 everywhere; mutual TLS between control plane and workers in self-host phase.
- **Immutable storage**: Object Lock (Compliance mode) for T0; disables even root delete for the retention window; a nation-state-level attacker with cloud credentials still cannot erase the last-known-good.
- **Key Management**: dedicated KMS scope for Backup, distinct from application data. DR key material escrowed in an offline HSM + Shamir-split among officers (2-of-3) — enables recovery when live KMS is destroyed.
- **Access Control (RBAC)**: slugs `backup.*` layered on the existing RBAC (`02-rbac.md`). Least-privilege service accounts; humans never hold static credentials.
- **Two-person integrity**: T0 delete, legal-hold clear, key destroy, and restore-to-production all require two distinct approvers with step-up MFA. Recorded in `recovery_audit` + global audit_logs.
- **Backup Isolation**: backup network + storage account is separate trust boundary from production. Compromise of prod does not grant write to backup.
- **Tamper Detection**: hash chain over `recovery_audit` (planned pattern already noted in `11-audit.md`); Merkle-root re-verification on schedule; alerts on any drift.
- **Zero Trust**: no implicit trust between control plane, workers, KMS, storage; every call authenticated + authorized + logged.
- **OWASP alignment**: ASVS L2 baseline for the control-plane API; L3 for T0 destructive endpoints.
- **Ransomware playbook**: assume prod DB is malicious; restore into an isolated network, scan, then promote. Immutable copies + air-gapped tertiary make paying unnecessary.

---

## 13. Performance

- **Incremental + block-level dedup** cuts nightly volume by an order of magnitude for typical SaaS write patterns.
- **Compression**: zstd level 3 default; level 9 for cold-tier transitions.
- **Deduplication**: content-hashed chunks (variable-size CDC) at snapshot layer; shared across tenants only when a customer-neutral namespace applies (never mixes tenant data).
- **Parallel processing**: partition Postgres logical dumps by table + schema; parallel chunk upload with backpressure to protect production.
- **Network optimization**: same-region backup path uses private endpoints; cross-region uses provider backbones with resumable transfers; TCP BBR where controllable.
- **Storage tiering**: hot (7d), warm (90d), cold (1y), archive (7y). Lifecycle rules automated.
- **Backup windows**: T0 continuous (no window); T1/T2 windows negotiated with peak traffic + scheduled with jitter to avoid stampedes.
- **Resource scheduling**: workers are Kubernetes Jobs (self-host phase) with resource requests/limits so backups never starve production.
- **Restore-first tuning**: we optimize for restore time, not backup time — a 30-min slower nightly is fine if it halves restore time.

---

## 14. Monitoring

Signals wired into the observability platform (`00bm-monitoring-observability.md`):

- `backup.job.success_ratio{policy}` (SLO: >= 99% weekly).
- `backup.job.duration_seconds{policy}` (histogram; alert on p95 drift).
- `backup.rpo.actual_seconds{class}` (gauge; alert on breach of class target).
- `restore.job.success_ratio` (SLO: 100% for drills).
- `restore.rto.actual_seconds{class}` (per drill).
- `replication.lag_seconds{destination}` (alert on breach; T0 < 60s).
- `integrity.check.failures_total` (alert on any).
- `dr.readiness_score` composite (last drill age, replication health, key rotation status).
- `storage.backup.bytes{tier}` for cost governance.
- `backup.immutable.retention_remaining_seconds` (alert if any archive nearing lock expiry while still under legal hold).

Every dashboard filterable by tenant, region, class. Alert policy: SLO burn > 2x for 1h -> page; single-run failure -> ticket unless SLO burning.

---

## 15. Logging

All logs structured JSON with `trace_id`, `tenant_id`, `resource_ref`, `policy_id`, `job_id`:

- **Backup logs** — start/finish, bytes, chunks, dedupe ratio, KMS key id.
- **Restore logs** — plan, steps, decision points, approvals, verification outcomes.
- **Recovery logs** — DR plan executions, failovers, failbacks, per-step timings.
- **Validation logs** — checksum results, sample restore comparisons.
- **Replication logs** — source/dest, bytes, lag, retries.
- **Security logs** — key access, permission denials, two-person approvals.
- **Audit logs** — mirrored into central `audit_logs` (immutable, 7y for T0-related events).
- **Compliance logs** — evidence exports (SOC 2 / ISO 27001) generated monthly; signed manifests archived.

Logs never contain plaintext data or DEKs; PII in error contexts is hashed.

---

## 16. Event-Driven Operations

Event bus: today Supabase realtime + edge-function fan-out; future Kafka topic `backup.events.v1`. Schemas versioned; CloudEvents envelope.

| Event | Producer | Consumers |
|---|---|---|
| `backup.started` | Backup engine | Monitoring, audit, notification (silent) |
| `backup.completed` | Backup engine | Catalog indexer, replication trigger, monitoring, notification (digest) |
| `backup.failed` | Backup engine | On-call notification, incident automation, retry controller |
| `restore.requested` | API | Approval workflow, audit, notification |
| `restore.completed` | Restore engine | Validation runner, notification, catalog |
| `replication.completed` | Replicator | Catalog (archive registration), monitoring |
| `integrity.validation.failed` | Validator | On-call, incident automation, forensic snapshot pin |
| `recovery.test.completed` | Drill orchestrator | Compliance evidence store, dashboards, notification |
| `disaster.recovery.activated` | DR orchestrator | Status page, notification broadcast, maintenance-mode module, exec bridge |

Consumers are independent + idempotent; every event carries a stable id + causation id for correlation.

---

## 17. Testing Strategy

- **Backup tests** — unit tests for chunkers, encryptors, catalog writers; integration tests against ephemeral Postgres + MinIO.
- **Restore tests** — nightly automated: pick random T1 snapshot, restore into throwaway namespace, run smoke suite, tear down. Failures page.
- **Recovery tests** — weekly for T0 sample tenants; monthly full-tenant restore validated by row counts + hash of critical tables.
- **DR drills** — quarterly GameDay simulating region loss end-to-end; annually a full failover to secondary region with real traffic subset.
- **Performance tests** — synthetic 1 TB dataset; measure backup + restore times per class; track regressions.
- **Security tests** — attempt privileged deletes, tamper with archive bytes, revoke KMS key mid-restore; all must fail safely + alert.
- **Integrity tests** — Merkle re-verification on schedule; random-seek sampling.
- **Regression tests** — every backup engine change replays prior snapshots to prove restore compatibility (backwards N versions).
- **Chaos engineering** — kill workers mid-backup, delay KMS, throttle destination, corrupt WAL segment; all covered by chaos suites executed on a schedule.

A restore that has not been proven within its RPO test window is treated as broken.

---

## 18. Scalability

- **Petabyte scale**: chunked, deduped, tiered storage; catalog indexed on content hash; cold tier is cheapest object-lock storage; hot tier only for recent restore likelihood.
- **Millions of users**: per-tenant policies but shared engine; horizontal scaling of workers via Kubernetes; queue-driven so ingress bursts flatten.
- **Enterprise customers**: dedicated policies, dedicated KMS keys, per-tenant retention overrides, per-tenant DR runbooks.
- **Multi-tenant SaaS**: tenant_id is a first-class dimension in every table + metric + log.
- **Global regions**: policy specifies allowed regions (data-residency compliant, e.g., EU-only tenants).
- **Cross-region replication**: async default; async lag SLO monitored; sync opt-in for T0 compliance.
- **Distributed storage**: S3-compatible abstraction so we can span AWS, GCP, Cloudflare R2, on-prem MinIO simultaneously.
- **Hybrid cloud**: workers can run on-prem or in cloud; control plane is cloud-hosted; storage federation defined by policy, not by code.

---

## 19. Common Anti-Patterns

| Anti-pattern | Why it fails | Our defense |
|---|---|---|
| No restore testing | Backups silently rot; discovered during real incident | Nightly automated restores; failed drill blocks releases |
| Single backup location | One provider / region loss = total loss | 3-2-1 rule enforced by ReplicationPolicy validation; cross-provider mandatory for T0 |
| No encryption | Regulatory + breach exposure | AES-256-GCM + envelope + KMS; policy rejects unencrypted |
| Weak retention | Ransomware discovered late has nothing older to restore | GFS defaults + legal-hold + immutable Object Lock |
| Ignoring RPO/RTO | Recovery misses SLA under real pressure | Published class targets, measured every drill, alerts on breach |
| No integrity validation | Bit-rot; silent corruption | Merkle trees + scheduled re-verification |
| Manual backups | Human forgets; inconsistent metadata | Declarative policies + admission controller; ad-hoc jobs still record to catalog |
| Poor DR planning | Chaotic incident response | Written runbooks, quarterly drills, scored reports |
| Backup credentials in prod | Compromise of prod deletes backups | Separate trust boundary + Object Lock + two-person delete |
| Restore straight to prod | Contaminated data reintroduced | Restore into isolated network first, verify, then promote |

---

## 20. Enterprise Best Practices

- **Strategy**: policy-as-code, class-based RPO/RTO, explicit ownership per resource, restore-first mindset.
- **Disaster Recovery**: at least warm standby for T0, drilled quarterly, runbooks in the same repo as code.
- **Business Continuity**: BCP document tied to backup catalog; leadership signoff annually; scenarios include ransomware, provider outage, key loss, insider threat.
- **Security**: separate KMS scopes, immutable tier, two-person destructive actions, offline key escrow.
- **Performance**: budget backup CPU so production is unaffected; optimize restore time above all.
- **Compliance**: automated evidence collection (backup success rate, drill reports, retention proofs) fed to the compliance module.
- **Scalability**: content-addressed storage, chunk dedupe, cold-tier lifecycle, per-tenant partitioning.
- **Operational Excellence**: SLO-driven alerts (no per-run pages), blameless postmortems after every failed drill, quarterly capacity review.
- **Governance**: quarterly policy review with Data Owners + Compliance; deprecations require successor policy.

---

## 21. Implementation Roadmap

**Phase 1 - Foundations (Sprint 1-2)**
- Objectives: baseline safety on today's stack.
- Deliverables: enable Supabase PITR; nightly logical dumps to independent S3-compatible bucket + Object Lock; Storage bucket versioning + replication; documented restore runbook; first restore drill on non-prod.
- Dependencies: KMS/CMKs provisioned; secondary storage account.
- Priority: Critical. Complexity: Low.
- Validation: successful restore drill, evidence exported.

**Phase 2 - Policy & Catalog (Sprint 3-5)**
- Objectives: control plane MVP.
- Deliverables: policy/schedule/job/catalog tables + RLS; admin UI (read-only); ad-hoc restore endpoint (staging); notification wiring; metrics + dashboards.
- Priority: High. Complexity: Medium.
- Validation: policies drive real jobs; catalog searchable; alerts fire on injected failure.

**Phase 3 - Cross-Region + Immutability (Sprint 6-8)**
- Objectives: geographic + tamper resilience.
- Deliverables: async replication service; Object Lock (Compliance) enforced for T0; envelope encryption with per-region CMK; integrity validator on schedule.
- Priority: High. Complexity: Medium-High.
- Validation: kill primary region in drill, restore from secondary; tamper test detected.

**Phase 4 - Restore Automation & Validation (Sprint 9-11)**
- Objectives: nightly proven restores.
- Deliverables: throwaway restore env; automated smoke; validation reports; SLO for restore drills; two-person approval flow for production restores.
- Priority: High. Complexity: Medium.
- Validation: 30 consecutive nightly restores green; drill breach alerts fire.

**Phase 5 - Recovery Plans + DR Drills (Sprint 12-14)**
- Objectives: end-to-end DR.
- Deliverables: Recovery Plan authoring; orchestrator; quarterly GameDay; failover/failback runbooks; status-page + notification integration.
- Priority: High. Complexity: High.
- Validation: first full GameDay passes within RTO.

**Phase 6 - Tenant Self-Serve Restore (Sprint 15-17)**
- Objectives: enterprise-grade restore UX.
- Deliverables: per-tenant catalog UI; scoped restore API; billing integration for restore SKUs; RBAC + step-up MFA.
- Priority: Medium. Complexity: Medium.
- Validation: pilot enterprise customer restores a document with zero SRE involvement.

**Phase 7 - Self-Hosted Data Path (Sprint 18-22)**
- Objectives: post-managed-phase durability.
- Deliverables: pgBackRest; Velero for K8s state; Vault KMS; Argo Workflows; MinIO with Object Lock; identical control-plane API.
- Priority: Conditional (triggered by workload/cost curve). Complexity: High.
- Validation: parity drill matches or beats managed-phase RPO/RTO.

**Phase 8 - Autonomous & Predictive (Sprint 23+)**
- Objectives: AI-assisted DR.
- Deliverables: predictive failure detection, self-healing controllers, auto-generated recovery plans, continuous data protection, multi-cloud federation, global backup federation, compliance automation.
- Priority: Strategic. Complexity: Very High.
- Validation: model-suggested recovery matches SRE plan >= 90% in shadow mode for 6 months before enabling autonomous action.

---

## 22. Future Readiness

- **AI-Powered Recovery Planning** — models trained on drill history propose optimal step ordering + risk annotations; SRE approves.
- **Predictive Failure Analysis** — anomaly detection on backup duration, replication lag, integrity variance predicts failures before they land.
- **Autonomous Disaster Recovery** — for well-scoped classes (T2/T3), orchestrator executes failover without human, with post-hoc review; T0 remains human-in-loop.
- **Self-Healing Infrastructure** — corrupted archives auto-repaired from alternate copies; missing WAL segments auto-refetched from secondary.
- **Multi-Cloud Backup** — storage abstraction already supports federated placement; policy simply lists providers.
- **Immutable Object Storage** — first-class today; extend to WORM tape for regulatory tiers if customers require.
- **Continuous Data Protection (CDP)** — extend WAL-style continuous capture to non-Postgres stores via CDC on Kafka.
- **Global Backup Federation** — cross-account, cross-region, cross-cloud catalog with unified search + policy.
- **Compliance Automation** — evidence artifacts (drill reports, retention proofs, key rotation logs) generated on schedule and signed for auditor consumption.
- **Autonomous Business Continuity** — closed-loop system: monitor SLOs -> predict risk -> pre-warm standby -> execute -> validate -> report; humans set policy, machines execute.

---

**End of document.** This specification is implementation-ready for senior DevOps, Cloud Infrastructure, Database, and Security teams to build the complete Backup & Recovery platform without further architectural clarification.
