# AI Provider Failover, Health Monitoring & Load Balancing Architecture

Status: Approved blueprint | Owner: Platform / AI Infrastructure | Audience: Senior engineers, SRE, Security, Architecture
Related: `00w-openai-integration.md`, `00x-gemini-integration.md`, `00y-openrouter-integration.md`, `00z-streaming-response.md`, `00aa-prompt-execution-engine.md`, `00ab-reliability-layer.md`

---

## 1. Provider Failover Overview

**Purpose.** Provide a vendor-independent control plane that continuously monitors the health of every AI provider (OpenAI, Gemini, Anthropic, OpenRouter, future providers), selects the optimal provider for each request, and transparently fails over to healthy alternatives when a provider degrades or fails, without exposing provider identity or failure modes to business modules.

**Business value.**
- Continuous AI availability during provider outages (measured monthly at ≥ 99.95% platform SLO even when individual providers dip below 99.5%).
- Vendor negotiation leverage - no single-provider lock-in.
- Cost control through dynamic routing to the cheapest healthy provider that meets quality bars.
- Enterprise trust: predictable behavior across regions, tenants, and workloads.

**Technical value.**
- Isolates failure blast radius: a degraded provider never brings down the platform.
- Decouples business logic from provider quirks (auth, rate limits, streaming formats).
- Enables safe experimentation (canary, A/B, shadow traffic) at the routing layer.

**Vendor independence.** Every provider is a pluggable adapter behind the Provider Abstraction Layer (PAL). No caller references a provider by name; callers pass a `capability + policy` and the Selection Engine chooses.

**High availability strategy.**
- N+1 provider redundancy per capability (chat, embeddings, vision, tools, streaming).
- Active-active across providers for stateless calls; active-passive where continuity matters (e.g., long streaming sessions).
- Multi-region provider endpoints (US, EU) with data residency policies.
- Circuit breakers + bulkheads to prevent cascading failures.

**Disaster recovery objectives.**
- **RTO (Recovery Time Objective):** ≤ 30 seconds for automated failover, ≤ 5 minutes for regional failover.
- **RPO (Recovery Point Objective):** 0 for stateless requests (re-issued to fallback); ≤ 1 message for streaming (resume tokens per `00z`).
- **MTTD (Mean Time To Detect):** ≤ 10 seconds via active + passive health signals.
- **MTTR (Mean Time To Recover):** ≤ 60 seconds for provider-level, ≤ 15 minutes for capacity events.

---

## 2. Overall Architecture

The Provider Failover Layer (PFL) sits between the Prompt Execution Engine (PEE) and the Provider Abstraction Layer (PAL). It is a control-plane + data-plane hybrid:

- **Control plane** (async): Health Monitor, Registry, Policy Engine, Recovery Manager, Event Bus.
- **Data plane** (sync, per-request): Selection Engine, Router, Failover Engine, Load Balancer.

```text
                     ┌──────────────────────────────┐
                     │   Prompt Execution Engine    │
                     └──────────────┬───────────────┘
                                    │ ExecutionRequest(capability, policy)
                                    ▼
                     ┌──────────────────────────────┐
                     │   Provider Failover Layer    │
                     │  ┌─────────────────────────┐ │
                     │  │ Selection Engine        │ │◄── Provider Registry
                     │  ├─────────────────────────┤ │◄── Model Registry
                     │  │ Load Balancer           │ │◄── Health Monitor
                     │  ├─────────────────────────┤ │◄── Policy Engine
                     │  │ Failover Engine         │ │
                     │  ├─────────────────────────┤ │──► Retry Engine (00ab)
                     │  │ Recovery Manager        │ │──► Event Bus
                     │  └─────────────────────────┘ │
                     └──────────────┬───────────────┘
                                    ▼
                     ┌──────────────────────────────┐
                     │ Provider Abstraction Layer   │
                     │  ┌───────┬───────┬─────────┐ │
                     │  │OpenAI │Gemini │Anthropic│ │
                     │  ├───────┼───────┼─────────┤ │
                     │  │OpenRtr│  ...  │ Future  │ │
                     │  └───────┴───────┴─────────┘ │
                     └──────────────────────────────┘
                                    │
                            ┌───────┴────────┐
                            ▼                ▼
                     Streaming Engine   Queue System
                     (00z)              (async workers)
                            │
                            ▼
                     Analytics · Billing · Logging · Monitoring
```

**Integration contracts.**
- **PEE → PFL:** `SelectProviderRequest { capability, policy, tenant, region, budget, deadline }` → `ProviderDecision { provider_id, model_id, region, attempt_no, breaker_state }`.
- **PFL → PAL:** invokes adapter with normalized `ProviderCall`.
- **PFL → Retry Engine (00ab):** delegates same-provider retries; PFL handles cross-provider failover.
- **PFL → Streaming Engine (00z):** publishes provider handoff events so resume tokens can be reissued.
- **PFL → Event Bus:** emits `provider.health.changed`, `provider.failover.executed`, `provider.recovered`.
- **PFL → Analytics/Billing:** every decision is logged with cost, latency, and outcome; billing consumes the authoritative provider actually served.
- **Health Services:** external synthetic probes (per region) plus in-band signals from the data plane.

---

## 3. Provider Registry

The Registry is the authoritative source of truth for what providers exist, what they can do, and their current operational state. It is versioned, cached in-memory with TTL, and hot-reloaded via Event Bus notifications.

**Attributes tracked per provider.**
- **Metadata:** `provider_id`, `display_name`, `vendor`, `api_version`, `owner_team`, `contract_tier`.
- **Capabilities:** `chat`, `chat_streaming`, `embeddings`, `vision`, `audio_stt`, `audio_tts`, `tool_use`, `structured_output`, `long_context`, `json_mode`.
- **Supported models:** references to Model Registry entries (canonical model IDs).
- **Status:** `active`, `degraded`, `maintenance`, `disabled`, `deprecated`.
- **Priority:** integer weight used as a tiebreaker (lower = preferred).
- **Regions:** `us-east`, `us-west`, `eu-central`, `apac`, with per-region endpoint URLs.
- **Latency profile:** p50/p95/p99 rolling windows per region and per capability.
- **Availability:** rolling success rate over 1m/5m/1h/24h windows.
- **Health score:** normalized 0-100 (see §4).
- **Configuration:** timeouts, rate-limit hints, max concurrency, cost per 1K tokens (in/out), context window, quota headroom.
- **Versioning:** immutable `version_id` per config change; changes are event-sourced and auditable.

The Registry does not store secrets. Provider credentials live in Supabase secrets; the Registry stores only the secret reference and rotation metadata.

---

## 4. Health Monitoring System

Health is derived from two independent signal streams and reconciled into a single health score.

**Active probes (control plane).**
- **Heartbeat check:** minimal, cheap request (e.g., list models) every 10-30s per provider per region.
- **API availability:** DNS + TLS + HTTP reachability.
- **Authentication validation:** verifies API keys still authenticate; runs every 5 minutes and on rotation.
- **Streaming validation:** opens a short-lived stream to confirm chunked delivery works end-to-end.
- **Model availability:** confirms each critical model responds; sampled, not exhaustive.
- **Regional health:** probes each configured region independently.

**Passive signals (data plane).**
- **Latency monitoring:** p50/p95/p99 per capability per region, EWMA-smoothed.
- **Error rates:** classified per failure taxonomy from `00ab` (transient, permanent, auth, quota).
- **Quota status:** derived from provider rate-limit headers (`x-ratelimit-remaining`, `retry-after`).
- **Timeout ratio, streaming stall ratio.**
- **Recovery detection:** consecutive successes after an outage.

**Health score methodology.** A weighted composite in `[0, 100]`:

```text
score = 100
      − w1 · error_rate_5m
      − w2 · latency_penalty(p95 vs baseline)
      − w3 · quota_pressure
      − w4 · probe_failure_ratio
      − w5 · streaming_stall_ratio
      + recovery_bonus (bounded)
```

Bands: `≥ 80 healthy`, `50-79 degraded`, `< 50 unhealthy`. Transitions require **hysteresis** (e.g., 3 consecutive windows) to prevent flapping. Scores are per `(provider, region, capability)` and stored in `provider_health` with a 90-day retention rollup.

---

## 5. Provider Selection Engine

The Selection Engine converts a request's `capability + policy` into a ranked list of `(provider, region, model)` candidates.

**Selection modes.**
- **Manual selection:** caller pins a provider (admin/debug/enterprise contracts). Still subject to health gate.
- **Automatic selection:** the default; Selection Engine ranks candidates.
- **Priority-based:** static priority tiers from Registry.
- **Capability-based:** filters to providers/models that satisfy required capabilities (tools, JSON mode, long context).
- **Cost-based:** minimize expected cost per successful token given historical retry rate.
- **Latency-based:** minimize expected p95 under current load.
- **Region-based:** enforce data residency (`eu_only`, `us_only`) - hard constraint, never violated.
- **Task-based:** map task class (summarization, code, reasoning, vision) to preferred providers via policy.
- **Policy-based:** tenant-level rules override defaults (e.g., "Enterprise A forbids OpenRouter").

**Ranking function** (deterministic, explainable):

```text
rank = α · health_score
     − β · normalized_latency
     − γ · normalized_cost
     − δ · load_pressure
     + ε · policy_boost
```

Weights are per-policy, versioned, and A/B-testable. The decision, weights, and inputs are logged for explainability and audit.

---

## 6. Provider Failover Engine

Failover triggers when the current provider attempt fails **and** the failure class permits cross-provider recovery.

**Failure classes handled (aligned with `00ab`).**
- Provider failure (5xx, no response) → failover after Retry Engine exhausts same-provider retries.
- Model failure (model unavailable, deprecated) → substitute via §7.
- Authentication failure → mark provider `auth_broken`, failover immediately, page on-call.
- Timeout → failover if wall-deadline permits; otherwise fail fast.
- Network failure → treat as transient; failover on second occurrence in window.
- Rate limits (429) → honor `retry-after`; if it exceeds remaining deadline, failover.
- Quota exhaustion → mark provider `quota_exhausted` for window; failover for all subsequent requests.
- Regional failure → failover to next-preferred region for same provider, then cross-provider.
- Streaming failure → coordinate with Streaming Engine (`00z`) to reissue via new provider using accumulated context and a fresh resume token.

**Decision logic.**

```text
on failure(f):
  if !cross_provider_failover_allowed(f.class): fail
  if deadline_exceeded(): fail
  if attempts >= policy.max_failovers: fail
  next = SelectionEngine.next_candidate(exclude=used_providers)
  if next is null: fail
  record FailoverEvent
  emit provider.failover.executed
  execute(next)
```

Failover is **capped** (default 2 cross-provider attempts) to bound tail latency. Every failover is idempotent from the caller's perspective; the PEE surfaces only the final normalized result.

---

## 7. Model Fallback Strategy

Model substitution happens **within** a chosen provider or **across** providers when the exact model is unavailable.

Substitution axes:
- **Equivalent models:** curated equivalence classes (e.g., `chat.tier.flagship`, `chat.tier.fast`, `embeddings.text.multilingual`).
- **Provider alternatives:** map each class to ordered lists per provider.
- **Capability matching:** substitute only if target model supports required capabilities (tools, JSON mode, vision).
- **Quality matching:** each model carries a quality tier; never silently downgrade below the policy floor.
- **Context window matching:** substitute must accept the prompt's actual token count with headroom.
- **Token limit matching:** ensure output cap satisfies request.
- **Regional alternatives:** prefer same-region substitute before cross-region.
- **Future models:** Model Registry supports drop-in additions; classes and equivalence maps are data, not code.

Fallback decisions are logged with the reason so callers can inspect why a substitution occurred (surfaced as `x-model-substituted` on the internal response envelope).

---

## 8. Load Balancing

The Load Balancer distributes traffic across the candidate set returned by Selection.

**Strategies.**
- **Round robin:** baseline for homogeneous candidates.
- **Weighted round robin:** weights derived from health score and cost efficiency.
- **Least connections:** for concurrency-bound providers.
- **Least latency:** picks the candidate with lowest current EWMA p95.
- **Health-based routing:** excludes `degraded` unless no healthy option exists; excludes `unhealthy` unconditionally.
- **Geo routing:** prefers candidates in the request's residency region.
- **Cost-aware routing:** within a latency budget, picks cheapest.
- **Adaptive load balancing:** combines the above using an online policy that reacts to observed p95, error rate, and queue depth. Reduces weight of a provider whose error rate rises before the health monitor formally degrades it (fast-path protection).

Selection strategies are configurable per policy and per tenant tier. Enterprise tenants can pin strategy per capability.

---

## 9. Recovery Strategy

Recovery restores traffic to a provider previously marked degraded or unhealthy, without re-introducing risk.

- **Automatic recovery:** Recovery Manager watches health score; when it crosses the recovery threshold with hysteresis, provider becomes eligible.
- **Circuit breaker recovery:** breaker transitions Open → Half-Open → Closed per `00ab`; PFL treats Half-Open as capped weight (e.g., 5%).
- **Health verification:** synthetic probes must pass `N` consecutive cycles across all critical capabilities.
- **Gradual traffic restoration:** weight ramps `1% → 5% → 25% → 50% → 100%` on success; any regression drops one stage immediately.
- **Canary recovery:** initial 1% is scoped to low-risk tenants/workloads (internal, dev, opt-in).
- **Provider reintegration:** on major incidents, requires a manual "reintegrate" action logged with actor + reason.
- **Recovery validation:** post-recovery, a 24h stability window is enforced before priority is restored to pre-incident level.

---

## 10. Request Lifecycle

```text
1. Request received (from PEE)                → context enriched (tenant, region, policy)
2. Policy resolved                            → residency, provider allow/deny lists applied
3. Provider selection                         → ranked candidate list produced
4. Health validation                          → unhealthy/circuit-open candidates removed
5. Load balancer picks primary                → decision logged
6. Execution via PAL                          → normalized ProviderCall dispatched
7. Failure detection                          → classified per 00ab taxonomy
8. Retry (same provider)                      → delegated to Retry Engine
9. Provider failover (cross-provider)         → next candidate chosen, streaming handoff if applicable
10. Response validation                       → schema/JSON/tool-call integrity checks
11. Logging + analytics                       → routing decision, outcome, latency, cost
12. Completion                                → normalized response returned to PEE; usage recorded for billing
```

Every step is idempotent and observable. The PEE receives one final decision; internal attempts remain in the audit trail.

---

## 11. REST API Architecture

Admin and observability APIs (all under `/admin/ai/*`, authenticated via Supabase Auth + RBAC).

- `GET /providers` - list registered providers with status, capabilities, regions.
- `GET /providers/:id` - full provider record with current health.
- `GET /providers/:id/health` - health score, band, trend, last probe results.
- `PATCH /providers/:id` - update status, priority, config (audited, version-bumped).
- `GET /registry/versions` - registry change history.
- `GET /routing/policies` - list routing policies.
- `PUT /routing/policies/:id` - upsert policy (RBAC-gated).
- `GET /failover/events` - paginated failover events with filters (provider, tenant, window).
- `GET /health/reports` - aggregate health per region/capability/window.
- `GET /load/distribution` - traffic share per provider over selectable window.
- `GET /providers/:id/config` / `PUT ...` - runtime configuration.
- `POST /providers/:id/actions/reintegrate` - manual recovery trigger.

Rate-limited, RBAC-scoped, and fully audited. Read endpoints are cacheable; write endpoints emit Event Bus notifications.

---

## 12. Database Design

All tables live in `public`, follow the project's mandatory `GRANT` + RLS pattern, and are event-sourced where volume is high.

- **`ai_providers`** - registry: `id, provider_key, display_name, vendor, status, priority, capabilities jsonb, regions jsonb, config_version, created_at, updated_at`.
- **`ai_provider_versions`** - immutable config history: `id, provider_id, version, config jsonb, changed_by, changed_at, reason`.
- **`ai_provider_health`** - current health per `(provider, region, capability)`: `provider_id, region, capability, score, band, updated_at, window_stats jsonb`.
- **`ai_provider_health_checks`** - probe results (partitioned by day, 30d retention): `id, provider_id, region, kind, ok, latency_ms, error_class, created_at`.
- **`ai_routing_policies`** - policy definitions: `id, name, scope (global|tenant|api_key), weights jsonb, residency, allowlist, denylist, version, active, updated_at`.
- **`ai_failover_events`** - one row per failover (partitioned by day, 90d hot / archived cold): `id, request_id, tenant_id, from_provider, to_provider, reason, failure_class, attempt_no, latency_ms, created_at`.
- **`ai_recovery_events`** - recovery lifecycle: `id, provider_id, stage, prev_band, new_band, actor, created_at, notes`.
- **`ai_load_metrics`** - rolled-up per-minute traffic: `provider_id, region, capability, minute_bucket, requests, successes, failures, tokens_in, tokens_out, cost`.
- **`ai_provider_usage`** - authoritative billing/usage source: `id, tenant_id, provider_id, model_id, tokens_in, tokens_out, cost_micros, request_id, created_at`.
- **`ai_provider_audit_logs`** - admin/config actions: `id, actor_id, action, target, diff jsonb, created_at`.

RLS: tenant-scoped tables restrict rows to workspace members; admin/observability tables restrict to roles with `ai.admin` or `ai.observer` permissions.

---

## 13. Folder Structure

```text
src/ai/
├── providers/           # PAL adapters (openai, gemini, anthropic, openrouter, ...)
├── registry/            # Registry service, cache, hot-reload
├── health/              # Active probes, passive signal ingest, scoring
├── failover/            # Failover Engine, decision logs, handoff coordination
├── routing/             # Selection Engine, policy resolution, residency
├── load-balancer/       # Strategies (round-robin, weighted, adaptive, geo, cost)
├── recovery/            # Recovery Manager, canary, gradual ramp
├── policies/            # Policy definitions, validators, tenant overrides
├── services/            # Orchestration entry points (used by PEE)
├── controllers/         # Admin/observability HTTP handlers
├── validators/          # Input schemas (zod) for admin APIs and policies
├── middleware/          # AuthN/Z, RBAC, rate limits, tenant context
├── events/              # Event Bus publishers/subscribers, event contracts
├── config/              # Static defaults, environment bindings
├── tests/               # Unit, integration, chaos, load
└── shared/              # Types, errors, taxonomy, utilities
```

Each directory owns one concern (Clean Architecture / DDD). `providers/` is the only place vendor SDKs are imported; every other module speaks in normalized contracts.

---

## 14. Security

- **Provider authentication:** API keys in Supabase secrets; loaded on demand and cached in memory only, never logged.
- **Secret management:** rotation-aware; Registry stores only secret references and rotation timestamps.
- **RBAC:** roles `ai.admin` (write), `ai.operator` (recovery actions), `ai.observer` (read). Enforced via `has_role`/`has_permission` per project's role system.
- **Encryption:** TLS 1.2+ to all providers; at rest via managed encryption; sensitive audit fields encrypted where applicable.
- **Secure routing:** residency policies are hard constraints; violations fail closed.
- **Health validation:** probes use least-privilege credentials distinct from tenant-serving keys where providers allow it.
- **Audit logging:** every admin write, policy change, and manual recovery action is audited (`ai_provider_audit_logs`).
- **OWASP:** input validation on all admin APIs, output encoding, SSRF protections (only registry-approved endpoints callable), strict CORS, security headers, dependency scanning in CI.
- **Isolation:** PFL never receives raw user prompt content for routing decisions - only metadata (task class, token estimates, capability flags). Prevents prompt leakage via routing telemetry.

---

## 15. Performance

- **Health check optimization:** shared HTTP clients per provider; batched probes per region; jittered schedules to avoid thundering herds.
- **Load balancing optimization:** O(log n) candidate selection via precomputed ranked slices refreshed on health change.
- **Connection pooling:** per-provider keep-alive pools; per-region isolated pools to prevent head-of-line blocking.
- **Provider caching:** Registry cached in-memory with 30-60s TTL and pub/sub invalidation; health snapshot cached with 1-5s TTL.
- **Parallel health checks:** probes across providers and regions run concurrently with strict per-target concurrency caps.
- **Adaptive routing:** online updates to weights (EWMA) without global recomputation.
- **Memory optimization:** bounded ring buffers for latency/error series; older data rolled up and evicted.

Data-plane p50 overhead target: **≤ 5 ms**; p99 **≤ 20 ms** excluding provider call time.

---

## 16. Monitoring

Dashboards and alerts per `(provider, region, capability)`:

- Availability, success rate, error rate (by class), health score band.
- Latency p50/p95/p99, streaming stall ratio, time-to-first-token.
- Failover event rate, MTTD, MTTR.
- Traffic distribution and share drift.
- Recovery stage transitions.
- Quota headroom and rate-limit incidents.
- Budget consumption vs forecast.

Alerts: SLO burn-rate (multi-window multi-burn), sustained health band drop, auth failures, sudden traffic concentration on a single provider (anti-fragility check).

---

## 17. Logging & Auditing

- **Provider logs:** every call with request id, provider, model, region, outcome, latency, tokens, cost. No prompt content.
- **Health logs:** probe results, score changes, band transitions.
- **Routing logs:** selected candidate list, chosen candidate, weights and inputs, policy id + version.
- **Failover logs:** transitions between providers with reason and failure class.
- **Recovery logs:** stage transitions, actor, verification results.
- **Security logs:** auth failures, RBAC denials, admin actions.
- **Usage logs:** authoritative billing records (`ai_provider_usage`).
- **Audit logs:** all admin/config/policy changes with diff.

All logs are structured JSON with correlation ids (`request_id`, `tenant_id`, `execution_id`), redacted for PII, and retained per policy (hot 30d, warm 90d, cold up to 1-2y depending on class).

---

## 18. Cost Optimization

- **Provider cost comparison:** normalized per-1K-token cost per model per region maintained in Registry.
- **Dynamic cost routing:** among candidates meeting latency and quality bars, pick lowest expected cost accounting for historical retry/failover overhead.
- **Budget policies:** per tenant / workspace / API key; hard caps and soft warnings; policy engine denies calls exceeding cap.
- **Cost forecasting:** rolling 7/30-day projection per tenant; alerts on trajectory breach.
- **Usage optimization:** encourage cheaper equivalent models when quality delta is negligible (tracked via evals).
- **Traffic allocation:** enterprise-negotiated volume commitments respected by weighted routing until commitment fulfilled.
- **Enterprise budgets:** contractual budgets modeled as first-class policies with attribution and chargeback exports.
- **Cost analytics:** dashboards per tenant, model, capability, region; anomaly detection on daily deltas.

---

## 19. Testing Strategy

- **Unit tests:** selection ranking, policy resolution, scoring math, breaker transitions, residency enforcement.
- **Integration tests:** end-to-end request through PEE → PFL → PAL against provider sandboxes and recorded fixtures.
- **Health check tests:** probe contracts and scoring under synthetic signal sequences.
- **Failover tests:** every failure class from `00ab` exercised end-to-end; verify caller sees a normalized outcome.
- **Chaos engineering:** scheduled fault injection - provider blackholes, latency injection, 5xx storms, auth revocation, region isolation, quota starvation.
- **Load tests:** sustained and burst loads at 10x expected peak; verify data-plane overhead SLOs hold.
- **Performance tests:** micro-benchmarks for hot paths (selection, weighting).
- **Security tests:** RBAC matrix, SSRF, secret leakage, prompt content isolation from routing telemetry.
- **Regression tests:** golden decisions captured for representative policies; changes require explicit approval.

All tests run in CI; chaos and load run on schedule against staging.

---

## 20. Scalability

- **Millions of requests / day:** stateless data plane behind horizontal workers; per-provider bulkheads.
- **Enterprise customers:** per-tenant policies, quotas, budgets, and dedicated routing lanes.
- **Thousands of concurrent requests:** connection pools sized per provider and region; concurrency caps per bulkhead.
- **Multiple AI providers:** adapters are additive; Registry + Model Registry drive behavior via data.
- **Global regions:** region-aware routing and residency; multi-region Postgres replicas for read-heavy observability queries.
- **Workflow automation & marketplace:** PFL exposes same contract to workflow runners and marketplace apps; identical guarantees.
- **Multi-tenancy:** RLS everywhere; noisy-neighbor isolation via per-tenant rate limits and bulkheads.
- **Microservices migration:** current in-repo modular boundaries map 1:1 to future services (Registry, Health, Selection, Failover, Recovery) with the same event contracts.

---

## 21. Common Anti-Patterns

- **Single provider dependency.** *Avoid:* enforce N+1 capability coverage in Registry admission checks; alert if any capability has < 2 healthy providers.
- **No health monitoring.** *Avoid:* health signals mandatory; requests to providers with no recent health data are gated behind synthetic probe.
- **Hardcoded routing.** *Avoid:* routing is data-driven via policies; code changes are not required to shift traffic.
- **No failover.** *Avoid:* PFL is on the critical path; direct PAL calls are prohibited by architecture and enforced via lint/module boundaries.
- **Weak recovery.** *Avoid:* mandatory canary + gradual ramp; no instant 0→100% restoration.
- **Ignoring latency.** *Avoid:* latency is a first-class ranking input; SLOs enforced per capability.
- **No cost optimization.** *Avoid:* cost is a ranking input and budgets are enforced by policy engine.
- **Poor observability.** *Avoid:* every decision is logged with inputs; dashboards and SLO alerts are shipped with the layer, not later.

---

## 22. Enterprise Best Practices

- **High availability:** N+1 per capability, multi-region, active-active where possible, hysteresis on all state transitions.
- **Architecture:** strict separation of control plane and data plane; PFL depends only on Registry, Health, Policy, and PAL contracts.
- **Security:** least privilege, secret rotation, RBAC, PII isolation from routing telemetry, SSRF-safe egress.
- **Performance:** ≤ 5 ms p50 data-plane overhead; connection reuse; bounded memory.
- **Scalability:** stateless workers, event-sourced audit, partitioned high-volume tables.
- **Maintainability:** provider adapters are the only vendor-specific code; everything else is provider-agnostic.
- **Developer experience:** callers request `capability + policy`, never a provider name; local dev uses recorded fixtures.
- **Operational excellence:** runbooks per failure class, on-call playbooks, chaos drills quarterly, post-incident reviews feed policy updates.

---

## 23. Implementation Roadmap

**Phase 1 - Foundation (weeks 1-2).** Objectives: Registry, PAL contract lock-in, basic policy resolver. Deliverables: `ai_providers`, `ai_provider_versions`, admin read APIs, static priority routing. Dependencies: PEE, PAL. Priority: P0. Complexity: M. Validation: routing decisions visible in logs; policy versioning works.

**Phase 2 - Health Monitoring (weeks 3-4).** Objectives: active probes + passive signals + scoring. Deliverables: `ai_provider_health*` tables, scoring service, dashboards. Priority: P0. Complexity: M. Validation: score reacts within 10s of injected faults; hysteresis prevents flapping.

**Phase 3 - Selection & Load Balancing (weeks 5-6).** Objectives: ranking, weighted/adaptive strategies, residency. Deliverables: Selection Engine, Load Balancer, policy API. Priority: P0. Complexity: M. Validation: golden-decision tests pass; residency never violated.

**Phase 4 - Failover Engine (weeks 7-8).** Objectives: cross-provider failover integrated with Retry Engine (`00ab`) and Streaming Engine (`00z`). Deliverables: Failover Engine, `ai_failover_events`, handoff protocol. Priority: P0. Complexity: L. Validation: every failure class from `00ab` recovers correctly under chaos tests.

**Phase 5 - Recovery Manager (weeks 9-10).** Objectives: canary + gradual ramp + verification. Deliverables: Recovery Manager, `ai_recovery_events`, admin actions. Priority: P0. Complexity: M. Validation: post-outage restoration passes 24h stability window.

**Phase 6 - Cost Optimization (weeks 11-12).** Objectives: cost-aware routing, budgets, forecasting. Deliverables: cost inputs in ranker, budget policy enforcement, cost dashboards. Priority: P1. Complexity: M. Validation: budgets enforced; savings measurable vs baseline.

**Phase 7 - Observability & Auditing (weeks 13-14).** Objectives: full SLO suite, audit completeness. Deliverables: dashboards, burn-rate alerts, audit exports. Priority: P0. Complexity: M. Validation: SLO alerts trigger correctly in game days.

**Phase 8 - Chaos & Hardening (weeks 15-16).** Objectives: scheduled chaos, load tests at 10x peak. Deliverables: chaos harness, load rigs, remediation of findings. Priority: P0. Complexity: L. Validation: SLOs hold under injected faults.

**Phase 9 - Multi-Region & Residency (weeks 17-18).** Objectives: full regional routing, EU/US enforcement. Deliverables: per-region endpoints, residency policies, regional dashboards. Priority: P1. Complexity: L. Validation: cross-region failover works; residency violations impossible.

**Phase 10 - Autonomous & Future (weeks 19-20+).** Objectives: predictive health, self-healing hooks, agent-friendly routing. Deliverables: ML-assisted anomaly detection, auto-remediation runbooks, agent policy templates. Priority: P2. Complexity: L. Validation: predictive alerts precede reactive ones by ≥ 60s on historical incidents.

---

## 24. Future Readiness

- **AI agents & multi-agent systems:** PFL exposes agent-friendly policies (per-role model preferences, per-step budgets); tool-call reliability tracked as a first-class capability.
- **Intelligent routing:** learned rankers augment (never replace) the deterministic scorer; decisions remain explainable.
- **Predictive health monitoring:** anomaly detection on latency/error time series flags degradation before hard failures.
- **Self-healing infrastructure:** Recovery Manager auto-executes vetted runbooks (rotate key, drain region, reset breaker) with human-in-the-loop for high-impact actions.
- **Multi-region active-active:** globally distributed control plane with regional autonomy and eventual consistency for Registry updates.
- **Enterprise governance:** signed policies, change approvals, SoC2/ISO evidence exports, per-tenant contractual SLAs enforceable at the router.
- **Multi-tenancy:** dedicated routing lanes, per-tenant provider allowlists, chargeback-grade usage attribution.
- **Future AI providers:** adding a provider = new adapter + Registry entry + Model Registry mappings; no changes to Selection, Failover, or Recovery.
- **Autonomous traffic management:** closed-loop controller adjusts weights within guardrails to meet SLOs and budgets simultaneously; every action audited and reversible.

---

*End of blueprint. This document is implementation-ready and requires no additional architectural clarification for the Provider Failover Layer.*
