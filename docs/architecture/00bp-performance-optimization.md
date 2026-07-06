# Performance Optimization Architecture

> Enterprise-grade performance engineering specification for the DocTools SaaS platform. Covers frontend, backend, database, caching, infrastructure, and AI workloads across the current Lovable/Supabase/Vercel stack and the target Kubernetes/multi-region topology. Aligned with Google SRE, Core Web Vitals, and OpenTelemetry standards. Designed to remain valid through 2030.

---

## 1. Performance Platform Overview

### 1.1 Purpose
Deliver predictable, low-latency user experiences at global scale while keeping infrastructure cost/user on a downward trend. Performance is a first-class product feature, not an afterthought.

### 1.2 Business Goals
- Enterprise SLAs: p95 API < 300 ms globally, LCP < 2.0 s on 4G.
- Conversion: page speed directly correlated with signup and tool-usage conversion; every 100 ms LCP regression tracked against funnel impact.
- Cost efficiency: cost per active user trends down QoQ despite feature growth.
- Contractual perf commitments for enterprise tenants (dedicated capacity tiers).

### 1.3 Technical Goals
- SLO-driven perf: every service ships with latency + throughput SLOs and an error budget.
- Performance-as-code: budgets, benchmarks, and regressions enforced in CI.
- Continuous profiling in production (sampling based, low overhead).
- Deterministic capacity: forecasting drives provisioning, not reactive scaling storms.
- Zero manual cache invalidation logic in product code — cache is a platform, not a per-feature hack.

### 1.4 Responsibilities
| Concern | Owner |
|---|---|
| Perf budgets + policy | Head of Platform Perf |
| Frontend perf | Frontend Platform team |
| Backend/API perf | Service owners + Platform |
| DB perf | Database Engineering |
| Capacity planning | SRE + Finance (FinOps) |
| Load / chaos testing | SRE |
| AI workload perf | AI Platform team |

### 1.5 Module Boundaries
Performance **owns** budgets, benchmarks, capacity models, cache platform contracts, profiling pipelines. It **does not own**:
- Live telemetry pipeline → `00bm-monitoring-observability`
- Deployment infra → `00bl-production-deployment`
- Backups → `00bn-backup-recovery`
- DR → `00bo-disaster-recovery`

### 1.6 Integration Strategy
Performance is a **cross-cutting** concern implemented as: (a) shared libraries (perf hooks, cache clients, query helpers), (b) CI gates (budget checks, load-test regressions), (c) SRE tooling (profiling, capacity dashboards), (d) platform services (Redis, CDN, Edge). Every module consumes these; none reimplement them.

---

## 2. Performance Domain Model

| Entity | Responsibility |
|---|---|
| **Performance Metric** | Time-series signal (latency, throughput, resource) with dimensions (route, tenant, region). |
| **Performance Budget** | Declared upper bound (e.g., "route `/tools` LCP p75 < 2.0 s", "bundle < 220 KB gzip"). Enforced in CI + monitoring. |
| **Optimization Rule** | Rewrite / auto-apply hint (e.g., "add `will-change` when animating N elements", "batch supabase reads on this path"). |
| **Cache Policy** | Named policy: layer, TTL, stale-while-revalidate, invalidation keys, tenant scope. |
| **Resource Profile** | Baseline CPU/mem/network/IO fingerprint per service + workload class. |
| **Load Profile** | Traffic model (RPS shape, tenant mix, geo mix) used for capacity + tests. |
| **Capacity Plan** | Forecasted resources per service per region per quarter; drives infra reservations. |
| **Benchmark** | Reproducible measurement (lab or prod-shadow) tied to a git SHA. |
| **Optimization Report** | Output of profiling or benchmark run; contains findings, evidence, recommended actions. |
| **Performance Test** | Executable scenario (load/stress/spike/soak) with pass criteria. |
| **Performance Incident** | Detected regression or SLO breach with root cause, timeline, actions. |
| **Latency Profile** | Distribution snapshot (p50/p90/p95/p99/p999) per route/segment/version. |
| **Query Profile** | pg_stat_statements-derived stat: sql normalized, calls, mean, total, IO. |
| **Resource Utilization** | Per-pod/per-node CPU/mem/disk/network with saturation flags. |
| **Performance Audit** | Immutable record of budget changes, waiver approvals, incident actions. |

---

## 3. Frontend Performance

### 3.1 React Rendering
- Concurrent React with `useTransition` for non-urgent state updates.
- Suspense boundaries around route-level and data-heavy panels.
- Selectors + `useSyncExternalStore` for narrow subscriptions (avoid whole-store re-renders).

### 3.2 Component Optimization
- Memo boundaries at expensive leaves; profiler-driven, not blanket `React.memo`.
- Virtualization (TanStack Virtual) for lists > 50 rows.
- Stable identities via `useCallback`/`useMemo` only when a downstream memoized child depends on them.

### 3.3 Code Splitting
- Route-level lazy chunks (`React.lazy` + Suspense). Admin/dashboard split from public site.
- Component-level splits for heavy features (MDX editor, PDF viewer, chart libs).

### 3.4 Lazy Loading
- `loading="lazy"` on below-the-fold images; `fetchpriority="high"` on LCP image.
- IntersectionObserver-driven mount for below-the-fold sections.

### 3.5 Image Optimization
- `vite-imagetools` for bundled assets (AVIF + WebP + JPEG fallback).
- Cloudflare Image Resizing for user-uploaded images (never a self-rolled proxy — SSRF risk).
- Explicit `width`/`height` attributes to prevent CLS.

### 3.6 Font Optimization
- Self-hosted subset WOFF2 (Space Grotesk, Inter); `font-display: swap`; preload only the LCP-critical face.

### 3.7 Asset Compression
- Brotli at CDN edge (level 11 for static, 5 for dynamic). Gzip fallback.
- Pre-compressed static assets committed alongside originals for maximum ratios.

### 3.8 Tree Shaking
- ES-module-only dependencies where possible; `sideEffects: false` in package.json for owned libs.
- Bundle analyzer in CI; regressions > 5 KB gzip block merge.

### 3.9 Bundle Optimization
- Per-route budgets (public route ≤ 180 KB gzip, dashboard ≤ 320 KB gzip).
- Shared vendor chunk with long-term caching; content-hashed filenames.
- Deduplicate React via `resolve.dedupe` (already in project memory).

### 3.10 Core Web Vitals (targets, p75, global)
| Metric | Target | Enforcement |
|---|---|---|
| **LCP** | < 2.0 s | RUM SLO + CI Lighthouse gate |
| **INP** | < 200 ms | RUM SLO + long-task budget |
| **CLS** | < 0.1 | CI Lighthouse gate |
| **TTFB** | < 400 ms | CDN + edge routing SLO |
| **FCP** | < 1.5 s | RUM SLO |

---

## 4. Backend Performance

- **API performance**: keep hot endpoints < 100 ms p95 server time; hydrate via read-optimized projections (materialized views, rollups).
- **Business logic**: pure functions, no I/O in loops, explicit batching APIs (`getMany` over `get`).
- **Worker queues**: Kafka (target state) with consumer groups sized for peak backlog drain < 5 min; today: pg_cron + edge-function queue table.
- **Async processing**: any operation > 500 ms moves to async with idempotency key + status endpoint.
- **Connection pooling**: PgBouncer transaction pooling in front of Postgres; connection budget per service enforced.
- **Memory management**: heap ceilings per pod; V8 `--max-old-space-size` tuned; leak detection via periodic heap snapshots on canary.
- **Concurrency**: bounded parallelism (`p-limit`) for fan-out; no unbounded `Promise.all` over user input.
- **Background jobs**: separate worker pool from request-serving pool; job SLOs (start-latency, completion-latency).
- **Response compression**: Brotli at edge; JSON responses > 1 KB compressed; streaming responses for large payloads.
- **Resource scheduling**: Kubernetes requests/limits set from resource profiles; PDBs + HPAs tied to SLOs.

---

## 5. Database Optimization

- **Query optimization**: mandatory `EXPLAIN (ANALYZE, BUFFERS)` for any new query touching > 10K rows; slow-query review weekly via `pg_stat_statements`.
- **Index management**: index catalog reviewed quarterly; unused indexes dropped; composite indexes follow query predicate order; partial indexes for skewed data.
- **Connection pooling**: PgBouncer; transaction mode default; per-service connection quotas; PGB metrics scraped.
- **Partitioning**: monthly range partitioning for `analytics_events`, `audit_logs`, `workflow_runs`, `ai_runs`; partition creator runs 7 days ahead.
- **Materialized views**: for dashboards (KPIs, tool_usage_daily); refreshed by pg_cron; `REFRESH CONCURRENTLY` when supported.
- **Caching**: Redis in front of read-mostly hot queries with cache-aside + write-through invalidation; DB-side no-op when policy TTL < 5 s.
- **Read replicas**: read-only replicas for analytics + reporting workloads; router library steers reads based on staleness tolerance.
- **Vacuum strategy**: autovacuum tuned per table (`autovacuum_vacuum_scale_factor` lower for hot tables); manual `VACUUM (ANALYZE)` after bulk operations.
- **Data archiving**: hot 90 d → warm archive tables → cold Storage (parquet); driven by DR/Audit archival jobs.
- **Performance monitoring**: `pg_stat_statements`, `pg_stat_user_tables`, `pg_stat_activity` scraped to Prometheus; slow-query alerts.

---

## 6. Caching Strategy

Layered, each with an owner and an invalidation contract.

| Layer | Owner | Typical TTL | Invalidation |
|---|---|---|---|
| **Browser** | Frontend | 1 y (immutable hashed assets), 0 s (HTML) | Content-hash filenames |
| **CDN (Cloudflare)** | Platform | Long for static, short + SWR for HTML | Tag-based purge on deploy + content event |
| **Edge (Workers/Vercel Edge)** | Platform | 60 s SWR for anonymous GETs | Tag purge or key-versioning |
| **Application (in-process LRU)** | Service owner | Seconds | Process TTL |
| **Redis** | Platform | 1–60 min per policy | Pub/Sub invalidation channels |
| **Database (buffer cache, materialized views)** | DB | Managed by Postgres / cron | Rebuild on refresh cadence |
| **API response cache** | API Platform | Per-route policy | ETag/If-None-Match + tag purge |

- **Cache invalidation**: every writer publishes a `cache.invalidate {tags}` event; a shared `CacheClient` library subscribes and purges. No ad-hoc `del(key)` in product code.
- **Cache warming**: post-deploy warmers hit top-N routes per region; pre-warm Redis for known-hot tenants after failover.
- **Stale-while-revalidate**: default for anonymous reads; strong consistency required only where declared.
- **Anti-stampede**: request coalescing (`singleflight`) + soft TTL to prevent thundering herd.

---

## 7. Infrastructure Optimization

- **Horizontal scaling**: stateless services scale first; stateful (DB) scales via read replicas + sharding when needed.
- **Auto scaling**: HPA on custom metrics (RPS, queue depth, p95 latency) — not just CPU. Cluster autoscaler for node pools.
- **Container optimization**: distroless base images; multi-stage builds; SBOM signed; startup probe tuned to avoid cold-start restarts.
- **Load balancing**: L7 with least-request algorithm; sticky only where required (WebSocket).
- **Traffic routing**: GSLB (Cloudflare LB) with geo + latency steering; per-tenant pinning honored for data residency.
- **Edge computing**: static + auth-check + rate-limit + A/B assignment run at edge; heavy logic at origin.
- **Multi-region deployment**: Tier-0/1 services deployed to ≥ 2 regions; read paths active-active; write paths primary + warm.
- **Resource scheduling**: Kubernetes with topology-spread constraints; separate node pools for CPU-heavy, memory-heavy, and GPU workloads.

---

## 8. AI Workload Optimization

- **Prompt caching**: hash `(model, system, template_version, normalized_input)` → cached response with tenant scope + TTL per policy; ~30–60% cost reduction on common tools.
- **Model routing**: cascade — cheap/fast model first, escalate to premium only on low-confidence responses; user-facing choice honored when explicit.
- **Response streaming**: SSE for all conversational + long-form generations; first-token latency SLO < 800 ms.
- **Token optimization**: prompt compression (remove redundancy, cite by ID not full text); enforce max-context budget per tool.
- **Request batching**: batched embeddings / classifications where API supports it.
- **Fallback optimization**: provider health probes drive routing; auto-failover to secondary provider with cost + latency budgets.
- **Inference performance**: GPU pool separate; cold-start reduction via always-warm minimum replicas for popular models.
- **Cost optimization**: per-tenant token budgets; per-tool cost dashboards; expensive requests gated by credit balance (module 15).

---

## 9. Relationships

| Module | Interaction |
|---|---|
| **Monitoring (00bm)** | Consumes signals; publishes perf SLOs. |
| **Analytics (06)** | Ingests RUM + benchmark data for perf dashboards. |
| **API Platform (09)** | Applies per-endpoint budgets, rate limits, cache policies. |
| **Docker (00bj)** | Image size + startup budgets enforced. |
| **CI/CD (00bk)** | Perf gates block merges on regression. |
| **Disaster Recovery (00bo)** | DR region capacity pre-warmed; drills include perf validation. |
| **Backup (00bn)** | Coordinates on maintenance windows to avoid perf hits. |
| **Administration (10)** | Admin UIs for budgets, incidents, capacity. |
| **AI Platform (15)** | Prompt cache + routing + streaming standards. |
| **Future Edge Infra** | Runtime hooks (KV, Durable Objects) exposed to product teams via platform SDK. |

---

## 10. REST API Architecture

Namespace `/api/v1/perf/*`. RBAC: `perf.read`, `perf.write`, `perf.admin`.

| Endpoint | Purpose |
|---|---|
| `GET /metrics?service=&route=&window=` | Aggregated perf metrics |
| `GET /reports/:id` / `POST /reports` | Optimization report CRUD |
| `GET /benchmarks?service=` | Benchmark history |
| `GET /budgets` / `POST /budgets` / `PATCH /budgets/:id` | Perf budget CRUD |
| `POST /cache/purge` `{tags[]}` | Tag-based cache purge (admin) |
| `GET /cache/policies` / `PATCH /cache/policies/:id` | Cache policy mgmt |
| `GET /profiles/resource?service=` | Resource profiles |
| `POST /tests` `{scenario}` | Trigger load/stress test |
| `GET /tests/:id` | Test status + results |
| `GET /capacity?service=®ion=` | Capacity plan lookup |
| `POST /capacity` | Update capacity plan (admin) |

All mutations idempotent, audit-logged, publish CloudEvents (§17).

---

## 11. Database Design

Schema `perf`. Standard columns + RLS.

| Table | Key Columns |
|---|---|
| `perf.metrics` (hypertable / partitioned) | ts, service, route, tenant_id, region, metric_name, value, dims jsonb |
| `perf.benchmarks` | git_sha, service, scenario, run_at, p50, p95, p99, throughput, artifacts_url |
| `perf.optimization_reports` | subject_type, subject_id, findings jsonb, recommendations jsonb, status, generated_at |
| `perf.budgets` | scope, metric, threshold, comparator, enforcement (block/warn), owner, waivers jsonb |
| `perf.capacity_plans` | service, region, quarter, forecast jsonb, reservations jsonb, approver |
| `perf.resource_profiles` | service, workload_class, cpu_req, cpu_lim, mem_req, mem_lim, io_profile |
| `perf.incidents` | severity, opened_at, closed_at, root_cause, impact jsonb, actions jsonb |
| `perf.audits` | actor_id, action, subject, diff jsonb (append-only) |
| `perf.cache_policies` | slug, layer, ttl_s, swr_s, tags[], tenant_scope, notes |
| `perf.load_profiles` | slug, rps_shape jsonb, geo_mix jsonb, tenant_mix jsonb |

Indexes: `metrics (service, route, ts desc)`, `benchmarks (service, run_at desc)`, `incidents (opened_at desc)`.

---

## 12. Folder Structure

```
performance/
├── frontend/          # Web-vitals hooks, RUM SDK, bundle-analyzer configs, Lighthouse CI
├── backend/           # Perf middleware (timing, tracing), profiler harness, batching libs
├── database/          # Query linter, index catalog, EXPLAIN helpers, migration perf checks
├── cache/             # CacheClient library, policy registry, invalidation event contracts
├── network/           # CDN configs, edge routing rules, compression policies
├── benchmark/         # Reproducible micro/macro benchmarks per service, baselines
├── profiling/         # Continuous profiler configs (pprof/parca), heap-snapshot tooling
├── optimization/      # Optimization rules, auto-fix codemods, refactor recipes
├── capacity/          # Forecasting notebooks, Terraform reservations, cost models
├── reports/           # Generated optimization reports, weekly perf digests
├── monitoring/        # Perf SLOs, alert rules, Grafana dashboards as code
├── automation/        # Perf CI gates, auto-tuning jobs, scheduled benchmarks
├── tests/             # k6/Locust scenarios, Playwright perf runs, chaos-perf overlays
├── documentation/     # ADRs, runbooks, budget rationale
└── shared/            # Common schemas, event contracts, utility libs
```

Every dir carries `OWNERS` + `README.md` describing invariants.

---

## 13. Validation Rules

- **Budgets**: must have owner, metric definition, threshold, comparator, enforcement mode; waivers time-boxed and audit-logged.
- **Benchmarks**: reproducible (locked deps, fixed seed, isolated env); results tagged with git_sha; deviation > 10% from baseline blocks merge unless waived.
- **Optimization rules**: must include measurable expected impact + rollback plan.
- **Cache policies**: tenant scope explicit; TTL + SWR set; invalidation tags declared; policies without invalidation contract rejected.
- **Capacity plans**: forecast must span ≥ 2 quarters; assumptions documented; approval from Finance + SRE.
- **Performance tests**: must define pass criteria BEFORE running; result artifacts retained ≥ 1 year.
- **Thresholds**: never tightened without corresponding capacity/optimization work.
- **Reports**: linked to metrics + evidence; recommendations tracked to closure.

---

## 14. Security

- **Perf APIs**: RBAC-gated (`perf.read/write/admin`); tenant-scoped reads.
- **Telemetry protection**: PII stripped at collection; user IDs hashed in RUM; queries redact bind params.
- **RBAC integration**: uses module 2 permission catalog.
- **Rate limiting**: perf APIs rate-limited per token; heavy endpoints (cache purge) additionally gated by two-person approval.
- **Data isolation**: per-tenant perf data segregated at RLS; enterprise tenants get isolated dashboards.
- **Encryption**: TLS 1.3 in transit; AES-256 at rest for reports + benchmarks (may contain sensitive query fingerprints).
- **Audit logging**: every budget/policy/plan change → `perf.audits` + central audit log.
- **Zero trust**: no perf agent trusts network position; all authenticated via short-lived OIDC.

---

## 15. Monitoring

SLIs (fed to Monitoring platform):

| SLI | Target |
|---|---|
| API latency (per route) | p95 < route-specific budget |
| Throughput | ≥ forecasted RPS |
| Response time (E2E) | p95 < 600 ms globally |
| CPU utilization | p95 < 70% node avg (headroom for spikes) |
| Memory | working set < 80% of pod limit |
| Network | < 60% of link capacity sustained |
| DB perf | slow-query count trending flat/down; buffer hit ratio > 99% |
| Cache hit ratio | ≥ policy target (typically 80–95%) |
| Core Web Vitals | see §3.10 |
| AI performance | first-token p95 < 800 ms; cache hit ratio ≥ 40% |

Dashboards: **Perf Overview**, **Route Deep-Dive**, **DB Perf**, **Cache Health**, **Capacity & FinOps**, **AI Perf & Cost**, **Regression Radar**.

---

## 16. Logging

Structured JSON with `trace_id`, `route`, `tenant_id`, `region`.

- **Performance logs**: high-signal timing spans (OTel), sampled at 1% base + 100% for errors/slow.
- **Optimization logs**: rule triggers, auto-fixes applied, before/after metrics.
- **Cache logs**: hits, misses, evictions, invalidations by tag; sampled.
- **Infrastructure logs**: HPA decisions, autoscaler events, scheduler failures.
- **Database logs**: slow queries > 200 ms, lock waits, autovacuum outcomes.
- **API logs**: per-request timing breakdown (dns/tcp/tls/ttfb/download).
- **Audit logs**: mirrored to central audit store.
- **Perf incident logs**: full detection → resolution timeline, retained ≥ 2 years.

Retention: hot 14 d (Loki), warm 90 d (S3), cold 2 y (Glacier).

---

## 17. Event-Driven Operations

CloudEvents on `perf.events` topic.

| Event | Consumers |
|---|---|
| `perf.threshold.exceeded` | On-call pager, auto-runbook launcher, Notifications |
| `perf.cache.invalidated` | Cache clients across regions, warmers, Analytics |
| `perf.optimization.completed` | Report generator, budget checker, notifications to owner |
| `perf.capacity.threshold_reached` | FinOps alerting, auto-scaler tuning, capacity planner |
| `perf.test.completed` | CI gate, report archiver, benchmark baseline updater |
| `perf.benchmark.recorded` | Regression detector, dashboards |
| `perf.scaling.triggered` | Cost dashboard, capacity plan feedback loop |
| `perf.latency.alert` | On-call, auto-mitigation playbook (feature flag ramp-down) |

All events idempotent + replayable.

---

## 18. Testing Strategy

| Test | Cadence | Tooling |
|---|---|---|
| **Perf tests (micro)** | Per PR | Vitest bench, `benchmark.js` |
| **Load tests** | Nightly on staging, weekly on prod-shadow | k6 |
| **Stress tests** | Monthly | k6, target 3× peak |
| **Spike tests** | Monthly | k6, 10× baseline for 60 s |
| **Endurance (soak)** | Quarterly | k6, 72 h at peak |
| **Benchmark tests** | Per merge to main | Reproducible harness |
| **Chaos-perf** | Continuous (staging), monthly (prod) | LitmusChaos overlaid on load |
| **Regression tests** | Every deploy | Lighthouse CI + k6 smoke |

Pass criteria versioned with the test; results archived to `perf.benchmarks` with evidence bundle.

---

## 19. Scalability

- **Millions of users**: stateless services + Redis + CDN + edge fan-out; RUM sampling scales to millions of sessions/day.
- **Enterprise customers**: dedicated capacity tiers via node-pool taints + reserved Redis shards.
- **Global regions**: regional deployments with independent perf SLOs; global rollup dashboards.
- **Multi-tenant SaaS**: noisy-neighbor isolation via per-tenant rate limits + concurrency budgets.
- **High-traffic APIs**: edge cache + coalescing + read-replica fanout.
- **Distributed services**: OTel end-to-end tracing; performance considered a distributed system property, not a single-service metric.
- **Kubernetes**: HPA on custom metrics, cluster autoscaler, PDBs, topology-spread constraints.
- **Edge computing**: KV + edge functions for auth-check, rate-limit, A/B assignment.
- **AI workloads**: dedicated GPU pool, warm replicas, prompt cache, cascading models.

---

## 20. Common Anti-Patterns

| Anti-pattern | Avoidance |
|---|---|
| **Premature optimization** | Require profiling evidence before optimizing; budgets scope the "when." |
| **No perf budgets** | CI blocks routes without declared budgets; every service has one. |
| **Over-caching** | Every cache entry has an owner + invalidation contract; audit dead caches quarterly. |
| **N+1 queries** | Query linter in CI (`EXPLAIN` in tests); Supabase client wrappers force `.in()` batching. |
| **Blocking operations** | Any op > 500 ms moves to async pattern; enforced via lint rule + timeout budget. |
| **Large bundles** | Per-route byte budgets, bundle analyzer in CI, dedupe rule. |
| **Ignoring CWV** | RUM SLOs + Lighthouse CI; regressions block deploys. |
| **Weak capacity planning** | Forecasts required every quarter; drift > 20% triggers replan. |
| **Global cache purge** | Forbidden; tag-based purge only. |
| **Optimizing p50 while p99 rots** | All SLOs stated at p95/p99; dashboards show tails first. |

---

## 21. Enterprise Best Practices

- **Frontend**: ship budgets per route, prefer server-rendered data, prefer platform features over JS.
- **Backend**: async + batching by default; idempotency on all mutations.
- **Database**: EXPLAIN before merge; index catalog reviewed quarterly; hot tables partitioned early.
- **Caching**: shared client, declared policies, tag invalidation, no ad-hoc TTLs.
- **Infrastructure**: HPA on custom metrics; capacity reservations; multi-region for Tier-0.
- **AI**: cache aggressively; route cheapest-first; stream everything; enforce token budgets.
- **Performance engineering**: perf reviews for every major feature; weekly perf standup owning the regression radar.
- **Operational excellence**: perf incidents get postmortems just like reliability incidents.
- **Scalability**: design for 10× today; test at 3×; measure at 1×.

---

## 22. Implementation Roadmap

### Phase 1 — Foundations (Now)
- **Objectives**: measurable baselines, budgets on top 10 routes, CWV RUM, CI perf gates.
- **Deliverables**: RUM SDK, Lighthouse CI, Vitest bench harness, k6 smoke suite, `perf.budgets` + `perf.metrics` tables, `pg_stat_statements` dashboards.
- **Dependencies**: Monitoring (00bm), CI/CD (00bk).
- **Priority**: P0. **Complexity**: M.
- **Validation**: LCP p75 < 2.5 s baseline; every top-10 route has a budget; CI blocks regressions.

### Phase 2 — Cache Platform
- **Objectives**: shared CacheClient, tag invalidation, Redis rollout, CDN + edge caching for anonymous paths.
- **Deliverables**: `perf.cache_policies` + registry, invalidation event bus, warmers, Cloudflare page rules as code.
- **Dependencies**: Phase 1.
- **Priority**: P0. **Complexity**: M.
- **Validation**: p95 anonymous GET < 150 ms globally; DB read QPS reduced ≥ 40%.

### Phase 3 — DB Performance
- **Objectives**: partitioning of hot tables, read replicas, PgBouncer, index catalog cleanup.
- **Deliverables**: partition management jobs, replica router lib, connection budgets, quarterly index review.
- **Dependencies**: Phase 1.
- **Priority**: P0. **Complexity**: L.
- **Validation**: slow-query count -50%; p99 DB latency < 50 ms; zero connection saturation events.

### Phase 4 — Load & Capacity Engineering
- **Objectives**: continuous load tests, capacity planning process, autoscaling on custom metrics.
- **Deliverables**: k6 scenarios per Tier-0/1 service, `perf.capacity_plans` table + quarterly ritual, HPA on RPS/queue depth.
- **Dependencies**: Phase 2, 3.
- **Priority**: P1. **Complexity**: M.
- **Validation**: 3× peak stress test passes; forecast accuracy within 15%.

### Phase 5 — AI Perf & Cost
- **Objectives**: prompt caching, model cascading, streaming everywhere, per-tenant token budgets.
- **Deliverables**: AI cache layer, router policy engine, streaming SSE standard, cost dashboards.
- **Dependencies**: AI Platform (15).
- **Priority**: P1. **Complexity**: M.
- **Validation**: AI cost/user -30%; first-token p95 < 800 ms.

### Phase 6 — Continuous Profiling & Auto-Optimization
- **Objectives**: prod profiler, optimization report pipeline, codemod library, regression radar.
- **Deliverables**: Parca/pprof deployment, weekly perf digest, automated codemods for common wins.
- **Dependencies**: Phase 4.
- **Priority**: P1. **Complexity**: L.
- **Validation**: 3 automated optimizations shipped/quarter; regression MTTR < 24 h.

### Phase 7 — Edge-Native + Multi-Region Active-Active (Reads)
- **Objectives**: edge fan-out for read paths; regional pinning honoring residency.
- **Deliverables**: edge KV integration, edge function suite, regional read routing.
- **Dependencies**: Phase 2, Production Deployment (00bl) Phase 3.
- **Priority**: P2. **Complexity**: L.
- **Validation**: TTFB p95 < 250 ms in every populated region.

### Phase 8 — Autonomous Perf Engineering
- **Objectives**: AI-driven tuning, predictive capacity, self-healing optimizations.
- **Deliverables**: ML anomaly + forecast models, auto-tuner for HPA/index/cache TTL, guardrailed auto-apply.
- **Dependencies**: Phases 4–7.
- **Priority**: P3. **Complexity**: XL.
- **Validation**: ≥ 50% of perf incidents auto-mitigated without human action.

---

## 23. Future Readiness

- **AI-Powered Performance Analysis** — LLM-assisted trace/profile summarization + root-cause hypothesis.
- **Autonomous Performance Tuning** — Guardrailed auto-tuning of HPA thresholds, cache TTLs, index recommendations.
- **Predictive Capacity Planning** — Time-series forecasting + business-driver correlation; drives reservations weeks ahead.
- **Self-Healing Optimization** — Detected regressions auto-mitigated (ramp-down, cache-warm, fallback) before human notified.
- **Edge-Native Performance** — Increasing share of logic at the edge (auth, personalization, feature flag eval).
- **Multi-Cloud Optimization** — Perf-aware routing chooses the cheapest region meeting the SLO.
- **Intelligent Query Optimization** — ML-driven index + query rewrite recommendations from `pg_stat_statements` corpus.
- **AI-Driven Cache Management** — Learned TTLs + prefetch policies per tenant + route.
- **Autonomous Infrastructure Scaling** — Beyond HPA: cross-service capacity reallocation based on business load signals.
- **Fully Autonomous Performance Engineering** — Continuous loop: observe → hypothesize → simulate on digital twin → apply → validate → learn.

---

**End of Performance Optimization Architecture.**
