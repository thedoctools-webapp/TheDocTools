# 00ab. AI Reliability Layer | Architecture Blueprint

Owner: Principal AI Solutions Architecture / SRE
Audience: Senior backend, platform, SRE, and AI engineers
Horizon: 2026 → 2030
Stack of record: React 18 + Vite + TypeScript (Lovable) | Supabase (Postgres 15, Edge Functions on Deno) | PAL | Streaming Response Engine (SRE) | Prompt Execution Engine (PEE)
Related modules: `00v-ai-provider-abstraction.md`, `00w-openai-integration.md`, `00x-gemini-integration.md`, `00y-openrouter-integration.md`, `00z-streaming-response.md`, `00aa-prompt-execution-engine.md`, `17-observability.md`

---

## 1. Reliability Layer Overview

### 1.1 Purpose
The Reliability Layer (RL) is the cross-cutting subsystem that protects the AI Platform from provider outages, network faults, latency spikes, quota exhaustion, and internal transient errors. It sits between the Prompt Execution Engine and the Provider Abstraction Layer, wrapping every outbound call with retries, timeouts, circuit breakers, bulkheads, rate limiters, and fallbacks — under a unified policy model.

### 1.2 Business value
- **Uptime as a product feature** | 99.9% availability regardless of any single provider's health.
- **Cost containment** | Prevents retry storms and runaway budgets from cascading provider failures.
- **Trust** | Predictable UX under load and during incidents.
- **Compliance** | Auditable enforcement of quotas, budgets, and residency during degraded states.

### 1.3 Technical value
- **Provider independence** | One policy vocabulary; provider-specific error mapping stays inside PAL adapters.
- **Self-healing** | Circuit breakers, half-open probes, and adaptive backoff recover without human action.
- **Observability by construction** | Every retry, timeout, breaker transition, and rate-limit denial emits the same event shape.
- **Composability** | Policies are data, not code — tunable per tenant, provider, model, and surface without redeploy.

### 1.4 Failure recovery strategy
Classify → contain → retry (bounded, jittered) → fall back (model → region → provider → cached → queue → fail-fast) → record → learn (policy tuning from metrics).

### 1.5 Enterprise resilience goals
- No single provider outage causes user-visible downtime for surfaces with a viable fallback.
- No transient error class exceeds published SLO burn budgets more than 1× per quarter.
- Every reliability action is deterministic, auditable, and reversible in policy.
- Zero unmetered path around rate limits or budgets. Ever.

---

## 2. Overall Architecture

```
                       ┌───────────────────────────────┐
                       │  Prompt Execution Engine      │
                       └───────────────┬───────────────┘
                                       │ AiRequest
                                       ▼
                       ┌───────────────────────────────┐
                       │  Reliability Layer (RL)       │
                       │                               │
                       │  RateLimiter → Bulkhead →     │
                       │  Timeout → CircuitBreaker →   │
                       │  Retry → Fallback → Emit      │
                       └───────────────┬───────────────┘
                                       │ AiRequest (attempted)
                                       ▼
                       ┌───────────────────────────────┐
                       │  Provider Abstraction Layer   │
                       │  (adapters + registry)        │
                       └───────────────┬───────────────┘
                                       │
                                       ▼
                       ┌───────────────────────────────┐
                       │  Streaming Response Engine    │
                       └───────────────────────────────┘

         ┌───────────────────┬────────────┼────────────┬──────────────┐
         ▼                   ▼            ▼            ▼              ▼
      Postgres            Cache        Queue       Analytics     Monitoring
     (retries,          (Redis:      (workers:    (rollups)      (metrics,
      breakers,          buckets,     retries,                    logs,
      failures,          breaker      DLQ)                         alerts)
      metrics)           state)
```

Integration points:

| Surface | Role in RL |
| --- | --- |
| **Prompt Execution Engine (PEE)** | Sole caller into RL; passes `AiRequest` + policy hints. |
| **AI Provider Layer (PAL)** | Wrapped by RL; adapters expose stable error taxonomy. |
| **Provider Registry** | Source of per-provider limits, health, regions; RL reads snapshot, writes health signals back. |
| **Streaming Engine (SRE)** | Cooperates on cancellation, resume, and idle timeouts; RL owns wall/idle/timeout budgets. |
| **Queue System** | Async retries, backoff waits, dead-letter queue (DLQ) for exhausted retries. |
| **REST APIs** | Admin endpoints for status, config, manual overrides. |
| **Authentication / RBAC** | All admin endpoints gated; per-tenant rate limits keyed by workspace. |
| **Database (Postgres)** | Persists retries, breakers, failures, health checks, metrics. |
| **Caching (Redis, future)** | Distributed rate-limit counters and breaker state across instances. |
| **Analytics / Billing / Monitoring / Logging** | Consume RL events for dashboards, cost attribution of retries, alerts, audits. |

---

## 3. Failure Classification

Every error surfaced by PAL or infrastructure is mapped to a canonical class. Each class has a fixed default policy that per-tenant / per-provider overrides can adjust.

| Class | Examples | Retryable? | Default handling |
| --- | --- | --- | --- |
| **Transient** | 5xx (except 501), stream disconnect, sporadic parse failure | Yes | Exponential backoff + jitter, bounded attempts, then fallback. |
| **Permanent** | 400 (input), 404 (unknown model), 501 | No | Fail fast; surface to user; no fallback unless caller opted in. |
| **Authentication** | 401 (invalid key), 403 (revoked) | No | Circuit-break the key; alert on-call; do NOT retry with same key. |
| **Timeout** | Wall/idle/read/connect | Conditionally | Retry once if idempotent and budget allows; else fallback. |
| **Network** | ECONNRESET, ETIMEDOUT, TLS handshake | Yes | Backoff + jitter; short caps. |
| **DNS** | ENOTFOUND, EAI_AGAIN | Yes (short) | Small immediate retry, then breaker on host. |
| **Provider error** | 5xx from provider, degraded region | Yes | Backoff + fallback provider/region. |
| **Quota exhaustion** | 402, provider budget block | No | No retry; try fallback provider; surface budget error to user. |
| **Rate limit** | 429 + `Retry-After` | Yes | Honor `Retry-After` if present; else exponential backoff; consider fallback. |
| **Validation** | Schema violation, safety block | No | Fail fast; log; do not retry (deterministic). |
| **Internal server** | Our own bug, unhandled exception | No | Fail fast; alert; refund credits. |

Every classification decision is stored in `failure_logs.class` and used to drive metrics and policy tuning.

---

## 4. Retry Engine

Responsibilities: decide *whether* to retry, *when*, *how many times*, and *with what changes* (same provider, alternate region, alternate model).

| Feature | Design |
| --- | --- |
| **Automatic retry** | Executed inline for sync/stream, or via queue for async. |
| **Manual retry** | `POST /reliability/retries/:id/replay` (admin) or `POST /executions/:id/retry` (user, within TTL). |
| **Configurable policies** | Per (surface, provider, model, error class); stored in `retry_policies`; hot-reloadable. |
| **Retry eligibility** | Guarded by (a) error class, (b) idempotency key, (c) budget, (d) breaker state, (e) time-remaining vs deadline. |
| **Retry limits** | `max_attempts` (default 3), `max_total_ms` (default 30_000), `max_cost_cents` (per execution). |
| **Retry windows** | Absolute deadline from original request time; retries beyond deadline are rejected. |
| **Retry scheduling** | Sync path: inline `sleep(jitter(backoff))`. Async path: enqueue with `visible_at = now + backoff`. |
| **Retry metadata** | Attach `attempt`, `previous_error`, `backoff_ms`, `strategy`, `provider_hint` to every retry event. |
| **Retry history** | Row per attempt in `retry_records`; joined to parent `executions.id`. |
| **Retry analytics** | Rollups: retries per 100 requests, success-on-retry rate, cost of retries, top failure classes. |

---

## 5. Retry Strategies

| Strategy | Formula | When to use | Avoid when |
| --- | --- | --- | --- |
| **Immediate** | `delay = 0` | Almost never; only for known one-shot corrections (e.g., token refresh). | High-throughput services (retry storms). |
| **Fixed delay** | `delay = D` | Predictable, low-QPS control planes. | Bursty traffic (thundering herd). |
| **Linear backoff** | `delay = D * attempt` | Small attempt caps, human-facing UIs. | High attempt counts (too slow). |
| **Exponential** | `delay = base * 2^attempt` | Baseline for provider errors. | Without jitter — causes synchronized retries. |
| **Exponential + jitter (default)** | `delay = random(0, base * 2^attempt)` (full jitter) | **Default** for transient, network, 5xx, most 429 without `Retry-After`. | When provider gives explicit `Retry-After`. |
| **Adaptive** | Backoff scaled by rolling error rate (AIMD-style) | High-QPS surfaces where load management matters. | Low volume (insufficient signal). |
| **Provider-specific** | Honor provider `Retry-After` / `x-ratelimit-reset` headers | Any provider that publishes them. | Never override provider hints upward. |
| **Task-based** | Interactive: fewer/shorter retries; batch: more/longer | Distinct SLOs per surface. | Uniform SLO surfaces. |

Defaults: base = 250 ms, cap = 8 s per attempt, max attempts = 3, full jitter. Overridable per policy.

---

## 6. Timeout Management

Timeouts are enforced at multiple layers with a strict ordering: `connect < read < idle < wall`.

| Timeout | Default | Enforcement |
| --- | --- | --- |
| **Connect** | 5 s | Transport-level (undici agent). |
| **Read** | 30 s | Per HTTP read; adapters. |
| **Execution (wall)** | 120 s (interactive), 15 min (batch) | RL guard around adapter call. |
| **Streaming** | 300 s wall | SRE enforces; RL sets the deadline. |
| **Idle (no delta)** | 60 s | SRE; triggers `TimedOut`. |
| **Provider hint** | Provider-declared `deadline_ms` respected if lower. | RL clamps. |
| **Request deadline** | Absolute `deadline_ts` from PEE; propagated on every retry. | RL rejects attempts past deadline. |
| **Cancellation** | `AbortController` from client / admin / breaker. | Propagated to provider stream. |
| **Graceful shutdown** | 30 s drain; new requests refused with 503 + `Retry-After`. | Deployment hook. |

Rule: every outbound HTTP has an explicit timeout. **No default-infinite** call exists in the codebase — enforced by lint rule and integration test.

---

## 7. Circuit Breaker Pattern

Per-key breakers keyed by `(provider, model, region)` and, for auth issues, `(provider, api_key_id)`.

States:

```
                 failures ≥ failure_threshold within window
        ┌────────────────────────────────────────────────┐
        │                                                ▼
   ┌─────────┐   probe succeeds ×N   ┌───────────┐   probe fails   ┌───────┐
   │ CLOSED  │◄───────────────────── │ HALF-OPEN │────────────────►│ OPEN  │
   └────┬────┘                       └─────▲─────┘                 └───┬───┘
        │                                   │                          │
        │      recovery_window elapsed      │                          │
        └───────────────────────────────────┼──────────────────────────┘
                                            └── after cool-down
```

Parameters (defaults, tunable):
- `failure_threshold` = 20 failures in 60 s **OR** 50% error rate at ≥ 20 requests.
- `success_threshold` (half-open) = 3 consecutive successes.
- `recovery_window` = start 30 s, double up to 5 min on repeated flips.
- `probe_concurrency` (half-open) = 1 or small N; other traffic waits or falls back.
- **Health checks** | Lightweight `models.list` or a token-cheap prompt every 15 s in OPEN state.
- **Automatic recovery** | Return to CLOSED after `success_threshold` in HALF-OPEN.

Transitions are logged to `circuit_breakers` and emitted as `reliability.breaker.transition` events with `from_state`, `to_state`, `reason`, and rolling stats.

---

## 8. Rate Limiting

Layered limiters; a request must pass all applicable buckets.

| Scope | Purpose | Algorithm |
| --- | --- | --- |
| **Global** | Absolute platform cap (safety net). | Token bucket. |
| **Per provider** | Respect provider TPM/RPM caps advertised in registry. | Sliding window + token bucket. |
| **Per user** | Fair use per surface. | Token bucket (burst-friendly). |
| **Per team (workspace)** | Plan-tier limits. | Token bucket + monthly quota. |
| **Per API key (public API)** | Third-party consumers. | Token bucket + burst. |
| **Burst** | Short-window surge protection. | Token bucket with small capacity. |
| **Sliding window** | Precise per-minute enforcement (billing, provider RPM). | Redis sorted sets or DB `check_rate_limit`. |
| **Token bucket** | Default; smooth burst absorption. | In-memory + Redis for multi-instance. |
| **Leaky bucket** | Egress smoothing to a slow provider. | Fixed-rate drain queue. |
| **Quota enforcement** | Monthly/daily plan quotas. | Counter tables + budget stops. |

Denial behavior: return `429` with `Retry-After` and machine-readable `retry_class` (`user | workspace | provider | global`); RL emits a `rate_limit_hit` event with the bucket identity.

Baseline note: today's implementation uses the DB-backed `check_rate_limit` function. Redis-backed distributed limiters are Phase 3 in §23.

---

## 9. Bulkhead Isolation

Bulkheads prevent one failing dependency from starving the rest.

| Bulkhead | Isolation boundary |
| --- | --- |
| **Provider isolation** | Separate connection pools, concurrency semaphores, and worker lanes per provider. A failing OpenAI region cannot exhaust Gemini capacity. |
| **Worker isolation** | Distinct worker groups per surface (interactive, background, batch, agents). One runaway agent cannot block chat. |
| **Queue isolation** | Separate queues per priority + per provider; DLQ per queue. |
| **Execution isolation** | Per-execution `AbortController`, per-execution memory caps, per-agent step caps. |
| **Resource isolation** | CPU/memory quotas per worker pod (Kubernetes future); Edge Function timeouts today. |
| **Regional isolation** | Per-region provider endpoints; region-scoped breakers; workspace residency respected. |

Rule: no shared unbounded resource pool crosses bulkhead boundaries.

---

## 10. Fallback Strategy

Fallback is deterministic and policy-driven. Order (default; per-surface override):

```
1. Retry same (provider, model, region)         ← for transient / 5xx
2. Switch region (same provider, same model)    ← for regional degradation
3. Switch model (same provider, next-best)      ← for model-specific 5xx / 404
4. Switch provider (registry-declared fallback) ← for provider outage / auth failure
5. Serve cached response (only if opted in and safe) ← for read-only, deterministic
6. Queue for later (async only)                 ← for non-interactive workloads
7. Graceful degradation (partial output, informative message)
8. Fail fast (surface canonical error)
```

Decision inputs:
- Error class (§3)
- Breaker state per candidate
- Remaining deadline
- Remaining budget (cost + retries + attempts)
- Workspace policy (residency, allowed providers, allowed models)
- Idempotency (do we know the operation is safe to repeat with different backend?)

Cached response eligibility: only for embed/classify/structured extraction with `deterministic=true` flag AND `cache_ttl > 0`; never for chat/writer default.

---

## 11. Reliability State Machine

```
   Pending ─► Executing ┬─► Succeeded
                        ├─► Retrying ─┬─► Waiting ─► Executing …
                        │             └─► CircuitOpen ─► Fallback ─► Executing
                        ├─► TimedOut ─► Retrying | Fallback | Failed
                        ├─► Cancelled
                        ├─► Fallback  ─► Executing (alternate)
                        └─► Failed    ─► Recovered (post-hoc, manual)
```

Transitions:
- `Pending → Executing` | First attempt dispatched.
- `Executing → Succeeded` | Terminal success; breaker records success sample.
- `Executing → Retrying` | Retryable error within budget; class recorded.
- `Retrying → Waiting` | Backoff sleep or queued visibility timeout.
- `Waiting → Executing` | Next attempt.
- `Executing → CircuitOpen` | Breaker for chosen key trips; RL routes to fallback.
- `CircuitOpen → Fallback → Executing` | Alternate provider/model/region.
- `Executing → TimedOut` | Wall/idle timeout; classified as retryable if idempotent.
- `Executing → Cancelled` | Client/admin cancel; propagated to provider.
- `Executing/Fallback → Failed` | Non-retryable, budget-exhausted, or all fallbacks exhausted.
- `Failed → Recovered` | Manual replay by admin/user within TTL; new execution linked by `parent_execution_id`.

Every transition is a row in `retry_records` / `failure_logs` with `attempt`, `class`, `strategy`, `elapsed_ms`, `next_action`.

---

## 12. REST API Architecture

All admin/status endpoints authenticated + RBAC-scoped (`ops.read`, `ops.write`).

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/v1/reliability/retries/:execution_id` | GET | Retry timeline for an execution. |
| `/v1/reliability/retries/:id/replay` | POST | Manually replay a failed execution (admin). |
| `/v1/reliability/retries/history` | GET | Recent retries (paginated, filterable). |
| `/v1/reliability/circuits` | GET | All breakers with state and rolling stats. |
| `/v1/reliability/circuits/:key/reset` | POST | Force CLOSED (admin, audited). |
| `/v1/reliability/health` | GET | Aggregate provider + region + queue health. |
| `/v1/reliability/rate-limits/status` | GET | Current bucket usage per (user, workspace, provider). |
| `/v1/reliability/failures` | GET | Failure log slice (filterable by class, provider, tenant). |
| `/v1/reliability/metrics` | GET | Recovery KPIs (retry rate, success-on-retry, MTTR). |
| `/v1/reliability/config` | GET/PATCH | Read/update policies (superadmin, audited). |

Errors follow the canonical envelope; every mutation requires `Idempotency-Key`.

---

## 13. Database Design

All tables in `public` with explicit `GRANT` + `ENABLE RLS` + policies. High-volume tables partitioned monthly.

| Table | Purpose | Key columns |
| --- | --- | --- |
| `retry_records` (partitioned monthly) | Per-attempt row per execution. | `id bigint pk`, `execution_id`, `attempt`, `provider`, `model`, `region`, `strategy`, `error_class`, `error_code`, `http_status`, `backoff_ms`, `started_at`, `finished_at`, `outcome`, `next_action`. |
| `retry_policies` | Policy definitions. | `id`, `scope jsonb (surface, provider, model, error_class, tenant?)`, `max_attempts`, `max_total_ms`, `max_cost_cents`, `strategy`, `params jsonb`, `active`, `version`. |
| `failure_logs` (partitioned monthly) | All classified failures. | `id`, `execution_id?`, `provider`, `model`, `region`, `class`, `code`, `http_status`, `message`, `retryable`, `attempt`, `trace_id`, `created_at`. |
| `timeout_events` | Timeouts specifically (fast triage). | `id`, `execution_id`, `kind (connect|read|idle|wall|provider)`, `budget_ms`, `elapsed_ms`, `created_at`. |
| `circuit_breakers` | Current breaker state + stats. | `key text pk (provider:model:region)`, `state`, `failures_window`, `successes_window`, `opened_at?`, `next_probe_at?`, `flap_count`, `updated_at`. |
| `circuit_breaker_events` | Transitions. | `id`, `key`, `from_state`, `to_state`, `reason`, `stats jsonb`, `created_at`. |
| `rate_limits` (buckets state) | Distributed limiter state (mirrored in Redis when present). | `bucket_key pk`, `count`, `window_start`, `updated_at`. |
| `rate_limit_events` | Denials + burst usage samples. | `id`, `bucket_key`, `scope`, `user_id?`, `workspace_id?`, `provider?`, `denied bool`, `created_at`. |
| `recovery_events` | Fallback and recovery decisions. | `id`, `execution_id`, `from jsonb`, `to jsonb`, `reason`, `success`, `created_at`. |
| `health_checks` | Per-target probes. | `id`, `target jsonb (provider, model, region)`, `probe_kind`, `latency_ms`, `outcome`, `created_at`. |
| `reliability_metrics_daily` | Rollups. | `day`, `provider`, `model`, `region`, `requests`, `retries`, `timeouts`, `breaker_opens`, `denials`, `success_rate`, `mttr_ms`, `p95_latency_ms`. |
| `reliability_audit_logs` | Admin actions (config change, breaker reset, replay). | `id`, `actor_id`, `action`, `target`, `diff jsonb`, `created_at`. |

Indexes: `retry_records(execution_id, attempt)`, `failure_logs(class, created_at desc)`, `circuit_breakers(state) WHERE state <> 'closed'`, `rate_limit_events(scope, created_at desc)`.

Retention: `retry_records`, `failure_logs`, `rate_limit_events` 30–90 days hot; rollups indefinite; audit logs 400 days.

---

## 14. Folder Structure

```
ai/
└── reliability/
    ├── retry/
    │   ├── engine.ts                 # decideRetry(context) → decision
    │   ├── scheduler.ts              # inline sleep OR enqueue with visible_at
    │   ├── strategies/               # immediate, fixed, linear, exponential, jitter, adaptive, providerHeader
    │   ├── budget.ts                 # attempts + total_ms + cost cap tracking
    │   └── history.ts                # write retry_records
    ├── timeouts/
    │   ├── deadlines.ts              # request deadline propagation
    │   ├── guards.ts                 # wrap adapter calls with connect/read/wall
    │   ├── idle.ts                   # SRE-coupled idle timeout helpers
    │   └── cancellation.ts           # AbortController plumbing
    ├── circuit-breaker/
    │   ├── stateMachine.ts           # closed/open/half-open
    │   ├── keys.ts                   # canonical breaker keys
    │   ├── probe.ts                  # half-open probes + health checks
    │   ├── store/                    # in-memory + Redis-backed adapters
    │   └── events.ts                 # transition emitters
    ├── rate-limiter/
    │   ├── buckets/                  # tokenBucket, leakyBucket, slidingWindow
    │   ├── scopes.ts                 # global/provider/user/workspace/apiKey
    │   ├── store/                    # DB (check_rate_limit) + Redis
    │   └── enforcement.ts            # multi-bucket AND enforcement
    ├── bulkhead/
    │   ├── semaphores.ts             # per-provider / per-surface concurrency caps
    │   ├── pools.ts                  # HTTP connection pools per (provider, region)
    │   └── isolation.ts              # queue + worker lane wiring
    ├── fallback/
    │   ├── planner.ts                # produce ordered fallback plan for a request
    │   ├── selectors/                # sameRegion, altRegion, altModel, altProvider, cache, queue, degrade, failFast
    │   └── cache.ts                  # deterministic response cache (opt-in)
    ├── policies/
    │   ├── loader.ts                 # hot-reload retry_policies + breaker configs
    │   ├── resolver.ts               # merge platform → tenant → surface → provider
    │   └── schemas.ts                # Zod validation for policies
    ├── services/
    │   ├── reliabilityService.ts     # public entry called by PEE
    │   ├── failureClassifier.ts      # map provider error → canonical class
    │   ├── healthService.ts          # probes + degraded-target tracking
    │   ├── recoveryService.ts        # manual replay + post-hoc recovery
    │   └── metricsService.ts         # rollups + KPI queries
    ├── validators/
    │   ├── requestSchemas.ts
    │   ├── policySchemas.ts
    │   └── adminSchemas.ts
    ├── middleware/
    │   ├── auth.ts
    │   ├── rbac.ts
    │   ├── idempotency.ts
    │   ├── tracing.ts
    │   └── errorMapper.ts
    ├── events/
    │   ├── bus.ts                    # reliability.* domain events
    │   ├── handlers/                 # analytics, notifications, webhooks
    │   └── schemas.ts
    ├── controllers/
    │   ├── retries.ts
    │   ├── circuits.ts
    │   ├── rateLimits.ts
    │   ├── failures.ts
    │   ├── health.ts
    │   ├── metrics.ts
    │   └── config.ts
    ├── config/
    │   ├── defaults.ts               # baseline policies
    │   ├── timeouts.ts
    │   ├── limits.ts
    │   └── breakers.ts
    ├── tests/
    │   ├── unit/
    │   ├── integration/
    │   ├── chaos/                    # fault-injection scenarios
    │   ├── failure-injection/        # per-error-class fixtures
    │   ├── load/
    │   ├── performance/
    │   ├── security/
    │   └── regression/
    └── shared/
        ├── types.ts                  # ReliabilityContext, RetryDecision, FailureClass
        ├── errors.ts                 # canonical error taxonomy (shared with PEE/SRE)
        ├── logger.ts
        └── metrics.ts
```

Directory purposes:
- **retry/** | Decision, scheduling, strategies, budget, history.
- **timeouts/** | Deadline propagation, per-layer guards, cancellation.
- **circuit-breaker/** | State machine, keys, probes, distributed store.
- **rate-limiter/** | Buckets, scopes, distributed store, multi-bucket enforcement.
- **bulkhead/** | Isolation primitives (semaphores, pools, lanes).
- **fallback/** | Plan generation and execution across selectors.
- **policies/** | Data-driven policies with hot reload and merging.
- **services/** | Domain services called by controllers and PEE.
- **middleware/** | Cross-cutting concerns for admin endpoints.
- **events/** | Domain event bus and handlers.
- **controllers/** | Thin HTTP entry points.
- **config/** | Static defaults and per-env overrides.
- **tests/** | Every tier, with chaos and failure injection first-class.
- **shared/** | Cross-cutting types, errors, logger, metrics.

---

## 15. Security

- **Retry abuse prevention** | Idempotency keys required for POST; retries share the key so accidental double-actions are absorbed. Manual replay rate-limited per admin.
- **Rate limit enforcement** | Multi-scope enforcement is mandatory; no bypass path. Anonymous callers rate-limited by IP.
- **Authentication** | Every admin endpoint requires Supabase JWT.
- **RBAC** | `ops.read` for status, `ops.write` for resets/config, `superadmin` for policy edits.
- **Secure configuration** | Policies validated by Zod; every change audited in `reliability_audit_logs`.
- **Audit logging** | Every manual override (breaker reset, retry replay, config edit) recorded with actor and diff.
- **OWASP** | Injection guards on admin filters, size caps on config payloads, no server-side echo of provider secrets in failure logs, secret redaction in stacks.

Additional guard: refuse to `retry` any request whose failure class is `authentication` with the same key — mandatory operator intervention (rotate key / reconnect connector) to prevent lockout loops.

---

## 16. Performance

- **Retry optimization** | Full jitter as default; adaptive backoff scales base by rolling error rate to avoid herd retries.
- **Adaptive timeouts** | Base timeouts tuned per (provider, model, region) from p95 baselines with a floor; recomputed hourly.
- **Connection pooling** | HTTP/2 keep-alive pools per (provider, region); sized from historical concurrency.
- **Caching** | Deterministic response cache (opt-in) shortens fallback path 6; policy + breaker snapshots cached in-process with pub/sub invalidation.
- **Parallel recovery** | Fallback probes to N candidates in parallel (hedged requests) allowed for latency-critical surfaces; first success wins, others cancelled.
- **Background processing** | Retry waits use queue visibility timers, not blocked workers.
- **Memory optimization** | Bounded in-memory breaker + limiter caches; eviction by LRU.
- **Queue optimization** | Priority lanes; visibility-timeout based backoff avoids busy waits.

Targets: RL overhead p95 < 5 ms per attempt (excluding provider I/O); breaker decision O(1); rate-limit decision O(1) per bucket.

---

## 17. Monitoring

Metric namespace `reliability.<domain>.<name>`; dimensions include `provider`, `model`, `region`, `surface`, `error_class`, `workspace_tier`.

| Metric | Type | Alert |
| --- | --- | --- |
| `reliability.retry_rate` | ratio | > 10% sustained 15 min. |
| `reliability.failure_rate` | ratio | > 2% for 5 min per provider. |
| `reliability.timeout_rate` | ratio | > 1% for 10 min. |
| `reliability.circuit.state` | gauge | Any breaker OPEN > 5 min. |
| `reliability.circuit.flap_count` | counter | Repeated open/close in short window. |
| `reliability.recovery_time_ms (MTTR)` | histogram | p95 > SLO per surface. |
| `reliability.provider_health` | gauge | Health score < 0.9 for 10 min. |
| `reliability.latency_ms` | histogram | p95 deviation from baseline > 30%. |
| `reliability.availability` | ratio | Below SLO on rolling 30 day. |
| `reliability.error_trend` | derivative | Sudden spike in a single class. |

Dashboards: Provider health map, Retry funnel, Breaker board, Rate-limit denials by tenant, MTTR by surface, Fallback usage.

---

## 18. Logging & Auditing

Structured JSON, PII-scrubbed, carrying `execution_id`, `trace_id`, `provider`, `model`, `region`, `class`, `attempt`.

| Stream | Contents |
| --- | --- |
| **Retry logs** | Each attempt with strategy, backoff, outcome. |
| **Failure logs** | Every classified failure with error code and provider hint. |
| **Timeout logs** | Kind + budget + elapsed. |
| **Circuit logs** | State transitions with reasons and rolling stats. |
| **Rate-limit logs** | Denials + burst usage samples. |
| **Security logs** | Retry-abuse triggers, auth failures on retries, admin actions. |
| **Audit logs** | Config edits, manual breaker resets, manual replays. |
| **Recovery logs** | Fallback decisions and outcomes. |

Retention aligns with `17-observability.md`. Log payloads capped; large stacks stored in `error_reports` and referenced.

---

## 19. Testing Strategy

| Tier | Coverage |
| --- | --- |
| **Unit** | Strategies, classifier, breaker state machine, bucket algorithms, budget accountant. |
| **Integration** | Full RL wrapping mocked PAL; verify retries, backoffs, breakers, fallbacks end-to-end. |
| **Chaos** | Inject provider 5xx bursts, high-latency responses, socket resets, DNS flaps, partial region outages. |
| **Failure injection** | One fixture per error class; assert canonical class + policy applied. |
| **Load** | k6 scenarios ramping to target QPS; assert retry storm never forms; hedged requests bounded. |
| **Performance** | Micro-bench RL overhead; regression gates. |
| **Security** | Retry abuse, rate-limit bypass attempts, policy tampering, admin authZ. |
| **Regression** | Golden failure timelines replayed on every release. |

CI runs unit + integration + failure injection on every PR; nightly chaos + load in a dedicated environment; monthly game-day exercise.

---

## 20. Scalability

- **Millions of requests** | Stateless RL logic in edge/pod; state (breakers, buckets) in Redis for cross-instance agreement.
- **Thousands of concurrent retries** | Backoffs use queue visibility timers, not held connections.
- **Enterprise customers** | Per-tenant policies, dedicated breaker keys, dedicated queue lanes, dedicated provider pools optional.
- **Global regions** | Region-scoped breakers and rate limiters; cross-region fallback plans.
- **Multi-provider AI** | Per-provider isolation is native; adding a provider = registering adapter + policies.
- **Workflow Automation** | Long-running workflows use async retries via queue; deadlines propagate across nodes.
- **Marketplace** | Third-party tools inherit tenant policies; cannot bypass RL.
- **Multi-tenancy** | RLS on every table; per-tenant metrics; per-tenant budgets.
- **Microservices migration** | RL packaged as a library today; extractable as sidecar/service later with unchanged contracts.

---

## 21. Common Anti-Patterns

| Anti-pattern | Failure mode | Avoid by |
| --- | --- | --- |
| **Infinite retries** | Bill blowup, DoS on provider. | Hard `max_attempts` + `max_total_ms` + `max_cost_cents` per execution. |
| **Retry storms** | Synchronized retries knock provider over. | Full jitter, adaptive backoff, breaker gating. |
| **No timeouts** | Threads/connections leak. | Every outbound call has explicit connect/read/wall timeouts; lint-enforced. |
| **Ignoring circuit breakers** | Repeated calls to a dead provider. | Breaker check is mandatory before dispatch; no bypass API. |
| **Weak rate limiting** | Single tenant starves others. | Multi-scope AND enforcement; per-tenant caps; global safety net. |
| **Shared failure domains** | One provider's outage kills all surfaces. | Bulkheads: pools, semaphores, lanes per provider/surface. |
| **No health checks** | Breakers never re-close. | Half-open probes + periodic health checks per target. |
| **Poor monitoring** | Silent burns of error budget. | Golden SLOs, burn-rate alerts, breaker board. |
| **Retry on non-idempotent ops** | Duplicate side effects. | Idempotency keys required on POST; retries reuse the key. |
| **Retry on auth errors** | Account lockouts. | Auth class is non-retryable; breaker + on-call alert. |

---

## 22. Enterprise Best Practices

- **Reliability engineering** | Every dependency wrapped by RL; no direct provider calls; no bypass endpoints.
- **Resilience** | Design for the worst plausible day: multi-provider outage, region loss, key revocation, budget cap hit.
- **Security** | Least privilege on admin endpoints; audited overrides; no secrets in logs.
- **Performance** | Adaptive over static; measure everything; regression-gate hot paths.
- **Scalability** | Distributed state via Redis; horizontal scale by design.
- **Maintainability** | Policies as data; hot reload; versioned; validated.
- **Developer experience** | One-line wrap (`withReliability(...)`); typed decisions; local mocks with recorded failure fixtures.
- **Operational excellence** | Runbooks per breaker key; game-days quarterly; MTTR SLO tracked; post-incident reviews feed policy tuning.

---

## 23. Implementation Roadmap

Each phase: Objectives, Deliverables, Dependencies, Priority, Complexity, Validation.

### Phase 1 | Baseline: Classifier + Timeouts + Retry (jittered)
- **Objectives** | Canonical error classifier, wall/read/connect timeouts, exponential-jitter retry.
- **Deliverables** | `failureClassifier`, `retry/engine`, `timeouts/guards`, `retry_records`, `failure_logs`.
- **Dependencies** | PAL adapters expose stable error taxonomy.
- **Priority** | P0 | **Complexity** | Medium.
- **Validation** | Failure-injection tests per class pass; retry cap enforced; every outbound call has explicit timeout.

### Phase 2 | Circuit Breakers + Health Checks
- **Objectives** | Per-key breakers, half-open probes, transition events.
- **Deliverables** | `circuit-breaker/stateMachine`, in-memory store, `circuit_breakers` + events, breaker board dashboard.
- **Dependencies** | Phase 1.
- **Priority** | P0 | **Complexity** | Medium.
- **Validation** | Chaos test: sustained 5xx opens breaker; probe closes it; no manual reset needed.

### Phase 3 | Rate Limiting Multi-Scope + Distributed Store
- **Objectives** | Enforce global/provider/user/workspace/apiKey buckets; move state to Redis when available.
- **Deliverables** | `rate-limiter/*`, Redis adapter, `/v1/reliability/rate-limits/status`, per-tenant caps.
- **Dependencies** | Phase 1; note current baseline uses DB `check_rate_limit` (see §8).
- **Priority** | P0 | **Complexity** | Medium.
- **Validation** | Cross-instance agreement; denials emit events; no bypass paths.

### Phase 4 | Bulkheads + Provider Pools
- **Objectives** | Per-provider connection pools, semaphores, worker lanes.
- **Deliverables** | `bulkhead/*`, updated PAL wiring, per-provider dashboards.
- **Dependencies** | Phase 2.
- **Priority** | P1 | **Complexity** | Medium.
- **Validation** | One provider saturation does not affect another (load test).

### Phase 5 | Fallback Planner + Alt Model/Region/Provider
- **Objectives** | Deterministic fallback plans; alt region/model/provider selectors.
- **Deliverables** | `fallback/planner`, selectors, `recovery_events`, policy hooks.
- **Dependencies** | Phases 2, 4; Provider Registry regions.
- **Priority** | P1 | **Complexity** | High.
- **Validation** | Regional outage drill; user-visible success rate holds.

### Phase 6 | Async Retries via Queue + DLQ
- **Objectives** | Move backoff waits to queue visibility; DLQ for exhausted retries.
- **Deliverables** | Worker + DLQ per lane; admin replay endpoint.
- **Dependencies** | Phase 1; queue infra.
- **Priority** | P1 | **Complexity** | Medium.
- **Validation** | Worker restart mid-backoff resumes correctly; DLQ observable.

### Phase 7 | Adaptive Timeouts + Adaptive Backoff
- **Objectives** | Auto-tune timeouts from p95; scale backoff base by rolling error rate.
- **Deliverables** | `metricsService` feeders; hourly recompute; policy override support.
- **Dependencies** | Phases 1, 3.
- **Priority** | P2 | **Complexity** | Medium.
- **Validation** | Overall latency and success rate improve vs static baseline in A/B.

### Phase 8 | Hedged Requests (Selective)
- **Objectives** | Parallel probes for latency-critical, idempotent surfaces.
- **Deliverables** | `fallback/hedge`, cancellation on first-success.
- **Dependencies** | Phase 5.
- **Priority** | P2 | **Complexity** | High.
- **Validation** | Bounded cost; wall latency p99 improves; no duplicate side effects.

### Phase 9 | Policies-as-Data + Admin UX
- **Objectives** | Policies editable via API/UI; versioned; hot reload; audited.
- **Deliverables** | `policies/loader`, `/v1/reliability/config`, `reliability_audit_logs`.
- **Dependencies** | Phases 1-3.
- **Priority** | P2 | **Complexity** | Medium.
- **Validation** | Policy change without redeploy; rollback tested.

### Phase 10 | Multi-Region Failover + Predictive Health
- **Objectives** | Region-scoped breakers, cross-region fallbacks, anomaly detection on health scores.
- **Deliverables** | Regional dashboards, predictive alerts, region-aware selectors.
- **Dependencies** | Phases 4, 5, 7.
- **Priority** | P3 | **Complexity** | High.
- **Validation** | Region-loss game-day: no user-visible outage on multi-provider surfaces.

---

## 24. Future Readiness

- **AI Agents** | Per-agent retry + step + cost budgets; agent-scoped breakers; runaway detection.
- **Multi-Agent Systems** | Coordinated cancellation across agent trees; parent budget shared; deadlock detection via graph timeouts.
- **Workflow Automation** | Deadlines and retry policies propagate across workflow nodes; DLQ per workflow.
- **Multi-region failover** | Region-scoped everything; workspace residency respected in fallback planner.
- **Predictive failure detection** | Anomaly detection on health scores and latency baselines; pre-emptive breaker opens.
- **Intelligent retry policies** | ML-tuned backoff and fallback plans learned from `reliability_metrics_daily`.
- **Self-healing infrastructure** | Auto-scale worker lanes on queue depth; auto-rotate keys on repeated auth failures (with human approval).
- **Enterprise governance** | Per-tenant policy overlays; auditable overrides; regulatory reporting on availability and MTTR.
- **Multi-tenancy** | RLS-enforced isolation; noisy-neighbor protection via per-tenant caps and dedicated lanes for enterprise plans.
- **Future AI providers** | New adapter + registry entry + default policies = supported. No RL core changes required.

---

**End of Blueprint** | Contracts in §3-§11, DB shapes in §13, and folder layout in §14 are normative; other sections are guidance backed by enforced SLOs and checklists.
