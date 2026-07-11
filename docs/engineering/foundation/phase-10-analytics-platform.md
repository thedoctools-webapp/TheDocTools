# Phase 10 | Enterprise Analytics & Business Intelligence Platform

Status: Approved Blueprint
Version: 1.0
Owners: CDO, CTO, CPO, CMO, Principal Data Architect, Analytics Platform Architect
Depends on: Phases 1-9
Consumed by: Every product, tool, workflow, AI capability, marketplace, and executive surface

---

## 0. Executive Analytics Strategy

The Analytics Platform is the single source of truth for every business, product, financial, operational, AI, and customer signal at TheDocTools. It is event-first, privacy-first, multi-tenant, real-time capable, and vendor-neutral at the storage and compute layers.

Strategic pillars:

1. One Event Bus | Every service emits standardized domain events into one governed pipeline. Product code never writes bespoke analytics logs.
2. One Semantic Layer | Metrics, dimensions, and KPIs are defined once, versioned, and consumed identically by dashboards, APIs, alerts, and AI copilots. No metric drift across surfaces.
3. Privacy by Construction | PII is classified at collection, minimized in transit, isolated per tenant, and honored end-to-end (consent, residency, RTBF).
4. Real-Time + Historical | Streaming path for sub-minute insight, batch path for correctness. Both derive from the same event contract.
5. AI-Ready | The warehouse and metrics layer are the training and retrieval substrate for predictive analytics, anomaly detection, forecasting, and the analytics copilot.
6. Cost-Governed | Every pipeline, query, and dashboard is metered; storage tiers by heat; compute autoscales with backpressure.
7. Extensible to 2035 | Multi-cloud lakehouse, open table formats, adapter-based BI, model-agnostic ML.

---

## 1. Enterprise Analytics Architecture Blueprint

```text
+-------------------------------------------------------------------------+
|   Producers (Web, Mobile, SDKs, Edge Fns, Tool Platform P7, AI P9,     |
|              File P8, Auth P3, Org P4, Billing, 3rd-party webhooks)     |
+-----------------------+----------------------------+--------------------+
                        |                            |
                        v                            v
              +------------------+          +------------------+
              |  Event SDK       |          |  Server Outbox   |
              |  (client + srv)  |          |  (Phase 2)       |
              +--------+---------+          +--------+---------+
                       |                             |
                       +--------------+--------------+
                                      v
                          +--------------------------+
                          |  Ingest Gateway (Edge)   |
                          | AuthN/Z | Schema Registry|
                          | PII Class | Consent Check|
                          | Dedupe (idempotency)     |
                          +------------+-------------+
                                       |
                                       v
                          +--------------------------+
                          |  Event Bus (Streaming)   |
                          |  Kafka / Redpanda /      |
                          |  Kinesis (adapter)       |
                          +------+---------------+---+
                                 |               |
                Real-time path   |               |   Batch path
                                 v               v
                       +------------------+  +----------------+
                       |  Stream Proc.    |  |  Object Lake   |
                       |  (Flink/ksql/    |  |  Iceberg/Delta |
                       |   ClickHouse MV) |  |  (raw+bronze)  |
                       +---------+--------+  +--------+-------+
                                 |                    |
                                 v                    v
                       +-----------------+   +------------------+
                       | Serving Store   |   | Warehouse (silver|
                       | (ClickHouse /   |   | + gold marts)    |
                       |  Druid / Pinot) |   | BigQuery/Snowflake
                       +--------+--------+   | /Redshift/DuckDB |
                                |            +---------+--------+
                                |                      |
                                +---------+------------+
                                          v
                                +---------------------+
                                |  Semantic Layer     |
                                |  (dbt + MetricFlow /|
                                |   Cube / LookML)    |
                                +----+----------+-----+
                                     |          |
                +--------------------+          +------------------+
                v                                                  v
     +--------------------+                              +----------------------+
     | Dashboards / APIs  |                              | Reverse ETL / CRM /  |
     | (BI, product,      |                              | Ads / Warehousing    |
     |  executive)        |                              | (activation)         |
     +--------------------+                              +----------------------+

     Side planes:
     - Governance: Data Catalog, Lineage, PII scanner, DLP
     - Observability: Freshness, quality, SLOs, cost
     - AI Analytics: features, models, forecasts, anomaly, copilot
```

Design invariants:

- Every event carries `{event_id, event_name, event_version, occurred_at, ingested_at, tenant_id, org_id, workspace_id, user_id?, session_id?, source, trace_id, consent_ctx, pii_class, schema_ref}`.
- Zero raw-SQL analytics in product code. All consumers read from the semantic layer.
- Real-time and batch derive from the same contract; correctness reconciles nightly (batch is the source of truth for finance).
- Multi-tenant isolation is enforced at the warehouse (row-level policies), semantic layer (tenant predicate injection), and API (Phase 6 `authorize()`).

---

## 2. User Analytics Framework

Signals collected (via standardized events):
- Acquisition: `visit.landed`, `signup.started`, `signup.completed`, `install.linked` with UTM, referrer, campaign, device.
- Session: `session.started/ended`, heartbeat every 15 s, idle detection.
- Behavior: `page.viewed`, `feature.used`, `search.executed`, `element.clicked` (allowlisted).
- Journey: derived `journey_step` sequences via sessionization.
- Segmentation: static (industry, plan, region) + behavioral (RFM, propensity).
- Engagement: DAU/WAU/MAU, stickiness (DAU/MAU), L28 grid, power-user threshold configurable per tool family.
- Adoption: first-use, nth-use, breadth (features/user), depth (uses/feature).
- Satisfaction: `feedback.submitted`, NPS/CSAT/CES, in-app pulses.
- Churn indicators: engagement decay, error density, support tickets, downgrade signals.

Identity resolution:
- Deterministic identity via Phase 3 `user_id`; anonymous `anon_id` cookie stitched at signup with a merge event.
- Org/workspace context always attached via Phase 4 hierarchy.
- Cross-device via authenticated sessions; no third-party fingerprinting.

---

## 3. Tool Analytics Framework

Every Phase 7 tool emits: `tool.invoked`, `tool.started`, `tool.progress`, `tool.succeeded`, `tool.failed`, `tool.cancelled`, `tool.output_delivered`. Enriched with `tool_id`, `tool_version`, `execution_plane` (client/server), `input_size`, `output_size`, `duration_ms`, `queue_ms`, `credits_spent`, `ai_calls`, `error_class`.

Derived metrics:
- Popularity: unique users/org/day per tool.
- Reliability: success rate, failure rate by class, MTTR for tool incidents.
- Performance: p50/p95/p99 duration, queue time, capacity headroom.
- Economics: cost per execution, revenue per execution, tool ROI.
- Adoption: time-to-first-success, repeat rate, funnel from discovery to Nth use.
- Health score: composite of reliability, performance, adoption trend.

---

## 4. Revenue Intelligence Architecture

Sources: Stripe/Paddle events, internal billing ledger, AI credit ledger (Phase 9), marketplace payouts.

Canonical models (gold marts):
- `fct_subscriptions`, `fct_invoices`, `fct_payments`, `fct_refunds`, `fct_credit_ledger`, `fct_marketplace_txn`.
- `dim_customer`, `dim_org`, `dim_plan`, `dim_product`, `dim_channel`, `dim_currency`, `dim_date`.

Metrics (semantic layer):
- MRR (new, expansion, contraction, churn, reactivation), ARR, GMV, marketplace take-rate.
- Revenue by stream: subscription, AI usage, marketplace, overages.
- Cohort LTV (contribution-margin based), CAC (channel-attributed), LTV/CAC, payback months.
- Gross margin, contribution margin, NRR, GRR, expansion rate.
- Forecasts: bookings, MRR, cash, churn, per segment.
- Executive close pack auto-generated at period end.

FX normalization to reporting currency; effective-dated dimensions; late-arriving fact handling with reversal + replacement pattern.

---

## 5. Funnel Analytics Framework

Funnel definitions are declarative in the semantic layer: ordered steps + conversion window + strict/loose ordering + attribution rule.

Prebuilt funnels: Visitor -> Signup -> Activation -> Trial -> Paid -> Expansion; Tool Discovery -> First Use -> Repeat; AI Discovery -> First Prompt -> Retained AI User; Marketplace Browse -> Install -> Purchase; Enterprise Sales SQL -> Opportunity -> Closed Won.

Capabilities: step-conversion, time-between-steps, drop-off breakdown by segment/campaign/device, bottleneck detection with statistical significance, cohorted funnels, path variants, A/B overlay.

---

## 6. Retention Intelligence Blueprint

- Time-based: D1/D7/D30, W1..W12, M1..M24, annual.
- N-day and unbounded retention curves.
- Feature-level retention (retained iff used feature X in window).
- Entity retention: user, workspace, org, subscription, tool, AI usage.
- Health scores per entity: engagement, breadth, depth, error density, support signal, plan fit.
- Churn prediction handoff to CS via reverse ETL with reason codes and suggested actions.

---

## 7. Cohort Analysis Framework

Cohort dimensions supported out of the box: signup date, first paid date, plan, industry, region, acquisition channel, campaign, first tool used, first AI feature, org size, ARR band, lifecycle stage, behavioral cluster.

Views: retention grid, revenue retention grid, expansion grid, LTV curves, cohort comparison with confidence intervals, cohort-over-cohort (CoC) deltas.

---

## 8. Enterprise Event Tracking Architecture

### 8.1 Governance

- **Event Registry** (Data Catalog): every event and property registered before it can flow. Unknown events are quarantined, not dropped.
- **Naming**: `domain.subject.action` (snake_case), past tense (`billing.subscription.upgraded`).
- **Versioning**: SemVer on the schema. Consumers pin `event_name@major`. Breaking changes require dual-emit + sunset window.
- **Schemas**: JSON Schema in registry; contract tests in producer CI.
- **Validation**: gateway rejects invalid events with structured error; producers retry via DLQ.
- **PII classification** at property level (`none | pii | sensitive_pii | secret`); enforced by scanner and blocked at ingest if unclassified.
- **Consent**: consent context on every event; ingest drops events lacking required consent per region.

### 8.2 Pipeline properties

- Idempotency via `event_id` (client-generated UUIDv7); dedupe window 24h in stream layer, permanent in warehouse.
- Enrichment: geo, device, tenant hierarchy, plan, experiment assignments, campaign attribution.
- Correlation: `trace_id` links user actions to server events, AI calls, tool runs.
- Replay: raw bronze retained per compliance policy; reprocess via versioned transforms.
- Quality monitoring: schema drift, volume anomalies, freshness SLA, null-rate alerts.
- Scale target: 10B events/day steady, 100k events/sec peak, sub-60s end-to-end freshness for real-time marts.

### 8.3 Event Catalog (top-level domains)

`identity.*, org.*, workspace.*, billing.*, subscription.*, credit.*, tool.*, file.*, ai.* (from P9), auth.*, session.*, page.*, feature.*, funnel.*, experiment.*, notification.*, support.*, marketplace.*, api.*, workflow.*, security.*`.

---

## 9. Dashboards Platform (architecture only, no UI)

- Rendering-adapter model: React front-end talks to a Dashboard Service that resolves widgets against the semantic layer; the same service can render to embedded BI (Tableau/Looker/Superset) via adapters.
- Widget framework: chart, table, KPI card, funnel, cohort grid, map, heatmap, timeline, narrative-with-AI, embed. Widgets are declarative JSON referencing semantic-layer metrics + filters.
- Dashboard definitions are versioned artifacts (Git-syncable) with owner, audience, permissions (Phase 6), refresh cadence, and cost class.
- Personalization: saved views, per-user default filters, favorites, alerts on widget thresholds.
- Permissions: dashboard-level and widget-level, honoring row-level tenant policies. Sharing generates signed links with TTL, watermarking optional.
- Executive, Product, Marketing, Revenue, AI, Tool, Customer Success, Engineering, Security, Org, Workspace, Ops dashboards defined as standard packs, extensible per tenant.

---

## 10. KPI Engine Architecture

- KPIs are first-class objects in the semantic layer: `{name, definition (metric expr), owner, target, threshold, cadence, segments[], version}`.
- Categories: Business, Marketing, Growth, Product, Engineering, AI, Financial, Operational, Security, Infra, Enterprise, Executive Scorecards.
- Goal tracking: targets by period, pacing (actual vs plan vs forecast), red/amber/green.
- Benchmarking: internal (cohort/segment percentiles) and industry (opt-in anonymized).
- Alerts: threshold, anomaly, trend-break, forecast-miss. Routed via Notification Platform.
- Forecasting: pluggable models (Prophet, ETS, XGBoost) with backtesting; forecasts stored as facts for review.
- Versioning: KPI definition changes require CDO approval, dual-report window, and changelog. Historical values recomputed via backfill jobs on the versioned definition.

---

## 11. Data Warehouse & Metrics Layer Blueprint

### 11.1 Layers (medallion)

- Bronze: raw immutable events + CDC snapshots in object storage (Iceberg/Delta), partitioned by day + tenant_id_hash.
- Silver: cleansed, deduped, conformed, PII-tokenized.
- Gold: dimensional marts (star schemas) per domain: `mart_users`, `mart_orgs`, `mart_tools`, `mart_ai`, `mart_revenue`, `mart_marketplace`, `mart_engagement`, `mart_ops`.
- Serving: OLAP store (ClickHouse or equivalent) for real-time dashboards; warehouse (BigQuery/Snowflake/Redshift/Databricks) for BI + finance.

### 11.2 Modeling

- Star schemas with slowly changing dimensions (SCD2 for org/user/plan).
- Surrogate keys, effective-dated joins, late-arriving fact handling.
- Semantic layer (dbt + MetricFlow or Cube.dev) defines metrics/dimensions/entities and generates SQL for all consumers.
- Master Data Management for `dim_customer`, `dim_org`, `dim_product`, `dim_currency`, `dim_geo` with stewardship workflow.

### 11.3 Pipelines

- Real-time: stream processor consumes bus, writes to serving store within seconds.
- Batch: nightly ELT into warehouse, dbt runs with tests and lineage.
- Reconciliation: nightly parity check between streaming marts and batch marts; discrepancies over threshold alert.
- Backfills: idempotent, tenant-aware, quota-throttled.

### 11.4 Data quality

- Great Expectations / dbt tests on every model.
- SLAs: freshness, completeness, uniqueness, validity, referential integrity, timeliness.
- Contract tests between producers and event schemas.
- Data quality scorecards per domain + per tenant.

### 11.5 Lineage & catalog

- OpenLineage across ingest, streaming, batch, semantic layer, dashboards.
- Catalog exposes ownership, PII class, SLAs, upstream/downstream, cost.

---

## 12. Analytics APIs & SDK Standards

### 12.1 REST (v1)

```
POST   /v1/analytics/events                (single or batch; idempotency required)
POST   /v1/analytics/identify
POST   /v1/analytics/group

GET    /v1/analytics/metrics               (list defined metrics)
POST   /v1/analytics/metrics/query         (semantic-layer query: metric+dims+filters+grain)
POST   /v1/analytics/kpis/query
POST   /v1/analytics/funnels/query
POST   /v1/analytics/cohorts/query
POST   /v1/analytics/retention/query
POST   /v1/analytics/revenue/query

GET    /v1/analytics/dashboards, /dashboards/{id}, POST /dashboards/{id}/run
POST   /v1/analytics/exports               (async CSV/Parquet)
GET    /v1/analytics/exports/{id}

GET    /v1/analytics/catalog/events, /catalog/metrics, /catalog/dimensions
```

Standards: REST v1, OpenAPI 3.1, RFC 7807 errors, cursor pagination, ETags, idempotency keys on all writes and exports. GraphQL surface exposed read-only for the catalog and metric queries (never raw event ingestion).

### 12.2 SDKs

- `@thedoctools/analytics-sdk` (TS-first): typed events from registry, auto-context (tenant, org, workspace, session, consent), offline queue, batching, retry with jitter, sampling policy.
- Server SDK for edge functions/workers.
- Mobile and native adapters share the same event contract.

### 12.3 Webhooks

- Metric-threshold, anomaly-detected, forecast-updated, export-ready, quality-alert.
- Signed (HMAC), replayable, DLQ, per-tenant subscriptions.

---

## 13. Analytics Domain Event Catalog (representative)

- Platform-managed: `analytics.event.received/rejected/quarantined`, `analytics.schema.registered/deprecated`, `analytics.pipeline.stage_completed/failed`, `analytics.freshness.breached`, `analytics.quality.check_failed`, `analytics.backfill.started/completed`, `analytics.metric.recomputed`, `analytics.kpi.threshold_crossed`, `analytics.anomaly.detected`, `analytics.forecast.updated`, `analytics.export.ready`.
- Domain events (produced by services, consumed here): the full catalogs from Phases 3-9 plus product surface events. No duplication - the Analytics Platform is a consumer of those events, not the definer of them, except for its own internal events above.

---

## 14. AI Analytics & Predictive Intelligence Framework

- Feature store built on gold marts; per-entity feature groups (user, org, tool, subscription).
- Models: churn probability, LTV, propensity to upgrade, tool recommendation, anomaly detection (STL/IsolationForest/RCF), forecasting (ETS/Prophet/XGB/Temporal Fusion), capacity forecasting.
- Serving: batch scoring nightly to marts; online scoring via low-latency service for opportunity detection and intelligent alerts.
- Intelligent alerts: significance-tested threshold breaches, seasonality-aware, deduped, grouped by cause.
- Analytics Copilot: RAG over catalog + semantic layer via Phase 9 AI Platform. NL-to-metric that resolves to safe semantic-layer queries (never freeform SQL), with citations and confidence.
- Automated reports: weekly executive brief, weekly product brief, monthly finance close, generated from templated narratives + KPI facts.
- Governance: model registry, drift monitoring, human-review for revenue-impacting predictions, opt-out for tenants.

---

## 15. Security, Privacy & Data Governance Blueprint

- Tenant isolation: `tenant_id` on every event and row; RLS/policy tags in warehouse; semantic layer injects tenant predicate for all queries.
- Classification: `public | internal | confidential | restricted | pii | sensitive_pii | secret`. Enforced at ingest, transit, storage, and query.
- PII handling: tokenization at ingest, format-preserving where required, per-tenant tokenization keys in KMS. Sensitive PII stored in isolated vault with column-level encryption.
- Consent: purpose-based consent recorded per user/region; ingest drops or diverts events lacking required consent; audit trail of consent state at event time.
- Residency: per-tenant region pinning; pipelines and storage deploy multi-region with data staying in region; cross-region aggregates only when policy allows.
- Access control: Phase 6 `authorize()` on APIs; warehouse roles per persona; queries audited with query fingerprint.
- Audit: immutable `analytics_audit_logs` for admin actions (schema changes, KPI edits, exports, dashboard shares).
- DSR: automated GDPR/CCPA export and erasure across bronze/silver/gold with lineage-driven deletion and re-derivation.
- Frameworks: SOC 2 Type II, ISO 27001, ISO 27701, GDPR, CCPA, HIPAA-ready regions, EU AI Act alignment for predictive models.
- Anti-abuse: rate limiting on ingest per source, bot filtering, replay-attack rejection via `event_id` + `occurred_at` window.

---

## 16. Monitoring & Observability

- Pipeline SLOs: freshness (real-time <=60s, batch <=6h), completeness >=99.9%, dedupe accuracy, quality checks passing.
- Metrics: events/sec by source, reject rate, DLQ depth, stream lag, warehouse query p95, dashboard render p95, storage growth by tier.
- Data-quality monitors: schema drift, distribution drift, null spikes, cardinality explosions, orphan foreign keys.
- Cost observability: cost per pipeline, per dashboard, per tenant, per model refresh.
- Distributed tracing across producer -> gateway -> bus -> processor -> warehouse (OpenTelemetry).
- Alerting: SLO burn rates, quality failures, anomaly clusters, cost spikes. Runbooks linked from each alert.
- Health page and SLA reports per tenant on request.

---

## 17. Multi-Region & Vendor-Neutral Scalability Strategy

- Producers write to nearest region ingest gateway; bus is regionally partitioned; cross-region replication for global aggregates.
- Adapter pattern for bus (Kafka/Kinesis/PubSub), lake (S3/GCS/Azure Blob/R2), warehouse (BigQuery/Snowflake/Redshift/Databricks), OLAP (ClickHouse/Druid/Pinot), semantic layer (dbt+MetricFlow/Cube).
- Horizontal partitioning by `tenant_id_hash` + `date`; hot tenants isolated on dedicated shards.
- Autoscaling stream processors with backpressure; ingest gateway autoscaled behind global load balancer.
- Query concurrency governed per persona and per tenant; workload management prevents dashboards from starving batch loads.

---

## 18. Disaster Recovery Strategy

- Bronze in versioned object storage with cross-region replication and WORM retention per compliance profile.
- Warehouse: point-in-time restore, cross-region replica, weekly full + hourly incremental snapshots.
- Serving OLAP: rebuildable from bronze; restore SLA 2h, RPO 5 min via streaming replay.
- RTO/RPO: real-time serving RTO 30 min, RPO 60 s; warehouse RTO 2h, RPO 15 min; catalog/semantic layer RTO 15 min via Git-backed IaC.
- Quarterly game days: bus outage, region loss, schema-registry corruption, pipeline poisoning, mass DSR erasure.
- Immutable, key-separated backups; restore drills verified quarterly.

---

## 19. Data Quality Strategy

- Contract tests: producer CI validates events against schema; failing tests block deploy.
- Ingest guardrails: schema, PII classification, consent, size, rate.
- Pipeline tests (dbt): not_null, unique, accepted_values, relationships, custom SLAs.
- Statistical monitors: distribution and volume anomaly detection per model.
- Golden datasets: canonical fixtures replayed weekly to detect regressions.
- Stewardship: every model has an owner; failing SLAs page the owner and appear on the DQ scorecard.

---

## 20. Enterprise Readiness Assessment

| Dimension | Score /10 | Notes |
| --- | --- | --- |
| Event governance | 9 | Registry, versioning, PII/consent enforced at ingest |
| Real-time + batch parity | 8 | Nightly reconciliation, batch as source of truth for finance |
| Semantic layer | 9 | Single definition drives dashboards, APIs, alerts, AI |
| KPI engine | 9 | Versioned, targeted, forecasted, alerted |
| Privacy & compliance | 9 | Tenant iso, tokenized PII, DSR automated, residency respected |
| Vendor neutrality | 9 | Adapter pattern for bus/lake/warehouse/OLAP/semantic |
| Scalability | 9 | 10B events/day target, sharded, multi-region |
| AI/predictive | 8 | Feature store, models registered, copilot RAG-grounded |
| Observability | 9 | SLOs, DQ monitors, lineage, cost per surface |
| Cost governance | 8 | Per-pipeline, per-dashboard, per-tenant metering |

Composite: **87/100**. GO for Phase 11.

---

## 21. Performance Assessment

- Ingest gateway p95 <=30 ms.
- End-to-end freshness (real-time marts) p95 <=60 s.
- Serving-store dashboard queries p95 <=800 ms at default cardinality.
- Warehouse BI queries p95 <=6 s on curated marts.
- Semantic-layer compile overhead p95 <=100 ms.
- Export jobs: 1 GB Parquet <=2 min.

---

## 22. Risk Assessment (top 10)

1. Event schema sprawl -> mitigated by mandatory registry, contract tests, quarantine of unknowns.
2. PII leakage to marts -> classification at collection + tokenization + query-time policy.
3. Metric drift across surfaces -> single semantic layer, deprecated raw-SQL access.
4. Real-time/batch divergence -> nightly reconciliation, batch authoritative for finance.
5. Cost runaway on dashboards -> workload management, query cost budgets, per-dashboard caps.
6. Vendor lock-in -> adapters + open table formats (Iceberg/Delta) + open semantic layer.
7. Cross-tenant leakage -> RLS + semantic tenant injection + red-team query fuzzing.
8. Predictive model bias -> registry, drift monitors, human review for revenue-impacting models.
9. DSR non-compliance -> lineage-driven erasure across all layers with attestations.
10. Ingest backpressure -> autoscaling + DLQ + producer sampling policies.

---

## 23. Technical Debt Prevention Strategy

- No direct warehouse SQL in product code (lint rule); use SDK -> semantic layer.
- No unregistered events (ingest rejects; CI blocks producers).
- No dashboard-owned metric definitions (metrics live in semantic layer only).
- Every new metric requires owner, definition, tests, and consumer registration.
- Deprecation calendar enforced by CI for schemas, metrics, KPIs, dashboards.
- Cost budgets per pipeline; regressions block merge.
- Adapter tests per bus/lake/warehouse/OLAP implementation in CI.

---

## 24. Future Analytics Roadmap (2026-2035)

- 2026: Streaming marts GA, executive AI briefs GA, per-tenant residency GA.
- 2027: Analytics Copilot GA with NL-to-metric, benchmarks marketplace (opt-in anonymized).
- 2028: Federated analytics for private-cloud tenants; on-device analytics for offline tools.
- 2029: Causal inference & experimentation platform native to KPI engine.
- 2030: Real-time personalization loops driven by online feature store.
- 2031-2033: Privacy-preserving analytics (DP, secure aggregation) across tenants.
- 2034-2035: Autonomous analytics agents proposing and validating KPI changes; formal-verification for finance-critical metrics.

---

## 25. Top 100 Analytics Platform Recommendations (condensed)

Architecture (1-15): single ingress; one bus; medallion lake; adapter-based stores; semantic layer as the only public metric surface; per-tenant partitioning; multi-region; real-time + batch with reconciliation; vendor-neutral BI; cost budgets per surface; Git-backed IaC for pipelines; contract tests in CI; DLQ everywhere; idempotent producers; open table formats.

Events (16-30): registry mandatory; SemVer schemas; PII class per property; consent per event; UUIDv7 event_id; enrichment at gateway; trace_id propagation; dedupe 24h + permanent; quarantine unknown; DLQ with tools; replay from bronze; producer SDKs typed; batching + retry with jitter; sampling policy; offline queue.

Semantic/KPI (31-45): dbt+MetricFlow (or equivalent); metric owners; versioned KPIs; targets and forecasts; anomaly alerts; segment breakouts; benchmarks; changelog; backfill on definition change; NL-to-metric via copilot; no raw-SQL access for products; embed-safe metric API; RLS enforced; deprecation calendar; parity tests.

User/Product (46-58): standardized funnels/cohorts/retention; power-user detection; feature adoption; org/workspace roll-ups; identity stitching; consent-respecting cross-device; NPS/CSAT/CES; churn indicators; L28 grid; stickiness; time-to-value; onboarding completion; drop-off diagnostics.

Revenue (59-70): unified ledger; MRR movements; NRR/GRR; CAC/LTV with contribution margin; forecasting; FX normalization; late-arriving facts; refunds and disputes; marketplace take-rate; overages; close pack automation; audit trails.

AI Analytics (71-82): feature store; model registry; drift/skew monitoring; human review for revenue-impact; opportunity detection; capacity forecasting; auto executive briefs; copilot with catalog RAG; opt-out per tenant; explainability; scoring SLAs; cost per prediction.

Governance/Privacy (83-92): PII tokenization; per-tenant KMS; residency pinning; DSR automation; audit immutability; SOC2/ISO/GDPR/CCPA/HIPAA readiness; ISO 27701; EU AI Act alignment; access reviews; break-glass audits.

Ops/Cost (93-100): SLO burn alerts; DQ scorecards; lineage; per-dashboard cost caps; workload management; storage tiering; query fingerprinting; runbooks per alert.

---

## 26. Go / No-Go for Phase 11

Decision: **GO**.

Rationale: The Analytics Platform aligns cleanly with Phases 1-9, defines a single event contract and semantic layer for the entire ecosystem, enforces privacy and tenant isolation end-to-end, supports real-time and historical analysis at 2035 scale, and is vendor-neutral at every storage/compute boundary. It exposes the contracts (metrics, KPIs, events, exports) that downstream phases (payments, notifications, marketplace, enterprise ops) will consume without redesign.

Next: **Phase 11**.
