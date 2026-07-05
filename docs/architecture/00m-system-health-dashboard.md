# 00m | System Health Dashboard Architecture

> Sibling to 00-00l. Pure architecture. No SQL migrations, no React, no service code.
> Cross-references: [00 README](./README.md), [00c Modules](./00c-modules.md), [00f REST API](./00f-rest-api.md), [00h Exception Handling](./00h-exception-handling.md), [00i Logging](./00i-logging-architecture.md), [00j Queue & Jobs](./00j-queue-background-jobs.md), [00k Statistics Engine](./00k-statistics-engine.md), [00l Activity Timeline](./00l-activity-timeline.md).

---

## 1. System Health Dashboard Overview

The System Health Dashboard is the **single operations console** for administrators, SREs, and on-call engineers. It answers three questions in one glance:

1. **Is the platform healthy right now?**
2. **What is degraded, and how bad is it?**
3. **What changed, and what should I do next?**

It is **not** an analytics dashboard (00k) and **not** an activity feed (00l). It is a real-time, SLO-driven, alert-actionable view of platform reliability.

| Value axis  | Delivered outcome                                                        |
| ----------- | ------------------------------------------------------------------------ |
| Business    | Customer trust via public status page, contractual SLA evidence          |
| Engineering | MTTD/MTTR reduction, unified signal-to-noise, one place to start triage  |
| Operational | On-call clarity, runbook links per alert, escalation without ambiguity   |
| Reliability | Explicit SLOs, error budgets, burn-rate alerting                         |

Reliability goals: **99.9% platform availability** (three nines) initially, **99.95%** at enterprise tier. Error budget-driven release policy.

Use cases: on-call triage, incident command console, executive weekly review, capacity planning, security posture check, customer-facing status.

---

## 2. System Health Architecture

```
[Frontend]
  Admin Health Dashboard | Widgets | Status Page (public) | Incident console
        │  React Query + SSE (future WS)
        ▼
[REST API]  /api/v1/health/*  |  /api/v1/status  (public, cached)
        │  Controllers | Zod DTO (00g) | RBAC (health.read, health.admin)
        ▼
[Service Layer]
        │  HealthService | ProbeService | AlertService | IncidentService | SLOService
        ▼
[Monitoring Layer]
        │  Probes (synthetic + passive) | Collectors | Evaluators | Notifiers
        ▼
[Repository Layer]
        │  MetricRepo | AlertRepo | IncidentRepo | ProbeResultRepo
        ▼
[Database]        Postgres: probe_results, health_snapshots, alerts, incidents (partitioned)
[Storage]         Supabase Storage (incident attachments, postmortems)
[Auth]            Supabase Auth (RBAC for admin/on-call/viewer roles)
[Infrastructure]  Vercel + Supabase today | K8s + Prometheus + Grafana (future)
[Alert Engine]    Threshold + burn-rate + anomaly evaluators → Notifiers (email, webhook, PagerDuty, Slack)
[Event Bus]       (Future) Kafka topic `health.*` for cross-service subscribers
```

**Data flow (collect → evaluate → surface)**:
1. Probes (synthetic checks + passive metrics from 00i logs, 00j queues, Postgres stats) push signals into `probe_results`.
2. Aggregator rolls raw signals into `health_snapshots` per component per minute.
3. Evaluator compares snapshots to SLO thresholds and burn-rate windows.
4. On threshold breach, `AlertService` creates or de-duplicates an `alert`, optionally opens an `incident`.
5. Notifiers fan out to channels; Dashboard subscribes via SSE for near-real-time updates.
6. Historical snapshots feed trend charts, capacity planning, and availability reports.

Clean Architecture boundary: probes and notifiers are **adapters**; SLO logic lives in a pure domain layer.

---

## 3. Health Monitoring Lifecycle

| Phase                | Responsibility                                                              |
| -------------------- | --------------------------------------------------------------------------- |
| Health Check         | Synthetic probe or passive metric emission                                  |
| Metric Collection    | Push (workers) or pull (scheduled `pg_cron` / `/metrics` scrape)            |
| Validation           | Schema check, sanity bounds, drop malformed samples                         |
| Aggregation          | 1m / 5m / 1h rollups per component + region                                 |
| Threshold Evaluation | Static thresholds + multi-window burn-rate (5m/1h, 1h/6h)                   |
| Alert Generation     | Deduplicate by fingerprint, correlate related, assign severity              |
| Dashboard Update     | Push via SSE; fallback polling (10-30s)                                     |
| Historical Storage   | Partitioned by day, downsampled after 7 days, archived after 90 days        |
| Reporting            | Weekly availability, monthly SLA, quarterly capacity                        |
| Recovery Tracking    | Auto-resolve when signal returns to healthy for N consecutive intervals     |

---

## 4. Health Categories

| Category               | Signals sourced from                              | Owner        |
| ---------------------- | ------------------------------------------------- | ------------ |
| Platform               | Overall composite score across all categories     | Platform     |
| Application            | Frontend Web Vitals, error rate (Sentry)          | Frontend     |
| Database               | `pg_stat_*`, connections, WAL, deadlocks          | Data         |
| REST API               | Latency p50/p95/p99, 5xx rate, RPS                | Backend      |
| Authentication         | Login success rate, MFA failures, session errors  | Security     |
| Authorization          | RBAC denials, permission-check latency            | Security     |
| Storage                | Bucket usage, request latency, egress             | Platform     |
| Media Processing       | Upload throughput, transform job success          | Media        |
| Background Jobs (fut.) | Queue depth, lag, worker heartbeats               | Platform     |
| Queue (fut.)           | Redis/BullMQ metrics                              | Platform     |
| Cache (fut.)           | Redis hit rate, evictions, memory                 | Platform     |
| Notifications          | Delivery rate, bounce rate, provider status       | Growth       |
| Analytics              | Rollup lag (00k), export failures                 | Data         |
| Third-Party            | Provider status pages, webhook success            | Platform     |
| Infrastructure         | Vercel deploy status, Supabase region status      | SRE          |
| Network                | DNS, TLS expiry, CDN edge health                  | SRE          |
| Billing (fut.)         | Payment provider health, invoice failure rate     | Finance Eng  |
| Marketplace (fut.)     | Listing publish success, install failure rate     | Marketplace  |

Each category exposes a **status enum** (`healthy` | `degraded` | `partial_outage` | `major_outage` | `maintenance`) and a **score** (0-100) rolled up into the platform composite.

---

## 5. Health Metrics

| Metric                        | Definition                                             | Rollup      |
| ----------------------------- | ------------------------------------------------------ | ----------- |
| CPU Usage                     | Host CPU % (avg per minute)                            | avg/max     |
| Memory Usage                  | RSS / limit                                            | avg/max     |
| Disk Usage                    | Used / provisioned bytes                               | last        |
| Storage Consumption           | Bucket bytes + object count                            | last        |
| DB Connections                | `count(pg_stat_activity) / max_connections`            | avg/max     |
| Query Performance             | p95 statement duration (pg_stat_statements)            | percentile  |
| API Latency                   | Server-side p50/p95/p99 per route                      | percentile  |
| API Availability              | `1 - (5xx / total)` over window                        | ratio       |
| Error Rate                    | 4xx (client) + 5xx (server), tracked separately        | ratio       |
| Request Volume                | RPS per route                                          | rate        |
| Response Time                 | TTFB + full body                                       | percentile  |
| Auth Success Rate             | successful_logins / login_attempts                     | ratio       |
| Failed Logins                 | count; spike = security signal                         | rate        |
| Storage Requests              | GET/PUT/DELETE per bucket                              | rate        |
| Bandwidth Usage               | egress bytes                                           | sum         |
| Cache Hit Rate (fut.)         | hits / (hits + misses)                                 | ratio       |
| Queue Length (fut.)           | pending jobs per queue                                 | last        |
| Worker Health (fut.)          | heartbeats within window / expected                    | ratio       |
| System Uptime                 | seconds since last unplanned outage                    | last        |
| Availability %                | `uptime / (uptime + downtime)` over rolling 30d        | ratio       |

**Calculation methodology**:
- **Percentiles**: `percentile_cont` on raw samples within window; never average of percentiles.
- **Ratios**: computed at query time from counters, not stored pre-divided (prevents drift).
- **Availability**: minute-bucketed; a minute is "down" if error-rate > SLO threshold OR probe failed.
- **Composite score**: weighted average across categories; weights configured centrally and versioned.

---

## 6. Dashboard Layout

- **Overall Status Card** | traffic-light + numeric score + "as of" timestamp.
- **Health Summary** | one row per category with status pill and 24h sparkline.
- **Critical Alerts** | active P0/P1 with age, owner, ack state, runbook link.
- **Metric Cards** | key SLIs (API p95, error rate, DB conn %, storage %).
- **Charts** | time-series per SLI, overlaid SLO line, error-budget burn.
- **Trend Analysis** | week-over-week deltas, regression flags.
- **Recent Incidents** | last 10 with severity, duration, status.
- **System Components** | dependency graph; nodes colored by status.
- **Service Status** | third-party provider matrix.
- **Performance Overview** | Web Vitals (LCP/INP/CLS) + backend p95.
- **Alert History** | filterable table, exportable.
- Responsive breakpoints (desktop 3-col → tablet 2-col → mobile stacked).
- Dark mode default (DocTools theme #0B1220 / #5B8CFF); WCAG AA contrast, semantic landmarks, keyboard-first navigation, `aria-live="polite"` for status changes.

---

## 7. Health Widgets

| Widget                    | Purpose                                                         |
| ------------------------- | --------------------------------------------------------------- |
| Overall Health Score      | 0-100 composite; single glance headline                         |
| Application Status        | Frontend error rate + Web Vitals summary                        |
| Database Status           | Connections, slow queries, WAL, deadlocks                       |
| API Status                | Latency + availability per top-N routes                         |
| Storage Status            | Usage %, request latency, quota headroom                        |
| Authentication Status     | Login success rate, MFA failures                                |
| Active Users              | Live sessions (rolling 5m)                                      |
| Server Resources          | CPU / mem / disk per host or serverless region                  |
| Recent Alerts             | Last 5 with severity + age                                      |
| Incident Count            | Open / MTTR trailing 30d                                        |
| Queue Status (fut.)       | Depth, lag, DLQ size per queue                                  |
| Billing Status (fut.)     | Provider health, failed invoice rate                            |

Widgets are **pure presentation** over a shared `WidgetDataContract` fetched from `/api/v1/health/widgets/:id` so admins can rearrange without backend changes.

---

## 8. Alert Management

- **Severities**: P0 major outage, P1 partial outage, P2 degraded, P3 warning, P4 informational.
- **Sources**: static thresholds, multi-window burn rate (fast + slow), anomaly detection (future).
- **Deduplication** by `alert_fingerprint = hash(component, condition, dimensions)`.
- **Recovery**: alert auto-resolves after N consecutive healthy intervals; recovery event emitted.
- **Escalation policy** per severity (on-call primary → secondary → manager) with quiet hours and timezone awareness.
- **Acknowledgement** records actor + timestamp; suppresses paging but not visibility.
- **Resolution** requires optional root-cause note; feeds postmortem.
- **Alert history** immutable, exportable, retained 3 years (aligned with 00l retention for `security`/`admin` categories).

---

## 9. Incident Management

- **Creation** manual by responder or auto from P0/P1 alerts.
- **Severity Levels** SEV1-SEV4 matching internal comms policy.
- **Status Tracking**: `investigating` → `identified` → `monitoring` → `resolved` → `postmortem`.
- **Root Cause Analysis** template: trigger, contributing factors, detection gap, response gap.
- **Resolution Tracking** captures MTTR, TTX (time to X) metrics.
- **Post-Incident Review** required for SEV1/SEV2 within 5 business days; blameless template.
- **Incident Timeline** stitched from alerts, activity events (00l), deploys, logs (00i) via `correlation_id`.
- **Historical Incidents** searchable; linked to affected components and SLOs.

---

## 10. Health APIs

REST surface under `/api/v1/health` (RBAC-gated) and `/api/v1/status` (public, aggressively cached):

| Method | Path                                       | Purpose                            |
| ------ | ------------------------------------------ | ---------------------------------- |
| GET    | `/health`                                  | Composite platform status          |
| GET    | `/health/components`                       | All categories with status + score |
| GET    | `/health/components/:id`                   | Single component detail            |
| GET    | `/health/metrics?component=&metric=&range=`| Time-series data                   |
| GET    | `/health/widgets/:id`                      | Widget-shaped payload              |
| GET    | `/health/alerts?status=&severity=`         | Alert list                         |
| POST   | `/health/alerts/:id/ack`                   | Acknowledge alert                  |
| POST   | `/health/alerts/:id/resolve`               | Resolve with note                  |
| GET    | `/health/incidents`                        | Incident list                      |
| POST   | `/health/incidents`                        | Create incident                    |
| PATCH  | `/health/incidents/:id`                    | Update status/notes                |
| GET    | `/health/history?range=`                   | Historical availability rollups    |
| GET    | `/status`                                  | Public status page payload         |
| GET    | `/status/summary.json`                     | Machine-readable status feed       |

All endpoints emit `correlation_id`, honor rate limits (00f), and surface Zod-validated shapes.

---

## 11. Performance Monitoring

- **Application**: Sentry performance traces, Web Vitals via `web-vitals` beacons.
- **Database**: `pg_stat_statements` slow queries, index hit ratio, lock waits, deadlocks.
- **REST API**: RED metrics (Rate, Errors, Duration) per route; USE metrics (Utilization, Saturation, Errors) per resource.
- **Storage**: Supabase Storage latency + throughput per bucket.
- **Authentication**: Supabase Auth latency, token issuance rate, refresh failures.
- **Frontend**: LCP, INP, CLS, TTFB per route; segment by device + geo (PostHog).
- **Resource Utilization**: serverless invocation duration + memory; Postgres CPU/RAM/IO.
- **Worker Performance (fut.)**: job throughput, wait time, execution time p95 (00j).

All metrics tagged with `service`, `env`, `region`, `version` for slice-and-dice.

---

## 12. Security Monitoring

- **Failed Login Attempts** per IP/user; brute-force detection → temporary block + P2 alert.
- **Permission Violations** counted per user/role; sustained rate → P1 alert.
- **Suspicious Requests** (WAF-like heuristics): SQLi/XSS payloads, unusual UA, geo anomalies.
- **Rate Limit Violations** per endpoint per client; auto-tighten quota on abuse.
- **Configuration Changes** mirror from 00l `admin`/`settings` categories.
- **Security Events** (token revocation, MFA changes) elevated to `critical`.
- **Audit Events** hash-chained (00l §11) and included in security widget.
- **OWASP**: input validation (Zod), output encoding, TLS everywhere, secure headers, secrets scanned, dependency SCA (00i pipelines).

Every security metric feeds both this dashboard and the SOC2 evidence bundle.

---

## 13. Historical Analytics

- **Health Trends**: 30/90/365-day availability per component.
- **Performance Trends**: p95 latency deltas; regression flags on release boundaries.
- **Incident Trends**: count by severity, MTTA, MTTR, MTBF.
- **Availability Reports**: monthly per component; SLA-aligned per tenant tier.
- **Capacity Planning**: linear + seasonal projection of DB size, storage, RPS, connections.
- **Growth Analysis**: RPS, DAU, event volume vs headroom.
- **Forecast Readiness**: exposes clean time-series to a forecaster (Prophet-style) without coupling.

Downsampling: raw 1m → 5m after 24h → 1h after 7d → 1d after 90d; raw purged after 30d.

---

## 14. Monitoring Integration

| Tool                     | Role                                                            |
| ------------------------ | --------------------------------------------------------------- |
| Sentry                   | Error tracking + performance traces; ingest alerts as sources   |
| PostHog                  | Product analytics + Web Vitals; feature-flag correlation        |
| Prometheus (fut.)        | Metric backend when leaving pure serverless                     |
| Grafana (fut.)           | Deep-dive dashboards for SRE (Dashboard remains admin-facing)   |
| OpenTelemetry (fut.)     | Standard for traces/metrics/logs; single collector              |
| Public Status Page (fut.)| Statuspage.io or self-hosted; consumes `/api/v1/status`         |

Adapter pattern isolates vendors; a Prometheus swap-in should not touch UI code.

---

## 15. Performance Optimization

- **Metric Aggregation** server-side; UI never fetches raw samples.
- **Caching**: `/status` public endpoint cached at CDN (5-10s TTL, `stale-while-revalidate`).
- **Polling Optimization**: adaptive interval (fast when incidents open, slow when quiet).
- **Lazy Loading** per widget; visible-viewport only.
- **Background Refresh** via SSE avoids full re-fetch.
- **Efficient Queries**: partition pruning by day, covering indexes on `(component, ts desc)`.
- **Compression**: Brotli responses; JSONB TOAST for large metadata.
- **Historical Archiving**: cold partitions to object storage (Parquet), queryable via external table.

---

## 16. Testing Strategy

- **Unit**: SLO evaluator, burn-rate math, deduper, composite score calc.
- **Integration**: probe → snapshot → alert → notifier end-to-end.
- **Health Check Tests** (`/health/live`, `/health/ready`) exercised in CI.
- **Performance**: query budget per widget (`p95 < 150ms`).
- **Load**: sustained 10k samples/sec ingest, 200 rps dashboard reads.
- **Alert Tests**: synthetic threshold breach → verify alert + notification + auto-resolve.
- **Incident Tests**: workflow state machine coverage; permission matrix.
- **Recovery Tests**: chaos (kill DB replica, throttle storage) with expected alert + recovery paths.

---

## 17. Scalability

- **Ingest**: batched inserts, per-region collectors, backpressure with drop-oldest policy for non-critical signals.
- **Storage**: partition by day; per-tenant partitioning at enterprise volume.
- **Read**: read-replicas for dashboard; hot windows served from cache.
- **Distributed Services**: OTel collector fanout to Prometheus + long-term store.
- **Microservices/K8s (fut.)**: sidecar exporters; service-mesh telemetry.
- **Multi-region**: region-local collectors + global aggregator; last-write-wins with timestamps.
- **Marketplace/Billing/Workflow/AI**: each contributes signals via the same probe contract; no dashboard changes required.
- **Enterprise Customers**: tenant-scoped views + per-tenant SLOs + white-labeled status pages.

Target: **10M samples/day today, 10B/month by 2030** without architectural rework.

---

## 18. Common Monitoring Anti-Patterns

| Anti-pattern              | Mitigation                                                       |
| ------------------------- | ---------------------------------------------------------------- |
| Monitoring too little     | SLI catalog per module required in Definition of Done            |
| Monitoring too much       | Signal budget per category; drop unused metrics quarterly        |
| No alert priorities       | Fixed P0-P4 with paging policy; PR review of new alerts          |
| Alert fatigue             | Burn-rate alerting, dedupe, quiet hours, weekly noise review     |
| No historical data        | Downsample-and-retain policy defined day one                     |
| Poor thresholds           | Data-driven thresholds from baseline; reviewed each quarter      |
| No incident tracking      | Auto-open incident from P0/P1; blameless postmortem template     |
| Ignoring recovery metrics | MTTR/MTBF on dashboard; error budget policy gates releases       |
| Averaging percentiles     | Compute from raw samples; never `avg(p95)`                       |
| Silent probe failure      | Meta-monitoring: probe-of-probes; page if collector is silent    |

---

## 19. Enterprise Best Practices

- **Architecture**: adapters for every vendor; domain SLO logic vendor-neutral.
- **Reliability**: explicit SLOs, error budgets, release-gate on budget health.
- **Security**: least-privilege collectors; PII never in metric labels; audit every acknowledgement.
- **Performance**: cache the public status endpoint; SSE for admin dashboard; keyset paging.
- **Observability**: logs (00i) + metrics (this) + traces (OTel) share `correlation_id`.
- **Scalability**: partition + downsample + archive from day one, even on small data.
- **Maintainability**: SLI/SLO registry versioned in-repo; PR-reviewed like schema.
- **Operational Excellence**: runbook link mandatory on every alert; on-call rotation in code.

---

## 20. Disaster Recovery

| Failure mode          | Detection                          | Response                                                    | RTO / RPO       |
| --------------------- | ---------------------------------- | ----------------------------------------------------------- | --------------- |
| Application           | Error-rate burn / synthetic probe  | Rollback via Vercel; feature-flag kill switch               | RTO 5m / RPO 0  |
| Database              | Connection saturation, replica lag | Failover to replica; PITR restore for corruption            | RTO 15m / RPO 5m|
| Storage               | Bucket 5xx / latency spike         | Failover to secondary bucket/region; read-only mode         | RTO 30m / RPO 0 |
| Authentication        | Login success rate drop            | Extend session TTL; degrade to email-magic-link fallback    | RTO 15m / RPO 0 |
| Infrastructure        | Provider status + probes           | Traffic shift to healthy region; static maintenance page    | RTO 30m         |
| Regional              | Multi-probe regional failure       | Global load-balancer reroute; DNS TTL kept low              | RTO 1h          |
| Monitoring Outage     | Meta-monitor (external heartbeat)  | Fallback pager via SMS gateway; manual status page          | RTO 15m         |
| Alerting Failure      | Notifier heartbeat missed          | Secondary notifier channel; on-call auto-escalation         | RTO 5m          |

Runbooks stored beside code (`runbooks/`) and linked from every alert.

---

## 21. Implementation Roadmap

| Phase | Objectives                          | Deliverables                                                     | Depends on | Priority | Complexity | Validation                                       |
| ----- | ----------------------------------- | ---------------------------------------------------------------- | ---------- | -------- | ---------- | ------------------------------------------------ |
| 1     | Foundations                         | SLI/SLO registry, category map, folder structure                 | 00c        | P0       | S          | Registry compiles, types generated               |
| 2     | Passive collectors                  | Ingest from Sentry, PostHog, `pg_stat_*`, Supabase logs          | 00i        | P0       | M          | 24h of signals visible                           |
| 3     | Snapshot + score                    | `health_snapshots` table, composite score service                | Phase 2    | P0       | M          | Score updates < 1m lag                           |
| 4     | Admin dashboard v1                  | Overall + category widgets, alerts list                          | Phase 3    | P0       | M          | p95 render < 500ms                               |
| 5     | Alerting                            | Thresholds, burn-rate, dedupe, email + webhook                   | Phase 3    | P0       | M          | Synthetic breach fires + resolves                |
| 6     | Incidents                           | Incident CRUD, timeline stitching from 00l/00i                   | Phase 5    | P1       | M          | SEV1 workflow completes end-to-end               |
| 7     | Public status page                  | `/api/v1/status`, cached edge, subscribe by email                | Phase 4    | P1       | S          | Public page updates within 30s of alert          |
| 8     | Synthetic probes                    | External uptime checks, TLS/DNS/expiry probes                    | Phase 2    | P1       | M          | Regional probe map green                         |
| 9     | Downsample + archive                | Retention job, Parquet archive, cold-query adapter               | Phase 3    | P1       | M          | 90d partitions dropped, archives queryable      |
| 10    | Real-time (SSE)                     | Dashboard SSE channel with reconnect + backfill                  | Phase 4    | P2       | M          | 500 concurrent admins, no missed updates         |
| 11    | OpenTelemetry adoption              | OTel SDK, collector, trace correlation                           | Phase 2    | P2       | L          | Traces link to alerts via correlation-id         |
| 12    | Prometheus + Grafana (SRE)          | Long-term metrics store; SRE deep-dive dashboards                | Phase 11   | P3       | L          | SLO recording rules match dashboard scores       |
| 13    | Multi-region + enterprise           | Regional collectors, per-tenant SLOs, white-label status         | Phase 7    | P3       | L          | Tenant status page live for pilot enterprise     |

---

## 22. Future Readiness

- **Billing Monitoring**: payment provider health, invoice failure rate, dunning queue depth.
- **Marketplace Monitoring**: listing publish success, install failure rate, developer payout health.
- **Plugin Monitoring**: per-plugin error rate, sandbox CPU/mem, kill-switch triggers.
- **Workflow Monitoring**: workflow run success rate, step latency, stuck-run detector.
- **AI Module Monitoring**: model latency, error rate, credit consumption vs SLO.
- **Redis Monitoring**: memory, evictions, hit rate, replication lag.
- **Queue Monitoring**: depth, lag, DLQ growth (contract shared with 00j).
- **Kubernetes Monitoring**: node/pod health, HPA behavior, PDB compliance.
- **OpenTelemetry**: unified traces/metrics/logs; single collector deployment.
- **Distributed Tracing**: correlation-id → span-id linkage across service boundaries.
- **Multi-region Deployment**: regional health cards, global composite, failover drills.
- **Enterprise Customers**: per-tenant SLOs, contractual SLA reporting, white-labeled public status.

---

*End of 00m | System Health Dashboard Architecture.*
