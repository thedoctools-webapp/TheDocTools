# Usage Billing Architecture

**Document ID:** 00AQ
**Status:** Implementation-Ready Specification
**Owners:** Principal Architect, Billing Architect, FinOps Architect, Security Architect
**Consumers:** Subscriptions, Invoices, Payments, Credits, Coupons, Analytics, Admin, AI Platform
**Related Modules:** 00AL Plans, 00AM Subscriptions, 00AN Payments, 00AO Invoices, 00AP Coupons

---

## 1. Usage Billing Overview

### 1.1 Purpose
The Usage Billing module is the **authoritative metering and rating engine** for every consumption-based charge on the platform. It ingests raw usage events, normalizes and deduplicates them, aggregates them into billable counters, rates them against pricing rules, enforces quotas in real time, and hands rated line items to Invoices for financial recognition. It is the boundary between "the app did work" and "the customer owes money".

It is **not** a pricing catalog (Plans, 00AL owns that), **not** an invoicing system (00AO), and **not** a payment processor (00AN). It owns exactly one thing: turning events into trustworthy billable units.

### 1.2 Business Goals
- Enable any product surface, current or future (API, storage, automation runs, AI tokens, GPU seconds, marketplace transactions), to be monetized without redesign.
- Support hybrid commercial models: flat + seat + metered + credit burn-down + enterprise commits + overage.
- Give customers real-time visibility into consumption and spend forecasts to prevent bill shock.
- Give finance an immutable, hash-chained ledger reconcilable to the cent against invoices.

### 1.3 Technical Goals
- **Correctness first:** every event either lands exactly once in a billable counter or is rejected with a durable reason.
- **Throughput:** design for 1B+ events/day with p95 ingest <100ms and p95 rating <200ms per subscription.
- **Deterministic replay:** rating is a pure function of `(events, pricing_version, contract)`; replaying a period yields identical results.
- **Zero coupling to providers:** no Stripe/Paddle awareness inside the metering or rating engine.
- **Fail-closed quotas:** at the enforcement point, unknown state means "deny".

### 1.4 Module Responsibilities
1. Ingest usage events via SDK, HTTP, DB triggers, or streaming.
2. Validate, normalize, deduplicate, and classify events.
3. Route events to the correct meter and increment counters.
4. Enforce hard, soft, and grace quotas at request time.
5. Rate aggregated usage into billable line items on each cycle boundary.
6. Emit domain events for Invoices, Analytics, and Notifications.
7. Provide read APIs for consumption, forecast, and export.
8. Maintain an append-only audit trail for finance and regulators.

### 1.5 Module Boundaries
| In-scope | Out-of-scope |
|---|---|
| Event ingest, dedup, aggregation | Payment capture |
| Meter definitions and quota policies | Invoice numbering and legal issuance |
| Rating rules and overage calculation | Coupon authoring (00AP), but consumes DiscountInstruction |
| Real-time counter reads | MRR/ARR reporting (Analytics owns rollups) |
| Enterprise commit tracking | Contract negotiation UI (Admin) |

### 1.6 Integration Strategy
The module exposes:
- **Ingest port:** `MeteringService.record(event)` — accepts events with idempotency keys.
- **Query port:** `UsageQueryService.summary(subject, window)` — sub-100ms current-cycle reads.
- **Enforcement port:** `QuotaGuard.check(subject, meter, amount)` — sub-20ms allow/deny.
- **Rating port:** `RatingService.rate(subscription, period)` — invoked by Invoices at cycle close.
- **Event stream:** `usage.*`, `quota.*`, `billing.*` on the platform outbox.

---

## 2. Usage Billing Domain Model

All ids `uuid`. Money `bigint` minor units. Quantities `numeric(28,9)` for fractional tokens/bytes.

### 2.1 Aggregate: `UsageEvent`
The raw, immutable atom. `{ id, idempotency_key, subject_type, subject_id, meter_key, quantity, occurred_at, received_at, source, dimensions_json, hash }`. Stored in an append-only, time-partitioned table. Never updated.

### 2.2 Entity: `UsageMeter`
The **definition** of a measurable resource: `{ key, name, unit, aggregation (sum|max|last|unique_count), dimensions[], rounding, is_deltaic|cumulative }`. Meters are the schema events must conform to. Versioned via `MeterVersion`.

### 2.3 Entity: `UsageCounter`
Materialized aggregate at `(subject, meter, window)` granularity. Updated inside the ingest transaction. This is the read-hot table for both dashboards and quota checks.

### 2.4 Entity: `UsageRecord`
A **rated** unit of consumption: `{ subject, meter, period, quantity, rate_version_id, computed_amount_cents, currency }`. Produced by the rating engine and consumed by Invoices.

### 2.5 Value Object: `BillableUsage`
Composite output per subscription-period: line items, subtotals, applied discounts, credits burned, taxes owed. Handed to Invoices as an atomic bundle.

### 2.6 Entity: `PricingRule`
`{ meter_key, model (flat|tiered|volume|package|graduated), tiers[], currency, min, max, overage_policy }`. Versioned; pinned to subscription versions to preserve historical correctness.

### 2.7 Value Object: `BillingPeriod`
`{ subscription_id, starts_at, ends_at, timezone, closed_at }`. Rating is scoped to periods; a period is closed exactly once.

### 2.8 Entity: `Quota`
`{ scope (user|team|org|subscription), meter_key, limit, window (hour|day|month|cycle), hard|soft|grace, reset_policy }`.

### 2.9 Value Object: `Limit`
The instantaneous evaluated ceiling for a subject, derived from Plan features + Enterprise contract overrides + admin grants.

### 2.10 Entity: `UsagePolicy`
Composite of quotas, overage rules, notification thresholds (50/80/100%), and enforcement mode (block/notify/allow-and-bill).

### 2.11 Entity: `UsageAdjustment`
Explicit correction: credit-back, retroactive add, cap-waiver. Immutable, references the target period and the actor.

### 2.12 Entity: `BillingLedger`
Append-only, hash-chained record of every rated `UsageRecord` and adjustment. The financial system of record for consumption.

### 2.13 Entity: `UsageSummary`
Pre-computed rollups at daily/monthly granularity per subject and meter. Populated by scheduled aggregation jobs.

### 2.14 Value Object: `UsageMetadata`
Free-form `jsonb` dimensions (model name, region, request path). Constrained to meter-declared keys.

---

## 3. Billable Resources

Each resource maps to one or more meters. Adding a resource is a config change: register a `UsageMeter`, define a `PricingRule`, wire an ingest source.

| Resource | Meter unit | Aggregation | Notes |
|---|---|---|---|
| **API Requests** | request | sum | Dimensions: endpoint, status_class, api_key_id |
| **Storage** | byte-hour | max_over_window then integrate | Cumulative meter, sampled hourly |
| **Bandwidth** | byte | sum | Egress vs ingress split by dimension |
| **Users** | seat | max in cycle | Sourced from workspace_members active count |
| **Teams** | team | max in cycle | Enterprise plans |
| **Projects** | project | max in cycle | Plan-limited |
| **Automation Runs** | run | sum | Dimensions: workflow_id, duration_ms bucket |
| **Background Jobs** | job-second | sum | Duration-weighted |
| **Exports** | export + byte | sum | Dual meter for count and size |
| **File Processing** | file + byte processed | sum | Per document type |
| **Marketplace Usage** | transaction | sum | For rev-share (future) |
| **AI Tokens (future)** | input_token, output_token | sum | Per model dimension |
| **GPU Compute (future)** | gpu_second | sum | Per gpu_class dimension |
| **Custom Resources** | user-defined | user-defined | Registered via admin API |

Every resource declares its unit precisely (byte vs KiB, second vs millisecond) — mismatched units are the #1 usage-billing bug and are prevented at meter registration.

---

## 4. Metering Engine

A staged pipeline. Each stage is idempotent and independently observable.

```text
[Producers] -> Ingest API -> Validate -> Normalize -> Dedup -> Classify
            -> Meter Assign -> Persist Event -> Update Counter
            -> Emit usage.recorded -> Downstream (Quota, Analytics, Notif)
```

### 4.1 Event Collection
- **Direct HTTP:** `POST /v1/usage/events` from services with API keys.
- **SDK batching:** client buffers up to 500 events or 5s, whichever first.
- **DB triggers:** internal modules (e.g., `ai_runs` insert) fire pg triggers that call the metering function inline.
- **Stream ingest (future):** Kafka topic `usage.raw` consumed by a stateless worker.

Every event carries an `idempotency_key` (default `sha256(source||external_id)`).

### 4.2 Validation
Zod schema per meter (registered from `usage_meters.schema_json`). Rejected events go to a dead-letter table with a machine-readable reason; they never silently drop.

### 4.3 Normalization
- Units converted to the meter canonical unit (e.g., KB -> bytes).
- Timestamps normalized to UTC; late events (>7 days old) rejected unless the meter is flagged `allow_backfill`.
- Dimensions lower-cased and interned.

### 4.4 Deduplication
Unique index on `(meter_key, idempotency_key)` in `usage_events`. On conflict, the second write is a no-op and the response is HTTP 200 with `duplicate=true` — never an error, so producers can retry safely.

### 4.5 Aggregation
Counter update inside the same transaction as the event insert, using `INSERT ... ON CONFLICT ... DO UPDATE`. Counter windows: current-hour, current-day, current-cycle, per subject and per meter. Row locks are per-counter, not per-subject, minimizing contention.

### 4.6 Classification
Dimensions determine which pricing tier and quota bucket apply (e.g., `model=gpt-5` routes to the frontier-tier rate). Classification is a lookup, never a computation, so it never fails.

### 4.7 Meter Assignment
`(meter_key, dimensions)` -> `pricing_rule_version_id` pinned at subscription version time. Ensures a mid-cycle price change never applies retroactively.

### 4.8 Persistence
Events land in `usage_events_YYYYMM` partitions. Retention: 13 months hot, 7 years cold (Parquet in object storage) for regulator-grade auditability.

### 4.9 Audit Trail
Each event row includes `hash = sha256(prev_hash || canonical_json(event))`, forming a per-partition chain. Tampering is detectable by hash re-computation.

---

## 5. Pricing Engine

Rating is a pure function. Input: aggregated counters + pricing rule version + contract overrides. Output: line items.

### 5.1 Models
- **Flat:** `amount_cents` regardless of usage (e.g., platform fee).
- **Tiered (graduated):** first N at rate A, next M at rate B — each tier billed at its own rate.
- **Volume:** total quantity picks a single tier; entire quantity billed at that tier's rate.
- **Package (block):** billed in blocks of N units, `ceil(qty/N) * price_per_block`.
- **Usage (per-unit):** `qty * unit_price`, banker's rounding to cent.
- **Seat-Based:** `active_seats * seat_price`, prorated on mid-cycle changes (delegates proration to Subscriptions).
- **Credit Consumption:** rating decrements `ai_credits.balance`; overage falls through to per-unit price.
- **Hybrid:** any composition: base + seats + metered with per-meter tiering.
- **Enterprise Contracts:** commit-and-drawdown: a fixed prepaid commitment burns down; overage bills at negotiated rate.
- **AI Token Pricing (future):** dual meter (input/output tokens), per-model tables, cached-token discount tier.

### 5.2 Order of Operations
Per subscription, per period: **aggregate -> classify -> price by model -> apply commits/drawdown -> apply plan credits -> apply coupon DiscountInstructions -> apply min/max caps -> tax handoff -> emit BillableUsage**. Documented in one `RatingPipeline` used for both preview and invoicing so quotes cannot diverge from bills.

### 5.3 Determinism & Replay
`rate(period)` reads only frozen inputs (closed period, pinned pricing version, immutable events). Replaying against the same inputs must produce byte-identical `BillableUsage`. A nightly reconciliation job replays a sample of yesterday's periods and alerts on drift.

---

## 6. Quota & Limit Management

### 6.1 Windows
- **Hourly:** rolling 60 minutes, sliding-window counter.
- **Daily:** UTC or account-timezone calendar day.
- **Monthly:** calendar month.
- **Cycle:** aligned to subscription billing period (most common).

### 6.2 Modes
- **Hard:** exceeding blocks the request (`quota_exceeded`).
- **Soft:** exceeding allows the request but flags for notification.
- **Grace:** hard limit + configurable grace percentage (e.g., 110%) before block.
- **Allow-and-bill:** always allow; overage becomes billable usage.

### 6.3 Scopes
`user`, `team`, `org`, `subscription`. A single meter can carry stacked quotas at multiple scopes; the **tightest binding wins**.

### 6.4 Enforcement
`QuotaGuard.check` is called by application code before performing the costly action. It uses Redis for hot-path counters with periodic reconciliation from Postgres; on Redis unavailability it fails **closed for hard quotas** and **open for soft**. Every decision is logged.

### 6.5 Overage Rules
`overage_policy = { rate_cents_per_unit, cap_cents, notify_at_pct[] }`. Overage is a separate rated line item on the invoice, never mixed with base metered usage, to keep customer-facing bills legible.

### 6.6 Future AI Quotas
Token-per-minute and request-per-minute quotas per model, evaluated in the same guard with model dimension.

---

## 7. Usage Aggregation

Multi-tier materialization to balance freshness with query cost.

| Tier | Latency | Source | Consumers |
|---|---|---|---|
| **Real-time counters** | <1s | inline on event insert | dashboards, quota guard |
| **Hourly rollups** | <15m | scheduled `rollup_usage_hourly` | admin analytics |
| **Daily rollups** | <1h after UTC midnight | `rollup_usage_daily` | invoices, exports |
| **Monthly rollups** | 1st of month | `rollup_usage_monthly` | finance, MRR |
| **Historical archive** | on demand | Parquet in object storage | audits, backfills |

### 7.1 Scopes
Rollups are computed per `(subject_type, subject_id, meter_key, dimensions_bucket)`. Org and team rollups are derived from user rollups via a materialized aggregation to avoid double-counting.

### 7.2 Historical Aggregation
Backfills for late events land in a dedicated `usage_events_backfill` table and trigger a bounded re-rollup of affected buckets, never a global recompute.

### 7.3 Analytics Aggregation
Analytics is a downstream consumer of `usage.aggregated` events; it maintains its own OLAP projection and never queries the operational counters directly.

---

## 8. Billing Calculation Engine

Executed by the `RatingService` at cycle close (and on-demand for previews).

### 8.1 Inputs
- Closed `BillingPeriod`.
- All `usage_events` in period (or pre-aggregated counters for high-volume meters).
- Pinned `pricing_rule_version_id`.
- Applicable `Quota`, `UsagePolicy`, and enterprise `Contract` overrides.
- `DiscountInstruction[]` from Coupons (00AP).
- Credit balance snapshot from Credits module.

### 8.2 Steps
1. **Compute billable units** per meter after quota partitioning (in-quota vs overage).
2. **Rate** each partition using its model.
3. **Apply overages** as separate line items with clear labeling.
4. **Apply enterprise commits** (draw down commitment before billing).
5. **Apply credits** — decrement wallet, produce credit line offsets.
6. **Apply discounts** from Coupons in the canonical order.
7. **Enforce caps** — `minimum_charge`, `maximum_charge`, `not_to_exceed` from contract.
8. **Currency conversion** if subscription currency differs from meter currency (using period-fixed FX).
9. **Tax handoff** — deliver a `TaxRequest` per line to Invoices' TaxEngine port.
10. **Emit `BillableUsage`** and write to `BillingLedger`.

### 8.3 Enterprise Agreements
Contracts can override any rule: custom tiers, blended rates, minimum spend, true-ups, ramps, multi-year escalators. Overrides are stored as `ContractRuleOverride` rows and take precedence in the rating pipeline.

---

## 9. Relationships

| Module | Direction | Contract |
|---|---|---|
| **Users** | in | subject_id source for user-scoped meters |
| **Organizations / Teams** | in | scope hierarchy for aggregation and quotas |
| **Plans (00AL)** | in | quota defaults, included units, pricing catalog |
| **Subscriptions (00AM)** | bidirectional | period boundaries, pinned pricing version, seat counts; receives `BillableUsage` |
| **Payments (00AN)** | none direct | Payments never sees usage; only invoice totals |
| **Invoices (00AO)** | out | consumes `BillableUsage` as invoice line items |
| **Credits** | bidirectional | consumes balance, decrements on burn, emits credit lines |
| **Coupons (00AP)** | in | receives `DiscountInstruction[]` per period |
| **Analytics** | out | streams events and rollups |
| **Developer APIs** | out | ingest + read endpoints for partner apps |
| **Admin** | in | quota overrides, adjustments, contract config |
| **AI Platform (future)** | in | primary event producer for token meters |

---

## 10. REST API Architecture

Base: `/api/v1/usage`. All authenticated via Supabase JWT or scoped API key. Idempotency-Key required for all POSTs.

| Method | Path | Purpose | Auth |
|---|---|---|---|
| POST | `/events` | Ingest single or batch events | api_key `usage:write` |
| POST | `/events:validate` | Dry-run validation | api_key |
| GET | `/summary` | Current-cycle summary per meter | user/api_key `usage:read` |
| GET | `/details` | Event-level query (paginated, dimension filters) | user/api_key |
| GET | `/history` | Time-series rollups | user/analyst |
| GET | `/quotas` | Current quotas and utilization | user |
| GET | `/consumption/live` | SSE stream of current-cycle counters | user |
| GET | `/billable` | Rated line items for current or past period | admin |
| POST | `/pricing/preview` | Rate a hypothetical usage payload | user |
| GET | `/forecast` | Projected end-of-cycle spend | user |
| POST | `/exports` | Async CSV/Parquet export job | user |
| GET | `/exports/:id` | Export status and signed URL | user |
| POST | `/adjustments` | Manual credit/debit adjustment | admin dual-control |

### 10.1 Guarantees
- Ingest returns 200 with `{accepted, duplicated, rejected}` counts; never mixes into HTTP status codes for partial batches.
- Read endpoints are cacheable with `ETag` and `Cache-Control: max-age=15`.
- Rate limits per key are documented; quota-exhausted responses use HTTP 429 with `Retry-After`.

---

## 11. Database Design

All in `public`. RLS enabled. GRANTs per project standard. Money `bigint` cents, quantities `numeric(28,9)`, times `timestamptz`.

### 11.1 Tables
- **usage_meters** — key (PK), name, unit, aggregation, dimensions_schema_json, is_cumulative, current_version_id, timestamps.
- **usage_meter_versions** — meter_key, version_no, schema_json, published_at, hash.
- **usage_events** (partitioned monthly by `occurred_at`) — id, idempotency_key, subject_type, subject_id, meter_key, quantity, occurred_at, received_at, source, dimensions_json, prev_hash, hash. Unique `(meter_key, idempotency_key)`.
- **usage_events_dlq** — event_json, reason_code, received_at.
- **usage_counters** — (subject_type, subject_id, meter_key, window_kind, window_start) PK, quantity, updated_at.
- **usage_summaries_daily** — subject, meter, day, quantity, dimensions_bucket.
- **usage_summaries_monthly** — subject, meter, month, quantity.
- **pricing_rules** — id, meter_key, model, tiers_json, currency, min_cents, max_cents, status.
- **pricing_rule_versions** — rule_id, version_no, tiers_json, hash, published_at.
- **quota_policies** — id, scope, meter_key, window, limit_qty, mode, overage_json.
- **quota_overrides** — subject, meter_key, limit_qty, expires_at.
- **contract_rule_overrides** — subscription_id, meter_key, override_json.
- **usage_records** — id, subscription_id, period_id, meter_key, quantity, rate_version_id, amount_cents, currency, generated_at. Immutable.
- **billing_ledger** — id, subscription_id, period_id, kind (usage|adjustment|credit), amount_cents, currency, ref_id, prev_hash, hash, created_at.
- **usage_adjustments** — id, subject, meter_key, period_id, quantity_delta, amount_delta_cents, reason, actor_id, created_at.
- **billing_periods** — id, subscription_id, starts_at, ends_at, timezone, closed_at, rated_at.
- **usage_export_jobs** — id, user_id, filter_json, status, output_url, created_at.

### 11.2 Indexes
- `usage_events (subject_id, meter_key, occurred_at DESC)` per partition.
- `usage_events (meter_key, occurred_at)` BRIN for range scans.
- `usage_counters (subject_id, meter_key)` unique.
- `usage_records (subscription_id, period_id)` unique.
- `billing_ledger (subscription_id, created_at)` for statement reads.

### 11.3 Concurrency
Ingest is a single transaction: `INSERT INTO usage_events ... ON CONFLICT DO NOTHING; INSERT INTO usage_counters ... ON CONFLICT DO UPDATE SET quantity = usage_counters.quantity + EXCLUDED.quantity`. No row locks needed beyond the unique-index enforcement. Rating uses advisory locks per `(subscription_id, period_id)` to prevent double-rating.

### 11.4 Partitioning
`usage_events` partitioned by month on `occurred_at`. Old partitions detached and archived to cold storage after 13 months. `usage_summaries_*` partitioned yearly.

### 11.5 RLS
- `usage_events` and counters: users see rows where `subject_id = auth.uid()` or where `has_role(auth.uid(),'admin')`.
- Org-scoped rows: `is_workspace_member(org_id, auth.uid())`.
- `pricing_rules`, `quota_policies`, `contract_rule_overrides`: admin/finance only.
- Ingest endpoints run under `service_role` in edge functions, bypassing RLS after key authentication.

---

## 12. Folder Structure

```text
src/modules/usage-billing/
  controllers/           HTTP handlers; thin
  services/              Application services
    MeteringService.ts
    RatingService.ts
    QuotaGuard.ts
    UsageQueryService.ts
    ForecastService.ts
    ExportService.ts
    AdjustmentService.ts
  repositories/          Data access per aggregate
  entities/              Aggregates and value objects
  dto/                   zod schemas for API contracts
  validators/            Meter-schema-driven event validators
  middleware/            Auth, api-key scopes, idempotency, rate limits
  metering/              Ingest pipeline stages (validate/normalize/dedup/classify)
  pricing/               Rating strategies (flat, tiered, volume, package, hybrid)
    engine/              RatingPipeline, contract overrides, credit application
  quotas/                Quota evaluators, redis adapter, reconciliation
  aggregation/           Rollup jobs (hourly/daily/monthly), backfill
  events/                Outbox event definitions and publishers
  jobs/                  Cron workers (rollup, replay, cold-archive)
  routes/                Route registration + OpenAPI
  config/                Feature flags, limits
  tests/                 unit/, integration/, metering/, pricing/, quota/, perf/
src/modules/shared/      Money, Quantity, Currency VOs
```

Layer discipline: only controllers and repositories import framework primitives; the pricing and metering cores are pure TypeScript, unit-testable without a database.

---

## 13. Validation Rules

- **Usage Events:** conform to registered meter schema; `quantity >= 0`; `occurred_at` within `[now-7d, now+5m]`; `idempotency_key` <=128 chars.
- **Resource Types:** meter key `[a-z0-9_.]{3,64}`; must exist and be `active`.
- **Pricing Rules:** tier boundaries strictly ascending; no gaps; rates >=0; currency in enabled set.
- **Quota Policies:** limit >0; window in enum; hard/soft/grace exclusive; overage rate required when `allow-and-bill`.
- **Billing Periods:** `starts_at < ends_at`; no overlapping periods per subscription.
- **Aggregation Rules:** window boundaries aligned to timezone; no reaggregation of a closed month without an approved backfill ticket.
- **Duplicate Events:** enforced by unique index; batch responses report duplicates explicitly.
- **Metadata:** dimensions restricted to meter-declared keys; unknown keys rejected.

All zod at ingress; CHECK constraints where mathematically safe; triggers for time-dependent validation.

---

## 14. Security

- **Usage Integrity:** hash-chained events and ledger; nightly hash-verification job.
- **Metering Accuracy:** reconciliation job compares raw event sums vs counters vs rated records; drift beyond 1 cent alerts.
- **Fraud Detection:** velocity anomalies (10x baseline in 5m), impossible dimensions (unknown region), self-attributed spikes → risk score; extreme scores auto-suspend the api_key and require admin unlock.
- **Quota Enforcement:** fail-closed for hard quotas; hot-path only in Redis with signed counters, canonical state in Postgres.
- **RBAC Integration:** `usage:read`, `usage:write`, `usage:admin`, `billing:admin` scopes; enforced at controller and DB via `has_permission`.
- **Audit Logging:** every adjustment, quota override, pricing publish, and export logged with actor and diff.
- **Financial Integrity:** append-only tables; no `UPDATE` on `usage_events`, `usage_records`, or `billing_ledger`; corrections via `usage_adjustments` only.
- **OWASP:** input validation, parameterized queries, encoded outputs, no PII in dimensions, secrets in env, dependency scanning in CI.

---

## 15. Performance

- **Streaming Processing:** ingest edge functions push to a lightweight in-DB `LISTEN/NOTIFY` bus; future Kafka path preserves the same event contract.
- **Batch Processing:** ingest supports batches up to 500 events per request, processed in a single transaction.
- **Caching:** Redis for hot counters (TTL 5 minutes, updated on every event), plan/quota lookups (TTL 1 minute, invalidated on plan change events).
- **Materialized Views:** `usage_summaries_daily/monthly` refreshed by jobs, not on-demand; dashboards read only from these.
- **Indexing:** see 11.2; every new query pattern requires an EXPLAIN review in code review.
- **Partitioning:** monthly on events; detach-and-archive maintenance windows automated.
- **Queue Processing:** rating and rollup jobs run under worker pool with backpressure and priority per subscription tier.
- **Query Optimization:** high-cardinality dimension filters use GIN on `dimensions_json`; time-range queries use BRIN.

Targets: ingest p95 <100ms, quota check p95 <20ms, summary p95 <150ms, rate-cycle p95 <2s per subscription for 10M events.

---

## 16. Monitoring

Prometheus metrics:
- `usage_events_ingested_total{meter,source,result}`
- `usage_events_duplicated_total{meter}`
- `usage_events_rejected_total{meter,reason}`
- `usage_counter_lag_seconds{meter}` (event.occurred_at → counter update)
- `quota_decisions_total{meter,mode,result}`
- `rating_runs_total{status}` + `rating_duration_seconds`
- `billing_amount_cents_total{currency,meter}`
- `meter_drift_cents_total` (reconciliation)
- `api_latency_seconds{endpoint,quantile}`

Alerts: meter drift >0, DLQ growth rate >baseline, rating job failures, quota-check error rate >0.5%, ingest p95 >250ms, unrated closed period after 15 minutes.

Dashboards: Ingest Health, Rating Pipeline, Quota Utilization, Top Meters, Enterprise Contracts, Revenue vs Usage.

---

## 17. Logging & Auditing

Structured JSON, correlation id per request, `subject_id` hashed for logs.

- **Usage Logs:** ingest decisions with reason codes.
- **Billing Logs:** rating runs with input hashes and output totals.
- **Pricing Logs:** publish events with before/after diff.
- **Quota Logs:** every hard-deny; sampled soft-allows.
- **Security Logs:** api-key auth failures, suspicious velocity events.
- **Audit Logs:** admin actions, adjustments, backfills — hash-chained, 90 days hot / 7 years cold.
- **Compliance Logs:** GDPR erasure records anonymize `subject_id` in events while preserving amounts.

---

## 18. Event-Driven Architecture

Outbox topics, versioned (`v1`).

| Event | Payload | Consumers |
|---|---|---|
| `usage.recorded` | event_id, subject, meter, qty | Analytics, Notifications, Fraud |
| `usage.aggregated` | window, subject, meter, qty | Analytics OLAP |
| `quota.threshold_reached` | subject, meter, pct | Notifications |
| `quota.exceeded` | subject, meter, mode | Notifications, Admin, Fraud |
| `pricing.calculated` | subscription, period, amount | Invoices, Finance |
| `billing.generated` | subscription, period, ledger_id | Invoices, Notifications |
| `overage.detected` | subject, meter, qty, est_amount | Notifications, CSM |
| `usage.adjusted` | adjustment_id, actor, delta | Finance, Audit |
| `meter.published` | meter_key, version | Cache invalidation, SDKs |
| `contract.commit.drawn` | contract_id, remaining | Admin, CSM |

Consumers must be idempotent via `(event_id, consumer_id)` dedup tables.

---

## 19. Integration Strategy

- **Plans:** authoritative for included units and default quotas; UsagePolicy derives from active plan version.
- **Subscriptions:** authoritative for `BillingPeriod`, seat counts, pricing version pinning; calls `RatingService.rate(period)` at cycle close.
- **Payments:** no direct integration; sees only invoice totals.
- **Invoices:** consumes `BillableUsage` and generates invoice line items; the ledger and invoice must reconcile exactly.
- **Credits:** rating engine calls Credits to decrement on burn; emits `credit.consumed` events; overage after credits exhausted becomes billable usage.
- **Coupons:** rating engine invokes `PromotionQueryService.evaluate` with rated line items to obtain `DiscountInstruction[]`.
- **Analytics:** subscribes to `usage.*` for cohort and product analytics; never queries operational counters.
- **Developer APIs:** exposes ingest and read via scoped API keys; enforces per-key rate limits and quotas.
- **Administration:** UIs for meter registration, pricing catalog, quota override, adjustments, and contract config.
- **AI Platform (future):** the largest event producer; token meters, model dimensions, GPU meters register through the same pipeline.

---

## 20. Testing Strategy

- **Unit:** every pricing model, meter validator, quota evaluator; property-based tests for tier arithmetic (no negative charges, no gaps).
- **Integration:** ingest → counter → rate → ledger end-to-end against real Postgres with RLS.
- **Metering:** duplicate storms (10k identical events → exactly one billable), late events, cross-timezone boundaries.
- **Pricing:** golden files per subscription archetype (SMB seat, enterprise commit, API-heavy, AI-heavy) frozen and re-run on every change.
- **Quota:** race conditions with 500 concurrent requests around the limit; Redis outage simulation (fail-closed verification).
- **Performance:** k6 sustained 10k events/s for 30 minutes; p95 SLOs validated in CI.
- **Security:** api-key scope bypass, IDOR on `/details`, event forgery attempts (bad hashes rejected).
- **Regression:** every finance-reported discrepancy becomes a permanent replay test with golden output.

---

## 21. Scalability

- **Billions of events:** monthly partitioning + BRIN + counter-first design; hot path never scans raw events.
- **Millions of customers:** counters keyed by `(subject_id, meter_key)` and sharded via Postgres logical replication when needed.
- **Enterprise customers:** dedicated priority queue and reserved rating workers; SLA metrics per tier.
- **Global regions:** ingest edge functions per region write to local write endpoints; async replication to central rating region; period-close waits for replication watermark.
- **Multi-Tenancy:** RLS at row level; strict per-tenant quotas on API keys; noisy-neighbor isolation via per-tenant queues.
- **Horizontal Scaling:** all services stateless; Redis cluster for counters; Postgres primary + read replicas.
- **Distributed Processing:** future Kafka path with partition-by-subject preserves ordering per subject.
- **Microservices Migration:** module boundary already matches a future `metering-service` and `rating-service` split; ports become gRPC without domain changes.

---

## 22. Common Anti-Patterns

| Anti-pattern | Consequence | Mitigation |
|---|---|---|
| **Mutable usage records** | Finance loses trust; illegal in some jurisdictions | Append-only tables; corrections via `usage_adjustments` only |
| **Duplicate billing** | Customer refunds, churn | Idempotency keys, unique constraints, ledger hash chain |
| **Weak metering** (sampling, best-effort) | Under/over-charging | Exactly-once ingest per idempotency key; DLQ for the rest |
| **Hardcoded pricing** | Every price change is a deploy | All pricing in `pricing_rule_versions`; rating reads from DB |
| **No quota validation** | Runaway usage, infra cost | `QuotaGuard` at every write-path entry point; default deny for unknown meters |
| **Poor event processing** (unbounded queues) | Latency and memory blowups | Bounded worker pools, backpressure, DLQ visibility |
| **Weak audit trail** | Failed audits, unrecoverable disputes | Hash-chained events + ledger + audit_logs |
| **Improper aggregation** (double-counting across scopes) | Wrong org totals | Derive org from user rollups with explicit set operations, tested |
| **Mid-cycle price mutation** | Historical bills change retroactively | Pin pricing version to subscription version |
| **Timezone drift** | Off-by-one-day billing | UTC storage, tz applied only at window boundary computation |

---

## 23. Enterprise Best Practices

- **Metering Architecture:** one canonical pipeline for all resources; adding a resource is config, not code.
- **Financial Integrity:** append-only, hash-chained, reconciled nightly; ledger is the truth, everything else is a view.
- **Performance:** design the hot path around counters; keep raw events off the read path.
- **Scalability:** partition by time, shard by subject; move to streaming when volume warrants, not before.
- **Security:** api-key scopes, hash chains, fail-closed quotas, dual-control for adjustments and pricing publish.
- **Maintainability:** small pure functions in the pricing engine; every model tested independently; deprecation policy of 2 minor versions.
- **Developer Experience:** typed SDK generated from OpenAPI; local sandbox with seeded meters; `/pricing/preview` powers accurate quotes in the app.
- **Operational Excellence:** runbooks for DLQ triage, backfill, replay, contract onboarding; feature flags on every new pricing model; period-close dashboards visible to finance.

---

## 24. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-3)
- **Objectives:** meter registration, ingest, counter update.
- **Deliverables:** `usage_meters`, `usage_events` (partitioned), `usage_counters`, ingest edge function, HTTP endpoint, hash chain, DLQ.
- **Dependencies:** Users, RBAC, API keys.
- **Priority:** P0. **Complexity:** M.
- **Checklist:** 10k events/s sustained, duplicates zero-billed, hash verify passes.

### Phase 2 - Read APIs & Quota Guard (Weeks 4-5)
- **Deliverables:** `/summary`, `/details`, `/quotas`, `QuotaGuard` with Redis, hard/soft/grace modes.
- **Dependencies:** Phase 1, Redis provisioned.
- **Priority:** P0. **Complexity:** M.
- **Checklist:** quota race test green, fail-closed verified on Redis kill.

### Phase 3 - Pricing Engine & Rating (Weeks 6-8)
- **Deliverables:** `pricing_rules`, `pricing_rule_versions`, `RatingPipeline` with flat/tiered/volume/package/per-unit, `usage_records`, `billing_ledger`, pinning to subscription versions.
- **Dependencies:** 00AM Subscriptions (period boundaries), Phase 2.
- **Priority:** P0. **Complexity:** L.
- **Checklist:** golden-file suite green; nightly reconciliation drift = 0.

### Phase 4 - Aggregation & Analytics (Weeks 9-10)
- **Deliverables:** hourly/daily/monthly rollup jobs, `/history`, `/forecast`, Analytics event stream.
- **Priority:** P1. **Complexity:** M.

### Phase 5 - Credits, Coupons, Overages (Weeks 11-12)
- **Deliverables:** Credits burn-down integration, DiscountInstruction consumption, overage line items, notification thresholds.
- **Dependencies:** Credits module, 00AP Coupons.
- **Priority:** P1. **Complexity:** M.

### Phase 6 - Enterprise Contracts (Weeks 13-14)
- **Deliverables:** commits, drawdowns, custom tiers, minimum spend, true-ups, `contract_rule_overrides`, admin UI.
- **Priority:** P1. **Complexity:** L.

### Phase 7 - Adjustments, Exports, Compliance (Weeks 15-16)
- **Deliverables:** `usage_adjustments` with dual-control, async CSV/Parquet exports, GDPR erasure path, cold archival.
- **Priority:** P2. **Complexity:** M.

### Phase 8 - AI & Future Meters (Weeks 17-18)
- **Deliverables:** token meters (input/output), GPU-second meter, per-model pricing tables, cached-token discount tier, marketplace transaction meter.
- **Dependencies:** AI Platform module.
- **Priority:** P2. **Complexity:** L.

### Phase 9 - Streaming, Multi-Region, Microservice Extraction (Weeks 19+)
- **Deliverables:** Kafka ingest path, regional edge writers, replication watermark, microservice split plan.
- **Priority:** P3. **Complexity:** L.

---

## 25. Future Readiness

- **AI Token Billing:** dual meters for input/output; per-model version tables; cached-token discount tier; batch-inference discount; already fits the pricing engine.
- **LLM Usage Metering:** dimensions (model, provider, region, cached, tool_calls) supported natively; no schema changes.
- **GPU Compute Billing:** duration-weighted meter with `gpu_class` dimension; volume tiers.
- **Marketplace Billing:** transaction meter + rev-share ledger; hooks into future Affiliate module.
- **Real-Time Billing:** SSE `/consumption/live` and per-second counters for high-stakes customers.
- **Dynamic Pricing:** a `PricingSignals` port lets rates adapt within admin-set floors/ceilings.
- **Multi-Currency Billing:** rating supports per-meter currency and period-fixed FX; presentment currency separate.
- **Enterprise Contracts:** contract overrides already first-class; ramps, escalators, and true-ups covered.
- **Revenue Sharing:** ledger can attribute a percentage of a rated line to a payee, feeding a future Payouts module.
- **Future SaaS Products:** any new product registers a meter and a pricing rule; the engine, quotas, and invoicing paths remain unchanged.

Every future capability is additive: a new meter, a new pricing model class, or a new dimension. The event contract, ledger structure, and rating pipeline are stable, protecting the module through 2030.

---

**End of Document 00AQ.**
