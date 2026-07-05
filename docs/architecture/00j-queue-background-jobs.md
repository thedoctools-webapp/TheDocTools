# 00j. Queue & Background Job Architecture Blueprint

Owner: Principal Architecture | SRE | Backend
Audience: Senior engineers, tech leads, SRE, platform, on-call
Horizon: 2026 -> 2030
Stack of record: Supabase (Postgres 15, Edge Functions on Deno, pg_cron, pg_net) | Vercel | Sentry + PostHog | Future: Inngest (durable execution), Redis/Upstash + BullMQ, Kubernetes, Kafka/RabbitMQ

Sibling docs:
- [README.md](./README.md) | module index and cross-cutting invariants
- [00-project-initialization.md](./00-project-initialization.md)
- [00b-environment-config-management.md](./00b-environment-config-management.md)
- [00c-database-layer.md](./00c-database-layer.md)
- [00d-database-model-architecture.md](./00d-database-model-architecture.md)
- [00e-service-layer.md](./00e-service-layer.md)
- [00f-rest-api.md](./00f-rest-api.md)
- [00g-validation-architecture.md](./00g-validation-architecture.md)
- [00h-exception-handling.md](./00h-exception-handling.md)
- [00i-logging-architecture.md](./00i-logging-architecture.md)

This blueprint defines how work happens off the request path: what queues exist, how jobs are shaped, how workers execute them, how failures recover, and how the whole system scales from today's `pg_cron` + edge worker foundation to durable execution (Inngest) and, eventually, Redis/Kafka/K8s.

---

## 1. Queue & Background Jobs Overview

### 1.1 Purpose
Move any work that is slow, unreliable, retryable, scheduled, or fan-out-shaped off the synchronous request path so users get fast responses and the platform stays resilient.

### 1.2 Business value
Faster perceived performance, higher conversion, safer bulk operations, reliable notifications and billing side effects, and predictable SLOs during traffic spikes.

### 1.3 Engineering value
Isolation of failure domains, natural place for retries and idempotency, clean separation between "accept intent" and "do the work", and horizontal scale without touching the API surface.

### 1.4 Why asynchronous processing is important
Synchronous coupling amplifies failures: a slow email provider becomes a slow product. Async processing decouples user intent from downstream reliability and cost, and it is the only way to keep p95 latency stable while the platform grows to millions of jobs/day.

### 1.5 Typical use cases
Emails, notifications (multi-channel fanout), media processing, exports/imports, analytics rollups, audit archival, webhook dispatch, scheduled maintenance, plan-quota recalculation, sitemap regeneration, billing side effects (future), workflow steps (future), AI runs (future).

### 1.6 Synchronous vs Asynchronous
Synchronous when: response depends on the result AND the work is <300 ms p95 AND idempotent-on-retry is unnecessary. Everything else is async. Default: **async unless proven otherwise**.

---

## 2. Overall Architecture

Three-era plan, same contract at each era so migration is additive.

- **Era 1 (today)**: Postgres-backed queue tables + `pg_cron` + Supabase Edge Functions as workers. Simple, transactional, sufficient to millions of jobs/day for small payloads.
- **Era 2 (near-term)**: Inngest for durable execution (event-driven workflows, retries, fan-out, scheduling) while Postgres remains the system of record. Migration is per-job-type.
- **Era 3 (future)**: Redis/Upstash + BullMQ for high-throughput short jobs; Kafka/RabbitMQ for stream/event bus; K8s workers for CPU-heavy tasks.

End-to-end flow:

```
Frontend -> REST API -> Controller -> Service
  Service opens a DB transaction and:
    1) commits the domain change
    2) writes to the transactional outbox (public.job_outbox)
  Outbox dispatcher (pg trigger + edge cron) publishes to the Queue Layer
    (Era1: enqueue row in public.jobs; Era2: send Inngest event; Era3: LPUSH Redis)
  Queue Manager -> selects workers -> assigns job
  Worker -> processor(handler) -> executes, tracks progress, writes result
  On success -> mark done, emit metrics, emit domain event
  On failure -> retry with backoff -> DLQ after budget -> alert
Scheduler (pg_cron / Inngest cron) enqueues recurring jobs on schedule.
Monitoring taps every step; notifications go through their own queue.
```

Layer responsibilities:

| Layer | Responsibility |
|---|---|
| Frontend | Optimistic UI; poll job status via `job_id`. |
| REST API / Controller | Accept intent, validate, return `202 Accepted` + `job_id` + status URL. |
| Service | Persist state and outbox row **in the same transaction**. |
| Queue Layer | Storage of pending work (Postgres/Inngest/Redis). |
| Job Dispatcher | Reads outbox, publishes to queue, marks outbox row dispatched. |
| Queue Manager | Selection, visibility timeout, priority, concurrency caps. |
| Workers | Execute processors, honor timeouts, emit progress/metrics. |
| Scheduler | Cron and delayed jobs. |
| Database | System of record + outbox + job state + DLQ. |
| Storage | Large payload offload (job holds a pointer, not the blob). |
| Monitoring | Metrics, alerts, dashboards. |
| Notification System | Its own queue; never inline in request path. |
| Future Event Bus | Cross-service domain events (Era 3). |

Rule: **outbox always**. Enqueue never happens outside the DB transaction that produced the intent | prevents "we charged but never emailed" bugs.

---

## 3. Queue Lifecycle

1. **Creation** | service constructs a typed `Job` DTO (kind + payload + tenant + correlation ids).
2. **Validation** | Zod schema per job kind; oversize payloads rejected with a hint to offload to Storage.
3. **Serialization** | JSON-encoded payload with `schema_version`.
4. **Queueing** | outbox row committed with the aggregate write; dispatcher publishes to the queue.
5. **Scheduling** | `available_at` field for delayed jobs; recurring jobs sourced by scheduler.
6. **Worker assignment** | worker leases (`FOR UPDATE SKIP LOCKED` in Era 1) with a visibility timeout.
7. **Processing** | processor runs with a per-kind timeout, may write `progress` for long jobs.
8. **Progress tracking** | `progress {step, total, message}` updated at most every 1s.
9. **Completion** | `status='succeeded'`, `finished_at`, `result_ref?`, metrics emitted.
10. **Retry** | on failure, `attempts++`, `next_retry_at = now + backoff(attempts)`.
11. **Failure** | exhaust budget -> `status='failed'`, moved to DLQ table with `last_error`.
12. **Dead letter queue** | inspectable, replayable, quarantined; alert on growth.
13. **Archiving** | terminal jobs older than N days move to cold `jobs_archive` (partitioned).
14. **Cleanup** | archives pruned per retention; cron enforces caps to control storage cost.

---

## 4. Folder Structure

```
src/jobs/
  queues/                 # Queue definitions: name, priority, visibility, concurrency
  jobs/                   # Job kind registry: schema, defaults, timeout, retry policy
  workers/                # Worker entrypoints per runtime (edge fn, future BullMQ, future k8s)
  processors/             # Pure business logic per job kind (calls services)
  handlers/               # Wrapper: parse, correlate, log, retry, error map
  scheduler/              # Cron definitions + calendar; source of truth for schedules
  events/                 # Domain event definitions (versioned)
  listeners/              # Event -> job translations (fan-out policies)
  retry/                  # Backoff strategies, jitter, budget policy
  dead-letter/            # DLQ readers, replay tools, quarantine helpers
  monitoring/             # Metric emitters (queue depth, lag, throughput)
  metrics/                # Metric name registry + SLO wiring
  config/                 # Per-env caps, timeouts, batch sizes, priorities
  shared/                 # Types: Job, JobKind, Priority, Result
  utils/                  # Correlation, safe stringify, payload offload helpers
supabase/functions/
  worker-dispatch/        # Era 1 worker (edge fn triggered by pg_cron)
  inngest/                # Era 2 durable functions (serve endpoint)
```

Folder responsibilities:
- **queues/** | queue as a resource (name, priority, caps, visibility timeout).
- **jobs/** | catalog of job kinds; single source of truth for schema + policy.
- **workers/** | runtime-specific loops; all delegate to `handlers/` + `processors/`.
- **processors/** | pure business logic; no queue-lib coupling, testable in isolation.
- **handlers/** | plumbing (parse, correlate, log, error map, retry decision).
- **scheduler/** | cron table with owner, tenant scope, and drift monitoring.
- **events/ + listeners/** | event-driven fan-out; keeps producers ignorant of consumers.
- **retry/** | policies as data, not scattered `if attempts` code.
- **dead-letter/** | operator tooling.
- **monitoring/metrics/** | registered names, dashboards, SLOs.
- **config/** | env + tenant overrides.

---

## 5. Queue Types

Queues are separated by SLO, criticality, and blast radius | not by feature.

| Queue | Purpose | Priority | Visibility timeout | Concurrency |
|---|---|---|---|---|
| `default` | Untagged async work | normal | 60s | medium |
| `high` | User-visible, latency-sensitive (notifications, small emails) | high | 30s | high |
| `low` | Best-effort (cache warm, prewarm) | low | 120s | low |
| `critical` | Business-critical (billing settlement, security actions) | highest | 60s, exclusive workers | dedicated |
| `notifications` | Fanout across channels | high | 30s | high |
| `email` | Provider-bound, retryable | high | 60s | rate-capped by provider |
| `media` | Image/PDF/video transforms | normal | 5-10 min | CPU-bound cap |
| `analytics` | Rollups, aggregations | low | 5 min | medium |
| `imports` | User-triggered bulk in | normal | 30 min | per-tenant cap |
| `exports` | User-triggered bulk out | normal | 30 min | per-tenant cap |
| `maintenance` | Archival, cleanup, vacuum-friendly work | low | 30 min | small |
| `webhooks` | Outbound webhook dispatch | high | 60s | per-endpoint cap |
| `ai` (future) | AI runs | tiered | provider timeout | per-tenant token budget |
| `billing` (future) | Invoice, dunning, settlement | critical | 60s | dedicated |
| `marketplace` (future) | Payouts, listing indexing | high | 60s | dedicated |

Separation prevents a stuck provider (email) from starving critical work (billing).

---

## 6. Job Categories

Kinds are registered in `src/jobs/jobs/` with schema, defaults, timeout, retry policy, and target queue.

| Kind | Responsibility |
|---|---|
| `email.send` | Render + dispatch via Resend adapter |
| `notification.fanout` | Deliver per-user preferences across channels |
| `report.generate` | Build a PDF/CSV report and store to `Storage` |
| `data.import` | Ingest CSV/JSON, validate, upsert with progress |
| `data.export` | Query, stream to storage, notify when ready |
| `media.resize` / `media.transcode` | Image/video transform pipeline |
| `files.cleanup_tmp` | Delete tmp uploads past TTL |
| `analytics.rollup_daily` | Daily aggregates (`page_views_daily`, `events_daily`) |
| `backup.snapshot` | Metadata snapshots (DB backups managed by Supabase) |
| `cache.refresh` | Prewarm derived views/materialized data |
| `audit.archive` | Move `audit_logs` older than 90d to `audit_log_archives` |
| `activity.aggregate` | Compress activity feed history |
| `webhook.dispatch` | Deliver with signing + retry |
| `workflow.step` (future) | Execute a step in a saga |
| `ai.run` (future) | Invoke provider, meter, notify |

Each kind has one processor; processors call services (no direct DB writes).

---

## 7. Worker Architecture

- **Lifecycle**: boot -> announce (heartbeat) -> lease -> process -> ack/nack -> loop; SIGTERM triggers **graceful shutdown** (stop leasing, finish in-flight, drain metrics, exit).
- **Concurrency**: per-queue concurrency and per-tenant caps to prevent noisy-neighbor. Global cap ensures DB pool safety.
- **Worker pools**: separated per queue class (default/high/critical/media/etc.) so a media pool cannot exhaust email throughput.
- **Scaling**: horizontal by adding worker instances (Era 1: parallel edge fn invocations; Era 2: Inngest auto-scales; Era 3: HPA on K8s driven by queue lag).
- **Graceful shutdown**: max drain window (e.g., 25s in edge, 300s in K8s); jobs not finished re-appear after visibility timeout.
- **Health checks**: heartbeat table (Era 1) or platform-native (Era 2/3); liveness/readiness probes.
- **Isolation**: no shared mutable state across jobs; per-invocation context.
- **Failure recovery**: crash mid-job -> visibility timeout expires -> re-lease by another worker; idempotency prevents double-effect.

---

## 8. Scheduling

- **Cron jobs**: declarative table `job_schedules(kind, cron, tenant_id?, enabled, last_run_at, last_error)`; a `scheduler` cron reads it and enqueues due jobs. Single source of truth (no schedules in random SQL files).
- **Recurring jobs**: same table with `cron`; drift monitored (`now - expected_next`).
- **One-time jobs**: enqueued directly with `available_at=now`.
- **Delayed jobs**: `available_at` in the future; workers ignore until due.
- **Scheduled maintenance**: `maintenance` queue with low priority.
- **Data cleanup**: e.g., `files.cleanup_tmp` daily at 03:00 UTC.
- **Analytics aggregation**: hourly + daily.
- **Backup jobs**: metadata snapshots; DB backups owned by Supabase platform.
- **Billing jobs (future)**: monthly invoicing, dunning, retry cycles | live in `billing` queue.

Era 2 replaces the internal scheduler with Inngest cron functions for durable, cross-region scheduling; the schedule table remains the human-authored config.

---

## 9. Retry Strategy

Retry policy is **per job kind** and declared as data:

```
{
  max_attempts: 5,
  backoff: 'exponential',      // 'exponential' | 'linear' | 'constant'
  base_ms: 1000,
  cap_ms: 300000,              // 5 min
  jitter: 'full',              // 'none' | 'equal' | 'full'
  retry_on: ['integration.*.timeout', 'db.deadlock', 'integration.*.5xx']
}
```

- **Limits**: bounded per kind; never unbounded.
- **Backoff**: exponential with **full jitter** by default to avoid thundering herds.
- **Linear**: for provider-friendly cadences (e.g., known rate limits).
- **Delays**: computed from `attempts`; stored as `next_retry_at`.
- **Logging**: each retry logged with `attempt`, `reason`, `next_retry_at`.
- **Monitoring**: `retries.total{kind, outcome}` counter; alerts on retry-rate spikes.
- **Do not retry**: validation errors, authz errors, business-rule violations | terminal.

---

## 10. Dead Letter Queue (DLQ)

- **Purpose**: catch jobs that exhaust retries so failures never disappear.
- **Storage**: `jobs_dlq` table (Era 1) mirroring `jobs` plus `dlq_reason`, `first_failed_at`, `moved_at`.
- **Movement**: worker moves job atomically with the terminal update.
- **Inspection**: admin UI lists DLQ items with payload, error, cause chain.
- **Recovery**: **replay** action re-enqueues to source queue (resets attempts) with an audit log entry.
- **Manual replay**: single or bulk; supports payload edit for known-poison messages.
- **Alerting**: growth rate > threshold pages platform; per-queue thresholds tuned to volume.
- **Retention**: 30-90 days hot; then archive; never silent-drop.
- **Cleanup**: maintenance job prunes archived rows per policy.

---

## 11. Idempotency

Every job MUST be safe to run twice.

- **Unique job id**: `job_id` UUIDv7 assigned at enqueue.
- **Idempotency key**: caller-supplied `(kind, natural_key)` (e.g., `email.send:invoice:INV-123`); enforced by unique index; duplicate enqueue returns the existing job.
- **State tracking**: processors write results under a key derived from `job_id` so re-runs no-op or overwrite deterministically.
- **Duplicate detection**: at both enqueue (unique index) and processor (check current state before external side-effect).
- **Safe retries**: outbound requests carry `Idempotency-Key = job_id` where the provider supports it (Stripe/Paddle, internal webhooks).
- **Conflict prevention**: if the target state already reflects success, treat as success and skip.

---

## 12. Error Handling

Uses the exception hierarchy from 00h (`AppException` -> `IntegrationException`, `DomainException`, ...). The `jobHandler` translates any throw into a retry decision.

| Failure | Handling |
|---|---|
| Worker crash | Visibility timeout -> re-lease -> re-run (idempotent). |
| Queue failure | Backoff on the queue; job stays in outbox until dispatched. |
| Network failure | Retry with backoff up to budget. |
| DB failure | Retry read-side; write-side aborts transaction; outbox unaffected. |
| Storage failure | Retry; if persistent, fail job to DLQ with clear cause. |
| Timeouts | Kill job at kind-level timeout; mark attempt as failed; retry. |
| Partial failures (batch) | Per-item try/catch; failed items dead-lettered; batch summary logged. |
| Recovery | On boot, worker resumes leases; scheduler catches missed slots up to a bounded look-back window. |

---

## 13. Performance

- **Batch processing**: coalesce N similar jobs into one lease when safe (e.g., `analytics.rollup_daily` batches per day).
- **Parallel processing**: per-queue concurrency; per-tenant caps.
- **Concurrency limits**: enforced at worker (pool) and provider (rate cap).
- **Queue partitioning**: shard by `hash(tenant_id)` when a single queue nears its cap.
- **Job prioritization**: priority column + queue class; strict priority within a queue.
- **Resource management**: DB pool sized against total worker concurrency; adapters own circuit breakers.
- **Memory optimization**: stream large payloads; never materialize whole file in memory; keep payload rows small (offload blobs to Storage, reference by URL/id).
- **Throughput optimization**: `FOR UPDATE SKIP LOCKED` lease pattern in Era 1; Inngest step batching in Era 2; Redis LMOVE in Era 3.

---

## 14. Security

- **Authorization**: enqueue requires the caller's permission for the target action; workers run under least-privilege service role.
- **Sensitive payloads**: forbidden; store references (row ids, Storage URIs), not secrets or PII beyond what the processor needs.
- **Encrypted job data**: for payload fields flagged sensitive, encrypt-at-rest with a KMS key; decrypt only in the processor.
- **Least privilege**: worker DB role has scoped grants (no `TRUNCATE`, no `ALTER`).
- **Worker isolation**: no shared globals; per-job context; sandboxed plugins (future).
- **Secret management**: only via env from Supabase secrets; never in payload.
- **Audit logging**: security-relevant jobs (role changes, exports, admin ops) write to `audit_logs` on success and failure.
- **OWASP**: SSRF-safe URL primitive for webhook targets; size caps; content-type checks; signed payloads for outbound webhooks.

---

## 15. Monitoring & Observability

Metrics:
- `queue.depth{queue}` gauge.
- `queue.oldest_available_ms{queue}` gauge (lag).
- `worker.active{pool}`, `worker.leases{outcome}`.
- `job.duration_ms{kind}` histogram.
- `job.outcome{kind,outcome}` counter.
- `retries.total{kind}` counter.
- `dlq.size{queue}` gauge.
- `throughput.jobs_per_min{queue}` gauge.
- `schedule.drift_ms{kind}` gauge.

Alerts (starter):
- `queue.oldest_available_ms > SLO` for 5 min -> page.
- `dlq.size` growth > N/hour -> platform channel.
- Retry-rate spike > 10x baseline -> platform channel.
- Worker heartbeat missed -> page.
- Schedule drift > 2x cron interval -> platform channel.

Dashboards: per queue (depth, throughput, lag, DLQ), per kind (duration, success, retries), per tenant (top talkers, quota consumption).

---

## 16. Logging

Uses the logging blueprint (00i) with mandatory events per lifecycle stage:

- `job.enqueued {kind, queue, job_id, tenant_id, correlation_id}`
- `job.dispatched {job_id}`
- `job.started {job_id, attempt}`
- `job.progress {job_id, step, total}` (throttled)
- `job.succeeded {job_id, duration_ms}`
- `job.failed {job_id, attempt, code, retryable, next_retry_at?}`
- `job.dead_lettered {job_id, code, attempts}`
- `worker.heartbeat {pool, in_flight}`
- `schedule.triggered {kind, planned_at, actual_at, drift_ms}`
- `security.job {kind, actor, resource}` for audited kinds

All events carry `correlation_id`, `causation_id`, `tenant_id`. PII/secrets scrubbed by the shared formatter.

---

## 17. Testing Strategy

| Test | Scope | Tool |
|---|---|---|
| Unit | Processors, retry policies, backoff math, idempotency helpers | Vitest |
| Integration | Enqueue -> lease -> process -> success/DLQ against test DB | Vitest + supabase test db |
| Worker | Graceful shutdown, visibility timeout, poison message | Vitest + fault injection |
| Concurrency | Two workers, one job; assert single execution | Vitest |
| Load | 10k jobs/min per queue; assert lag and error rate SLOs | k6 |
| Stress | Sustained overload; assert graceful degradation, no data loss | k6 |
| Failure simulation | DB down, provider down, network partition | Toxiproxy-style shim |
| Recovery | Kill worker mid-job; assert re-lease + idempotent outcome | Vitest |

CI gate: every new job kind must ship with a processor unit test, an integration test, and a DLQ negative test.

---

## 18. Scalability

- **Millions of jobs/day**: Era 1 sustains with partitioned `jobs` (monthly) and `SKIP LOCKED`; move hot kinds to Era 2/3 as they outgrow.
- **Horizontal scaling**: add worker instances; per-queue concurrency + tenant caps prevent starvation.
- **Multiple workers**: default pattern; lease pattern is safe by construction.
- **Distributed queues**: Era 3 uses Redis clustering or Kafka partitioning; keys hashed by `tenant_id`.
- **Microservices**: each service owns its kinds; shared registry defines contracts.
- **Marketplace / Billing / Workflow / AI**: reserved queue names + kinds; caps and DLQ per module.
- **Multi-region**: regional queues; cross-region only for global events on the event bus (Era 3); tenant home region pinned.

---

## 19. Common Queue Anti-Patterns

| Anti-pattern | Avoidance |
|---|---|
| Long-running jobs | Break into steps (Era 2 Inngest steps); each step is its own retryable unit. |
| Large payloads | Store in Storage; put reference in job; reject > 32KB payloads at enqueue. |
| No retries | Every kind declares a policy; default `max_attempts=5`. |
| Infinite retries | `max_attempts` mandatory + DLQ. |
| No idempotency | Idempotency key required per kind; unique index enforces. |
| Blocking workers | I/O-bound only in workers; CPU-bound goes to dedicated pool. |
| Poor prioritization | Priority is per queue class, not ad-hoc numbers scattered in code. |
| No monitoring | New kind blocked in CI without registered metrics + dashboard. |
| No DLQ | Every queue has a DLQ; no silent drops. |
| Hidden schedules | All schedules in `job_schedules`; no ad-hoc `pg_cron` statements outside the registry. |

---

## 20. Enterprise Best Practices

- **Architecture**: outbox always; jobs as data; processors as pure functions.
- **Reliability**: at-least-once + idempotency = effectively-once outcomes.
- **Performance**: partitioning, batching, provider-aware rate caps.
- **Security**: least-privilege workers, no PII in payloads, signed outbound calls.
- **Observability**: correlation across API -> outbox -> job -> event; SLOs per queue.
- **Scalability**: per-tenant caps prevent noisy-neighbor; era-based upgrade path.
- **Maintainability**: single registry per job kind (schema + policy + timeout + retries + metrics).
- **Operational excellence**: DLQ replay tools, runbooks per kind, on-call drills, monthly game-day.

---

## 21. Disaster Recovery

| Failure | Recovery |
|---|---|
| Queue backend outage (Redis, Inngest) | Outbox retains state; dispatcher retries; workers idle; SLA lag increases but no data loss. Fallback to Era 1 (Postgres) is always available for critical kinds. |
| Worker failures | Visibility timeout -> re-lease; heartbeat alerts. |
| Database outage | Enqueue fails; controllers return `503`; on recovery, retried by clients (idempotency-safe). |
| Redis failure (Era 3) | Failover to replica; if unavailable, degrade critical queues to Postgres-backed path. |
| Network failures | Adapter retries within budget; circuit breaker opens; alerts fire. |
| Regional failure | Multi-region workers drain healthy region; scheduler pinned to primary; tenants pinned to home region resume when region returns. |
| Data recovery | Outbox + audit_logs + backups reconstruct any missed side-effects; DLQ replay reprocesses stuck items. |
| Service restoration | Runbook per queue: pause enqueue -> drain -> validate -> resume; documented per kind. |

---

## 22. Implementation Roadmap

| Phase | Objectives | Deliverables | Dependencies | Priority | Complexity |
|---|---|---|---|---|---|
| 1. Outbox + registry | `job_outbox`, `jobs`, `jobs_dlq`, `job_schedules`; kind registry | Migrations + `src/jobs/{jobs,queues,retry}` | 00c, 00e | P0 | Medium |
| 2. Edge worker (Era 1) | `worker-dispatch` edge fn + `pg_cron` trigger; SKIP LOCKED lease | Working worker + heartbeat | Phase 1 | P0 | Medium |
| 3. Handler + processors | `handlers/` wrapping processors; retry + DLQ semantics | First kinds migrated (`email.send`, `notification.fanout`) | Phase 2, 00h | P0 | Medium |
| 4. Scheduler | `scheduler/` reads `job_schedules`; drift monitor | Cron kinds migrated (`analytics.rollup_daily`, `audit.archive`, `files.cleanup_tmp`) | Phase 2 | P1 | Low |
| 5. Observability | Metrics, dashboards, alerts, SLOs | Grafana/PostHog dashboards; alert rules | 00i | P1 | Medium |
| 6. Admin tooling | DLQ list/replay UI; per-tenant caps UI | Admin pages + audit logs | Phases 3-5 | P1 | Medium |
| 7. Inngest onramp (Era 2) | Connect Inngest; move fan-out and long workflows to Inngest steps | `supabase/functions/inngest/`; migrated kinds | Phases 1-6 | P2 | Medium |
| 8. Provider caps + breakers | Per-adapter rate caps and circuit breakers | Adapter framework in `services/*/infrastructure` | 00e, 00h | P2 | Medium |
| 9. Load + chaos | Load tests, chaos runbooks, game-day playbook | Reports + runbooks | Phases 3-7 | P2 | Medium |
| 10. Era 3 readiness | Optional Redis/BullMQ adapter behind the same registry | Adapter + feature flag | Phase 7 | P3 | High |
| 11. Future modules | Billing, marketplace, workflow, AI queues + kinds | Per-module packs | Phases 1-8 | P3 | Variable |

Validation checklist per phase: kinds registered, retries policy set, DLQ tested, metrics wired, dashboards updated, runbook written.

---

## 23. Future Readiness

- **Billing** | `billing.*` kinds (invoice.issue, payment.retry, dunning.step); dedicated queue; idempotency keys aligned with provider (`Idempotency-Key`).
- **Marketplace** | `marketplace.*` kinds (listing.index, purchase.settle, payout.transfer); per-seller caps; escrow-safe compensation via Inngest saga.
- **Plugin System** | Plugin-scoped kinds sandboxed with capability scopes; plugin failures never touch host queues; per-plugin rate caps.
- **Workflow Automation** | Sagas modeled as Inngest step functions; compensation steps first-class; per-step retry policies.
- **AI Modules** | `ai.*` kinds with provider failover, token budgets, per-tenant quotas; long jobs stream progress to the frontend.
- **Event-Driven Architecture** | Domain events published from processors; outbox guarantees delivery; Era 3 event bus (Kafka/RabbitMQ) subscribes at scale.
- **Kafka / RabbitMQ** | Introduced when a queue outgrows Inngest/Redis; kinds migrate one at a time under the same registry.
- **Kubernetes** | CPU-bound pools (media, exports, AI) move to K8s HPA-driven workers; lightweight kinds stay serverless.
- **Serverless workers** | Default in Era 1/2; scale to zero; K8s only where CPU/memory shape justifies.
- **Multi-region deployment** | Regional queues + regional workers; tenants pinned to home region; global event bus for cross-region domain events.
- **Enterprise customers** | Tenant-scoped queues, quotas, DLQ dashboards, and SLA-linked alerts; dedicated pools available at contract tier.
