# Revenue Analytics Architecture

Owner: Principal Architecture, Office of the CFO, Revenue Operations
Audience: Senior engineers, finance systems, data platform, SRE, security
Horizon: 2026 → 2030
Stack of record: React 18 + Vite + TypeScript + Tailwind (frontend) | Lovable Cloud (Supabase: PostgreSQL 15, PostgREST, GoTrue, Edge Functions on Deno) | Future: Redis, Kafka, ClickHouse, Kubernetes

> Financial integrity is a hard requirement. Every number rendered in a dashboard, exported to a CSV, or delivered to auditors must be traceable to an immutable event with a deterministic derivation path. No estimate, no smoothing, no silent correction.

---

## 1. Revenue Analytics Overview

### 1.1 Purpose
The Revenue Analytics module is the **single source of truth (SSOT) for recognized, deferred, billed, and forecasted revenue** across every monetization surface of the platform: subscriptions, one-time charges, metered usage, marketplace transactions, enterprise contracts, and future AI/service revenue. It transforms raw commercial events into finance-grade metrics (MRR, ARR, ARPU, NRR, LTV) and delivers them to executives, finance, RevOps, sales, and product teams in real time and historically.

### 1.2 Business Goals
- Provide the CFO and CRO with a **daily-closed, monthly-auditable** view of revenue with < 60-second freshness on operational dashboards.
- Enable **board-grade reporting** (MRR waterfall, cohort retention, forecast vs actual) without spreadsheet reconciliation.
- Support **regulatory reporting** (ASC 606 / IFRS 15 recognition, tax reporting per jurisdiction, SOX audit trail).
- Reduce **month-end close cycle** from days to hours by eliminating manual reconciliation between billing, payments, and analytics.
- Power **product-led growth loops**: pricing experiments, packaging changes, retention interventions, all measured on the same numbers finance uses.

### 1.3 Technical Goals
- **Immutability**: every recognized revenue movement is an append-only event; corrections are new events, never mutations.
- **Determinism**: any metric can be recomputed from raw events with the same result, indefinitely.
- **Traceability**: every aggregated cell links back to source events (drill-down to invoice, payment, subscription change).
- **Currency-safe**: minor-unit integers, ISO 4217 currency, snapshot of FX at recognition time.
- **Multi-horizon**: real-time (streaming) + batch (nightly close) coexist without divergence.
- **Cost-bounded**: aggregate-first architecture; raw event scans reserved for drill-down and reprocessing.

### 1.4 Responsibilities
Owns:
- Ingestion of revenue-relevant events from Billing, Payments, Invoicing, Usage, Marketplace, AI Platform.
- Normalization, deduplication, currency conversion.
- Recognition scheduling (deferred → recognized over contract term).
- Aggregation to daily / monthly / quarterly / annual grains.
- Metric derivation (MRR / ARR / NRR / GRR / LTV / ARPU / ARPA / ACV).
- Forecasting (statistical + ML-ready).
- Report generation, exports (CSV, XLSX, PDF, JSON), scheduled deliveries.
- Analytics APIs and dashboards.

Does NOT own:
- Charging, invoicing, tax calculation, dunning, refund processing (Billing / Payments / Invoicing modules).
- Product usage events unrelated to monetization (Analytics module).
- General ledger posting (external ERP / accounting system via export).

### 1.5 Module Boundaries
```
                ┌────────────────────────────────────────────┐
                │            REVENUE ANALYTICS               │
                │                                            │
[Billing]  ───► │  Ingest → Normalize → Recognize → Aggregate│ ───► [Dashboards]
[Payments] ───► │                                            │ ───► [Reports/Export]
[Invoicing]───► │                                            │ ───► [Forecast API]
[Usage]    ───► │                                            │ ───► [ERP Sync]
[Market']  ───► │                                            │ ───► [Data Warehouse]
[AI Plat.] ───► │                                            │
                └────────────────────────────────────────────┘
                              ▲                    │
                              │                    ▼
                       [Audit / SOX]        [Notifications]
```

### 1.6 Integration Strategy
- **Inbound**: consume domain events via the outbox pattern from each source module. No direct table reads across module boundaries.
- **Outbound**: publish `revenue.*` domain events for downstream consumers (notifications, forecasting jobs, ERP sync).
- **APIs**: REST for dashboards + BI tools, GraphQL/RPC deferred, event streams for real-time subscribers.
- **Exports**: signed short-lived URLs, chunked for large datasets.

---

## 2. Revenue Analytics Domain Model

All entities live under the `revenue` schema (logical) with tables physically in `public` for RLS compatibility, prefixed `revenue_`.

| Entity | Responsibility |
|---|---|
| **RevenueEvent** | Immutable raw fact ingested from source (invoice.paid, subscription.upgraded, usage.charged, refund.issued). The atomic unit of truth. |
| **RevenueRecord** | Normalized, currency-converted, dedup'd, classified revenue line derived from one or more events. The unit of aggregation. |
| **InvoiceRevenue** | Projection of RevenueRecord scoped to an invoice — for reconciliation against the Invoicing module. |
| **PaymentRevenue** | Projection linking cash received to recognized revenue (cash vs accrual reconciliation). |
| **SubscriptionRevenue** | Time-sliced recognized amount per subscription per period (source of MRR). |
| **UsageRevenue** | Metered/consumption-based recognized amount per subscription per meter per period. |
| **RefundRecord** | Negative revenue movement, always tied to an original RevenueRecord (never orphan). |
| **CreditAdjustment** | Non-cash revenue adjustment (goodwill credit, contra-revenue, service credit). |
| **DiscountRecord** | Attribution of coupon / promotion / negotiated discount to the affected RevenueRecord. |
| **TaxRecord** | Jurisdictional tax portion separated from net revenue (never counted as revenue). |
| **RevenueSummary** | Pre-aggregated bucket at a defined grain (day × plan × currency × org × region). |
| **RevenueSnapshot** | Point-in-time frozen view of key metrics (e.g., end-of-month MRR) for audit / restatement protection. |
| **RevenueForecast** | Model-generated projection with confidence interval, model version, input horizon. |
| **FinancialReport** | Materialized report artifact (with parameters, generated_at, storage URI, checksum). |
| **RevenueDashboard** | Saved dashboard definition (widgets, filters, sharing, refresh cadence). |

**Invariants**:
- RevenueEvent is append-only. Never updated, never deleted (except retention policy > 7 years).
- RevenueRecord has `event_id` FK and is idempotent by `(source, source_event_id, record_type)`.
- RefundRecord.amount is always negative; sum(record + refunds) == net recognized revenue.
- Tax and discounts are separated: `gross = net + tax`, `net = list − discount`.
- Snapshots are immutable once created; restatement produces a **new** snapshot with a `supersedes` pointer.

---

## 3. Revenue Sources

Each source module publishes events consumed by the ingest pipeline. Each source has an **adapter** (in `revenue-analytics/ingest/adapters/`) that maps source-specific payloads to canonical `RevenueEvent`.

| Source | Event examples | Recognition rule |
|---|---|---|
| **Subscription Revenue** | `subscription.created`, `.upgraded`, `.downgraded`, `.renewed`, `.canceled` | Straight-line over billing period; proration on mid-period changes |
| **One-Time Payments** | `payment.captured` (type=oneoff) | Immediate on capture (or on delivery for services) |
| **Usage Billing** | `usage.metered`, `usage.billed` | Recognized at end of billing cycle when meter is invoiced |
| **API Usage** | `api.usage.billed` | Same as usage billing; separate meter class |
| **Marketplace Revenue** | `marketplace.sale.completed`, `marketplace.payout.issued` | Gross vs net based on marketplace model (agent vs principal per ASC 606) |
| **Professional Services** | `services.contract.signed`, `.milestone.completed` | Milestone or POC (percentage-of-completion) |
| **Enterprise Contracts** | `contract.executed`, `contract.amended` | Custom recognition schedule per contract (RevenueSchedule entity) |
| **Credits** | `credit.issued`, `credit.consumed` | Contra-revenue at issue if refundable; deferred until consumed if service credit |
| **Add-ons** | `addon.activated`, `.deactivated` | Same as subscription; recognized over add-on term |
| **Future AI Usage** | `ai.tokens.billed`, `ai.subscription.charged` | Reuses metered pattern; distinct product classification |

Every source publishes with a `source_event_id` (natural key) so ingest is idempotent under retry and replay.

---

## 4. Revenue Processing Pipeline

```
[Source Modules]
      │  publish (transactional outbox)
      ▼
┌──────────────────┐
│  1. INGEST       │  poll outbox / stream ── write RevenueEvent (raw)
└──────────────────┘
      │
      ▼
┌──────────────────┐
│  2. VALIDATE     │  schema, required fields, referential integrity, sanity ranges
└──────────────────┘
      │
      ▼
┌──────────────────┐
│  3. NORMALIZE    │  canonical event → RevenueRecord (type, classification, entity refs)
└──────────────────┘
      │
      ▼
┌──────────────────┐
│  4. FX CONVERT   │  snapshot rate at event_ts; store both native and reporting currency
└──────────────────┘
      │
      ▼
┌──────────────────┐
│  5. RECOGNIZE    │  schedule deferred amounts; emit period recognitions per ASC 606
└──────────────────┘
      │
      ▼
┌──────────────────┐
│  6. AGGREGATE    │  incremental upsert into RevenueSummary buckets
└──────────────────┘
      │
      ▼
┌──────────────────┐
│  7. RECONCILE    │  compare against Billing / Payments; raise RevenueDiscrepancy on drift
└──────────────────┘
      │
      ▼
┌──────────────────┐
│  8. FORECAST     │  scheduled model runs; write RevenueForecast rows
└──────────────────┘
      │
      ▼
┌──────────────────┐
│  9. REPORT/VIS   │  materialize FinancialReport, serve dashboards
└──────────────────┘
      │
      ▼
┌──────────────────┐
│ 10. ARCHIVE      │  cold-tier events > 2y to object storage; keep summaries hot
└──────────────────┘
```

Each stage is **idempotent, resumable, and observable**. Stages 1–6 are event-driven (real-time path). Stages 7–8 run on schedule. Stages 9–10 are on-demand or nightly.

---

## 5. Financial Metrics Engine

Metric definitions are versioned (`metric_definitions` table). Changing a formula creates a new version; historical dashboards render with the version active at their snapshot date. Prevents silent restatement.

| Metric | Definition | Grain | Source |
|---|---|---|---|
| **MRR** | Σ(normalized monthly recurring subscription value) at period end, excluding one-off + usage + tax | daily snapshot, monthly canonical | SubscriptionRevenue |
| **ARR** | MRR × 12 (contracted, not projected) | daily / monthly | derived |
| **ARPU** | Total recurring revenue / active paying users | monthly | Subscriptions + Users |
| **ARPA** | Total recurring revenue / active paying accounts (orgs) | monthly | Subscriptions + Orgs |
| **LTV** | ARPA × gross margin % / churn rate (cohort-based when possible) | cohort | derived |
| **NRR** | (Starting MRR + expansion − contraction − churn) / Starting MRR, existing cohort | monthly | MRR movements |
| **GRR** | (Starting MRR − contraction − churn) / Starting MRR, existing cohort | monthly | MRR movements |
| **Revenue Growth Rate** | (Revenue_t − Revenue_{t-1}) / Revenue_{t-1} | monthly / quarterly / annual | RevenueSummary |
| **ACV** | Annualized contract value at signing | per-contract, aggregable | Contracts |
| **Total Revenue** | Σ recognized revenue (all sources, net of refunds, excluding tax) | any grain | RevenueRecord |

**MRR Movement Categories** (mutually exclusive, exhaustive):
- New MRR
- Expansion MRR (upgrade, seat add, add-on)
- Contraction MRR (downgrade, seat remove)
- Churn MRR (cancellation)
- Reactivation MRR
- Currency-adjusted (FX drift only, isolated so it does not pollute organic growth)

---

## 6. Subscription Analytics

Derived from `subscription.*` events + `SubscriptionRevenue` time slices. Every analytic below is available as: raw list, aggregated counts/values, cohort matrix, and delta vs prior period.

- **New Subscriptions** — first paying period per account.
- **Renewals** — successful auto-renewals + manual renewals.
- **Upgrades / Downgrades** — plan tier changes with MRR delta attribution.
- **Cancellations** — voluntary vs involuntary (payment failure); attach reason codes.
- **Reactivations** — previously-churned accounts returning.
- **Trial Conversion** — trials started → converted → churned within N days.
- **Plan Distribution** — active count and revenue share per plan / tier.
- **Revenue by Plan** — MRR / ARR sliced by plan, currency, region, cohort.

Cohorts: monthly acquisition cohorts materialized in `revenue_cohorts` table with retention curves.

---

## 7. Revenue Reporting

Report layer separates **dashboards (interactive)** from **reports (materialized artifacts)**. Reports have parameters, cache TTL, and permanent storage for audit.

| Report | Audience | Refresh | Delivery |
|---|---|---|---|
| Executive Dashboard | CEO / Board | 5 min | UI + weekly PDF |
| Finance Dashboard | CFO / Controllers | 5 min | UI + monthly export |
| Subscription Dashboard | RevOps / Sales | 1 min | UI |
| Revenue Trends | All finance | 1 hour | UI + CSV |
| Forecast Reports | CFO / FP&A | daily | UI + XLSX |
| Tax Reports | Tax / Compliance | monthly (finalized) | PDF + CSV per jurisdiction |
| Country Reports | Regional finance | daily | UI + CSV |
| Organization Reports | Account managers | on-demand | UI + PDF |
| Custom Reports | Self-serve | user-defined | UI + scheduled export |

Custom reports use a constrained DSL over `RevenueSummary` (dimensions + measures + filters + grain), NOT ad-hoc SQL from users.

---

## 8. Revenue Aggregation

**Aggregation strategy**: incremental, additive, idempotent upserts into pre-materialized `revenue_summary_*` tables. Each grain has its own table (physical partitioning by time).

| Grain | Table | Retention | Refresh |
|---|---|---|---|
| Real-time (last 5 min) | in-memory / Redis | 1 hour | streaming |
| Hourly | `revenue_summary_hourly` | 90 days | streaming upsert |
| Daily | `revenue_summary_daily` | 3 years hot | nightly canonical + streaming approx |
| Monthly | `revenue_summary_monthly` | 7 years | nightly canonical + snapshot at month-end |
| Quarterly | `revenue_summary_quarterly` | 10 years | derived from monthly |
| Annual | `revenue_summary_annual` | indefinite | derived from monthly |

Additional non-time grains (materialized alongside):
- Organization (per-account aggregation)
- Regional (country / region)
- Historical snapshots (`revenue_snapshot`) — frozen at close events (month-end, quarter-end, year-end)

**Streaming vs canonical**: streaming values are marked `is_provisional=true` until the canonical batch (nightly) confirms them. Dashboards render a "as of {timestamp}" indicator when provisional data is shown.

---

## 9. Relationships

```
users ─────────┐
orgs ──────────┤
teams ─────────┤
plans ─────────┤
subscriptions ─┼──► RevenueRecord ──► RevenueSummary ──► Dashboard / Reports / Forecasts
payments ──────┤          ▲
invoices ──────┤          │
coupons ───────┤          └── DiscountRecord, RefundRecord, CreditAdjustment, TaxRecord
usage ─────────┤
marketplace ───┤
ai platform ───┘
```

Every RevenueRecord carries the FKs it needs (org_id, subscription_id, invoice_id, payment_id, plan_id) to enable drill-down without cross-schema joins across module boundaries at query time.

---

## 10. REST API Architecture

Base: `/api/v1/revenue`. All endpoints require `analytics.read` (or narrower `revenue.<scope>.read`) permission from RBAC. All time params ISO-8601 UTC. All money in minor units with explicit `currency`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/overview` | headline metrics: total, MRR, ARR, growth vs last period |
| GET | `/summary` | dimensional slice: `?grain=day&dimension=plan&from=&to=` |
| GET | `/trends` | time series for one or more metrics with optional smoothing |
| GET | `/mrr` | MRR with movement decomposition (new/expansion/contraction/churn/reactivation) |
| GET | `/arr` | ARR, contracted + committed |
| GET | `/forecast` | current forecast, horizon, confidence intervals, model version |
| GET | `/reports` | list generated reports |
| POST | `/reports` | request generation (async) |
| GET | `/reports/:id` | status + download URL when ready |
| POST | `/exports` | request export (CSV/XLSX/JSON), returns job id |
| GET | `/exports/:id` | signed download URL |
| GET | `/subscriptions/analytics` | subscription KPIs (new, churn, expansion, cohort) |
| GET | `/dashboards/:id` | dashboard definition + resolved widget data |

Conventions:
- Pagination: cursor-based on high-cardinality endpoints.
- Idempotency-Key required on POST endpoints.
- ETags on aggregated GETs for CDN + client cache.
- Response envelope: `{ data, meta: { grain, provisional, generated_at, currency }, links }`.

---

## 11. Database Design

Tables (all under `public`, prefixed `revenue_`, all with GRANTs + RLS). Money columns are `bigint` minor units + `char(3)` currency.

```
revenue_events(
  id bigserial PK,
  source text not null,                -- 'billing' | 'payments' | 'usage' | ...
  source_event_id text not null,       -- natural key from source
  event_type text not null,            -- 'invoice.paid' | 'subscription.upgraded' | ...
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  org_id uuid, user_id uuid, subscription_id uuid, invoice_id uuid, payment_id uuid,
  amount_native bigint, currency_native char(3),
  payload jsonb not null,
  schema_version int not null,
  UNIQUE(source, source_event_id, event_type)
) PARTITION BY RANGE (occurred_at);

revenue_records(
  id bigserial PK,
  event_id bigint not null REFERENCES revenue_events(id),
  record_type text not null,           -- 'subscription' | 'usage' | 'oneoff' | 'refund' | 'credit' | 'discount' | 'tax'
  classification text not null,        -- 'new'|'expansion'|'contraction'|'churn'|'reactivation'|'nonrecurring'
  org_id uuid, subscription_id uuid, invoice_id uuid, plan_id uuid,
  amount_net bigint not null,
  amount_tax bigint not null default 0,
  amount_discount bigint not null default 0,
  currency char(3) not null,
  amount_reporting bigint not null,    -- FX-converted to reporting currency
  fx_rate numeric(18,8) not null,
  fx_source text not null,
  recognized_at timestamptz not null,
  period_start timestamptz, period_end timestamptz,
  is_deferred boolean not null default false,
  created_at timestamptz not null default now()
) PARTITION BY RANGE (recognized_at);

revenue_summary_daily(
  day date not null,
  dim_org uuid, dim_plan uuid, dim_region text, dim_currency char(3),
  metric text not null,                -- 'mrr'|'arr'|'total_net'|'refunds'|'discounts'|...
  value bigint not null,
  value_reporting bigint not null,
  is_provisional boolean not null default true,
  updated_at timestamptz not null default now(),
  PRIMARY KEY (day, dim_org, dim_plan, dim_region, dim_currency, metric)
) PARTITION BY RANGE (day);

revenue_summary_monthly ( ... same shape, month date ... );
revenue_summary_hourly  ( ... same shape, hour timestamptz ... );

revenue_snapshots(
  id uuid PK default gen_random_uuid(),
  snapshot_at timestamptz not null,
  scope jsonb not null,                -- filters that define this snapshot
  metrics jsonb not null,              -- frozen key/values
  supersedes uuid REFERENCES revenue_snapshots(id),
  created_by uuid, created_at timestamptz default now(),
  checksum text not null
);

revenue_forecasts(
  id uuid PK default gen_random_uuid(),
  generated_at timestamptz default now(),
  model_name text, model_version text,
  horizon_start date, horizon_end date,
  metric text, granularity text,
  points jsonb not null,               -- [{date, value, ci_low, ci_high}]
  inputs_hash text,
  actual_backtest jsonb
);

revenue_reports(
  id uuid PK, kind text, params jsonb, status text,
  storage_uri text, checksum text, generated_at timestamptz,
  requested_by uuid, size_bytes bigint
);

revenue_exports(
  id uuid PK, format text, filters jsonb, status text,
  storage_uri text, expires_at timestamptz, requested_by uuid
);

revenue_metadata(
  key text PK, value jsonb, updated_at timestamptz
);

revenue_audit(
  id bigserial PK,
  actor_id uuid, action text, entity_type text, entity_id text,
  before jsonb, after jsonb, at timestamptz default now(),
  reason text, checksum text
);

fx_rates(
  as_of date, base char(3), quote char(3),
  rate numeric(18,8), source text,
  PRIMARY KEY (as_of, base, quote)
);
```

**Indexing highlights** (illustrative):
- `revenue_events (org_id, occurred_at desc)`, `(subscription_id, occurred_at desc)`, GIN on `payload`.
- `revenue_records (org_id, recognized_at desc)`, `(subscription_id, recognized_at desc)`, `(record_type, classification, recognized_at)`.
- `revenue_summary_daily (day desc, metric)`, `(dim_org, day desc)`.

**Partitioning**: monthly range partitions on `revenue_events`, `revenue_records`, `revenue_summary_daily`. Detach + archive to object storage at 2y for events, keep summaries hot 3–7y.

RLS + GRANT pattern applied per the project's cross-cutting invariants.

---

## 12. Folder Structure

```
supabase/functions/revenue-analytics/     # edge functions per capability
src/modules/revenue-analytics/
  controllers/         # HTTP handlers → services (no business logic)
  services/            # use cases (recognition, aggregation, forecast, export)
  repositories/        # DB access; only place with Supabase client calls
  entities/            # domain types + invariants (TS)
  dto/                 # request/response contracts
  validators/          # Zod schemas, param normalizers
  middleware/          # auth, RBAC, rate limiting, idempotency
  aggregation/         # jobs + stream processors that maintain summaries
    daily/             # canonical nightly rollups
    hourly/            # streaming incremental
    snapshots/         # month-end / quarter-end / year-end freezes
  forecasting/         # model runners, feature builders, backtests
    models/            # ARIMA, Prophet, ML adapters (pluggable)
  reports/             # report definitions, renderers, delivery schedulers
  exports/             # CSV/XLSX/JSON/PDF generators + chunking
  dashboard/           # dashboard definitions, widget resolvers
  events/              # inbound adapters (per source) + outbound publishers
  routes/              # route table + versioning
  config/              # metric definitions, FX policy, retention policy
  tests/               # unit + integration
shared/
  money/               # minor-unit math, currency, FX conversion
  time/                # period boundaries, timezone, business calendars
  audit/               # audit writer, checksum utilities
```

Each directory has a single reason to change. Repositories are the only layer touching the database; services never import the Supabase client directly. Events adapters are the only translation surface between external module payloads and canonical `RevenueEvent`.

---

## 13. Validation Rules

- **Revenue Records**: `record_type ∈ enum`; `amount_net + amount_tax` must equal source gross; `currency` ISO 4217; `recognized_at` not > now + 1 day (defer if future).
- **Currencies**: only currencies with an FX rate on `occurred_at` are accepted; otherwise event parked in `revenue_events_quarantine` for review.
- **Financial Periods**: closed periods cannot receive new records; late-arriving events go to an adjustment sub-period and generate a snapshot supersede.
- **Invoices / Payments**: cross-reference — if `invoice_id` present, invoice must exist and be in a terminal state consistent with the record type.
- **Refunds**: must reference an existing RevenueRecord; sum of refunds cannot exceed original net.
- **Forecasts**: horizon ≤ 24 months; model + version must exist; input hash reproducible.
- **Reports**: parameter schema per report kind; date range bounded (max window enforced per kind).
- **Metadata**: schema per key registered in `revenue_metadata_schemas`.

---

## 14. Security

- **Financial Data**: read/write gated by RBAC permissions (`revenue.read`, `revenue.read.org`, `revenue.export`, `revenue.admin`).
- **RBAC integration**: uses `has_permission(user_id, slug)` SECURITY DEFINER (per project standard).
- **Organization isolation**: RLS on every table enforces `org_id ∈ (user's accessible orgs)`; global metrics only via `revenue.read.global`.
- **Audit logging**: every mutation and every export writes to `revenue_audit` with actor, reason, before/after, tamper-evident checksum chain.
- **PII protection**: revenue records store FK references, not names/emails. Exports scrub PII unless caller has `revenue.export.pii`.
- **Financial integrity**: append-only events; corrections require reason code; monthly close event locks the period.
- **API rate limiting**: per-user token bucket; heavy endpoints (exports, reports) have per-org daily quotas.
- **OWASP**: input validation via Zod at controllers, output encoding, no dynamic SQL, signed URLs for downloads, CSRF-safe (SameSite + token), CORS locked to trusted origins.

---

## 15. Performance

- **Streaming ingest**: outbox → Deno edge function → batched inserts (500-row COPY when using ClickHouse in future).
- **Aggregation**: incremental upserts (`ON CONFLICT DO UPDATE`) at each grain; never scan raw events for dashboard queries.
- **Caching**: Redis (future) for hot dashboard queries (60s TTL); ETag / Cache-Control on public read APIs.
- **Materialized views**: for expensive dimensional cuts (cohort retention, plan mix trends), refreshed nightly.
- **Indexing**: covering indexes on `(dim, day, metric)` for summaries; BRIN on wide event partitions.
- **Partitioning**: monthly time partitions; partition pruning drives query cost.
- **Compression**: TOAST for `payload` jsonb; pg_partman for lifecycle; move cold partitions to object storage.
- **Query optimization**: mandatory `EXPLAIN` review for any query touching > 1M rows; use CTE materialization strategically; prefer `LATERAL` for correlated cohort queries.

Targets:
- Ingest sustained 5k events/sec.
- Overview dashboard p95 < 300 ms.
- Custom report generation ≤ 30 s for 12-month windows across all dimensions.
- Nightly close (all rollups + snapshots) < 15 minutes at 1M new events/day.

---

## 16. Monitoring

Meta-metrics (emitted to the platform observability module):
- `revenue.ingest.rate`, `.lag_seconds`, `.rejected{reason}`.
- `revenue.aggregation.job_duration_seconds{grain}`, `.lag_seconds`, `.rows_upserted`.
- `revenue.forecast.mape`, `.rmse`, `.model_age_days` (accuracy backtesting).
- `revenue.report.generation_seconds{kind}`, `.failure_rate`.
- `revenue.dashboard.query_p95_seconds{dashboard}`.
- `revenue.api.rps`, `.p95_ms`, `.error_rate`.
- `revenue.storage.bytes{table}`.
- `revenue.data_quality.discrepancy_count{source}` (billing/payments reconciliation).

Alerts:
- Ingest lag > 5 min sustained → page.
- Aggregation lag > 90 min → page.
- Data-quality discrepancy > 0.1% of daily revenue → page finance-ops.
- Forecast MAPE > threshold → notify FP&A, do not page.
- Export failures > 1% → warn.

---

## 17. Logging & Auditing

Separate log streams (structured JSON, correlation-id propagated):
- **Revenue logs** — ingest and normalization decisions.
- **Financial logs** — recognitions, movements, MRR classification decisions.
- **Forecast logs** — model runs, inputs hash, output summary.
- **Report logs** — parameters, generation time, delivery targets.
- **Export logs** — actor, filters, PII flag, byte size, delivery.
- **Security logs** — permission denials, quota breaches, suspicious patterns.
- **Audit logs** (`revenue_audit`) — every mutation with hash chain.
- **Compliance logs** — SOX-relevant events (period close, snapshot creation, restatement) with immutable storage tier.

Retention: logs 90 days hot, 400 days warm, 7 years cold (compliance). Audit + compliance logs 10 years minimum.

---

## 18. Event-Driven Architecture

**Consumed** (inbound adapters map to canonical `RevenueEvent`):
- `payment.completed`, `payment.refunded`, `payment.failed`
- `invoice.issued`, `invoice.paid`, `invoice.voided`, `invoice.credited`
- `subscription.created`, `.trial_started`, `.trial_converted`, `.renewed`, `.upgraded`, `.downgraded`, `.canceled`, `.reactivated`
- `usage.billed`, `usage.credited`
- `coupon.applied`, `discount.granted`
- `contract.executed`, `contract.amended`
- `marketplace.sale.completed`

**Published** (`revenue.*`):
| Event | Payload highlights | Typical consumers |
|---|---|---|
| `revenue.record.created` | record_type, org_id, amount, currency, recognized_at | forecasting, notifications, ERP sync |
| `revenue.calculated` | period, metric, value | dashboards realtime, alerts |
| `revenue.forecast.updated` | horizon, metric, delta_vs_prior | CFO dashboard, notifications |
| `revenue.report.generated` | report_id, kind, storage_uri | notifications, scheduled delivery |
| `revenue.exported` | export_id, actor, filters, size | audit, security monitoring |
| `revenue.period.closed` | period, snapshot_id, checksum | finance, restatement lock enforcement |
| `revenue.discrepancy.detected` | source, expected, actual, delta | on-call, finance ops |

Delivery: transactional outbox → dispatcher → webhook / internal subscribers. At-least-once with idempotency keys.

---

## 19. Integration Strategy

| Module | Integration |
|---|---|
| **Users** | FK for RevenueRecord.user_id; permission checks for personal views |
| **Organizations** | Primary aggregation dimension; RLS scope; per-org dashboards |
| **Teams** | Attribution for sales / CS; team-level performance dashboards |
| **Plans** | Dimension for revenue-by-plan; plan changes trigger MRR movement events |
| **Subscriptions** | Primary source; every lifecycle event flows in; MRR is derived from subscription time slices |
| **Payments** | Cash reconciliation; accrual vs cash reporting; refund events |
| **Invoices** | Billed-vs-recognized reconciliation; ties revenue back to legal document |
| **Coupons** | Discount attribution; net-of-discount reporting; coupon effectiveness analytics |
| **Usage Billing** | Metered revenue source; recognized at billing cycle close |
| **Dashboard** | Consumer of revenue-analytics APIs; embeds widgets |
| **Administration** | Admin views, restatement tools, period close controls |
| **Notifications** | Consumes `revenue.*` events for CFO alerts, weekly digests |
| **Future AI Platform** | New revenue source; reuses metered pattern; distinct classification |

Contract per source: canonical event schema + adapter versioning + replay endpoint.

---

## 20. Testing Strategy

- **Unit tests** — money math, FX conversion, classification rules, metric formulas (with published fixtures).
- **Integration tests** — ingest → normalize → aggregate → API round-trip on ephemeral DB.
- **Revenue calculation tests** — golden-file fixtures: seed events, assert MRR / ARR / NRR to the cent.
- **Forecast tests** — backtests against last N periods; assert MAPE ≤ threshold; regression alarm if degradation.
- **Aggregation tests** — property tests: reprocessing yields identical summaries; out-of-order events converge.
- **Performance tests** — load test ingest (5k evt/s) and dashboard (100 rps) in CI perf environment.
- **Security tests** — RLS coverage per role, permission boundary tests, export PII scrub tests.
- **Regression tests** — snapshot diff of official metrics on frozen fixture dataset per release.

Coverage gates: 90% lines on services + repositories; 100% on money and metric modules.

---

## 21. Scalability

- **Billions of events** — partitioned tables + cold-tier archival + ClickHouse migration path when Postgres > 500 GB revenue data.
- **Millions of customers** — org-scoped RLS + per-org materialized summaries.
- **Enterprise customers** — dedicated `revenue_snapshots` per contract; custom recognition schedules per contract.
- **Multi-tenant** — RLS + `dim_org` in every summary; cross-tenant reads gated by explicit permission.
- **Global regions** — region dimension; region-scoped reporting for data-residency requirements.
- **Horizontal scaling** — stateless edge functions; read replicas for reporting; write leader for ingest.
- **Distributed processing** — future Kafka topics per source; ClickHouse for analytical queries; workers on Kubernetes.
- **Microservices migration** — module boundaries drawn to allow extraction: `ingest`, `aggregation`, `forecasting`, `reporting` are independently deployable when needed.

Migration triggers documented in `revenue-analytics/config/scalability-triggers.md`.

---

## 22. Common Anti-Patterns (and how to avoid them)

| Anti-pattern | How to avoid |
|---|---|
| Mixing revenue with cash flow | Separate models: RevenueRecord (accrual) vs PaymentRevenue (cash); dashboards clearly labeled |
| Double counting | Idempotency by `(source, source_event_id, record_type)`; refunds as negative records, never overwrite |
| Ignoring refunds | Refunds are first-class RevenueRecord entries; all summaries include them; reconciliation checks |
| Weak currency handling | Minor-unit integer only; FX snapshot at event; both native + reporting currency stored |
| Poor aggregation strategy | Pre-materialized summaries at all grains; no on-the-fly scans of raw events for dashboards |
| No financial audit trail | Append-only events; `revenue_audit` with hash chain; period-close locks |
| Weak forecasting | Model versioning; backtesting in CI; MAPE monitoring; ensemble-ready design |
| Hardcoded metrics | Metric definitions in versioned config; dashboards render the version active at snapshot time |
| Silent restatement | Snapshots immutable; corrections create new snapshot with `supersedes` pointer + reason |
| Timezone drift | Store `timestamptz` UTC; convert only at edge; period boundaries defined in explicit business calendar |
| Metric-per-endpoint | Shared metric engine; endpoints are thin projections |

---

## 23. Enterprise Best Practices

- **Revenue intelligence**: metric definitions versioned; a metric-catalog page renders definitions for every KPI.
- **Financial reporting**: reports are artifacts, not queries; every finance-facing number is reproducible from a snapshot.
- **Performance**: aggregate-first architecture; raw events only for drill-down or reprocessing.
- **Security**: defense in depth — RLS + RBAC + row-level permission + export PII controls + audit chain.
- **Scalability**: modular boundaries allow migration to Kafka/ClickHouse without rewriting business rules.
- **Maintainability**: repositories are the only DB seam; services depend on interfaces; adapters are the only translation surface.
- **Developer experience**: typed DTOs shared between client and server; local seed data with realistic revenue shapes.
- **Operational excellence**: runbooks per stage; documented replay procedure; documented restatement procedure.
- **Financial governance**: quarterly SOX review of code paths; four-eyes principle on restatement; segregation of duties (ingest cannot mutate summaries directly).

---

## 24. Implementation Roadmap

### Phase 1 — Foundation (Weeks 1–3)
- Objectives: canonical event model, ingest for Subscriptions + Payments + Invoices, basic aggregation.
- Deliverables: `revenue_events`, `revenue_records`, `revenue_summary_daily`, ingest adapters, RLS + GRANTs, `/overview` and `/summary` endpoints.
- Dependencies: Billing, Payments, Invoicing modules publishing outbox events.
- Priority: P0. Complexity: M.
- Validation: seed fixture → assert MRR to the cent; ingest 100k events without loss.

### Phase 2 — Core Metrics + Executive Dashboard (Weeks 4–6)
- Objectives: MRR movements, ARR, ARPU, ARPA, executive dashboard.
- Deliverables: metric engine, movement classification, `/mrr`, `/arr`, `/trends`, executive dashboard UI.
- Dependencies: Phase 1.
- Priority: P0. Complexity: M.
- Validation: MRR waterfall matches finance's spreadsheet on historical data within 0.01%.

### Phase 3 — Aggregation Grains + Snapshots (Weeks 7–8)
- Objectives: hourly, monthly, quarterly, annual grains; month-end snapshots; period close.
- Deliverables: summary tables, snapshot job, period-close API, restatement flow with `supersedes`.
- Priority: P0. Complexity: M.
- Validation: reprocessing yields identical monthly totals; period lock prevents late writes.

### Phase 4 — Usage + Marketplace Revenue (Weeks 9–10)
- Objectives: metered revenue, usage classification, marketplace gross/net.
- Deliverables: adapters + tests; usage dashboards.
- Priority: P1. Complexity: M.
- Validation: usage billing reconciliation with Usage Billing module = 0 discrepancy for 30 consecutive days.

### Phase 5 — Reporting + Exports (Weeks 11–12)
- Objectives: finance reports, tax reports, country reports, scheduled exports.
- Deliverables: report kinds, exporters (CSV/XLSX/PDF), delivery scheduler.
- Priority: P1. Complexity: M.
- Validation: monthly finance pack generated end-to-end without manual step.

### Phase 6 — Forecasting (Weeks 13–15)
- Objectives: statistical forecasts (Holt-Winters, ARIMA), backtesting harness.
- Deliverables: forecast job, `/forecast` API, forecast dashboard.
- Priority: P1. Complexity: L.
- Validation: MAPE ≤ 8% on rolling 90-day backtest.

### Phase 7 — Cohorts + Subscription Analytics Depth (Weeks 16–17)
- Objectives: cohort retention, trial conversion, expansion breakdown, plan-mix trends.
- Deliverables: cohort tables + APIs + dashboards.
- Priority: P1. Complexity: M.
- Validation: cohort retention curves match sample export from external BI tool.

### Phase 8 — Reconciliation + Data Quality (Weeks 18–19)
- Objectives: automated reconciliation vs Billing / Payments; discrepancy alerts.
- Deliverables: reconciliation jobs, discrepancy dashboard, alert integration.
- Priority: P0. Complexity: M.
- Validation: reconciliation runs nightly; any drift > 0.05% raises alert within 15 minutes.

### Phase 9 — Scale-out + ML-ready + BI export (Weeks 20+)
- Objectives: ClickHouse mirror path, ML forecasting adapter, warehouse export (Snowflake/BigQuery), CMK-ready exports.
- Deliverables: mirror pipeline, ML adapter, warehouse sync, key-managed exports.
- Priority: P2. Complexity: L.
- Validation: dashboard latency < 200 ms p95 at 10× current data volume.

---

## 25. Future Readiness

- **AI Revenue Analytics** — new source class (`ai.tokens.billed`, `ai.subscription.charged`) plugs into existing usage pattern; separate product classification for board-level reporting.
- **Predictive Revenue Forecasting** — forecasting layer is pluggable; ML model adapters (Prophet, LightGBM, deep TS) drop into `forecasting/models/` without touching APIs.
- **Marketplace Revenue** — gross vs net toggle per marketplace listing; developer payout linkage.
- **Multi-Currency Revenue Reporting** — reporting currency is a config axis; snapshots carry the FX policy used.
- **Regional Tax Analytics** — TaxRecord separation enables per-jurisdiction reports without touching revenue math.
- **Customer Profitability Analysis** — cost side (COGS, support cost per account) joins on `org_id` when the cost module lands; LTV calculation extends naturally.
- **Enterprise BI Integration** — read-only replica + warehouse sync feed Tableau/Looker/PowerBI without hitting production.
- **Data Warehouse Integration** — nightly export to Snowflake/BigQuery; canonical schema stable so downstream models don't churn.
- **Machine Learning Forecasting** — feature store built from `revenue_records` + `subscriptions` + `usage`; MLOps pipeline registers models in `revenue_forecasts.model_version`.
- **Future SaaS Products** — new sources adopt the ingest contract; classification + recognition rules are configuration, not code changes.

---

### Cross-cutting compliance with project invariants
- Roles never on `profiles`; permissions via `has_permission(user_id, slug)`.
- Every new `public.revenue_*` table ships with `GRANT` + `ENABLE ROW LEVEL SECURITY` + policies in the same migration.
- All time in UTC (`timestamptz`); formatting at the edge.
- All money in integer minor units + ISO 4217 `currency`.
- All list endpoints paginate (cursor for hot paths).
- All mutation endpoints idempotent via `Idempotency-Key`.
- All background jobs re-entrant with `last_run_at` + `last_error`.
