# 00k. Statistics Engine Architecture Blueprint

Owner: Principal Architecture | Data | Backend
Audience: Senior engineers, tech leads, data engineers, product, SRE
Horizon: 2026 -> 2030
Stack of record: React 18 + TypeScript 5 (frontend) | Supabase (Postgres 15, PostgREST, Edge Functions on Deno, pg_cron) | Sentry + PostHog | Future: Redis/Upstash, Materialized Views, Read Replicas, Data Warehouse (BigQuery / Snowflake / ClickHouse), Event Bus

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
- [00j-queue-background-jobs.md](./00j-queue-background-jobs.md)

This blueprint defines the platform's statistics engine: how raw events become trustworthy KPIs, how dashboards stay fast, and how the same architecture scales from today's Postgres rollups to tomorrow's warehouse-fed BI.

The engine is designed on the schema already in place: raw `events`, `page_views`, `tool_usage`, `audit_logs`, `api_request_logs`, plus daily rollups (`events_daily`, `page_views_daily`, `tool_usage_daily`) refreshed by `rollup_events_daily()` and `rollup_page_views_daily()`.

---

## 1. Statistics Engine Overview

### 1.1 Purpose
Turn raw operational data into consistent, fast, permission-safe numbers that power dashboards, reports, admin insight, product decisions, and (eventually) BI and predictive analytics.

### 1.2 Responsibilities
- Collect facts once (raw event tables).
- Aggregate them predictably (jobs + rollup tables + MVs).
- Serve them through a single API surface with a single query grammar.
- Guarantee freshness SLAs and correctness against source of truth.
- Enforce RBAC and tenant isolation on every read.

### 1.3 Business value
Trustworthy KPIs, faster decisions, sales-ready reports for enterprise buyers, admin visibility into abuse and health, cost visibility for finance.

### 1.4 Engineering value
Bounded dashboards (no ad-hoc SQL), predictable DB load, reproducible numbers across UI and reports, clean separation from OLTP so product features stay fast.

### 1.5 Analytics philosophy
- **One definition per KPI.** A metric name means exactly one thing platform-wide.
- **Aggregate early, read cheap.** Rollups fund fast dashboards; live queries are the exception.
- **Raw is sacred.** Never mutate raw facts; recompute rollups from raw if needed.
- **Freshness is a contract.** Every KPI has a stated freshness SLA.
- **Access follows RBAC.** Stats never leak beyond what a user could see in the source tables.

### 1.6 Use cases
Admin dashboards, tenant/workspace dashboards, user-facing usage widgets, cost + quota monitoring, security signals (auth failures, abuse), operational health (queue lag, error rate), executive rollups, exports, scheduled reports.

---

## 2. Statistics Architecture

Layered flow, mirroring the platform's Clean Architecture (00e/00f). Each layer has a single job.

```
Frontend (React)
  |  React Query with staleTime tuned per KPI freshness SLA
  v
Dashboard REST API  (/api/v1/stats/*)  -- envelope from 00f
  |
Controller (stats)  -- parse query grammar, bind DTO, permission gate
  |
Statistics Service (application)  -- orchestrates: pick source (rollup vs live), apply tenant filter, invoke aggregator
  |
Aggregation Layer  -- formulas + windowing + comparisons (period-over-period, growth)
  |
Cache Layer  -- (near-term) Postgres statement cache + in-process memo per request
              -- (future) Redis with tag-based invalidation
  |
Repository Layer  -- typed reads against rollup tables / MVs / raw
  |
Postgres
  |-- Raw fact tables: events, page_views, tool_usage, audit_logs, api_request_logs
  |-- Rollup tables:   events_daily, page_views_daily, tool_usage_daily, (future *_hourly, *_monthly)
  |-- Future:          MATERIALIZED VIEWS, read replicas, tenant-partitioned tables
  |
  --> Warehouse (future): CDC out to BigQuery/Snowflake/ClickHouse for heavy BI
  --> Event Bus (future): fact events fan out for near-real-time consumers

Background:
  Rollup Jobs (from 00j)  ->  refresh *_daily, *_hourly, materialized views
  Freshness Monitor       ->  emits `stats.freshness_lag_seconds{metric}`
  Reconciliation Job      ->  compares rollup vs raw and alerts on drift
```

End-to-end path for a dashboard tile:

1. Component calls `useStat('users.active.d7')`.
2. React Query hits `/api/v1/stats/kpi?name=users.active.d7&as_of=...`.
3. Controller validates DTO, applies principal + tenant scope.
4. Service resolves KPI from the registry, selects the source (rollup preferred), computes windowed value via the aggregator, wraps with metadata (freshness, source).
5. Response envelope `{data, meta}` returns; UI renders with a "as of" timestamp.

---

## 3. Statistics Lifecycle

1. **Data creation** | domain events fire in services and land in raw tables (e.g., `events.insert`, `page_views.insert`, `tool_usage.insert`, `api_request_logs.insert`, `audit_logs.insert`).
2. **Collection** | write path is transactional with the domain change (outbox pattern for cross-store events, per 00j).
3. **Validation** | ingest-time Zod validation on event `name`, `props`, `path`, `tool_slug` (see 00g).
4. **Aggregation** | scheduled jobs (`rollup_events_daily`, `rollup_page_views_daily`, `rollup_tool_usage_daily`) refresh rollup tables incrementally. Real-time KPIs read from raw with strict predicates.
5. **Storage** | rollups partitioned monthly (future) to keep pruning cheap; retention policy per table.
6. **Cache** | request-scoped memo; response-level cache with tag `kpi:<name>:<scope>`; edge cache on public overview tiles.
7. **Calculation** | aggregator functions apply windowing, comparisons, and growth formulas.
8. **API delivery** | single stats API surface; consistent envelope; freshness in `meta`.
9. **Dashboard rendering** | React Query with per-KPI `staleTime` matching freshness SLA.
10. **Monitoring** | freshness lag, reconciliation drift, query latency, cache hit ratio, failed rollups.

---

## 4. Statistics Categories

Each category owns its KPI namespace and rollup responsibility. Every category has a designated owner and a freshness SLA.

| Category | Namespace | Raw source | Rollups | Owner |
|---|---|---|---|---|
| Users | `users.*` | `profiles`, `auth.users` view | daily/monthly cohorts | Growth |
| Authentication | `auth.*` | `audit_logs`, GoTrue logs | daily | Security |
| Roles / RBAC | `rbac.*` | `user_roles`, `role_permissions`, `audit_logs` | daily | Security |
| Permissions | `permissions.*` | `permissions`, `role_permissions`, denials via `audit_logs` | daily | Security |
| Teams / Workspaces | `workspaces.*` | `workspaces`, `workspace_members` | daily | Product |
| CMS content | `cms.*` | `blog_posts`, `blog_comments`, `blog_post_views`, `blog_post_likes`, `blog_bookmarks`, `doc_pages` | daily | Content |
| Categories | `catalog.categories.*` | `categories`, `tool_categories` links | daily | Product |
| Tags | `catalog.tags.*` | `blog_tags`, `blog_post_tags` | daily | Product |
| Media Library | `media.*` | `project_files`, storage metadata | daily | Product |
| Notifications | `notifications.*` | `notifications`, `notification_preferences` | daily | Product |
| Settings / Flags | `settings.*` | `site_settings`, `feature_flags`, `feature_flag_overrides` | on change | Platform |
| API usage | `api.*` | `api_request_logs`, `api_keys` | hourly + daily | Platform |
| Audit logs | `audit.*` | `audit_logs` | daily | Security |
| Activity logs | `activity.*` | `events` | daily via `events_daily` | Product |
| System usage | `system.*` | derived: page_views_daily, tool_usage_daily, service_logs | hourly + daily | SRE |
| Billing (future) | `billing.*` | invoices, subscriptions, usage_records | daily | Finance |
| Marketplace (future) | `marketplace.*` | listings, installs, reviews, payouts | daily | Marketplace |
| AI (future) | `ai.*` | ai_runs, ai_credit_ledger | hourly + daily | AI |

Rule: **no category reads directly from another category's raw tables.** Cross-category KPIs are composed at the service layer from published KPI values.

---

## 5. KPI Framework

### 5.1 Naming convention
`<domain>.<metric>[.<window>][.<qualifier>]`, all lowercase, dot-separated, snake_case within segments.

Examples: `users.active.d7`, `users.new.m1`, `cms.posts.published.total`, `api.requests.p95_latency_ms.d1`, `auth.signin.failure_rate.d1`, `notifications.delivery.success_rate.d1`.

Windows: `hn`, `dn`, `wn`, `mn`, `qn`, `yn`, `mtd`, `qtd`, `ytd`, `total` (all-time). Never invented ad hoc.

### 5.2 KPI definition template
Every KPI is registered in a single catalog file. Required fields:

| Field | Purpose |
|---|---|
| `name` | Canonical KPI id. |
| `owner` | Team accountable for its definition. |
| `description` | Business meaning in plain English. |
| `formula` | Precise calculation over named sources. |
| `unit` | `count | ratio | ms | bytes | currency_minor`. |
| `grain` | Minimum aggregation grain (`hour`, `day`, `month`). |
| `window` | Time window applied on read. |
| `filters` | Standard filters honored (tenant, workspace, role, etc.). |
| `source` | Rollup table / MV / raw path. |
| `freshness_sla` | Max acceptable lag (e.g., 5 min, 1 hour, 24 hours). |
| `access` | Required permission slugs. |
| `sensitivity` | `public | internal | sensitive | restricted`. |
| `version` | Bumped on breaking definition change. |

Breaking changes bump `version` and keep the previous version alive for a documented deprecation window; UIs pin a version explicitly.

### 5.3 Starter KPI catalog

| KPI | Formula (sketch) | Grain | Freshness | Owner |
|---|---|---|---|---|
| `users.total` | `count(*) from profiles where deleted_at is null` | daily | 24h | Growth |
| `users.new.d1` | `count from profiles where created_at >= today-1d` | daily | 1h | Growth |
| `users.active.d7` | distinct `user_id` in `events` last 7 days | daily | 1h | Growth |
| `users.growth.m1` | `(new_this_month - new_last_month) / new_last_month` | monthly | 24h | Growth |
| `cms.posts.published.total` | `count from blog_posts where status='published'` | daily | 15m | Content |
| `cms.posts.draft.total` | `count from blog_posts where status='draft'` | daily | 15m | Content |
| `media.storage_bytes.total` | `sum(size_bytes) from project_files` | daily | 1h | Product |
| `api.requests.d1` | `count from api_request_logs where created_at >= today-1d` | hourly | 15m | Platform |
| `api.latency.p95_ms.d1` | `percentile_cont(0.95) over duration_ms` | hourly | 15m | Platform |
| `auth.signin.success_rate.d1` | success / (success+failure) from `audit_logs` | daily | 1h | Security |
| `notifications.delivery.success_rate.d1` | success / total from `notifications` | daily | 1h | Product |
| `system.availability.d30` | `1 - failed_minutes/total_minutes` | daily | 1h | SRE |
| `billing.mrr.total` (future) | sum of active subscription amount_cents / 100 | daily | 24h | Finance |
| `marketplace.installs.d7` (future) | count from `listing_installs` last 7 days | daily | 1h | Marketplace |

---

## 6. Aggregation Engine

### 6.1 Grains and windows

| Grain | Use | Storage today | Storage future |
|---|---|---|---|
| Hourly | API latency, live ops | job into `*_hourly` (new) | continuous MV |
| Daily | Most KPIs | `events_daily`, `page_views_daily`, `tool_usage_daily` | MVs + partitions |
| Weekly | Product reports | derived from daily on read | MV cached |
| Monthly | Executive reports | derived from daily | MV |
| Quarterly / Yearly | Strategy / finance | derived from monthly | MV or warehouse |
| Custom range | User-selected windows | computed from smallest available grain that covers the range | same |

Rolling windows (`d7`, `d30`) are computed on top of daily rollups: `sum(daily) over last N days`.

### 6.2 Aggregation strategies

- **Real-time**: predicate against raw (only when window is small AND source is indexed). Example: last-15-minute API errors.
- **Batch**: scheduled rollup job refreshes yesterday and the current day (idempotent via `ON CONFLICT (name, day) DO UPDATE`). Pattern proven by `rollup_events_daily()`.
- **Incremental**: refresh only the affected day(s) via a "dirty days" bitmap or a job triggered from raw inserts (Era 2 with the queue).
- **Postgres today**: rollup tables + jobs.
- **Materialized views (future)**: `REFRESH MATERIALIZED VIEW CONCURRENTLY` for read-heavy multi-source rollups.
- **Warehouse (future)**: CDC-based mirror; hourly/daily transforms in dbt; served back through the same stats API for parity.

Rule: **choose the coarsest source that still answers the question.** Never scan raw when a rollup exists.

---

## 7. Metrics Calculation

Standard aggregators live in the aggregation layer and are the only place these formulas are written.

| Metric | Method |
|---|---|
| Count | `count(*)` or precomputed `count` in rollup |
| Sum | `sum(x)` |
| Average | `sum(x)/nullif(count(*),0)` (never divide-by-zero) |
| Median | `percentile_cont(0.5) within group (order by x)` |
| Percentile | `percentile_cont(p) within group (order by x)` |
| Growth rate | `(current - previous) / nullif(previous, 0)` |
| Retention | cohort: users seen in period T and period T+n / users in period T |
| Conversion | funnel step k / step k-1 (well-defined step names) |
| Trend | slope of least-squares over N points; direction only in UI |
| Top rankings | `order by <metric> desc limit N` with tie-break on `id` |
| Comparisons | period-over-period, year-over-year via aligned windows |

All aggregators return `{value, previous?, delta?, delta_pct?, sample_size, source, as_of}`.

---

## 8. Time-Series Analytics

- **Grains**: hourly, daily, weekly, monthly, yearly | selected by requested window.
- **Continuous aggregate pattern**: rollups refreshed by jobs; conceptually equivalent to Timescale continuous aggregates, portable to any Postgres.
- **Gap filling**: series responses are dense (zero-fill missing buckets) so charts render without client-side patching.
- **Timezone handling**: storage in UTC; API accepts an optional `tz`; bucket boundaries snap to the caller's timezone at read time.
- **Seasonality**: exposed via period-over-period comparisons (WoW, MoM, YoY). Advanced decomposition deferred to warehouse/BI.
- **Forecast readiness**: the API contract reserves optional `forecast{model, horizon, confidence}` fields; implementation deferred, but consumers can code against the shape today.

Series response shape (subset):

```
{
  "metric": "api.requests.d1",
  "grain": "hour",
  "tz": "UTC",
  "series": [
    { "bucket": "2026-07-05T00:00:00Z", "value": 1234 },
    ...
  ],
  "meta": { "source": "api_request_logs_hourly", "as_of": "2026-07-05T13:05:00Z", "freshness_lag_s": 42 }
}
```

---

## 9. Dashboard Integration

All dashboards consume the same stats API; there is no direct DB access from UI.

| Widget | Endpoint | Notes |
|---|---|---|
| Overview cards | `/api/v1/stats/kpi?name=...` (batch: `?names=a,b,c`) | Returns `{value, delta_pct, as_of}`. |
| KPI list | `/api/v1/stats/kpi/batch` | POST body with array of names + shared window. |
| Charts (time series) | `/api/v1/stats/series?name=...&grain=hour&range=7d` | Dense, tz-aware. |
| Top-N widgets | `/api/v1/stats/top?name=...&limit=10&by=count` | Stable order with tie-break. |
| Comparisons | `?compare_to=prev_period|prev_year` | Server-computed. |
| Activity timeline | `/api/v1/activity?since=...` | Reads from `events` with per-user RBAC. |
| System health | `/api/v1/stats/health` | Composite of latency, error rate, availability. |
| Exports | `/api/v1/stats/export` (async, returns job id) | See sections 12 and 15. |

Response envelope aligns with 00f (`{data, meta, links}`). `meta` always includes `as_of`, `source`, `freshness_lag_s`, `version`, and (when applicable) `pagination` cursors.

---

## 10. Performance Optimization

- **Pre-aggregation tables**: existing `events_daily`, `page_views_daily`, `tool_usage_daily`; extend with `*_hourly` where sub-day granularity is needed.
- **Materialized views (future)**: for multi-source composed KPIs (e.g., "retention by acquisition channel").
- **Incremental rollup jobs**: recompute only affected buckets; the current `ON CONFLICT DO UPDATE` pattern already supports this.
- **Background processing**: rollups run via the queue architecture (00j) with idempotency and DLQ safety.
- **Tiered caching**:
  - Request-scoped memoization (no double compute in one request).
  - Application cache with tag `kpi:<name>:<tenant>` (Era 2: Redis; today: in-process/edge).
  - HTTP `Cache-Control: private, max-age=<staleTime>` for tenant-scoped tiles.
  - Edge cache for public/global overview tiles.
- **Pagination**: cursor pagination for lists (top-N, breakdowns > page size).
- **Lazy loading**: dashboards load KPI cards first, charts second, breakdowns on interaction.
- **Query optimization**: index every `(day, name)` and `(day, path)` in rollup tables (already the pattern); `EXPLAIN (ANALYZE, BUFFERS)` gates any new report query in review.

---

## 11. Security

- **RBAC gating**: every stats endpoint checks `has_permission(uid, 'stats.<domain>.read')` via SECURITY DEFINER functions from 00c/02-rbac.
- **Permission filtering**: results filtered by permission (e.g., an admin sees platform totals; a workspace member sees their workspace only).
- **Tenant/workspace filter injection**: the stats service always injects `tenant_id = principal.tenant_id` unless the caller has an explicit cross-tenant permission (`stats.cross_tenant.read`).
- **Data isolation**: no denormalized cross-tenant column exists in rollups without a `tenant_id` scoping column.
- **Sensitive metrics**: `sensitivity` field in the KPI definition gates who may read; `restricted` KPIs require MFA and are audit-logged on read.
- **Multi-tenant readiness**: rollup keys include `tenant_id` from day one for tenant-scoped categories; global KPIs live in a separate namespace.
- **Audit logging**: every export and every `sensitive|restricted` KPI read writes to `audit_logs`.
- **OWASP**: no dynamic SQL from user input; grammar-restricted filters; response size caps; rate-limited endpoints per plan.

---

## 12. Statistics APIs

Single surface under `/api/v1/stats/*`, using the REST contract from 00f.

Endpoints:

- `GET /kpi?name=<>&window=<>&tz=<>&compare_to=<>`
- `POST /kpi/batch` -> `{names: [...], window, tz, filters}`
- `GET /series?name=<>&grain=<>&range=<>&tz=<>&compare_to=<>`
- `GET /top?name=<>&by=<>&limit=<>&filter[<field>]=<value>`
- `GET /breakdown?name=<>&group_by=<>&window=<>&limit=<>&cursor=<>`
- `GET /health`
- `POST /export` -> `{name|names, format: csv|xlsx|pdf, window, filters}` returns `202` + `job_id`
- Future: `GET /public/*` for developer-portal KPIs; `GET /bi/*` for warehouse-backed heavy queries.

Query grammar (shared with 00f):
- `range` accepts ISO 8601 durations (`P7D`, `P30D`) or explicit `from/to`.
- `granularity` in `{hour, day, week, month, quarter, year}`.
- `filter[<field>]=<value>` allow-list per KPI; unknown fields rejected.
- `group_by` allow-list per KPI.
- `compare_to` in `{prev_period, prev_year}`.
- `tz` IANA name.
- `cursor` + `limit` for pagination.

Every response includes freshness metadata; the client uses it to display "as of" and to align `staleTime`.

---

## 13. Data Quality

- **Accuracy**: nightly reconciliation compares rollup totals to raw source (`abs(rollup - raw) / raw <= 0.001`); drift raises `stats.drift_detected{metric}`.
- **Completeness**: rollup job asserts row counts per day; missing days queued for recomputation.
- **Consistency**: cross-rollup checks (e.g., `sum of hourly = daily`) run daily.
- **Duplicate detection**: raw inserts constrained by `(source_id, event_id)` unique keys where semantic; `events` and `api_request_logs` include natural dedup keys.
- **Outlier detection**: freshness/latency monitors trigger investigation, not silent correction.
- **Data integrity**: rollups are always **derivable from raw**; if a rollup is suspect, drop and replay.
- **Recovery**: `stats.replay(range)` job re-runs rollups deterministically; used for backfills after schema or formula changes.

---

## 14. Monitoring & Observability

Metrics (per 00i naming):

- `stats.rollup.duration_ms{job}` histogram.
- `stats.rollup.failures{job}` counter.
- `stats.freshness_lag_s{metric}` gauge (now - source last row time).
- `stats.reconciliation.drift_ratio{metric}` gauge.
- `stats.api.duration_ms{endpoint}` histogram.
- `stats.cache.hit_ratio{layer}` gauge.
- `stats.query.rows_scanned{endpoint}` histogram.
- `stats.exports.jobs{status}` counter.

Alerts:
- Freshness lag > SLA * 2 for 15 min -> platform channel.
- Rollup failure -> immediate ticket; second consecutive -> page.
- Reconciliation drift > threshold -> data-eng channel.
- p95 API latency > SLO -> page.
- Cache hit ratio drop > 20% baseline -> platform channel.

Dashboards: freshness heatmap, rollup lag, top slow KPIs, cache effectiveness, export throughput, tenant-scoped health.

---

## 15. Reporting Readiness

- **Executive reports**: predefined KPI packs (Growth, Product, Reliability, Security) rendered to PDF/XLSX by a scheduled job.
- **Operational reports**: on-demand exports (CSV/XLSX) with the same query grammar as the API.
- **CSV export**: streamed from a job; large exports offloaded to Storage; user notified on completion.
- **Excel export**: via a lightweight writer; formulas kept minimal for reproducibility.
- **PDF export**: server-rendered from a report template; branded per tenant (see 16-multitenant).
- **Scheduled reports**: user configures schedule + recipients; scheduler enqueues via 00j; delivery via notifications system.
- **BI integration**: read-only replica or warehouse (see section 17); credentials scoped per tenant.

All exports write an audit entry: who exported what, when, with which filters.

---

## 16. Testing Strategy

| Test | Scope | Tool |
|---|---|---|
| Unit | Aggregator formulas, growth/percentile/retention math | Vitest |
| Integration | Rollup jobs against fixture raw data; assert rollup rows | Vitest + supabase test db |
| Aggregation correctness | Golden fixtures per KPI: known input -> known output; regenerated on definition change | Vitest snapshot |
| Performance | Query budgets per endpoint (p95); rollup job SLA | Vitest bench + k6 |
| Load | Dashboard render burst (100 tiles) under concurrency | k6 |
| Regression | KPI values stable across releases; alert on unexplained shifts > threshold | Nightly job comparing yesterday's numbers across builds |
| Accuracy | Reconciliation tests: rollup vs raw for every rollup table | CI + prod nightly |

Every new KPI ships with: registry entry, unit test on formula, golden fixture, dashboard tile mock, monitoring wire-up.

---

## 17. Scalability

- **Partitioning**: monthly range partitions on high-write raw tables (`events`, `page_views`, `api_request_logs`, `audit_logs`); rollups follow the same partitioning. Old partitions detached/archived.
- **Materialized view refresh strategy**: `REFRESH MATERIALIZED VIEW CONCURRENTLY` on cron; heavy MVs move to warehouse when refresh time > SLA.
- **Read replicas**: stats reads routed to a Supabase read replica when it exists; write path stays on primary.
- **Sharding by tenant**: reserved. When a single tenant exceeds a share threshold (e.g., > 10% of platform writes), promote to a dedicated schema or DB; the stats API abstracts the location.
- **Warehouse offload**: when raw table hits a size threshold (indicative: > 100M rows or > 500 GB), CDC to warehouse; stats service transparently routes long-window queries to warehouse and short-window to Postgres.
- **API traffic**: stats endpoints are cache-friendly; per-tenant rate limits and per-endpoint budgets prevent noisy tenants from starving others.
- **Real-time**: sub-minute KPIs served from raw with strict indexes; volumes beyond that -> event bus + streaming aggregations.

Scaling triggers (indicative):
- Rollup > 10 s: introduce hourly or incremental job.
- Dashboard p95 > 500 ms: add MV or cache tier.
- Raw table > 100M rows: partition + retention policy.
- Cross-tenant query > 1 s: warehouse offload.

---

## 18. Common Analytics Anti-Patterns

| Anti-pattern | Avoidance |
|---|---|
| Heavy live queries | Force reads through the rollup layer; live raw only for tiny windows with dedicated indexes. |
| Duplicate calculations | KPI registry is the single source of truth; formulas cannot be re-implemented in UI or ad-hoc SQL. |
| No caching | Every KPI response includes cache metadata; missing cache-hit ratio in dashboards triggers review. |
| Inconsistent KPIs | Names are versioned and owned; deprecations are explicit with a sunset date. |
| Poor aggregation grain | Grain is a first-class field in the registry; auto-linter forbids reading finer grain than declared. |
| Slow dashboards | p95 budget per tile enforced in CI; regressions block merge. |
| Missing validation | Every raw insert Zod-validated (see 00g); malformed events dropped and counted. |
| Over-fetching | Sparse fieldsets (`fields=`), pagination, and top-N caps prevent full-table dumps. |
| Ad-hoc SQL in reports | Reports call the stats API; direct SQL only in ops runbooks with explicit approval. |
| Reading across tenants silently | Tenant filter injected by service; cross-tenant reads require explicit permission and audit entry. |

---

## 19. Enterprise Best Practices

- **KPI governance**: a "KPI Council" (product + data + eng) owns the registry; new KPIs require RFC + owner + freshness SLA.
- **Single definition per KPI**: enforced by lint against duplicate formulas.
- **Freshness SLA per metric**: displayed in the UI; alerts on breach.
- **Tenant isolation by construction**: no shared rollup rows across tenants; global KPIs live in a `global` namespace.
- **Backfill discipline**: definition changes require a deterministic `stats.replay` migration; old versions kept until deprecation ends.
- **Documentation**: every KPI has a public "definition page" auto-generated from the registry.
- **Cost visibility**: per-category storage and compute cost tracked; expensive KPIs flagged.
- **Change management**: KPI PRs tagged `kpi:change`; require sign-off from owner + data eng.

---

## 20. Implementation Roadmap

| Phase | Objectives | Deliverables | Dependencies | Priority | Complexity |
|---|---|---|---|---|---|
| 1. Foundations | Stats service skeleton, KPI registry, envelope, permission gates | `src/stats/{service, registry, controller}`, `stats/*` permissions | 00e, 00f, 00g | P0 | Medium |
| 2. Raw event contracts | Formalize raw fact tables and ingest validation | Ingest Zod schemas for `events`, `page_views`, `tool_usage`, `api_request_logs`, `audit_logs` | 00c, 00g | P0 | Low |
| 3. Daily rollups | Generalize `rollup_events_daily`/`rollup_page_views_daily` pattern to a rollup framework; add `tool_usage_daily` refresh | Rollup jobs on 00j; retention policy | 00c, 00j | P0 | Medium |
| 4. KPI registry v1 | Register the starter catalog with formulas, grains, freshness SLAs | Registry file + tests + docs | Phase 1-3 | P0 | Medium |
| 5. Dashboard APIs | Implement `/kpi`, `/kpi/batch`, `/series`, `/top`, `/breakdown`, `/health` | Endpoints + integration tests + client SDK | Phases 1-4 | P0 | Medium |
| 6. Caching + freshness meta | Response cache tags, `as_of` metadata, React Query `staleTime` alignment | Cache layer + client hook | Phase 5 | P1 | Medium |
| 7. Exports | Async CSV/XLSX/PDF exports via jobs; audit entries | Export endpoints + report templates | 00j, Phase 5 | P1 | Medium |
| 8. Materialized views | Introduce MVs for expensive composed KPIs; concurrent refresh cron | MV migrations + refresh jobs | Phase 3 | P2 | Medium |
| 9. Warehouse readiness | CDC target + parity-tested BI endpoints; scaling triggers documented | dbt project + `/bi/*` routing | Phases 3-8 | P2 | High |
| 10. Future modules | Billing, marketplace, AI KPI packs | Per-module registry entries + dashboards | Phases 1-8 | P3 | Variable |

Validation checklist per phase: KPIs registered with owner + SLA, tests + golden fixtures added, dashboards updated, monitoring wired, docs published, backfill plan noted.

---

## 21. Future Readiness

- **Billing analytics** | `billing.*` KPIs (MRR, ARR, churn, LTV, gross margin); currency-safe using integer minor units; per-plan breakdowns.
- **Revenue metrics** | GAAP-aware definitions (booked vs recognized) reserved; deferred to warehouse when finance requires audit trail.
- **Marketplace analytics** | `marketplace.*` (GMV, take rate, top listings, seller cohorts) with per-seller RBAC.
- **Plugin analytics** | `plugins.*` (installs, active plugins, plugin errors) sandboxed per plugin.
- **Workflow analytics** | `workflow.*` (run success rate, step latency, saga completion time).
- **AI usage metrics** | `ai.*` (runs, tokens, cost, model mix, latency, moderation flags) with per-tenant budgets.
- **Predictive analytics** | interface reserved in the series response (`forecast{}`); implementation via warehouse + models when justified.
- **Data warehouse integration** | BigQuery / Snowflake / ClickHouse target; dbt models; parity tests keep API answers identical between Postgres and warehouse for overlapping windows.
- **Event streaming** | fact events published to the event bus (00j / 13); near-real-time KPIs computed by stream processors and fed back into rollup tables.
- **Enterprise BI platforms** | Looker / Metabase / PowerBI / Tableau via read-only replica or warehouse credentials; tenant-scoped views; row-level security mapped from RBAC.
- **Multi-region deployment** | regional rollups aggregated into a global rollup; per-tenant home region respected; cross-region queries via warehouse only.
