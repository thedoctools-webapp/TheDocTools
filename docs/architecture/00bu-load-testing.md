# Load Testing and Capacity Validation Architecture

Owner: Principal Performance Engineering / SRE
Audience: performance engineers, SRE, DevOps, platform engineering, capacity planning, backend engineering
Horizon: 2026 | 2030
Stack of record: Supabase Edge Functions (Deno) + PostgREST + PostgreSQL 15 | k6 (primary) + Gatling (JVM services if introduced) + Locust (Python scenarios) | Prometheus + Grafana + OpenTelemetry | GitHub Actions | Docker / Kubernetes (future distributed generators) | Cloudflare CDN

> Scope: this document defines the Load Testing architecture only. Unit (`00br`), integration (`00bs`), API (`00bt`), chaos, and security testing live in sibling modules. Load testing focuses on validating throughput, latency, saturation, and resilience of the system under realistic and extreme workloads.

---

## 1. Load Testing Platform Overview

### 1.1 Purpose
Prove that every user-facing and internal surface of the SaaS platform meets its performance SLOs under expected, peak, and adversarial workloads. Load testing is the primary mechanism for capacity planning, regression prevention, and pre-launch risk reduction.

### 1.2 Business goals
- Support committed enterprise SLAs (e.g., 99.9% availability, p95 API < 500 ms) with quantified headroom.
- Avoid launch-day incidents; validate capacity before every large customer onboarding or marketing event.
- Right-size infrastructure spend by measuring |not | guessing.
- Provide auditable evidence of performance controls for SOC 2 / ISO 27001.

### 1.3 Technical goals
- Reproducible, isolated load runs against ephemeral or dedicated performance environments.
- Continuous micro-benchmarks per merge; full capacity runs weekly; extreme scenarios monthly.
- Deterministic scenarios sourced from real production traffic samples (anonymized).
- Unified telemetry: k6 + OpenTelemetry + Prometheus into a single Grafana view.
- Zero shared state between runs; environments reset to baseline before every execution.

### 1.4 Responsibilities
- Define, version, and execute load, stress, spike, soak, scalability, and capacity tests.
- Enforce performance budgets in CI (micro) and pre-release (full).
- Maintain performance baselines and detect regressions automatically.
- Feed capacity models with measured throughput and saturation points.
- Emit performance telemetry to observability (00bm) and performance optimization (00bp).

### 1.5 Testing scope
In scope: frontend page loads, REST endpoints, future GraphQL, auth flows, database read/write, storage, Redis, Kafka, background workers, AI runs, webhooks, SDK-driven traffic.
Out of scope: chaos engineering (dedicated module), full disaster recovery drills (00bo), business-logic correctness (unit/integration/API).

### 1.6 Integration strategy
- Three run classes: (a) CI micro-benchmarks per PR, (b) nightly regression suites, (c) scheduled full capacity + soak runs against dedicated perf env.
- Single reusable GitHub Actions workflow `load-tests.yml`.
- Results published to Grafana + Prometheus; regressions surface as PR comments and Slack alerts.

---

## 2. Load Testing Domain Model

| Entity | Responsibility |
|---|---|
| Load Test Suite | Group of scenarios sharing an environment, dataset, and thresholds. |
| Load Scenario | Named workload with think times, ramp profile, and success criteria. |
| Virtual User (VU) | Simulated user driving one scenario iteration; concurrency dial. |
| Traffic Profile | Realistic mix of endpoints, users, tenants, and payload sizes. |
| Load Generator | Runtime executing VUs (k6 Cloud, k6 OSS on k8s, Gatling, Locust). |
| Performance Baseline | Immutable per-endpoint reference (p50/p95/p99, throughput, error rate). |
| Capacity Profile | Model mapping load to resource utilization; drives sizing. |
| Stress Test | Load beyond expected peak; identifies breaking point. |
| Spike Test | Sudden traffic surge; validates autoscaling and burst headroom. |
| Soak Test | Sustained load over hours/days; detects memory leaks and drift. |
| Performance Report | Machine + human artifact (HTML, JSON, Grafana snapshot). |
| Threshold Rule | Declarative pass/fail criterion (latency, error rate, throughput). |
| Execution Result | One run's status, duration, metrics, baseline delta. |
| Quality Gate | CI policy blocking merge/release on regression or SLO violation. |
| Benchmark | Curated, stable scenario used to track long-term trend. |

---

## 3. Testing Scope by Surface

| Surface | Strategy |
|---|---|
| Frontend | Lighthouse CI + WebPageTest for LCP/INP/CLS; synthetic browser load with k6 browser module. |
| REST APIs | Per-endpoint benchmarks; representative journey-level scenarios. |
| GraphQL (future) | Per-operation benchmarks; persisted query cache hit tests. |
| Authentication | Sign-in surge, token refresh at scale; verify GoTrue capacity. |
| Authorization | `has_permission` under load; verify caching and connection pool behavior. |
| Database | pgbench + application-level query mix; monitor `pg_stat_statements`, replication lag. |
| Storage | Concurrent uploads/downloads; signed URL issuance rate. |
| Redis | Cache hit ratio under load; eviction behavior; latency at saturation. |
| Kafka | Producer/consumer throughput; lag behavior at burst; DLQ growth. |
| Background workers | Job queue depth; worker scaling; retry storms. |
| Notifications | Fan-out throughput; provider rate limits respected. |
| Billing | Concurrent checkout under load; webhook processing throughput. |
| Payments | Sandbox-only load; assert idempotency under retries. |
| Analytics | Ingest throughput; rollup latency; query concurrency. |
| AI Platform | Concurrent runs; credit debit atomicity; provider failover under load. |
| Webhooks | Outbound dispatch throughput; retry/backoff under provider slowness. |
| SDK Platform | Realistic SDK usage patterns per supported language. |

---

## 4. Load Test Lifecycle

1. Scenario design | derive workload from production traffic samples + business forecasts.
2. Environment preparation | provision dedicated perf env (parity with prod topology); disable non-perf integrations.
3. Data generation | seed representative dataset (tenants, users, content); refresh from anonymized production sample quarterly.
4. Load distribution | schedule VUs across regional generators; respect provider rate limits.
5. Execution | ramp per profile; monitor system + generator health; abort on runaway errors.
6. Metric collection | k6 metrics + Prometheus scrape + OpenTelemetry traces; store raw + summary.
7. Threshold validation | pass/fail against declarative thresholds; produce baseline delta.
8. Reporting | Grafana snapshot, HTML report, PR comment, executive summary.
9. Regression analysis | compare to baseline; open ticket for owning team on regression.
10. CI verification | quality gates block merge (micro) or release (full).

---

## 5. Load Testing Architecture Support

- Baseline | reference run before optimization or release freeze.
- Load | expected peak sustained for representative duration (e.g., 1 h).
- Stress | ramp beyond peak until saturation; identify breaking point.
- Spike | sudden 5-10x surge; validate autoscaling responsiveness.
- Soak | 8-72 h sustained load; detect leaks, connection exhaustion, log growth.
- Scalability | measure throughput as instances scale; verify near-linear scaling.
- Capacity | derive max sustainable load per resource unit; feeds capacity model.
- Failover | trigger primary loss under load; verify replica promotion + SLO recovery.
- Recovery | measure time to steady state after failure clears.

---

## 6. Workload Modeling

- User journeys | Given/When/Then flows derived from analytics top-N paths.
- Concurrent users | modeled per tier (free, pro, enterprise) with realistic think times.
- Traffic mix | endpoint distribution matches production sample within |le 5% drift.
- API requests | payload size distributions modeled, not fixed.
- Background jobs | scheduled based on measured queue arrival rate.
- Burst traffic | Poisson bursts + planned spikes (marketing, cron alignment).
- Regional traffic | multi-region generators mirror geographic distribution.
- Enterprise customers | large-tenant scenarios (deep pagination, large payloads).
- AI workloads | prompt distributions, streaming vs non-streaming mix, provider mix.

Rule: workload models are versioned; changes require review and produce a new baseline.

---

## 7. Relationships

| Peer | Interaction |
|---|---|
| Performance Optimization (00bp) | Consumes load test results; provides optimization targets. |
| Monitoring (00bm) | Shared Grafana; load tests emit same metrics as production. |
| CI/CD (00bk) | Micro-benchmarks required per PR; full runs gate releases. |
| API Platform (09, 00bt) | Endpoint baselines drive per-endpoint budgets. |
| Security Audit (00bq) | Rate-limit + abuse-control validation under load. |
| Disaster Recovery (00bo) | Failover load tests validate RTO/RPO under real traffic. |
| Analytics (06) | Ingest throughput validated per release. |
| Administration (10) | Admin dashboards validated for slow queries at scale. |
| Future AI performance platform | Consumes historical load telemetry for prediction and generation. |

---

## 8. Test Organization

- Performance suites | grouped by surface (api, db, ai, webhooks).
- Benchmark suites | small, stable, canonical scenarios for trend tracking.
- Regression suites | quick runs per PR against critical endpoints.
- Capacity tests | ramp-to-saturation scenarios per resource class.
- Stress tests | breaking-point scenarios; run monthly or pre-release.
- Shared data | seeded datasets under `datasets/`; deterministic and versioned.
- Traffic profiles | reusable YAML/JS profiles under `profiles/`.
- Reusable scenarios | composable helpers for login, tenant setup, journey steps.

---

## 9. Folder Structure

```text
tests/
  load/                 # standard load runs
  stress/               # push-to-break scenarios
  spike/                # sudden surge scenarios
  soak/                 # long-duration scenarios
  capacity/             # ramp-to-saturation scenarios
  benchmark/            # canonical small scenarios for trend tracking
  profiles/             # traffic mix definitions
  datasets/             # seed data + generators
  reports/              # generated, gitignored
  thresholds/           # declarative SLO thresholds per surface
  automation/           # GitHub Actions workflows, schedulers
  config/               # per-runner + per-env config
  documentation/        # ADRs, runbooks, workload model docs
  shared/               # helpers, login, journey steps
```

- `thresholds/` is the source of truth for pass/fail; violations block CI.
- `profiles/` are reviewed like production configs; changes trigger baseline rebuild.
- `benchmark/` scenarios are frozen once approved; changes require review.

---

## 10. Validation Rules

- Performance thresholds | declarative per scenario; drift > 10% vs baseline fails CI.
- Latency | per-endpoint p50/p95/p99 budgets; regressions blocked.
- Throughput | minimum sustained RPS per surface enforced.
- Error rates | < 0.1% under load; < 1% under stress until saturation.
- Availability | 100% during load; degradation curve documented under stress.
- Capacity | headroom |ge 30% at expected peak.
- Response time | percentile ceilings, not averages.
- Scalability targets | throughput scales linearly to N instances (|ge 0.8 efficiency).

---

## 11. Quality Standards

| Standard | Target |
|---|---|
| p95 API latency | < 500 ms under expected peak. |
| Throughput | measured RPS |ge 2x expected peak on primary endpoints. |
| Error budget | 0.1% under load; consumed budget tracked weekly. |
| Availability | 100% during representative load. |
| Performance regression | |le 10% degradation vs baseline blocks merge. |
| Capacity planning | 30% headroom at expected peak; 50% at seasonal peak. |
| Resource utilization | CPU |le 70%, memory |le 75% at expected peak. |
| Benchmark stability | run-to-run variance |le 5% on canonical scenarios. |

---

## 12. Performance Metrics

- Latency | p50, p90, p95, p99, p99.9 per endpoint.
- Throughput | RPS, iterations/s, bytes/s per scenario.
- Concurrency | active VUs, in-flight requests, queue depth.
- Compute | CPU %, memory RSS, GC pause, event-loop lag.
- Disk | IOPS, latency, saturation.
- Network | bandwidth, retransmits, connection reuse ratio.
- Database | QPS, active connections, replication lag, buffer hit ratio, `pg_stat_statements` deltas.
- Cache | hit ratio, eviction rate, key size, memory pressure.
- Queue | producer/consumer lag, DLQ growth, retry rate.
- Business | AI credits burned, checkouts completed, notifications delivered.

All metrics ingested to Prometheus with consistent labels (`service`, `env`, `scenario`, `region`, `tenant_tier`).

---

## 13. Reporting

- Performance trends | Grafana dashboards with 30/90/365-day windows.
- Capacity reports | monthly, per surface, with forecast and recommendation.
- Regression reports | per PR with baseline delta and owner tag.
- Benchmark reports | weekly variance report; alerts on instability.
- Threshold violations | live during run; summarized post-run.
- Scalability reports | throughput-vs-instances curves per service.
- Infrastructure utilization | correlated CPU/mem/disk with request volume.
- Executive dashboards | SLO burn, capacity headroom, release readiness.

---

## 14. Logging

- Execution logs | scenario id, VU id, iteration, correlation id.
- Performance logs | metric samples with timestamp + labels.
- Infrastructure logs | node, pod, DB, cache, queue logs during run.
- Error logs | scrubbed failures with response headers/status.
- Load generator logs | health of generators; abort on generator saturation.
- Benchmark logs | canonical scenario per-run raw + summary.
- CI logs | annotated with problem matchers.
- Audit logs | run metadata (commit, actor, env, gates) persisted to observability for compliance.

---

## 15. Event-Driven Operations

| Event | Consumer |
|---|---|
| `load_test.started` | Dashboard, incident bot (informational), on-call awareness. |
| `threshold.exceeded` | Perf engineering, service owner; run may abort. |
| `benchmark.updated` | Baseline store; PR bot when new baseline promoted. |
| `performance.regression_detected` | Author + reviewer, release manager. |
| `capacity.limit_reached` | Capacity planning, SRE. |
| `infrastructure.saturated` | SRE on-call; correlates with saturation alerts. |
| `quality_gate.failed` | Block merge/release; notify author + reviewers. |
| `load_test.completed` | Report generator; publishes artifacts + Grafana snapshot. |

Transport: GitHub Actions outputs today; Kafka `qa.performance` topic when platform matures.

---

## 16. Testing Strategy

- Load | expected peak, representative duration, realistic mix.
- Stress | ramp beyond peak until first SLO break, then continue to identify hard limit.
- Spike | 5-10x surge in seconds; verify autoscale + burst headroom.
- Soak | 8-72 h; detect leaks, connection exhaustion, disk growth, log rotation.
- Scalability | measure per-instance throughput at 1x, 2x, 4x, 8x scale.
- Capacity | ramp-to-saturation; derive max sustainable RPS per instance.
- Resilience | inject failure (DB replica loss, cache down) under load; verify SLO recovery.
- Regression | canonical benchmark suite compared to baseline every merge.

---

## 17. Scalability of the Platform Itself

- Millions of VUs | k6 Cloud or self-hosted k6 operator on Kubernetes with horizontal generator pool.
- Thousands of scenarios | modular scenarios; affected-graph selection.
- Global regions | generators in same regions as user base; multi-region correlation.
- Distributed generators | k8s Jobs orchestrated by operator; central metrics aggregation.
- Enterprise SaaS | per-tenant workload models; large-tenant scenarios always covered.
- Multi-cloud | Terraform-managed generator pools per cloud.
- Kubernetes | HPA-aware generators; respect cluster quotas.
- AI workloads | provider-aware generators respecting quota; streaming scenarios with backpressure.

---

## 18. Common Anti-Patterns

| Anti-pattern | Avoidance |
|---|---|
| Testing in production without controls | Dark launch + shadow traffic + kill switch only; never blind. |
| Ignoring baselines | Baseline required before any optimization work is accepted. |
| Unrealistic traffic models | Sample production quarterly; validate mix drift. |
| Weak capacity planning | Enforce headroom targets; capacity report required per release. |
| Testing only APIs | Include DB, cache, queue, workers, AI. |
| Ignoring database bottlenecks | `pg_stat_statements` diff mandatory in report. |
| No soak testing | Monthly soak required for critical services. |
| Ignoring error budgets | SLO burn is a first-class gate. |
| Single-region only | Global user base requires multi-region scenarios. |
| Perf env drift from prod | Parity checklist per release; drift alerts. |

---

## 19. Enterprise Best Practices

- Performance as a first-class product feature; owned, budgeted, measured.
- Baseline everything; regression detection is automatic.
- Dedicated perf environment with production parity; no shared staging.
- Continuous micro-benchmarks + scheduled full runs.
- Observability parity: load tests emit the same signals as production.
- Capacity planning is data-driven, not intuition-driven.
- SRE on-call is informed of every full run; runbooks exist for common failures.
- Chaos + load combined for resilience validation (in resilience module).
- Cost model per run; nightly full runs budgeted and reviewed.
- Runbooks per surface shipped in `tests/documentation/`.

---

## 20. Implementation Roadmap

### Phase 1 | Foundation (weeks 1-2)
- Objectives: k6 baseline, thresholds framework, PR micro-benchmark.
- Deliverables: `tests/load/`, GitHub Actions workflow, first 5 endpoint scenarios.
- Dependencies: API Testing (00bt), CI/CD (00bk), Observability (00bm).
- Priority: P0. Complexity: medium.
- Checklist: green micro-benchmark on PR; baseline stored.

### Phase 2 | Traffic modeling + datasets (weeks 3-4)
- Deliverables: production traffic sampler, anonymized dataset generator, profiles.
- Priority: P0. Complexity: high.
- Checklist: model drift |le 5% vs production sample.

### Phase 3 | Baseline + regression (weeks 5-6)
- Deliverables: baseline store, PR delta bot, regression thresholds.
- Priority: P0. Complexity: medium.
- Checklist: regression blocks merge; PR comment shows delta.

### Phase 4 | Capacity + stress (weeks 7-9)
- Deliverables: capacity ramps, breaking-point discovery, sizing model.
- Priority: P1. Complexity: high.
- Checklist: max sustainable RPS documented per surface.

### Phase 5 | Spike + soak (weeks 10-12)
- Deliverables: autoscale validation, weekly soak, leak detection.
- Priority: P1. Complexity: high.
- Checklist: no leaks after 24 h; autoscale recovers within budget.

### Phase 6 | Distributed generators (weeks 13-16)
- Deliverables: k8s operator, multi-region pool, cost budget.
- Priority: P2. Complexity: high.
- Checklist: 1M VU run reproducible within budget.

### Phase 7 | Failover + resilience (weeks 17-19)
- Deliverables: DB replica loss under load, cache outage under load, provider failover.
- Priority: P1. Complexity: high.
- Checklist: SLO recovery within RTO.

### Phase 8 | AI-assisted (2027+)
- Deliverables: AI scenario generation, predictive capacity, autonomous gates.
- Priority: P3. Complexity: high.
- Checklist: measurable prediction accuracy vs actual capacity.

---

## 21. Future Readiness

- AI-generated scenarios | derived from production traffic + business forecasts; human-reviewed.
- Autonomous capacity planning | ML models forecast peak; auto-propose sizing changes.
- Predictive performance | forecast regression risk per PR from diff + history.
- Intelligent traffic simulation | adaptive VU distribution mimicking real users.
- Self-healing validation | auto-adjust thresholds for known-safe environmental drift, gated by humans.
- Multi-cloud generation | generators across clouds for parity + failover validation.
- AI-assisted bottleneck detection | correlate metrics + traces to name likely bottleneck and owner.
- Continuous performance intelligence | unified perf data lake + dashboards.
- Autonomous quality gates | thresholds tuned from historical signal with human override.
- Fully autonomous performance engineering | closed-loop generation, execution, prioritization, remediation proposals with human sign-off.

---

## 22. Non-goals

- Chaos engineering (dedicated module).
- Full disaster recovery drills (00bo).
- Business-logic correctness (unit/integration/API).
- Manual exploratory performance tuning (perf engineering process doc).

---

## 23. Open questions

- k6 Cloud vs self-hosted k6 operator for distributed generation at scale.
- Traffic sampler tooling: eBPF-based capture vs application-level sampling.
- Anonymization pipeline for production dataset refresh (owner + SLA).
- Perf env sizing policy: full prod parity vs scaled-down with correction factors.
- Ownership and SLA for shared `@doctools/load-testing` internal package.
