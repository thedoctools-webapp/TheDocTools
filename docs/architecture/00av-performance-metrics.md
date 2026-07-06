# Performance Metrics Architecture

Owner: Principal Architecture, SRE, Observability
Audience: Senior engineers, platform, SRE, security, DevOps
Horizon: 2026 → 2030
Stack of record: React 18 + Vite + TypeScript + Tailwind (frontend) | Lovable Cloud (Supabase: PostgreSQL 15, PostgREST, GoTrue, Edge Functions on Deno) | Future: Redis, Kafka, OpenTelemetry, Prometheus, Grafana, Kubernetes

> If you cannot measure it, you cannot operate it. Every user-visible surface, every backend path, every dependency, and every business flow must emit signals with enough fidelity to answer three questions in under 60 seconds: *is it broken*, *how bad is it*, *what changed*.

---

## 1. Performance Metrics Overview

### 1.1 Purpose
The Performance Metrics module is the **single observability substrate** for the platform. It ingests metrics, aggregates them, evaluates thresholds, drives alerts, and powers dashboards and SLO reporting across frontend, backend, API, database, storage, queues, cache, and business flows. It is the connective tissue between raw signals emitted by every module and the humans who operate, debug, and improve the system.

### 1.2 Business Goals
- Preserve customer trust with **transparent SLA / SLO reporting** and rapid incident response.
- Reduce **MTTR** (mean time to recover) by making the "what changed" question answerable in seconds.
- Reduce **infrastructure cost** through data-driven capacity planning and rightsizing.
- Enable **product velocity** by giving engineers confidence to ship (canary + baseline comparison).
- Support **enterprise contracts** that require SLA credits and audit-quality performance evidence.

### 1.3 Technical Goals
- **Signal-first**: emit metrics, logs, traces from every module using a shared instrumentation library.
- **Vendor-neutral**: OpenTelemetry as the wire format; storage backends are swappable (Postgres now, Prometheus/ClickHouse/Grafana Cloud later).
- **Low overhead**: sampling and batching keep instrumentation overhead < 3% of application latency.
- **Multi-horizon**: real-time (streaming), short-term (hours), long-term (years) coexist with correct retention policies per grain.
- **Correlation**: every metric, log, and trace carries the same identifiers (`trace_id`, `request_id`, `user_id`, `org_id`) enabling deep drill-down.
- **Cost-bounded**: aggregate-first architecture, cardinality budgets, sampling by default.

### 1.4 Responsibilities
Owns:
- Metric ingestion (push + pull), validation, normalization, enrichment.
- Time-series storage, aggregation, retention, and archival.
- Thresholds, baselines, alert evaluation, alert lifecycle.
- Dashboards, reports, exports.
- SLI/SLO/SLA definitions and burn-rate calculations.

Does NOT own:
- Business analytics (Analytics module — product events, not perf metrics).
- Revenue metrics (Revenue Analytics module).
- Alert delivery to humans (Notifications module — this module publishes events, Notifications routes them).
- Log-line storage (dedicated logging pipeline; this module stores structured metric records only).

### 1.5 Module Boundaries
```
[Frontend RUM]     ─┐
[Backend Fns]      ─┤
[DB / PgBouncer]   ─┤   ┌──────────────────────────────────────┐
[Storage]          ─┼──►│         PERFORMANCE METRICS          │──► [Dashboards]
[Queues / Cache]   ─┤   │  ingest → aggregate → alert → serve  │──► [Alerts → Notifications]
[API Platform]     ─┤   └──────────────────────────────────────┘──► [SLO Reports]
[Billing / AI]     ─┘             ▲                        │       [Export → Warehouse]
                                   │                        ▼
                            [OpenTelemetry]           [Audit / Compliance]
```

### 1.6 Integration Strategy
- **Inbound**: OTel SDK on every runtime; push via OTLP-HTTP to an edge ingest function; DB / infra scraped via lightweight collectors.
- **Outbound**: publishes `perf.*` events (threshold breach, alert triggered, SLO burn) consumed by Notifications and Administration.
- **APIs**: REST for dashboards; PromQL-compatible endpoint deferred until Prometheus backend is enabled.
- **Exports**: signed URLs; scheduled Snowflake/BigQuery sync in later phases.

---

## 2. Performance Metrics Domain Model

All entities live under the logical `perf` schema; tables sit in `public` with `perf_` prefix for RLS compatibility.

| Entity | Responsibility |
|---|---|
| **PerformanceMetric** | Definition of a measurable signal (name, unit, type, description, owner, cardinality budget). |
| **MetricSource** | Registered producer of metrics (a frontend build, a function, a DB, a queue, an external system). |
| **MetricType** | Enum: `counter`, `gauge`, `histogram`, `summary`, `distribution`. Determines aggregation semantics. |
| **MetricCategory** | Enum: `apm`, `infra`, `db`, `api`, `rum`, `queue`, `cache`, `business`, `security`. Governs default retention and RBAC. |
| **TimeSeriesRecord** | The atomic sample: `(metric_id, ts, value, labels)`. Append-only, high-volume. |
| **PerformanceSnapshot** | Point-in-time frozen view of key perf indicators (e.g., end-of-week SLO snapshot). |
| **PerformanceBaseline** | Rolling statistical baseline (mean, stddev, percentiles) computed from history; used for anomaly / threshold comparison. |
| **PerformanceThreshold** | Rule that maps metric + condition + duration → alert (static or baseline-relative). |
| **PerformanceAlert** | Instance of a fired threshold: status lifecycle (`firing`, `acknowledged`, `resolved`), assignment, timeline. |
| **PerformanceReport** | Materialized artifact (SLO report, weekly perf pack, capacity report). |
| **PerformanceDashboard** | Dashboard definition (widgets, filters, refresh cadence, sharing scope). |
| **MetricLabel** | Structured key/value dimension attached to a series (`env`, `region`, `route`, `plan`). Cardinality-controlled. |
| **MetricTag** | Free-form annotation for humans (owner team, runbook link). Not indexed for query. |
| **MetricAggregation** | Rollup rule (source → target grain, function `sum/avg/p95/max`). |

**Invariants**:
- TimeSeriesRecord is append-only. Corrections come from re-aggregation, not row updates.
- Labels are enforced against a per-metric **allow-list** to cap cardinality.
- Every alert is deterministically derived from a threshold + series; alerts do not exist without a rule.
- Snapshots are immutable; new snapshots supersede rather than mutate.

---

## 3. Performance Data Sources

Each source registers as a `MetricSource` with a stable ID, owner team, and expected cardinality. New sources cannot ship without an entry (enforced in CI).

| Source | Signals | Collector |
|---|---|---|
| **Frontend Metrics (RUM)** | Web Vitals, JS errors, route timings, resource timings, network errors | Browser SDK → `/perf/ingest/rum` beacon |
| **Backend Metrics** | Function duration, throughput, error rate, cold start, memory | OTel instrumentation in edge functions |
| **API Metrics** | Latency per endpoint, status codes, rate-limit hits, auth failures, payload size | Edge middleware wrapper |
| **Database Metrics** | Query duration, connection pool, index usage, deadlocks, WAL size, replication lag | Postgres exporters, `pg_stat_*` scraped every 30s |
| **Authentication Metrics** | Login rate, MFA usage, failed attempts, token refresh rate | Auth event stream |
| **Storage Metrics** | Bytes stored, upload throughput, egress, signed URL usage, provider errors | Storage adapter hooks |
| **Queue Metrics** | Enqueue rate, worker lag, retry rate, DLQ depth | Worker runtime |
| **Cache Metrics** (future) | Hit ratio, eviction rate, memory | Redis exporter |
| **Billing Metrics** | Webhook latency, checkout success rate, dunning attempts | Billing service hooks |
| **Analytics Metrics** | Ingest lag, rollup duration, rejection rate | Analytics pipeline |
| **Future AI Metrics** | Token throughput, model latency p95, cost per request, retry rate | AI Gateway middleware |

All sources emit via OpenTelemetry OTLP where possible; legacy pull-based sources use a scraper function that normalizes to the same schema.

---

## 4. Metrics Collection Pipeline

```
[Sources emit via OTLP / beacon / scrape]
      │
      ▼
┌────────────────────┐
│ 1. INGEST          │  OTLP-HTTP endpoint, RUM beacon endpoint, scrape jobs
└────────────────────┘
      │
      ▼
┌────────────────────┐
│ 2. VALIDATE        │  schema, allowed metric names, allowed labels, value range
└────────────────────┘
      │
      ▼
┌────────────────────┐
│ 3. NORMALIZE       │  unit conversion, timestamp UTC, label canonicalization
└────────────────────┘
      │
      ▼
┌────────────────────┐
│ 4. ENRICH          │  region, deployment version, tenant, service map lookup
└────────────────────┘
      │
      ▼
┌────────────────────┐
│ 5. AGGREGATE       │  streaming pre-agg to 1m buckets; batch rollups to hourly/daily
└────────────────────┘
      │
      ▼
┌────────────────────┐
│ 6. STORE           │  hot (Postgres partitioned) → warm (Postgres compressed) → cold (object)
└────────────────────┘
      │
      ▼
┌────────────────────┐
│ 7. VISUALIZE       │  dashboards + PromQL-compatible query surface
└────────────────────┘
      │
      ▼
┌────────────────────┐
│ 8. ALERT EVAL      │  threshold + baseline evaluation loop; multi-window multi-burn-rate for SLO
└────────────────────┘
      │
      ▼
┌────────────────────┐
│ 9. ARCHIVE         │  drop raw > 14d, keep 1m for 90d, 1h for 2y, 1d indefinitely
└────────────────────┘
```

Every stage: idempotent, backpressure-aware, observable (meta-metrics), and independently scalable.

---

## 5. Application Performance Monitoring (APM)

- **Request Duration** — histogram per route/function, p50/p95/p99/max.
- **Response Time** — end-to-end including queue/DB waits; separated from CPU time.
- **Throughput** — requests per second per route, per version, per region.
- **Concurrency** — in-flight requests; helps detect saturation before latency spikes.
- **Request Rate** — same as throughput but sliced by status class.
- **Error Rate** — errors ÷ requests; broken down by error class (4xx client vs 5xx server vs upstream).
- **Success Rate** — 1 − error rate; primary SLI for availability SLOs.
- **Dependency Tracking** — outbound call duration + error rate per dependency (Supabase, AI Gateway, Paddle, Stripe, storage).
- **Service Health** — composite score from availability + latency + saturation + errors (the "USE" and "RED" methods combined).

Every APM signal must carry: `service`, `route`, `method`, `status_code`, `deployment_version`, `region`.

---

## 6. Infrastructure Monitoring

- **CPU Usage** — per instance, per container; user vs system vs iowait.
- **Memory Usage** — RSS, heap (where applicable), page cache, OOM kills.
- **Disk Usage** — used / total, IOPS, latency, saturation.
- **Storage Capacity** — object store bytes, versioned bytes, growth rate.
- **Network Latency** — inter-service RTT, DNS resolution, TLS handshake.
- **Bandwidth** — ingress/egress per service / per region.
- **Database Connections** — active, idle, waiting, PgBouncer pool stats.
- **Container Health** — restarts, ready/not-ready, image age.
- **Server Availability** — synthetic probes; uptime %.

For Lovable Cloud managed Postgres, `supabase--db_health` provides the current signals; scraper normalizes into `perf_timeseries`.

---

## 7. API Performance Metrics

- **API Latency** — histogram per endpoint + version.
- **Request Volume** — count per endpoint + tenant.
- **Error Responses** — 4xx / 5xx classified with a `reason` label (validation, auth, quota, upstream, unknown).
- **Rate Limit Usage** — per-key, per-tenant; % of quota consumed rolling 1h.
- **Authentication Failures** — invalid token, expired, missing scope; feeds security dashboards.
- **Endpoint Popularity** — top-N by call count and by CPU/DB cost.
- **Payload Size** — request + response bytes histograms.
- **Slow Endpoints** — top-N by p95 or by (p95 × volume) — worst customer impact.
- **API Availability** — success rate SLI per endpoint tier (critical, standard, batch).

Every API request carries `request_id` correlated to logs and traces.

---

## 8. Database Performance

- **Query Duration** — from `pg_stat_statements`, normalized query text (via `supabase--slow_queries`).
- **Slow Queries** — mean/total/max ms per statement; ranked; alert on regression.
- **Connection Pool** — active, idle, waiting; PgBouncer stats.
- **Index Usage** — index scans vs seq scans per table; unused indexes.
- **Table Growth** — bytes per table + rows; growth rate; forecast disk exhaust.
- **Read/Write Ratio** — TPS split; helps sizing decisions.
- **Deadlocks** — count per interval; alert if rate rises.
- **Replication Health** — lag bytes, lag seconds (once replicas exist).
- **Vacuum Statistics** — bloat, last vacuum, dead tuples; autovacuum backlog.

Compute vs disk in Lovable Cloud are independent controls — the dashboard surfaces disk saturation and connection/memory saturation as separate widgets to guide the right resize action.

---

## 9. User Experience Metrics (RUM)

Web Vitals plus custom UX signals, all carrying `route`, `device`, `country`, `connection_type`, `deployment_version`.

- **Page Load Time** — full navigation timing.
- **TTFB** — network + server; separates infra from FE.
- **FCP** — perceived responsiveness.
- **LCP** — perceived load; primary UX SLI.
- **INP** — interaction responsiveness; replaced FID in 2024.
- **CLS** — layout stability.
- **Session Duration** — engagement proxy.
- **Crash Rate** — JS errors / sessions.
- **User Satisfaction Indicators** — computed Apdex-style score (satisfied / tolerating / frustrated).

RUM ingestion uses `navigator.sendBeacon` on `visibilitychange` — non-blocking, survives page unload.

---

## 10. Relationships

```
users ────────┐
orgs ─────────┤
teams ────────┤
              ▼
  PerformanceMetric ── TimeSeriesRecord ── Aggregation ── Dashboard / Report
              ▲                                              │
              │                                              ▼
     Threshold ── Alert ── Notifications                   Snapshot (SLO)
              │
              └── correlates with Analytics, Storage, Media, Billing, Admin, AI
```

FK usage:
- `perf_alerts.assigned_org_id`, `.assigned_user_id` — routing + RBAC.
- `perf_dashboards.owner_id`, `.org_id` — scoping.
- Time-series rows carry `org_id` label only where per-tenant slicing is required (cardinality controlled).

---

## 11. REST API Architecture

Base: `/api/v1/perf`. RBAC via `has_permission(user_id, slug)`; scopes: `perf.read`, `perf.read.org`, `perf.admin`, `perf.alert.manage`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/dashboard/:id` | dashboard definition + resolved widget data |
| GET | `/metrics/:name` | metric metadata + series preview |
| GET | `/system/health` | traffic-light overview (API, DB, Auth, Storage, Queue) |
| GET | `/api/summary` | API perf: p95 latency, error rate, top endpoints |
| GET | `/infra/summary` | CPU / memory / disk / connections |
| GET | `/database/summary` | DB health + slow queries |
| GET | `/query` | time-series query: `?metric=&from=&to=&step=&labels=` |
| GET | `/reports` | list reports |
| POST | `/reports` | request generation (async) |
| GET | `/reports/:id` | status + download URL |
| GET | `/alerts` | active alerts |
| GET | `/alerts/:id` | alert detail + timeline |
| POST | `/alerts/:id/acknowledge` | ack an alert |
| POST | `/alerts/:id/resolve` | manual resolve |
| POST | `/exports` | CSV/Parquet export |
| POST | `/ingest/rum` | RUM beacon (unauth, rate-limited, allow-list) |
| POST | `/ingest/otlp` | OTLP-HTTP receiver (source-authenticated) |

Conventions:
- Envelope `{ data, meta: { grain, generated_at, provisional }, links }`.
- Cursor pagination.
- ETag + Cache-Control on aggregated reads.
- Idempotency-Key on POST.

---

## 12. Database Design

Tables in `public`, prefixed `perf_`, all with GRANTs + RLS. Time-series tables partitioned monthly by observation time.

```sql
perf_metrics(
  id uuid PK default gen_random_uuid(),
  name text UNIQUE not null,           -- 'api.request.duration.ms'
  type text not null,                  -- counter|gauge|histogram|summary|distribution
  category text not null,              -- apm|infra|db|api|rum|queue|cache|business|security
  unit text,                           -- 'ms', 'bytes', '1'
  description text,
  owner_team text not null,
  label_allowlist text[] not null default '{}',
  cardinality_budget int not null default 10000,
  retention_hot_days int not null default 14,
  retention_warm_days int not null default 90,
  retention_cold_days int not null default 730,
  created_at timestamptz default now()
);

perf_sources(
  id uuid PK, name text UNIQUE, kind text,   -- 'frontend'|'edge_fn'|'db'|'scraper'
  version text, region text, owner_team text,
  active boolean default true, created_at timestamptz default now()
);

perf_timeseries(                              -- raw (1m pre-aggregated)
  metric_id uuid not null REFERENCES perf_metrics(id),
  ts timestamptz not null,
  labels jsonb not null default '{}',
  value_num double precision,
  value_hist jsonb,                          -- {count, sum, buckets:[{le,c}]}
  source_id uuid REFERENCES perf_sources(id),
  PRIMARY KEY (metric_id, ts, labels)
) PARTITION BY RANGE (ts);

perf_timeseries_hourly ( ... same shape, ts truncated to hour ... );
perf_timeseries_daily  ( ... same shape, ts truncated to day  ... );

perf_snapshots(
  id uuid PK, snapshot_at timestamptz, scope jsonb, metrics jsonb,
  supersedes uuid REFERENCES perf_snapshots(id),
  checksum text, created_at timestamptz default now()
);

perf_baselines(
  metric_id uuid, labels jsonb,
  window text,                                -- '7d'|'28d'
  mean double precision, stddev double precision,
  p50 double precision, p95 double precision, p99 double precision,
  updated_at timestamptz,
  PRIMARY KEY (metric_id, labels, window)
);

perf_thresholds(
  id uuid PK, metric_id uuid REFERENCES perf_metrics(id),
  name text, expression jsonb not null,       -- {op:'>', value:500, for:'5m', window:'1m'}
  severity text not null,                     -- info|warning|critical|page
  runbook_url text, owner_team text,
  labels_filter jsonb default '{}',
  enabled boolean default true,
  created_at timestamptz default now()
);

perf_alerts(
  id uuid PK, threshold_id uuid REFERENCES perf_thresholds(id),
  status text not null,                       -- firing|acknowledged|resolved
  fired_at timestamptz, acknowledged_at timestamptz, resolved_at timestamptz,
  assigned_user_id uuid, assigned_org_id uuid,
  peak_value double precision, samples int,
  timeline jsonb default '[]'
);

perf_reports(
  id uuid PK, kind text, params jsonb, status text,
  storage_uri text, checksum text, generated_at timestamptz,
  requested_by uuid, size_bytes bigint
);

perf_dashboards(
  id uuid PK, name text, owner_id uuid, org_id uuid,
  scope text,                                 -- 'personal'|'org'|'global'
  widgets jsonb not null, filters jsonb default '{}',
  refresh_seconds int default 60,
  created_at timestamptz default now(), updated_at timestamptz default now()
);

perf_aggregations(
  id uuid PK, metric_id uuid, source_grain text, target_grain text,
  fn text,                                    -- 'sum'|'avg'|'p95'|'max'|'histogram_merge'
  enabled boolean default true
);

perf_audit(
  id bigserial PK, actor_id uuid, action text,
  entity_type text, entity_id text, before jsonb, after jsonb,
  at timestamptz default now(), reason text
);
```

**Indexes**:
- `perf_timeseries(metric_id, ts DESC)` per partition; GIN on `labels`.
- `perf_alerts(status, fired_at DESC)`, `(assigned_org_id, status)`.
- BRIN on `perf_timeseries.ts` for cheap range scans.

**Partitioning**: monthly range on `perf_timeseries*`. `pg_partman` (or scheduled edge fn) manages create + detach + archive.

RLS + GRANT applied per project standards; every `CREATE TABLE public.perf_*` migration ships with GRANTs and policies in the same file.

---

## 13. Folder Structure

```
supabase/functions/perf/                       # edge functions per capability
src/modules/performance-metrics/
  controllers/          # HTTP handlers → services
  services/             # use cases: query, alert eval, snapshot, report
  repositories/         # DB access; the only layer with Supabase client
  entities/             # domain types + invariants
  dto/                  # request/response contracts
  validators/           # Zod schemas, label allow-list enforcement
  middleware/           # auth, RBAC, rate limiting, idempotency
  collectors/           # source-specific scrapers/adapters
    frontend-rum/       # beacon receiver + parser
    backend-otlp/       # OTLP-HTTP receiver
    db-scraper/         # pg_stat_* scraper
    infra-scraper/      # provider APIs
  aggregation/          # rollup jobs (1m→1h→1d), snapshot builders
  reports/              # SLO report, weekly perf pack, capacity report
  dashboard/            # dashboard resolver, widget executors
  alerts/               # threshold evaluator, alert lifecycle, dedup, silence
  events/               # outbound publisher, inbound event adapters
  routes/               # route table + versioning
  config/               # metric catalog, SLO definitions, retention policy
  tests/                # unit + integration + load
shared/
  otel/                 # OTel init + wrappers for edge functions
  time/                 # bucket math, timezone
  cardinality/          # label validation + budget enforcement
  audit/                # audit writer
```

Repositories are the only DB seam. Collectors are the only translation surface for external formats.

---

## 14. Validation Rules

- **Metric Values**: numeric; NaN / Infinity rejected; histograms must be monotonic bucket counts.
- **Metric Types**: must exist in `perf_metrics`; unknown metrics rejected (or auto-registered only in dev).
- **Time Series Data**: `ts` within window `[now - 24h, now + 5m]`; late arrivals to `perf_timeseries_late` for review.
- **Thresholds**: expression schema validated; `for` and `window` bounded (30s ≤ x ≤ 24h); at most N thresholds per metric.
- **Alerts**: transitions gated (`firing → acknowledged → resolved`); resolve requires reason if `severity=page`.
- **Labels**: keys must be in `label_allowlist`; label value length ≤ 128; total label combos per metric ≤ `cardinality_budget`.
- **Tags**: free-form but max 20 per metric; not queryable, not indexed.
- **Reports**: parameter schema per report kind; date window ≤ report-specific max.

---

## 15. Security

- **Metrics APIs**: RBAC-gated; org-scoped reads by default; global reads require `perf.read.global`.
- **Infrastructure data**: exposed only to `perf.admin` and on-call roles; hidden from customers.
- **RBAC integration**: `has_permission(uid, slug)` SECURITY DEFINER.
- **Organization isolation**: RLS ensures a tenant sees only their org's series (labeled `org_id`).
- **PII protection**: RUM strips URLs of query params, hashes user IDs unless explicit consent; no raw IP stored beyond 24h (hashed thereafter).
- **Audit logging**: threshold/alert/dashboard/export mutations in `perf_audit`.
- **Rate limiting**: RUM beacon per-IP token bucket; OTLP source-authenticated with per-source budget.
- **OWASP**: input validation at controllers, output encoding, no dynamic SQL, signed URLs for exports, CSRF-safe, CORS locked.

---

## 16. Performance Optimization

- **Metric Sampling**: head-based sampling on traces; tail sampling for errors + slow; probabilistic sampling on high-volume RUM.
- **Data Compression**: TOAST for `labels` jsonb + histogram; column-oriented compression when ClickHouse arrives.
- **Caching**: dashboard responses via ETag + short TTL Redis (future); baseline reads memoized.
- **Materialized Views**: for expensive dashboards (SLO burn, top-endpoints); refreshed on the aggregation cadence.
- **Database Indexing**: `(metric_id, ts DESC)` + GIN on labels + BRIN on `ts`.
- **Time-Series Partitioning**: monthly partitions; auto-create 7 days ahead; auto-detach at retention limit.
- **Batch Processing**: ingest coalesces to 500-row inserts; RUM beacons batch client-side up to 20 events.
- **Query Optimization**: mandatory `EXPLAIN (ANALYZE, BUFFERS)` for any new query touching > 1M rows; prefer partition pruning; avoid `SELECT *` on wide series tables.

Targets:
- Ingest sustained 20k samples/sec per region.
- Dashboard p95 < 400 ms at 1B rows in warm tier.
- Alert evaluation loop p95 < 15 s from breach to fire.
- Instrumentation overhead < 3% p95 on hot paths.

---

## 17. Monitoring & Alerting

Meta-monitoring — the module monitors itself:

- **System Availability** — synthetic probes per region on critical endpoints.
- **API Latency** — SLO: p95 < 500 ms, 99.9% monthly; burn-rate alerts (1h / 6h windows).
- **Database Health** — connections > 80% pool → warning; > 95% → page; deadlocks rate rising → warning.
- **Queue Health** — worker lag > 5 min → warning; DLQ depth > 100 → page.
- **Storage Health** — disk > 75% → warning; > 90% → page; egress anomaly → warning.
- **Application Errors** — 5xx rate > 1% for 5m → warning; > 5% for 5m → page.
- **Performance Degradation** — baseline-relative: p95 > baseline p95 × 1.5 for 15m → warning.
- **SLA Violations** — SLO burn rate exceeds fast/slow multi-window → page.

Alerts flow through the Notifications module. Every alert has a runbook URL and owner team.

---

## 18. Logging & Auditing

Structured JSON with correlation IDs (`trace_id`, `span_id`, `request_id`, `user_id`, `org_id`).

Streams:
- **Performance logs** — evaluator decisions, sampling drops.
- **Metric collection logs** — accept / reject / late / cardinality-exceeded.
- **Alert logs** — fire, dedup, ack, resolve, silence.
- **Infrastructure logs** — scraper runs, endpoint errors.
- **API logs** — every metrics API call (redacted).
- **Security logs** — RBAC denials, quota breaches, ingest abuse.
- **Audit logs** — mutations (`perf_audit`) with actor + before/after.
- **Compliance logs** — SLO snapshot creation, period close, restatement.

Retention: logs 90d hot, 400d warm, 7y cold (compliance). Audit + compliance 10y minimum.

---

## 19. Event-Driven Architecture

**Consumed** (inbound adapters normalize to `TimeSeriesRecord`):
- OTLP metric batches from all runtimes.
- RUM beacons from browsers.
- Source events (`db.slow_query.detected`, `queue.lag.reported`, `storage.error.reported`).

**Published** (`perf.*`):
| Event | Highlights | Consumers |
|---|---|---|
| `perf.metric.collected` | metric, source, count | debug / internal |
| `perf.threshold.exceeded` | threshold_id, current_value, duration | alert engine |
| `perf.alert.triggered` | alert_id, severity, runbook | Notifications, Admin |
| `perf.alert.resolved` | alert_id, duration, resolution_reason | Notifications, SLO tracker |
| `perf.degradation.detected` | metric, baseline, current, delta | on-call channel |
| `perf.db.slow_query` | statement_hash, mean_ms, calls | DB owner, backlog |
| `perf.api.latency_spike` | endpoint, p95, since | owner team |
| `perf.infra.incident` | resource, state | SRE, Admin |
| `perf.report.generated` | report_id, kind, uri | Notifications |
| `perf.slo.burn` | slo_id, burn_rate, window | on-call, exec |

Delivery: transactional outbox → dispatcher → subscribers. At-least-once, idempotency by event id.

---

## 20. Integration Strategy

| Module | Integration |
|---|---|
| **Dashboard** | Consumes perf APIs; embeds widgets; shares filter context |
| **Analytics** | Cross-links: product events + perf metrics share `session_id`, `request_id` |
| **Users** | Actor for alerts, dashboards; RBAC subject |
| **Organizations** | Primary tenancy dimension; per-org dashboards |
| **Teams** | Alert routing target; ownership of metrics and runbooks |
| **Storage** | Storage-health signals; egress + capacity |
| **Media Library** | Upload throughput, processing latency |
| **Billing** | Webhook latency, checkout success rate, dunning outcomes |
| **Administration** | Global perf views, alert admin, threshold management |
| **Notifications** | Alert delivery target (email, in-app, webhook) |
| **Future AI Platform** | AI Gateway latency, token throughput, model error rate |

Contract per source: metric name, type, labels, cardinality budget, owner. Enforced at CI via a metric catalog file.

---

## 21. Testing Strategy

- **Unit tests** — evaluator logic, bucket math, label validation, cardinality budgeting.
- **Integration tests** — ingest → aggregate → query → alert on ephemeral DB.
- **Performance tests** — dashboard query latency at defined data volumes.
- **Load tests** — ingest sustained 20k samples/sec; graceful shed above budget.
- **Stress tests** — cardinality explosion (verify budget enforcement); alert storm (verify dedup + rate limit).
- **Alert tests** — synthetic breaches trigger alerts; false-positive rate measured; ack/resolve lifecycle validated.
- **Security tests** — RLS coverage per role; RUM beacon abuse (rate limit + payload cap); OTLP source auth bypass attempts.
- **Regression tests** — snapshot diff of SLO reports on frozen fixture per release.

Coverage gates: 90% lines on services + repositories; 100% on cardinality + baseline modules.

---

## 22. Scalability

- **Billions of records** — monthly partitioning + cold-tier archival + ClickHouse migration path when Postgres > 500 GB perf data.
- **Millions of users** — per-org labels controlled by cardinality budget; per-org dashboards materialized.
- **Enterprise customers** — dedicated SLO snapshots; contractual thresholds encoded per customer.
- **Multi-tenant** — RLS + org_id label; cross-tenant reads require explicit permission.
- **Global regions** — region label on every series; region-scoped dashboards; regional ingest endpoints.
- **Horizontal scaling** — stateless edge functions; multiple ingest instances behind LB.
- **Distributed collection** — future OTel Collector fleet doing pre-aggregation at edge.
- **Microservices migration** — module boundaries drawn so ingest, aggregation, alerting, and query are independently deployable.

Migration triggers documented in `performance-metrics/config/scalability-triggers.md`.

---

## 23. Common Anti-Patterns (and how to avoid them)

| Anti-pattern | How to avoid |
|---|---|
| Collecting too many metrics | Metric catalog + owner + review; drop unused metrics quarterly |
| No baselines | Rolling baseline job per metric; alerts prefer baseline-relative over static where suitable |
| No sampling strategy | Documented sampling per source; head + tail sampling for traces; probabilistic for RUM |
| Poor label design | Label allow-list per metric; cardinality budget enforced at ingest |
| Weak alert rules | Multi-window multi-burn-rate for SLOs; static thresholds require justification + runbook |
| No data retention policy | Retention encoded per metric; auto-detach + archive; monitored |
| Unindexed time-series data | Composite `(metric_id, ts)` + BRIN + GIN on labels; enforce in migration review |
| Ignoring business metrics | Business KPIs registered as first-class metrics; on same dashboards as tech metrics |
| Alert storms | Dedup by fingerprint; grouping; silence windows; rate limiting per team |
| Snowflake dashboards | Version-controlled dashboard JSON; PR-reviewed; no direct DB edits |
| Timezone drift | Store `timestamptz` UTC; render at edge; explicit period boundaries |

---

## 24. Enterprise Best Practices

- **Observability**: metrics + logs + traces sharing correlation IDs; OpenTelemetry as wire format.
- **Performance engineering**: performance budgets per surface; regression gate in CI.
- **Monitoring**: symptom-based alerts (user-visible) preferred over cause-based; every alert has runbook + owner.
- **Security**: defense in depth — RLS + RBAC + org isolation + PII scrub + audit chain.
- **Scalability**: aggregate-first; raw only for drill-down; migration path to ClickHouse.
- **Maintainability**: metric catalog is source of truth; changes reviewed like code.
- **Developer experience**: typed metric client; local perf dashboard in dev; instrumentation as a library, not copy-paste.
- **Operational excellence**: quarterly game days; documented runbooks; error budget policy per SLO.
- **SRE practices**: SLOs before dashboards; error budget policy that dictates ship/freeze decisions; blameless postmortems tied to alert history.

---

## 25. Implementation Roadmap

### Phase 1 — Foundation (Weeks 1–3)
- Objectives: metric catalog, ingest pipeline (OTLP + RUM), storage schema, RLS + GRANTs.
- Deliverables: `perf_metrics`, `perf_sources`, `perf_timeseries` (monthly partitioned), `/ingest/otlp`, `/ingest/rum`, `/query`.
- Priority: P0. Complexity: M.
- Validation: ingest 1M samples/day; RUM beacons flowing; `/query` returns time series.

### Phase 2 — APM + API + Infra dashboards (Weeks 4–6)
- Objectives: baseline dashboards for APM, API, Infrastructure.
- Deliverables: aggregations (1m→1h), dashboard resolver, first widget set.
- Priority: P0. Complexity: M.
- Validation: p95 dashboard renders < 500 ms; on-call can answer "is API healthy" in < 30 s.

### Phase 3 — DB health + slow queries (Weeks 7–8)
- Objectives: scrape `pg_stat_*`; surface slow queries; connection saturation.
- Deliverables: DB scraper, DB dashboard, slow-query panel.
- Priority: P0. Complexity: M.
- Validation: top-10 slow queries match `supabase--slow_queries`; connection alerts trigger under simulated saturation.

### Phase 4 — RUM + Web Vitals (Weeks 9–10)
- Objectives: browser SDK, beacon receiver, Web Vitals dashboards.
- Deliverables: FE SDK, ingest endpoint (rate-limited), UX dashboard.
- Priority: P1. Complexity: M.
- Validation: LCP / INP / CLS visible per route; PII scrub verified.

### Phase 5 — Thresholds + Alerts (Weeks 11–12)
- Objectives: threshold engine, alert lifecycle, dedup, Notifications integration.
- Deliverables: `perf_thresholds`, `perf_alerts`, evaluator loop, alert routing.
- Priority: P0. Complexity: L.
- Validation: synthetic breach → alert → notification within 60 s; ack + resolve work; storms suppressed.

### Phase 6 — SLOs + Burn-rate alerts (Weeks 13–15)
- Objectives: SLI/SLO definitions, error budget calc, multi-window burn-rate alerts, weekly SLO report.
- Deliverables: SLO config, snapshot job, report generator, exec dashboard.
- Priority: P0. Complexity: L.
- Validation: SLO report matches manual calc; burn alerts fire at correct budget consumption.

### Phase 7 — Reports + Exports + Long-term retention (Weeks 16–17)
- Objectives: report kinds, chunked exports, cold-tier archival.
- Deliverables: report generator, CSV/Parquet exporter, archival job.
- Priority: P1. Complexity: M.
- Validation: monthly perf pack generated automatically; archive round-trip verified.

### Phase 8 — Baselines + Anomaly Detection (Weeks 18–20)
- Objectives: rolling baselines, seasonal-aware; anomaly detector (statistical first).
- Deliverables: baseline job, anomaly evaluator, anomaly alert kind.
- Priority: P1. Complexity: L.
- Validation: known-bad periods flagged; false-positive rate < 5% on rolling backtest.

### Phase 9 — Distributed tracing + AI anomaly (Weeks 21+)
- Objectives: OTel traces end-to-end; ML anomaly detection; ClickHouse mirror path.
- Deliverables: trace pipeline, ML model adapter, warehouse sync.
- Priority: P2. Complexity: L.
- Validation: trace waterfall for a request across FE→FN→DB→3P; ML anomaly outperforms statistical baseline on curated set.

---

## 26. Future Readiness

- **OpenTelemetry Integration** — OTLP is the ingest format from day one; migrating to OTel Collector fleet is configuration, not rewrite.
- **Distributed Tracing** — trace + span IDs already propagated in logs and metrics; adding trace storage lights up the trace UI.
- **AI-Based Anomaly Detection** — evaluator interface is pluggable; models drop into `alerts/detectors/` alongside statistical ones.
- **Predictive Performance Analytics** — baseline + forecast API; capacity planning report consumes it.
- **Auto Scaling Recommendations** — capacity signals (CPU, memory, connections) already collected; recommendation service consumes summaries.
- **Kubernetes Observability** — cluster / node / pod metrics adopt the same source contract; USE method dashboards.
- **Multi-Cloud Monitoring** — source abstraction lets AWS/GCP/Azure exporters plug in; region label already present.
- **Enterprise SLO/SLA Management** — per-customer SLOs stored as configuration; SLA credit calculation runs off snapshots.
- **Data Warehouse Integration** — nightly Parquet export to Snowflake/BigQuery; canonical schema stable.
- **Future AI Infrastructure Monitoring** — AI Gateway metrics (tokens, model latency, cost) adopt the source contract with an `ai` category.

---

### Cross-cutting compliance with project invariants
- Roles never on `profiles`; permissions via `has_permission(user_id, slug)`.
- Every new `public.perf_*` table ships with `GRANT` + `ENABLE ROW LEVEL SECURITY` + policies in the same migration.
- All time in UTC (`timestamptz`); formatting at the edge.
- All list endpoints paginate.
- All mutation endpoints idempotent via `Idempotency-Key`.
- All background jobs re-entrant with `last_run_at` + `last_error`.
