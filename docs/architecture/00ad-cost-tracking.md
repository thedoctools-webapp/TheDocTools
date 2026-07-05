# AI Usage Analytics, Token Accounting, Cost Tracking & Billing Architecture

Status: Approved blueprint | Owner: Platform / AI Infrastructure / FinOps | Audience: Senior engineers, SRE, Security, Finance, Architecture
Related: `00w-openai-integration.md`, `00x-gemini-integration.md`, `00y-openrouter-integration.md`, `00z-streaming-response.md`, `00aa-prompt-execution-engine.md`, `00ab-reliability-layer.md`, `00ac-provider-failover.md`

---

## 1. Cost Tracking Overview

**Purpose.** Provide a single, provider-agnostic ledger for every AI request: what was consumed (tokens, images, audio, video, embeddings, tool calls), by whom (user, team, workspace, API key, project, module), against which provider/model/region, at what price, and for what business outcome. This ledger is the source of truth for internal cost, customer billing, budgets, forecasting, profitability, and financial audit.

**Business value.**
- Predictable margins: know unit economics per feature, tenant, and customer cohort.
- Accurate customer billing (usage-based, subscription, credits, enterprise contracts) without over- or under-charging.
- Budget discipline and cost controls that prevent runaway spend from bugs, abuse, or agent loops.
- Executive visibility into AI spend, growth, and ROI.

**Technical value.**
- One canonical usage schema across all providers - business logic never learns provider-specific token shapes.
- Event-sourced, idempotent, replayable pipeline: costs can be recomputed if pricing changes are backdated or bugs are found.
- Clean decoupling of measurement, pricing, budgeting, and billing - each is independently deployable and testable.

**Financial governance.** Every dollar of AI spend is attributable to a tenant, cost center, and product surface. Pricing is versioned data, not code. All financial state changes are auditable, immutable, and reconcilable against provider invoices.

**Enterprise FinOps strategy.** Aligns with the FinOps Framework phases - **Inform** (visibility, allocation, showback), **Optimize** (recommendations, right-sizing model choice, provider comparison), **Operate** (budgets, policies, governance). Enables chargeback/showback, per-tenant profitability, and forecasting to inform pricing and capacity decisions.

---

## 2. Overall Architecture

Cost Tracking is a downstream consumer of every AI request and an upstream provider of financial signal to billing, budgets, and dashboards.

```text
                 ┌───────────────────────────────┐
                 │   Prompt Execution Engine     │
                 └───────────────┬───────────────┘
                                 │  UsageEvent (raw provider usage + context)
                                 ▼
                 ┌───────────────────────────────┐
                 │      Cost Tracking Layer       │
                 │  ┌─────────────────────────┐  │
                 │  │ Usage Collector         │  │◄── Provider Registry
                 │  ├─────────────────────────┤  │◄── Model Registry
                 │  │ Token Accountant        │  │◄── Pricing Registry
                 │  ├─────────────────────────┤  │
                 │  │ Cost Calculator         │  │──► Billing Module
                 │  ├─────────────────────────┤  │──► Subscription/Credits
                 │  │ Aggregation Workers     │  │──► Analytics Engine
                 │  ├─────────────────────────┤  │──► Dashboard
                 │  │ Budget Enforcer         │──┼──► Alerting
                 │  ├─────────────────────────┤  │
                 │  │ Forecast Engine         │  │──► Audit / Compliance
                 │  └─────────────────────────┘  │
                 └───────────────────────────────┘
                                 ▲
                                 │  reconciliation
                 ┌───────────────┴───────────────┐
                 │ Provider Invoices / Statements│
                 └───────────────────────────────┘
```

**Integration contracts.**
- **PEE → Cost Tracking:** emits `UsageEvent { request_id, tenant, actor, api_key, project, module, provider, model, region, capability, tokens{…}, media{…}, tool_calls, cache_hits, started_at, ended_at, status, streaming }` at request completion (and interim events for long streams).
- **PAL → Usage Collector:** normalizes provider-specific usage payloads into the unified token model.
- **Provider Registry & Model Registry:** identity for provider/model/region.
- **Pricing Registry:** versioned prices per `(provider, model, region, unit, effective_from, effective_to)`.
- **Authentication + RBAC:** every read/write to financial APIs is scoped by role (`billing.admin`, `billing.viewer`, `finops.admin`, `tenant.owner`).
- **Billing Module:** consumes rated usage records; produces invoices, applies subscriptions and credits.
- **Analytics / Dashboard:** reads from rolled-up aggregates and materialized views.
- **Logging / Monitoring / Audit:** every calculation, rating, and financial mutation is logged with correlation ids.

**Event-driven backbone.** Usage events flow through an ordered, idempotent pipeline (`request_id` as idempotency key). Reprocessing is safe: rating and aggregation are pure functions of `(usage_event_version, pricing_version)`.

---

## 3. Usage Collection Pipeline

Every request follows a deterministic lifecycle. Each stage is idempotent and observable.

1. **Request started.** PEE mints `request_id`, captures actor/tenant/api_key/project/module and starts a timer. A provisional record is written to a hot store (Redis) for in-flight visibility.
2. **Execution tracking.** Attempt count, provider chosen (post-failover), region, model, and policy version captured.
3. **Token collection.** On completion, PAL returns provider-native usage; the Token Accountant normalizes it into the unified model (§4).
4. **Streaming token collection.** For streaming, PEE aggregates deltas and emits a final consolidated `UsageEvent` after `stream.end`, plus optional interim heartbeats for long streams so in-flight cost is observable.
5. **Provider metadata.** Cache hits, reasoning tokens, tool-call counts, image/audio units, request/response byte counts, latency breakdown.
6. **Response collection.** Status, error class (per `00ab`), whether a failover occurred, whether output was truncated.
7. **Usage aggregation.** Event is appended to `ai_usage_events` (append-only). A worker rates it against the Pricing Registry version valid at `ended_at` and writes `ai_usage_records` (the rated, billable row).
8. **Cost calculation.** Deterministic function of tokens × price. Results stored in integer micros (10⁻⁶ of base currency) to avoid float drift.
9. **Billing event creation.** Rated records generate `ai_billing_events` for the Billing Module (subscription decrement, credits burn, PAYG accrual).
10. **Analytics.** Rollup workers materialize per-minute/hour/day aggregates and refresh dashboards.
11. **Audit logging.** Every rating, re-rating, adjustment, and manual correction is audited with actor + reason.
12. **Completion.** Provisional in-flight record removed; final immutable record retained per retention policy.

**Idempotency.** `(request_id, attempt_no)` is the unique key. Duplicate events are deduped. **Immutability.** Rated records are never mutated; corrections are new records with `adjustment_of=<original_id>`.

---

## 4. Token Accounting Engine

The engine translates provider-specific usage into a **Unified Token Model (UTM)** so business logic and pricing are provider-agnostic.

**Unified units tracked.**
- **Input tokens** - prompt tokens sent to the model.
- **Output tokens** - completion tokens generated.
- **Reasoning tokens** - hidden reasoning (e.g., reasoning-enabled models); tracked separately because pricing and disclosure differ.
- **Cached tokens** - prompt tokens served from provider prompt cache; discounted.
- **Context tokens** - context window consumed (informational, for capacity planning).
- **Image tokens / units** - per-image, per-tile, or per-megapixel depending on provider; normalized to a canonical `image_units` plus original raw fields.
- **Audio tokens / seconds** - STT/TTS measured in seconds or tokens depending on provider; canonical `audio_seconds` + `audio_tokens`.
- **Video seconds / frames** - future-ready fields.
- **Embedding tokens** - input tokens for embedding models.
- **Tool-call units** - count of tool invocations (some providers price these separately).
- **Provider-specific tokens** - raw provider payload preserved in `raw_usage jsonb` for audit and re-rating.

**Unified Token Model schema (conceptual).**

```text
UTM {
  input_tokens, output_tokens, reasoning_tokens,
  cached_input_tokens, cache_write_tokens,
  image_units, audio_seconds, video_seconds,
  embedding_tokens, tool_call_units,
  request_bytes, response_bytes,
  raw_usage jsonb   -- original provider payload for audit
}
```

**Normalization rules** live in per-provider adapters, are versioned, and are unit-tested against recorded fixtures. Adding a new provider means adding one adapter - no changes to pricing, aggregation, or billing.

---

## 5. Cost Calculation Engine

Cost = Σ (units × unit_price) across all applicable dimensions, keyed by `(provider, model, region, unit_kind)` at the pricing version valid at request time.

**Pricing dimensions supported.**
- Provider pricing (baseline).
- Model pricing (per-model overrides).
- Input pricing (per 1M input tokens).
- Output pricing (per 1M output tokens).
- Reasoning-token pricing.
- Cached-token pricing (typically discounted).
- Image pricing (per image, per tile, or per megapixel).
- Audio pricing (per second or per 1M audio tokens).
- Embedding pricing.
- Streaming pricing (usually same as non-streaming; separate field allows divergence).
- Regional pricing (per-region overrides).
- Volume tiers (per-tenant negotiated brackets).
- Free-tier and promotional credits.
- Future units (video, agent steps, MCP calls) - schema-extensible.

**Configurable without code changes.** Prices live in `ai_pricing` with `effective_from`/`effective_to`. Updates are inserts, not mutations. A pricing change is a new row; historical costs remain rated at the version valid at their `ended_at`. Backdated corrections trigger a controlled re-rate job that writes `adjustment_of` records.

**Precision.** All monetary values stored as `bigint` micros (10⁻⁶ of base currency, base currency configurable). Decimal math only at API/report boundaries.

**Currency.** Base currency is the internal ledger currency (USD). Presentation currencies are computed from a versioned FX table; billing currency per tenant is set on the customer record and applied at invoice time.

**Cost formula (per UsageRecord).**

```text
cost_micros =
    input_tokens        · price.input_per_1M           / 1_000_000
  + output_tokens       · price.output_per_1M          / 1_000_000
  + reasoning_tokens    · price.reasoning_per_1M       / 1_000_000
  + cached_input_tokens · price.cached_input_per_1M    / 1_000_000
  + image_units         · price.image_unit
  + audio_seconds       · price.audio_per_second
  + embedding_tokens    · price.embedding_per_1M       / 1_000_000
  + tool_call_units     · price.tool_call_unit
```

---

## 6. Usage Metering

Metering is multi-dimensional. Every `ai_usage_record` carries all attribution keys so aggregation is a pure GROUP BY.

**Attribution keys captured on every record.**
- `request_id`, `execution_id`
- `tenant_id`, `workspace_id`
- `user_id`, `team_id`
- `api_key_id`
- `project_id`, `module` (chat, writing, vision, ocr, image, audio, embeddings, agents, workflow, rag, mcp)
- `provider_id`, `model_id`, `region`
- `capability` (chat, streaming, tools, vision, embeddings, etc.)
- `environment` (prod, staging, dev)
- `cost_center` (finance-defined; enterprise contracts)

**Time buckets.** Rollup workers maintain aggregates at minute, hour, day, month, and year grain, per attribution key combination that matters to a supported query. Rollups are refreshed incrementally from the append-only event log.

**Query patterns first-class.**
- Per request (raw record).
- Per user / team / workspace / api_key / project / module.
- Per provider / model / region.
- Daily / monthly / yearly with grouping and time-series comparisons.
- Cohort and cross-tab (e.g., top-10 models by module by month).

---

## 7. Budget Management

Budgets are versioned policies that combine a **scope** (user / team / workspace / api_key / project / cost_center / tenant), a **window** (calendar month, rolling 30d, custom), an **amount** (in currency or credits), and **enforcement bands** (soft, hard).

**Supported budget objects.** User budgets, team budgets, workspace budgets, project budgets, api-key budgets, tenant budgets, enterprise contract budgets.

**Limit types.**
- **Soft limit:** informational; triggers alerts and dashboards; does not block requests.
- **Hard limit:** enforced pre-flight in PEE; requests denied with a typed error before reaching provider.
- **Throttle limit:** rate-limits requests (queueing) rather than denying.

**Alert thresholds.** Multi-threshold (50%, 75%, 90%, 100%, 110%) delivered via Event Bus to email, in-app, webhooks, and Slack.

**Enforcement path.** PEE queries a fast Budget Enforcer (Redis-backed with Postgres source of truth). Enforcement decisions are eventually consistent within seconds; hard-limit correctness is guaranteed at the end of a short reconciliation window.

**Usage forecasting** feeds budgets: forecasted month-end burn is compared against limits; alerts trigger before overspend occurs.

**Budget policies** are data-driven: precedence order (tenant > workspace > project > user), inheritance, and overrides are declarative and audited.

---

## 8. Billing Integration

The Billing Module consumes `ai_usage_records` and `ai_billing_events`; it never talks to providers directly.

**Billing modes supported.**
- **Subscriptions:** flat monthly/annual plan with included allowance; overages metered.
- **Credits:** prepaid balance decremented per request; low-balance alerts; auto-topup optional.
- **Pay-As-You-Go:** post-paid metered billing with monthly invoice.
- **Enterprise contracts:** negotiated rates, volume commitments, custom currencies, PO-based invoicing, MSA-aligned terms.

**Invoices.** Generated from immutable rated records within a billing period. Each invoice line references the underlying aggregates; drill-down to raw records is preserved for support and audit.

**Billing events.** `usage.recorded`, `credit.consumed`, `subscription.allowance_exhausted`, `budget.exceeded`, `invoice.finalized`, `payment.succeeded`, `refund.issued`.

**Usage synchronization.** For external billing systems (Stripe/Paddle usage records), a sync worker pushes metered usage in near real-time with idempotency keys tied to `request_id`.

**Revenue reporting.** Rated records feed revenue recognition (ASC 606 / IFRS 15) with deferred-revenue tracking for prepaid credits and annual subscriptions.

---

## 9. Analytics & Reporting

Analytics reads from rolled-up aggregates and materialized views; raw records remain accessible for drill-down.

**Report catalog.**
- **Usage reports:** tokens/requests/media units by any attribution combination and time grain.
- **Provider reports:** share of traffic, cost, and error rate per provider; provider concentration risk.
- **Model reports:** cost per output-token, cost per successful request, quality vs cost.
- **Cost reports:** internal cost vs customer revenue; margin per tenant/module.
- **Trend analysis:** WoW/MoM/YoY deltas, seasonality, anomalies.
- **Forecasting:** projected month-end and quarter-end cost by tenant, module, provider.
- **Profitability:** per-customer LTV vs AI cost; per-feature contribution margin.
- **Department reports:** cost-center attribution for internal chargeback.
- **Executive dashboards:** top-line AI cost, revenue, margin, provider mix, incidents.

Dashboards are Postgres-backed initially; a future warehouse (BigQuery/Snowflake/ClickHouse) receives the same event stream via CDC for heavy analytics without touching OLTP.

---

## 10. REST API Architecture

All under `/api/ai/finops/*`, authenticated via Supabase Auth + RBAC. Rate-limited. Read APIs cacheable with ETag.

- `GET /usage` - flexible query with filters (tenant, user, team, api_key, project, module, provider, model, region) and grouping (day/hour/etc.).
- `GET /usage/:request_id` - single record drill-down.
- `GET /costs` - cost-focused aggregates and comparisons.
- `GET /reports/:name` - predefined report catalog.
- `POST /reports/custom` - ad-hoc query builder (RBAC-gated).
- `GET /budgets` / `POST /budgets` / `PATCH /budgets/:id` - budget CRUD (audited).
- `GET /budgets/:id/status` - real-time consumption vs limit.
- `GET /forecasts` - forecast queries by scope and horizon.
- `GET /billing/events` - filterable billing event stream.
- `GET /pricing` / `PUT /pricing` - pricing registry (finance role only, versioned).
- `GET /dashboard/metrics` - dashboard-friendly aggregates.
- `GET /health` - pipeline health (backlog, latency, error rate).

---

## 11. Database Design

All in `public` with mandatory GRANTs + RLS. High-volume tables partitioned by day; rollups partitioned by month.

- **`ai_usage_events`** (append-only, partitioned by day, 30-90d hot):
  `id, request_id, execution_id, tenant_id, user_id, team_id, workspace_id, api_key_id, project_id, module, provider_id, model_id, region, capability, status, attempt_no, started_at, ended_at, latency_ms, streaming, raw_usage jsonb, unified_usage jsonb, event_version, created_at`.
- **`ai_usage_records`** (rated, partitioned by day, 13-24 months hot, then archived):
  `id, usage_event_id, request_id, tenant_id, actor keys…, provider_id, model_id, region, input_tokens, output_tokens, reasoning_tokens, cached_input_tokens, image_units, audio_seconds, embedding_tokens, tool_call_units, cost_micros, currency, pricing_version, adjustment_of, rated_at, created_at`.
- **`ai_pricing`** (versioned, immutable): `id, provider_id, model_id, region, unit_kind, price_micros, currency, effective_from, effective_to, notes, created_by, created_at`. Unique index on `(provider_id, model_id, region, unit_kind, effective_from)`.
- **`ai_tenant_pricing_overrides`**: negotiated enterprise rates per `(tenant_id, provider_id, model_id, region, unit_kind, effective_from)`.
- **`ai_usage_rollups_hourly` / `_daily` / `_monthly`**: pre-aggregated by attribution combinations. Partitioned by month.
- **`ai_budgets`**: scope, window, amount_micros, currency, soft_pct, hard_pct, action, active, version, created_by, created_at.
- **`ai_budget_state`** (hot state): current period consumption per budget; refreshed continuously.
- **`ai_billing_events`**: `id, kind, tenant_id, related_record_ids, amount_micros, currency, external_ref, created_at`.
- **`ai_invoices`** / **`ai_invoice_lines`**: standard invoicing schema, immutable once finalized.
- **`ai_forecasts`**: per-scope forecast snapshots with model version and inputs.
- **`ai_audit_logs`**: every pricing change, budget change, manual adjustment, re-rate job.
- **`ai_fx_rates`**: currency conversion (versioned, effective-dated).

**Retention.** Raw events 30-90 days hot then archived to cold storage; rated records retained per finance policy (typically 7 years for tax); rollups retained long-term.

---

## 12. Folder Structure

```text
src/ai/
├── costs/              # Cost calculation domain (pure functions, no I/O)
│   ├── usage/          # Usage event ingestion, UTM normalization
│   ├── tokens/         # Token accountants per provider, unified model
│   ├── pricing/        # Pricing registry client, version resolution
│   ├── billing/        # Billing event producers, invoice line mappers
│   ├── budgets/        # Budget policy resolvers, enforcement checks
│   ├── analytics/      # Aggregation queries, materialized-view refreshers
│   ├── reports/        # Report catalog, custom report builder
│   ├── forecasting/    # Forecast models, anomaly detection
│   ├── services/       # Orchestration services used by PEE and admin APIs
│   ├── repositories/   # Postgres access, partition-aware queries
│   ├── controllers/    # HTTP handlers for finops APIs
│   ├── validators/     # Zod schemas for API and policy inputs
│   ├── middleware/     # AuthN/Z, RBAC, tenant scoping, rate limits
│   ├── events/         # Event Bus publishers/subscribers, contracts
│   ├── config/         # Static config, environment bindings, feature flags
│   ├── tests/          # Unit, integration, financial-accuracy, load
│   └── shared/         # Types, errors, currency/micros utilities
```

Each directory owns one concern; only `usage/` and `tokens/` know about provider payloads, and only via adapters.

---

## 13. Security

- **Financial data classification:** all cost/pricing/billing rows tagged sensitive. Access requires elevated roles.
- **RBAC:** `finops.admin` (pricing writes), `finops.viewer` (org-wide reads), `billing.admin` (invoicing), `tenant.owner` (own-tenant reads), `tenant.member` (own scope only). Enforced via `has_role`/`has_permission`.
- **RLS:** every tenant-scoped table restricts by `tenant_id = current_tenant()`; cross-tenant reads only for `finops.*` roles.
- **Encryption:** TLS 1.2+ in transit; at-rest encryption via managed keys; secrets in Supabase secrets.
- **API security:** input validation, output redaction, per-role rate limits, ETags for caching, strict CORS.
- **Audit logging:** every pricing/budget change and manual adjustment audited with actor, timestamp, reason, and diff.
- **Pricing protection:** internal pricing is not exposed to end users; only rated cost to the tenant is exposed to that tenant. Provider raw costs remain internal.
- **Data privacy:** no prompt or completion content stored in usage/cost tables. Only counts and metadata. PII in attribution keys minimized.
- **OWASP:** OWASP Top 10 controls (injection, broken access, SSRF, misconfig) enforced in CI (SAST, dependency scan) and at runtime (validated inputs, prepared statements).

---

## 14. Performance

- **Aggregation optimization:** incremental rollups from the append-only event log; never re-scan history unless a re-rate job is scheduled.
- **Caching:** Pricing Registry cached in-memory with 60s TTL and pub/sub invalidation; budget state cached in Redis.
- **Batch processing:** rating and rollup workers process events in batches (e.g., 1-5k rows) with COPY/INSERT ... SELECT paths.
- **Materialized views:** for dashboard hotspots; refreshed on schedule and on high-signal events.
- **Partitioning:** daily partitions for `ai_usage_events` and `ai_usage_records`; monthly for rollups. Old partitions detached and archived.
- **Compression:** TOAST for `raw_usage jsonb`; archived partitions compressed to cold storage.
- **Background processing:** rating, rollups, forecasting, and warehouse sync run as workers off the hot path.
- **Query optimization:** covering indexes on `(tenant_id, ended_at)`, `(model_id, ended_at)`, `(api_key_id, ended_at)`; BRIN indexes on `ended_at` for large partitions.

Hot-path overhead in PEE for usage capture: **≤ 5 ms p95** (fire-and-forget publish; rating is async).

---

## 15. Monitoring

Dashboards and alerts for pipeline health and financial correctness:

- Usage collection: ingestion rate, drop rate, dedupe rate, backlog age.
- Cost calculation: rating latency, re-rate job progress, unrated event count.
- Billing events: emission rate, downstream ack latency, failed pushes to Stripe/Paddle.
- Pricing updates: change events, coverage (models with active pricing / total models).
- Forecast accuracy: MAPE per horizon (7d, 30d) per scope.
- Processing delays: `now() − max(rated_at)` per tenant.
- Error rates: rating errors by class; UTM normalization failures per provider.
- **Financial consistency:** internal sum vs provider invoice (reconciliation dashboard); tenant-level cost vs revenue.

Alerts: sustained backlog, missing pricing for an in-use model, reconciliation drift > threshold, forecast anomaly, budget breach.

---

## 16. Logging & Auditing

Structured JSON logs with correlation ids (`request_id`, `execution_id`, `tenant_id`).

- **Usage logs:** ingest events with provider raw + normalized UTM.
- **Cost logs:** rating decisions with pricing version and inputs.
- **Billing logs:** each `ai_billing_event` emission with downstream ack.
- **Pricing logs:** every pricing insert with actor + reason.
- **Forecast logs:** model version, features used, output.
- **Security logs:** RBAC denials, sensitive endpoint access.
- **Audit logs:** every write to `ai_pricing`, `ai_budgets`, `ai_invoices`, and any manual adjustment.
- **Compliance logs:** exportable evidence for SOC 2 / ISO 27001 (access, change management, incident response).

Retention: hot 30d, warm 90d, cold 1-7y depending on class. PII scrubbed at ingestion.

---

## 17. Financial Governance

- **Cost allocation:** every record carries `cost_center` and full attribution keys; allocation rules are declarative and versioned.
- **Chargeback:** internal departments billed monthly from rated records; exportable as CSV/API for finance systems.
- **Showback:** non-billed visibility for teams to understand cost impact; drives cultural cost awareness.
- **Approval policies:** pricing changes, tenant overrides, credit issuances, and adjustments require approvals recorded in the audit log (dual-control for material amounts).
- **Financial controls:** four-eyes on pricing changes above threshold; blackout windows around invoice cutoffs; segregation of duties (rater ≠ approver ≠ payer).
- **Compliance:** SOC 2 CC-series controls, ISO 27001 A.5/A.8/A.12 controls, revenue recognition (ASC 606 / IFRS 15), tax attribution per jurisdiction.
- **Cost attribution:** deterministic and reproducible; any aggregate can be drilled back to raw records.
- **Enterprise reporting:** per-contract statements, commitment burn-down, MSA-aligned reporting cadence.

---

## 18. Forecasting & Optimization

- **Usage forecasting:** per-scope time-series (Prophet-style seasonal decomposition or Holt-Winters as baseline; ML models optional). Produces per-day and per-period point forecasts with confidence bands.
- **Cost forecasting:** derived from usage forecast × current pricing.
- **Anomaly detection:** rolling z-score and STL residual monitoring on per-tenant, per-module, per-model cost; alerts pipe to on-call and to the tenant if opted in.
- **Cost optimization recommender:** identifies (a) requests overpaying for a model relative to task class, (b) cache-hit opportunities, (c) prompt bloat, (d) failed retries wasting spend.
- **Provider cost comparison:** side-by-side per capability using normalized cost per successful task.
- **Model cost comparison:** cost per successful output × quality tier; surfaces "same quality, lower cost" swaps.
- **Recommendation engine:** ranked, actionable, projected savings per recommendation.
- **Budget optimization:** suggests budget resizing based on forecast + variance.

All recommendations are informational unless an approver enacts them; changes go through the routing policies in `00ac-provider-failover.md`.

---

## 19. Testing Strategy

- **Unit tests:** UTM normalization per provider, cost formula, pricing version resolution, budget precedence, currency math (micros).
- **Integration tests:** end-to-end PEE → PAL → Cost Tracking with recorded provider fixtures; verify rated records match golden values.
- **Financial accuracy tests:** property-based tests asserting `sum(cost_micros)` invariants across rollups; reconciliation tests against synthetic provider invoices.
- **Pricing tests:** every model in Model Registry has active pricing; historical rating unchanged after new pricing insert; backdated re-rate correctness.
- **Load tests:** 10x peak sustained ingest; verify pipeline p95 latency and no backlog growth.
- **Performance tests:** micro-benchmarks for hot paths (usage emit, budget check).
- **Security tests:** RBAC matrix, RLS enforcement (cross-tenant read attempts), audit completeness.
- **Regression tests:** golden reports and dashboards snapshot-tested; pricing/rating changes must pass or explicitly bump the fixture with review.

CI runs unit + integration + financial accuracy + security on every PR; load and reconciliation nightly against staging.

---

## 20. Scalability

- **Millions of requests / day, billions of tokens:** append-only event log, daily partitions, batched rating, incremental rollups.
- **Enterprise customers:** per-tenant partitions logically via composite indexes; dedicated rollup jobs for top-N tenants.
- **Global regions:** region tag on every record; regional Postgres replicas for read-heavy analytics.
- **Multiple AI providers:** additive via adapters; no schema changes needed for new providers as long as units fit UTM.
- **Multi-tenancy:** RLS everywhere; noisy-neighbor isolation via per-tenant rate limits on API and workers.
- **Marketplace:** marketplace publishers become cost centers; per-listing attribution supported via `project_id` + `module`.
- **Microservices migration:** current modules (`usage`, `pricing`, `billing`, `budgets`, `forecasting`) map 1:1 to future services with the same event contracts and DB boundaries.

---

## 21. Common Anti-Patterns

- **Missing token tracking.** *Avoid:* PEE emits usage on every terminal outcome (success, error, cancel); missing-usage alerts fire when `usage_event` is absent for a completed request.
- **Hardcoded pricing.** *Avoid:* pricing is data with version + effective dates; changes are inserts, never code deploys.
- **No financial audit trail.** *Avoid:* every write to financial tables is audited with actor + diff; rated records are immutable.
- **Weak cost attribution.** *Avoid:* full attribution keys required on every record; ingest rejects records missing required keys.
- **Delayed usage collection.** *Avoid:* async pipeline but with SLO on ingest-to-rated latency (< 60s p95) and backlog alerts.
- **No forecasting.** *Avoid:* forecasts run continuously and feed budgets and alerts; forecast accuracy tracked.
- **Poor data integrity.** *Avoid:* idempotency by `request_id`, integer micros (no float), reconciliation against provider invoices.
- **Weak monitoring.** *Avoid:* pipeline health, financial consistency, and reconciliation dashboards shipped with the layer, not added later.
- **Storing prompt content in usage tables.** *Avoid:* counts and metadata only; content stays in the execution log with its own retention.
- **Float currency math.** *Avoid:* always integer micros; convert only at presentation.

---

## 22. Enterprise Best Practices

- **FinOps:** Inform → Optimize → Operate cycles; monthly business reviews with cost per feature, per tenant, per provider.
- **Architecture:** append-only ledger, versioned pricing, immutable rated records, event-driven rollups.
- **Security:** least-privilege RBAC, RLS on every tenant table, encrypted at rest and in transit, audited financial writes.
- **Performance:** hot-path ≤ 5 ms; async rating; partitioned high-volume tables; incremental rollups.
- **Scalability:** stateless workers, partitioning, warehouse offload for heavy analytics.
- **Maintainability:** provider adapters are the only vendor-specific code; adding providers is data + one adapter.
- **Developer experience:** typed usage contracts; one place to add a new unit or module; fixture-based provider tests.
- **Operational excellence:** runbooks for backlog, reconciliation drift, pricing errors, budget breach; game days quarterly.
- **Financial governance:** dual-control on material changes; monthly reconciliation vs provider invoices; auditable evidence exports.

---

## 23. Implementation Roadmap

**Phase 1 - Foundation (weeks 1-2).** Objectives: usage event contract, append-only log, minimum viable UTM. Deliverables: `ai_usage_events`, ingestion from PEE, provider adapters for OpenAI + Gemini. Dependencies: PEE, PAL. Priority: P0. Complexity: M. Validation: 100% of test requests produce a normalized event.

**Phase 2 - Pricing & Rating (weeks 3-4).** Objectives: versioned pricing, cost calculator, rated records. Deliverables: `ai_pricing`, `ai_usage_records`, rater worker. Priority: P0. Complexity: M. Validation: rated cost within tolerance vs provider dashboards for a sample.

**Phase 3 - Rollups & Analytics (weeks 5-6).** Objectives: hourly/daily/monthly rollups, base dashboards. Deliverables: rollup tables/workers, dashboard queries, report catalog v1. Priority: P0. Complexity: M. Validation: dashboards match raw sums; refresh SLO met.

**Phase 4 - Budgets (weeks 7-8).** Objectives: budget policies + enforcement. Deliverables: `ai_budgets`, `ai_budget_state`, enforcer, alerts. Priority: P0. Complexity: M. Validation: hard limits deny correctly; alert thresholds fire.

**Phase 5 - Billing Integration (weeks 9-10).** Objectives: subscriptions, credits, PAYG. Deliverables: `ai_billing_events`, invoice pipeline, external usage sync. Priority: P0. Complexity: L. Validation: invoices reconcile against rated records to the cent.

**Phase 6 - Forecasting & Optimization (weeks 11-12).** Objectives: forecasts, anomaly detection, optimization recommendations. Deliverables: forecast worker, recommender, dashboards. Priority: P1. Complexity: M. Validation: MAPE within target on backtests.

**Phase 7 - Enterprise & Contracts (weeks 13-14).** Objectives: tenant overrides, contracts, chargeback. Deliverables: `ai_tenant_pricing_overrides`, contract objects, chargeback exports. Priority: P1. Complexity: M. Validation: enterprise tenant statements match contract terms.

**Phase 8 - Governance & Compliance (weeks 15-16).** Objectives: audit completeness, approvals, evidence exports. Deliverables: audit dashboards, approval workflow, SOC 2 evidence pack. Priority: P0. Complexity: M. Validation: audit sampling shows 100% coverage.

**Phase 9 - Scale & Warehouse (weeks 17-18).** Objectives: partition management, warehouse CDC, cold archive. Deliverables: partition tooling, CDC to warehouse, archive jobs. Priority: P1. Complexity: L. Validation: hot table size stays bounded; warehouse parity within 5 minutes.

**Phase 10 - Future Units & Multi-Currency (weeks 19-20+).** Objectives: video units, agent-step billing, MCP call units, multi-currency invoicing. Deliverables: UTM extensions, FX table, currency-aware invoicing. Priority: P2. Complexity: L. Validation: end-to-end examples for each future unit.

---

## 24. Future Readiness

- **AI Agents:** every agent step emits a usage event tagged `module=agents` with `agent_id` and `step_no`; cost attributable per agent per goal.
- **Multi-Agent Billing:** parent/child correlation via `root_execution_id`; roll-up per session and per plan.
- **RAG Usage Accounting:** retrieval calls (embedding + vector search) emit usage; augmentation-vs-generation cost split visible.
- **MCP Usage Tracking:** MCP server calls emit usage with `mcp_server_id` and `tool_name`; costs attributable per MCP tool.
- **Dynamic pricing:** pricing engine supports time-of-day and load-based tiers via `effective_from`/`effective_to` slices.
- **Spot pricing:** provider spot/discount events supported as new pricing rows; historical costs unaffected.
- **Enterprise contracts:** commitments, ramps, discounts, floors, and true-ups all modeled as data.
- **Multi-currency:** base ledger in micros of base currency; presentation and invoicing in per-tenant currency via versioned FX.
- **Multi-region deployment:** region-tagged records, regional replicas, region-aware residency of financial data.
- **Future AI providers:** adding a provider = one adapter + Registry + Pricing rows. Zero changes elsewhere.
- **Autonomous cost governance:** closed-loop optimizer proposes routing/model swaps to Provider Failover Layer (`00ac`) with projected savings; enacted only after approval.

---

*End of blueprint. This document is implementation-ready and requires no additional architectural clarification for the AI Usage Analytics, Token Accounting, Cost Tracking, and Billing Layer.*
