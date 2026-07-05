# Module Analytics Architecture

Owner: Principal Architecture | Data & Insights
Audience: Senior engineers, tech leads, product analytics, security, SRE
Horizon: 2026 -> 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase: Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | PostHog product analytics | Sentry errors | Zod validation | future Redis + queue workers + external warehouse (BigQuery/Snowflake/ClickHouse)

The Module Analytics Engine is the platform's shared event, metric, and reporting layer. Every module emits events through one contract; one pipeline collects, validates, aggregates, stores, and serves them; one UI kit renders dashboards. Reusable, privacy-aware, and warehouse-ready through 2030.

---

## 1. Module Analytics Overview

### 1.1 Purpose
Provide **one event pipeline and one metrics API** for every module so product, ops, and executives read from a single source of truth. No per-module analytics silos.

### 1.2 Business value
- Product decisions grounded in DAU/WAU/MAU, adoption, retention, funnels per module.
- Executive KPIs (growth, engagement, revenue readiness) refreshed automatically.
- Customer-facing analytics for enterprise tenants (white-label dashboards).
- GDPR-safe evidence for compliance reviews.

### 1.3 Technical value
- Removes duplicated event tracking scattered across modules.
- Guarantees schema integrity via a typed event contract (Zod).
- Enables offline aggregation without hurting OLTP performance.
- Warehouse-ready: same events flow to Postgres today, BigQuery/ClickHouse tomorrow.

### 1.4 Product insights
Feature adoption curves, funnel conversion, activation criteria, churn precursors, cohort retention, per-module usage heatmaps.

### 1.5 Operational insights
API latency, error rate, job throughput, storage growth, queue depth, background job success rate.

### 1.6 Executive reporting
Weekly/monthly rollups: MAU, growth, NPS proxies, feature adoption vs. plan, cost per active user, revenue enablement (once billing lands).

---

## 2. Overall Architecture

```
+--------------------------------------------------------------------------+
|                             Frontend                                     |
|  useAnalytics() | Charts kit | Filters | Dashboards | Report Builder     |
+--------------------------------------------------------------------------+
                     |                                       ^
                     v                                       |
+--------------------------------------------------------------------------+
|                       Ingestion API (edge fn `track`)                    |
|  Batch endpoint | schema validation | bot filter | rate limit            |
+--------------------------------------------------------------------------+
                     |
                     v
+--------------------------------------------------------------------------+
|                    Postgres (events, aggregates, dims)                   |
|  events (hot, partitioned) | rollups (hourly/daily/monthly) |            |
|  materialized views | dimension tables (users, modules, tenants)         |
+--------------------------------------------------------------------------+
     |             |                |                |               |
     v             v                v                v               v
+---------+  +-----------+  +--------------+  +----------+  +-----------+
| Read    |  | Dashboard |  | Notifications|  | Audit    |  | Warehouse |
| API     |  | / UI      |  | (threshold   |  | Logs     |  | export    |
| /metrics|  | (00m/06)  |  | alerts)      |  | (11)     |  | (fut.)    |
+---------+  +-----------+  +--------------+  +----------+  +-----------+
                     |
                     v
+--------------------------------------------------------------------------+
| Background: pg_cron rollups | edge fn `analytics-rollup` |               |
| Future: Redis + workers | Event Bus | OTel exporter | BI connectors      |
+--------------------------------------------------------------------------+
```

Integration contracts:
- **Every module** emits events via `useAnalytics().track(name, props)` (client) or `emitEvent()` (server).
- **PostHog** used for exploratory product analytics and session replay; Postgres is the source of truth for KPIs.
- **Dashboard (00m/06)**: reads from `/metrics` and materialized views.
- **Activity Timeline / Audit Logs**: distinct systems (per-user activity, security audit) but consume the same event bus.
- **Notifications**: threshold alerts (e.g., "MAU dropped 20%") land in module 08.
- **Future data warehouse**: batch export via CDC (logical replication) or nightly dump.

---

## 3. Analytics Lifecycle

| Phase | Mechanism | Result |
|---|---|---|
| Event Generation | Client hook or server emitter | Typed event payload |
| Event Validation | Zod schema per event name; unknown names dropped w/ metric | Only well-formed events accepted |
| Collection | Edge fn `track` batches (up to 100 events per POST) | `events` table row(s) |
| Processing | Enrichment: geo, device, tenant, user role snapshot | Enriched event |
| Aggregation | `pg_cron` -> `analytics-rollup` per grain (hour/day/month) | `rollups_*` tables |
| Storage | Hot: 90d Postgres; Warm: 12m compressed partitions; Cold: warehouse | Tiered |
| Reporting | Read API + materialized views | JSON metrics |
| Visualization | Charts kit (Recharts) | Dashboards |
| Archiving | Monthly partition detach -> `analytics_archive` | Reduced hot footprint |
| Retention | Retention job per tenant policy | GDPR-compliant deletion |

All phases carry `correlation_id` for tracing.

---

## 4. Analytics Categories

Every module ships an **analytics manifest** (metadata) declaring the events it emits and KPIs it exposes. Highlights per module:

| Module | Sample events | Key KPIs |
|---|---|---|
| Dashboard | `dashboard.viewed`, `widget.interacted` | Dashboard load time, widget usage |
| Auth | `auth.signup`, `auth.login`, `auth.mfa_challenge` | Signup->activation, login success rate |
| Users | `user.invited`, `user.activated` | Time-to-activation, invite acceptance % |
| Roles | `role.assigned`, `role.revoked` | Role distribution, admin ratio |
| Teams | `team.created`, `member.added` | Avg team size, active teams |
| CMS | `content.created`, `content.published` | Publish velocity, drafts per author |
| Pages / Posts | `page.viewed`, `post.viewed` | Top pages, dwell time, bounce |
| Categories / Tags | `taxonomy.applied` | Taxonomy coverage |
| Dynamic Forms | `form.viewed`, `form.submitted`, `form.abandoned` | Submission rate, abandonment step |
| Templates | `template.instantiated` | Template adoption |
| Media Library | `media.uploaded`, `media.downloaded` | Storage growth, top file types |
| Notifications | `notification.sent`, `notification.opened` | Open rate, unsubscribe rate |
| Settings | `settings.changed` | Config drift signals |
| REST APIs | `api.request` | RPS, p95 latency, error rate |
| Administration | `admin.action` | Admin activity heatmap |
| Billing (future) | `subscription.started/upgraded/cancelled` | MRR, ARR, churn |
| Marketplace (future) | `listing.viewed`, `install.completed` | Install conversion |
| AI Modules (future) | `ai.invocation`, `ai.tokens_used` | Cost per user, adoption |

All KPIs are defined in a central **KPI registry** so the same definition powers dashboards, reports, and warehouse queries.

---

## 5. Analytics Event Model

Canonical event schema (Zod-validated; extra props enter `metadata` JSONB):

| Field | Type | Purpose |
|---|---|---|
| `event_id` | uuid | Idempotency key (client- or server-generated) |
| `event_name` | text | `module.action` dotted (`cms.post.published`) |
| `event_type` | text | `interaction` \| `system` \| `business` \| `security` |
| `module` | text | Owning module slug (`cms`) |
| `resource_type` | text \| null | e.g., `post`, `form` |
| `resource_id` | uuid \| null | Polymorphic ref |
| `tenant_id` | uuid | Multi-tenant isolation |
| `user_id` | uuid \| null | Authenticated actor, or null for anonymous |
| `team_id` | uuid \| null | If action scoped to team |
| `session_id` | uuid | Client-generated per session, rotates on logout |
| `device` | text | `desktop` \| `tablet` \| `mobile` |
| `browser` | text | Parsed UA family |
| `os` | text | Parsed OS |
| `country` | text | ISO 3166; from geo-IP at ingestion, IP dropped |
| `ip_hash` | text | HMAC-SHA256 of IP with rotating server key; original discarded |
| `occurred_at` | timestamptz | Client time (UTC) |
| `received_at` | timestamptz | Server ingestion time |
| `duration_ms` | int \| null | For measurable actions |
| `success` | bool | Outcome |
| `error_code` | text \| null | On failure |
| `metadata` | jsonb | Event-specific typed fields |
| `schema_version` | int | Event contract version |
| `correlation_id` | uuid \| null | Cross-service trace id |

Rules:
- IPs are **never stored raw**; `ip_hash` + `country` only.
- `metadata` size capped at 4 KB; overflow rejected.
- Names follow `namespace.subject.action`; unknown names dropped and counted.

---

## 6. KPIs & Metrics

Every KPI defined in one place (`analytics_kpis(slug, name, description, formula, grain, owner, ...)`):

| KPI | Formula | Grain |
|---|---|---|
| DAU | distinct `user_id` where `occurred_at` in [day) | daily |
| WAU / MAU | 7d / 28d rolling distinct users | daily |
| Module Adoption | distinct users touching module / tenant MAU | monthly |
| Feature Usage | count of `feature.*` events / user | weekly |
| User Retention (N-day) | cohort users active on day N / cohort size | cohort |
| Content Growth | sum(`content.created`) - sum(`content.deleted`) | daily |
| Form Submissions | count(`form.submitted` where success) | daily |
| Media Uploads | sum(`media.uploaded.bytes`) | daily |
| API Requests | count(`api.request`) | hourly |
| Error Rate | count(success=false) / count(*) per module | hourly |
| Avg Response Time | avg(`duration_ms`) on `api.request` | hourly |
| p95 Response Time | percentile_cont(0.95) `duration_ms` | hourly |
| Storage Growth | delta of Storage bytes | daily |
| System Availability | 1 - (failed_health_checks / total_health_checks) | daily |
| Activation (auth) | signups reaching key event within 7d | cohort |
| Churn (billing, future) | cancels / active subs | monthly |

Formulas are stored as SQL fragments or a small DSL executed against `events` / `rollups_*` tables so definitions and dashboards stay in sync.

---

## 7. Reports & Dashboards

- **Executive**: MAU, growth %, revenue readiness, top modules by adoption, retention cohort heatmap.
- **Operations**: API RPS/latency/error, job queue health, storage growth, background failures (feeds System Health 00m).
- **Module Performance**: per-module funnels, latency, error rate, top errors.
- **User Engagement**: DAU/WAU/MAU, session length, feature usage per role.
- **Content Analytics**: top pages/posts, publish velocity, taxonomy coverage.
- **Growth Trends**: signups, activations, invite -> active funnel, retention.
- **Activity Reports**: per-actor timeline (joins Activity Timeline 00l).
- **Performance Reports**: p50/p95/p99 latency, throughput.
- **Custom Reports**: builder over event + metric definitions, saved per user/tenant, sharable.
- **Scheduled Reports**: cron -> generate CSV/PDF -> email (module 08) or Storage.

All dashboards driven by the same `/metrics` API; visual differences only.

---

## 8. Filtering & Segmentation

Filter dimensions (indexed): date range, module, user, role, team, resource type, status (success/failure), country, device, browser, tenant.

Segments:
- Predefined: `admins`, `new_users_last_7d`, `enterprise_tenants`.
- Custom: builder expresses filters + boolean ops; stored as JSON in `analytics_segments`.
- Saved filters attached to reports/dashboards.

All queries scoped by tenant via RLS + GUC (`app.tenant_id`); cross-tenant only for `super_admin`.

---

## 9. REST API Architecture

Base: `/api/v1/analytics`. Cursor pagination.

| Method + Path | Purpose |
|---|---|
| `POST /events` | Batch ingest (edge fn `track`) |
| `GET /overview` | Top-line KPIs for tenant |
| `GET /modules/:module/metrics` | Per-module KPI bundle |
| `GET /kpis/:slug?from=&to=&grain=` | Single KPI series |
| `GET /trends?metric=&segment=` | Time series |
| `GET /reports/:id` | Rendered report |
| `POST /reports` `PUT /reports/:id` | Custom report CRUD |
| `POST /reports/:id/schedule` | Cron schedule |
| `GET /charts/:id` | Chart definition |
| `GET /segments` `POST /segments` | Segment CRUD |
| `GET /export?report_id=&format=csv` | Export (async for large) |
| `GET /historical?from=&to=&cursor=` | Raw event pagination (admin) |

All responses include `generated_at`, `grain`, `stale=true|false` (from cache), and `refresh_after`.

---

## 10. Data Aggregation

Tiered aggregation matches query cost to freshness:

| Grain | Source | Runner | Freshness target |
|---|---|---|---|
| Real-time (5 min) | `events` table (recent) | On-read query | < 5 min |
| Hourly | `rollups_hourly` | `pg_cron` every 10 min for current hour | < 10 min |
| Daily | `rollups_daily` | `pg_cron` at 00:15 UTC | Prior day final |
| Weekly | `rollups_weekly` | Monday 00:30 UTC | Prior week final |
| Monthly | `rollups_monthly` | 1st 01:00 UTC | Prior month final |
| Yearly | `rollups_yearly` | Jan 1 02:00 UTC | Prior year final |
| Rolling windows (7/28/90d) | Materialized views `mv_dau`, `mv_wau`, `mv_mau` | Refresh concurrently every 10 min | < 15 min |

Background aggregation is idempotent (deterministic upsert on `(kpi_slug, tenant_id, grain_start)`), so re-runs are safe.

Existing DB functions `rollup_events_daily` and `rollup_page_views_daily` are the template for all new rollups.

---

## 11. Permissions & Security

RBAC slugs (module 02):

| Slug | Meaning |
|---|---|
| `analytics.view` | Read tenant-scoped dashboards |
| `analytics.view_module.<module>` | Per-module dashboards |
| `analytics.export` | Export reports |
| `analytics.create_report` | Build custom reports |
| `analytics.manage_dashboards` | Publish/share dashboards |
| `analytics.manage_kpis` | Edit KPI registry |
| `analytics.view_sensitive` | Access PII-adjacent metrics (per-user drilldowns) |
| `analytics.view_all_tenants` | Super-admin cross-tenant |

Ownership rules:
- Regular users see aggregates only, never raw events.
- Reports are private by default; owner may share with team/roles.
- All access RLS-enforced; edge functions re-check permissions.

---

## 12. Performance

- **Caching**: `/metrics` responses cached by `(tenant, kpi, grain, filters_hash)`; TTL matches grain freshness target.
- **Aggregation**: pre-computed rollups eliminate hot scans over `events`.
- **Materialized views** for rolling windows; refreshed concurrently.
- **Incremental updates**: rollup jobs only reprocess `[last_run_at, now)`; late events reconciled by hourly re-run of last 2 hours.
- **Lazy loading**: dashboards render skeletons; each widget fetches independently.
- **Background processing**: heavy exports run in worker; UI polls for signed URL.
- **Query optimization**: partial + covering indexes on `(tenant_id, module, occurred_at desc)`, `(tenant_id, event_name, occurred_at)`.
- **Compression**: `events` partitions compressed after 30d; `metadata` JSONB TOASTed.

Targets:
- Dashboard first-paint < 1.5 s.
- KPI read p95 < 200 ms (cached), < 800 ms (uncached).
- Ingestion p95 < 100 ms end-to-end.

---

## 13. Monitoring

Meta-analytics for the analytics system itself:

| Metric | Type |
|---|---|
| `analytics.events_ingested{module}` | counter |
| `analytics.events_rejected{reason}` | counter |
| `analytics.api.duration_ms` | histogram |
| `analytics.rollup.duration_ms{grain}` | histogram |
| `analytics.rollup.lag_seconds{grain}` | gauge |
| `analytics.dashboard.load_ms` | histogram |
| `analytics.storage_bytes{tenant}` | gauge |
| `analytics.report.generation_ms` | histogram |
| `analytics.queue_depth` | gauge |

Alerts:
- Rollup lag > 2x grain interval.
- Ingestion rejection rate > 1%.
- Dashboard load p95 > 3 s.
- Report generation failures > 5% over 15 min.

---

## 14. Logging & Auditing

| Log | Store | Retention |
|---|---|---|
| Analytics events | `events` (partitioned monthly) | 90d hot / 12m warm / cold in warehouse |
| Rollup runs | `analytics_job_runs` (last_run_at, last_error) | 90 days |
| Report generation | `analytics_report_runs` | 90 days |
| Exports | `analytics_export_downloads` | 12 months |
| Security events (sensitive access, cross-tenant) | `audit_logs` (11) | 90d hot / 7y archive |
| Configuration changes (KPI/dashboard edits) | `audit_logs` | per module 11 |
| Activity feed | derived view | 90 days |

Every log entry carries `correlation_id`.

---

## 15. Privacy & Compliance

- **GDPR readiness**: right-to-erasure job replaces `user_id` with a NULL sentinel in `events`; aggregates retained (no PII); documented in DPA.
- **Data minimization**: only fields declared in the manifest are stored; unknown props dropped.
- **Consent management**: `analytics_consent(user_id, tenant_id, product bool, marketing bool)`. Client SDK gates emission on consent.
- **Anonymization**: IPs hashed at ingestion; UA parsed to families (no full string retained).
- **Retention policies**: per-tenant configurable within compliance ceilings; default 90d raw, 24m aggregates.
- **Sensitive data masking**: PII fields declared in manifest; server strips them from responses unless `analytics.view_sensitive`.
- **Audit compliance**: all sensitive access audit-logged; annual export for SOC 2 / ISO 27001 evidence.

Privacy by Design: the pipeline defaults to the least identifying representation that still answers the KPI question.

---

## 16. Testing Strategy

- **Unit**: event validators, KPI formulas (pure), enrichers, rollup functions.
- **Integration**: end-to-end ingestion -> rollup -> API against a test schema.
- **Analytics accuracy**: golden fixtures per KPI; deterministic assertions across rollup grains.
- **Performance**: k6 load 10k events/sec; assert ingestion p95 < 100 ms.
- **Load**: 1M events replayed; rollup completes within grain window.
- **Permission**: pgTAP matrix for every RLS policy.
- **Regression**: KPI history frozen; PRs that change values must approve a diff.

---

## 17. Scalability

- **Millions of users / billions of events**: partition `events` by month + hash on tenant when > 500M rows/month.
- **Real-time dashboards**: pre-aggregated rollups + short-TTL cache; realtime channel for live tiles.
- **Enterprise customers**: dedicated rollup priority + per-tenant caches.
- **Marketplace / plugin / workflow analytics**: registered via manifests; zero engine changes.
- **White-label**: tenant-branded dashboards.
- **Multi-tenancy**: enforced by `tenant_id` + RLS + GUC (module 16).
- **Microservices migration**: ingestion + query layers already isolated; can be lifted independently.

---

## 18. Common Anti-Patterns

| Anti-pattern | Symptom | Avoidance |
|---|---|---|
| Tracking too much | Cost explosion, noise | Manifest-declared events; PR review of event catalog |
| Tracking too little | Blind product decisions | KPI-first design: define KPI, derive events |
| Duplicate events | Inflated counts | `event_id` idempotency + client dedupe |
| No aggregation | Slow dashboards | Tiered rollups + materialized views |
| Poor KPI definitions | Debate over numbers | Central KPI registry + formulas as code |
| Heavy queries | DB pressure | Cache + rollups + partial indexes |
| No retention policy | Storage bloat, GDPR risk | Per-tenant retention + auto-archive |
| No data validation | Corrupt dashboards | Zod schemas + rejection metrics |
| PII in metadata | Compliance risk | Manifest disallows PII fields by default |
| Cross-tenant leakage | Trust incident | RLS + GUC + audit alerts |

---

## 19. Enterprise Best Practices

- **Analytics strategy**: KPI-first; every metric has an owner and a decision it informs.
- **Architecture**: one ingestion contract, one KPI registry, tiered aggregation.
- **Performance**: rollups + caches; never scan raw `events` for a dashboard tile.
- **Security**: RLS everywhere; sensitive access permissioned + audited.
- **Privacy**: minimize, hash IPs, hash UA -> family, consent-gated.
- **Scalability**: partition early, materialize aggressively, warehouse-ready.
- **Maintainability**: manifests co-located with modules; central KPI registry versioned.
- **Developer experience**: `useAnalytics().track()` and `emitEvent()` are the only public APIs.
- **Operational excellence**: meta-analytics + alerts + runbook per alert; every rollup idempotent.

---

## 20. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-2)
- Objectives: `events` table (partitioned), `analytics_kpis`, edge fn `track`, Zod contract.
- Deliverables: migrations, ingestion API, unit tests.
- Dependencies: Auth (01), RBAC (02).
- Priority: P0. Complexity: M.
- Validation: 1M synthetic events ingested; rejection metrics visible.

### Phase 2 - Rollups & KPIs (Weeks 3-4)
- Objectives: hourly/daily rollups, KPI registry, materialized views for DAU/WAU/MAU.
- Deliverables: `rollups_*` tables, `analytics-rollup` fn, pg_cron.
- Priority: P0. Complexity: M.
- Validation: KPI accuracy against golden fixtures.

### Phase 3 - Read API + Charts Kit (Weeks 5-6)
- Objectives: `/overview`, `/kpis/:slug`, `/trends`; Recharts wrapper.
- Priority: P0. Complexity: M.
- Validation: Executive dashboard live.

### Phase 4 - Module Manifests + Adoption (Weeks 7-8)
- Objectives: manifest DSL; instrument Auth, Users, CMS, Forms, Media.
- Priority: P0. Complexity: M.

### Phase 5 - Filters, Segments, Custom Reports (Weeks 9-10)
- Priority: P1. Complexity: M.

### Phase 6 - Scheduled Reports + Exports (Weeks 11-12)
- Priority: P1. Complexity: M.

### Phase 7 - Retention + Privacy (Weeks 13-14)
- Objectives: retention job, consent, right-to-erasure, PII masking.
- Priority: P1. Complexity: M.

### Phase 8 - Ops Dashboard + System Health (Weeks 15-16)
- Objectives: API latency, error rate, job health tiles; wire into 00m.
- Priority: P1. Complexity: M.

### Phase 9 - Realtime Tiles + Alerts (Weeks 17-18)
- Priority: P2. Complexity: M.

### Phase 10 - Cohorts + Retention Analytics (Weeks 19-20)
- Priority: P2. Complexity: H.

### Phase 11 - Warehouse Export (Weeks 21-22)
- Objectives: nightly dump or logical replication to BigQuery/Snowflake/ClickHouse.
- Priority: P2. Complexity: H.

### Phase 12 - OpenTelemetry + BI Connectors (Weeks 23-24)
- Objectives: OTel exporter for events; Metabase/Looker semantic layer.
- Priority: P2. Complexity: H.

### Phase 13 - Predictive & Anomaly Detection (Weeks 25-26)
- Objectives: baseline forecasting, alert on deviation.
- Priority: P3. Complexity: H.

### Phase 14 - Multi-region Scale-out (Weeks 27-28)
- Objectives: regional ingestion, cross-region rollups.
- Priority: P3. Complexity: H.

Each phase ships behind a flag with a validation checklist (pgTAP green, KPI diff <= tolerance, k6 targets met, security review).

---

## 21. Future Readiness

- **Billing analytics**: MRR/ARR/churn from billing events; revenue KPIs registered like any other.
- **Marketplace analytics**: listing views, install conversion, developer payouts.
- **Plugin analytics**: plugin adoption + performance per tenant.
- **Workflow analytics**: throughput and SLA from Publishing Workflow (00s) events.
- **AI usage analytics**: token spend, latency, success rate from AI Gateway (00r).
- **Predictive analytics**: forecasting and cohort projection using warehouse compute.
- **Data warehouse integration**: BigQuery / Snowflake / ClickHouse via logical replication or nightly export.
- **OpenTelemetry**: emit spans/metrics alongside events for unified observability.
- **Enterprise BI**: Looker/Metabase/Tableau connectors over the warehouse semantic layer.
- **Multi-region**: regional ingest -> global rollups; residency-aware storage.

---

**Guiding principle**: modules describe *what* to measure via manifests and KPIs; the engine decides *how* to collect, aggregate, secure, and serve. That separation is what lets analytics scale from thousands to billions of events without rewriting a single module.
