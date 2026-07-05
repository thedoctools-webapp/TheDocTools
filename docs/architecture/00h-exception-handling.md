# 00h. Exception Handling Architecture Blueprint

Owner: Principal Architecture | SRE | Security
Audience: Senior engineers, tech leads, SRE, security, on-call
Horizon: 2026 -> 2030
Stack of record: React 18 + TypeScript 5 (frontend) | Supabase (Postgres 15, PostgREST, GoTrue, Edge Functions on Deno) | Sentry + PostHog | Vercel

Sibling docs:
- [README.md](./README.md) | module index and cross-cutting invariants
- [00-project-initialization.md](./00-project-initialization.md)
- [00b-environment-config-management.md](./00b-environment-config-management.md)
- [00c-database-layer.md](./00c-database-layer.md)
- [00d-database-model-architecture.md](./00d-database-model-architecture.md)
- [00e-service-layer.md](./00e-service-layer.md)
- [00f-rest-api.md](./00f-rest-api.md)
- [00g-validation-architecture.md](./00g-validation-architecture.md)

This blueprint defines the platform-wide exception handling strategy. Exception handling is the connective tissue that turns unpredictable failures into predictable, observable, and secure outcomes for users, operators, and downstream systems.

---

## 1. Exception Handling Overview

### 1.1 Purpose
Guarantee that every failure | expected or unexpected, sync or async, local or remote | is captured, classified, transformed, logged, observed, and responded to in a consistent way across the platform.

### 1.2 Responsibilities
- Catch failures at the boundary where they can be safely reasoned about.
- Preserve context (principal, tenant, request id, causation chain).
- Translate internal errors into safe, versioned, user-facing responses.
- Emit telemetry that lets SRE detect, diagnose, and remediate.
- Enable safe recovery via retries, fallbacks, idempotency, and compensation.

### 1.3 Business value
Fewer support tickets, higher trust, faster MTTR, lower incident blast radius, contractually stable API for integrators, and defensible audit trails for enterprise/security reviews.

### 1.4 Engineering value
Uniform mental model, less duplicated boilerplate, faster onboarding, higher testability, cleaner service code (no ad-hoc try/catch pyramids), and reliable production behavior.

### 1.5 Why centralized exception handling is essential
Without a central contract, every developer invents their own error shape, logging, and recovery. The result is inconsistent UX, PII leaks, alert fatigue, silent failures, and untriageable incidents. Centralization is the only sustainable path at multi-tenant, multi-region, enterprise scale.

---

## 2. Exception Handling Architecture

Exception handling is enforced at every layer with a distinct responsibility. Each layer catches only what it can meaningfully act on, then re-throws (typed) or translates upward.

| Layer | Primary responsibility | On failure |
|---|---|---|
| Frontend (React) | Error boundaries, network retry, offline handling, user messaging | Show safe UI, capture to Sentry with breadcrumbs |
| REST API (edge) | Global handler, problem+json envelope, request id echo | Translate any thrown error to a normalized response |
| Middleware | Auth/size/rate/idempotency preconditions | Short-circuit with typed error, never leak internals |
| Controller | Bind DTO, catch validation + domain errors, map to HTTP | Never swallow; always emit typed error |
| Service (application) | Business orchestration, `Result<T, DomainError>` | Return typed error or throw `DomainException` |
| Repository | Query execution, driver error translation | Map SQLSTATE -> `RepositoryException` |
| Database | Constraints, RLS, triggers | Raise SQL error; caught by repository |
| Storage | Upload/download, signed URL generation | Map provider errors to `StorageException` |
| Authentication | JWT/session validation | Emit `AuthenticationException` (401) |
| Authorization | RBAC / permission checks | Emit `AuthorizationException` (403) |
| Background jobs | Dequeue, execute, ack/nack, retry budget | Retry with backoff, dead-letter after budget |
| External services | Circuit-broken calls, timeouts, retries | Emit `IntegrationException`, fallback if defined |

Rule: exceptions travel **upward as typed domain concepts**, never as raw driver errors. Translation happens at each layer's outer edge.

---

## 3. Exception Lifecycle

1. **Occurs** | code throws or a promise rejects.
2. **Capture** | nearest typed handler (repository translator, service boundary, controller guard, edge global handler).
3. **Classification** | mapped to one of the categories in section 4.
4. **Logging** | structured log with `request_id`, `principal_id`, `tenant_id`, `code`, `severity`, `cause_chain`. PII scrubbed.
5. **Monitoring** | counter incremented; Sentry event created for `error`+; PostHog event for user-visible failures.
6. **Transformation** | mapped to `problem+json` envelope (API) or safe UI toast (frontend).
7. **Response generation** | consistent envelope with stable `code`, `status`, `request_id`, and (when applicable) `retry_after`.
8. **Notification** | on-call paged for `critical`; audit-log entry for security-sensitive failures.
9. **Recovery** | retry, fallback, circuit break, compensation, or user-driven retry.
10. **Escalation** | repeated failures escalate severity, page higher tier, and open incident.
11. **Audit** | security/authz/data-mutation failures written to `audit_logs` with actor + reason.

---

## 4. Exception Classification

| Category | HTTP | Retryable | Notes |
|---|---|---|---|
| Validation | 422 | no | Shape/format failure; per-field `errors[]`. |
| Authentication | 401 | no | Missing/expired/invalid credential. |
| Authorization | 403 | no | Principal lacks permission or ownership. |
| Business rule | 409/422 | no | Domain invariant violated (state machine, quota). |
| Not found | 404 | no | Resource missing or invisible to principal. |
| Conflict | 409 | conditional | Version conflict, unique violation. |
| Database | 500 (mapped) | no | Constraint / connection / SQL error. |
| Repository | 500 (mapped) | no | Query mapping/serialization failure. |
| Service | 500 (mapped) | no | Orchestration/programmer error. |
| Storage | 502/507 | yes | Provider unavailable / quota exceeded. |
| Configuration | 500 | no | Missing/invalid env at boot -> refuse to start. |
| External service | 502/503/504 | yes | Third-party failure; circuit-broken. |
| Network | 504 | yes | DNS/TCP/TLS failure. |
| Timeout | 504 | yes | Budget exceeded. |
| Rate limit | 429 | yes (with `Retry-After`) | Bucket exhausted. |
| Security | 400/403 | no | CSRF, SSRF, tampering, replay. |
| System | 500 | no | Out-of-memory, panic, invariant broken. |
| Unexpected | 500 | no | Uncaught; last-resort handler; page on-call. |
| Future custom | TBD | TBD | Billing/Marketplace/Plugins/AI add their own subclasses. |

---

## 5. Folder Structure

```
src/exceptions/
  base/                   # AppException, cause chain, serializer
  domain/                 # ValidationException, BusinessRuleException, NotFoundException, ConflictException
  infrastructure/         # DatabaseException, RepositoryException, StorageException, NetworkException, TimeoutException
  security/               # AuthenticationException, AuthorizationException, SecurityException, RateLimitException
  external/               # IntegrationException per adapter (Resend, Stripe*, Paddle*, S3-compatible)
  system/                 # ConfigurationException, SystemException, UnexpectedException
handlers/                 # Layer handlers: edgeGlobalHandler, controllerGuard, jobHandler, uiErrorBoundary
filters/                  # PII scrubbers, stack redactors, cause-chain flatteners
responses/                # problem+json builders + response shape tests
codes/                    # Frozen error-code registry (dot.namespaced slugs)
middleware/               # Edge middleware wrappers that convert throws to problem+json
shared/                   # Types: Severity, Retryability, ErrorContext
utils/                    # correlation id helpers, cause chain, safe stringify
constants/                # HTTP mappings, retry budgets, backoff config
logging/                  # Structured logger + Sentry/PostHog adapters
monitoring/               # Metric counters, alert thresholds
```

Folder responsibilities:
- **base/** | root class, discriminator, serialization contract.
- **domain/** | expected user-facing failures owned by the business.
- **infrastructure/** | technical failures translated from drivers.
- **security/** | authz/authn/security-incident classes with mandatory audit log.
- **external/** | one class per external adapter; carries provider + upstream id.
- **system/** | last-resort classes; always paged.
- **handlers/** | per-layer entry points; the only places allowed to catch broadly.
- **filters/** | scrub PII and secrets before logs/responses.
- **responses/** | single source of the API error envelope.
- **codes/** | immutable registry co-owned with `src/validation/errors/registry.ts`.
- **middleware/** | edge wrappers; ensures no throw escapes without translation.
- **logging/monitoring/** | telemetry adapters (Sentry, PostHog, structured stdout).

---

## 6. Exception Hierarchy

```
AppException (abstract)
|-- DomainException
|   |-- ValidationException
|   |-- BusinessRuleException
|   |-- NotFoundException
|   |-- ConflictException
|-- InfrastructureException
|   |-- DatabaseException
|   |-- RepositoryException
|   |-- StorageException
|   |-- NetworkException
|   |-- TimeoutException
|-- SecurityException
|   |-- AuthenticationException
|   |-- AuthorizationException
|   |-- RateLimitException
|   |-- TamperingException
|-- ExternalException
|   |-- IntegrationException (per adapter subclass)
|-- SystemException
|   |-- ConfigurationException
|   |-- UnexpectedException
```

Every class carries: `code`, `status`, `severity` (`info|warn|error|critical`), `retryable`, `cause?`, `context`, `userMessage`, `internalMessage`.

**Extension strategy**: new modules add subclasses under the appropriate branch. Never introduce a new root; the global handler pattern-matches on the hierarchy. All subclasses must register a `code` in the frozen registry.

---

## 7. Error Codes

Dot-namespaced, stable, versioned. Format: `<domain>.<reason>[.<subreason>]`.

| Prefix | Category |
|---|---|
| `validation.*` | Input validation (`validation.field_invalid`, `validation.field_missing`) |
| `auth.*` | Authentication (`auth.token_expired`, `auth.token_invalid`) |
| `authz.*` | Authorization (`authz.permission_denied`, `authz.ownership_required`) |
| `business.*` | Business rules (`business.state_invalid`, `business.quota_exceeded`) |
| `not_found.*` | Missing resource (`not_found.resource`, `not_found.route`) |
| `conflict.*` | Concurrency / uniqueness (`conflict.version`, `conflict.unique_violation`) |
| `db.*` | Database (`db.connection_lost`, `db.constraint_violation`) |
| `storage.*` | Storage (`storage.upload_failed`, `storage.scan_pending`) |
| `config.*` | Configuration (`config.missing_env`, `config.invalid`) |
| `api.*` | API-level (`api.unsupported_version`, `api.idempotency_conflict`) |
| `security.*` | Security incidents (`security.csrf`, `security.replay_detected`) |
| `system.*` | System (`system.unexpected`, `system.dependency_down`) |
| `integration.<provider>.*` | External (`integration.resend.timeout`) |

**Naming conventions**: lowercase, snake_case per segment, dots between segments, no synonyms, never renamed. Deprecations marked in the registry; removals only in a new major API version.

**Future extensibility**: new prefixes reserved for `billing.*`, `marketplace.*`, `plugin.*`, `workflow.*`, `ai.*` | already listed as reserved.

---

## 8. API Error Response Standard

RFC 7807 problem+json envelope:

```
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/problem+json
X-Request-Id: 01J...
Retry-After: 30      # only when applicable

{
  "type": "https://errors.doctools.app/business.quota_exceeded",
  "title": "Quota exceeded",
  "status": 422,
  "code": "business.quota_exceeded",
  "detail": "You have reached your monthly publish quota.",
  "instance": "/api/v1/blog-posts:publish",
  "request_id": "01J...",
  "correlation_id": "01J...",
  "timestamp": "2026-07-05T12:00:00Z",
  "errors": [
    { "path": "title", "code": "string.too_short", "message": "Title must be at least 3 characters." }
  ],
  "docs": "https://docs.doctools.app/errors/business.quota_exceeded",
  "retry": { "retryable": false }
}
```

- **status** | HTTP status.
- **code** | stable machine identifier from the registry.
- **message/title/detail** | user-safe strings; never contain stack, SQL, or PII.
- **errors[]** | per-field details for validation errors, keyed by DTO path.
- **timestamp** | UTC ISO 8601.
- **correlation_id** | end-to-end trace id; propagated to logs and downstream calls.
- **request_id** | edge-generated id echoed in headers.
- **docs** | optional link to public error docs.
- **retry** | present when applicable; includes `retryable`, `after_seconds`, `strategy`.
- **Localization readiness** | clients render translated copy from `code` + `path`; server never localizes.

---

## 9. Exception Mapping

```
Database SQLSTATE
  -> RepositoryException          (translation table in repository/)
  -> DomainException              (service maps known infra to business meaning, e.g. unique_violation -> ConflictException)
  -> problem+json                 (controller/global handler)
  -> Sentry event + PostHog counter
  -> Client renders user-safe message from `code`
```

Rules:
- **Never propagate driver errors past the repository.**
- **Never expose SQL text, table names, or stack frames** in responses.
- **Always attach `cause`** internally; strip it externally.
- **Map at the lowest layer that has enough context** to name the failure.
- **The global edge handler is the only catch-all**; anything reaching it is logged as `unexpected` and paged.

---

## 10. Recovery Strategy

- **Retry policies**: exponential backoff with jitter; per-category retry budget (e.g., 3 for external, 0 for validation). Respect `Retry-After` on 429/503.
- **Fallbacks**: cached last-known-good responses for read paths where staleness is acceptable; feature flags to disable non-critical dependencies.
- **Graceful degradation**: non-essential subsystems (analytics, notifications) fail-soft; core paths (auth, CRUD) fail-loud.
- **Circuit breaker readiness**: per-external-adapter breaker (closed/open/half-open) with configurable thresholds; open state returns `IntegrationException` fast.
- **Idempotency**: `Idempotency-Key` mandatory on non-idempotent POST; same key returns stored response, safe to retry.
- **Compensation**: for multi-step workflows crossing aggregates, use the transactional outbox + compensating actions (documented per workflow).
- **Rollback**: DB transactions wrap unit-of-work; on failure, all writes revert; outbox ensures side effects are not emitted for rolled-back work.

---

## 11. Security

- **OWASP alignment**: Top 10 reviewed per major release; error paths audited for information disclosure.
- **Sensitive information masking**: PII scrubber runs on all logs; secrets never logged; passwords/tokens never in error messages.
- **Stack trace protection**: stack in Sentry only; never in HTTP responses.
- **SQL exposure**: repository translation strips SQL and parameters before propagation.
- **Authentication failures**: uniform 401 with `auth.*` code; no username enumeration; log with rate-limited alert.
- **Authorization failures**: 403 with `authz.*`; audit-log with actor, resource, attempted action.
- **Audit logging**: every security-relevant failure writes to `audit_logs` (append-only) via `log_audit()`.
- **Security incident handling**: high-severity codes trigger incident-response runbook; auto-throttle on repeated `security.*` from same principal/IP.

---

## 12. Logging Integration

- **Application logs**: structured JSON to stdout; captured by Vercel + Supabase log drains.
- **Error logs**: routed to Sentry with `code`, `severity`, `cause`, `context`.
- **Security logs**: also written to `audit_logs` (DB, append-only).
- **Audit logs**: durable, tenant-scoped; never edited or deleted.
- **Performance logs**: latency, retries, breaker state changes -> PostHog metrics.
- **Correlation IDs**: `request_id` (edge), `correlation_id` (end-to-end), `causation_id` (job/event chain). All three propagated across service boundaries.
- **Structured logging**: mandatory fields `ts`, `level`, `code`, `msg`, `request_id`, `correlation_id`, `principal_id`, `tenant_id`, `route`, `duration_ms`.
- **Log levels**: `debug` (dev only), `info`, `warn` (expected failures), `error` (unexpected), `critical` (page on-call).

---

## 13. Monitoring & Alerting

Metrics:
- `errors.total{code, layer, route, tenant}` counter.
- `errors.rate{code}` per minute.
- `retries.total{adapter, outcome}`.
- `circuit_breaker.state{adapter}`.
- `job.failures{job, cause}`.
- `auth.denied{reason}`.
- `db.errors{sqlstate}`.

Alerts:
- Any `critical` -> page immediately.
- Error rate > baseline * 5 for 5 min -> page.
- Circuit breaker open > 5 min -> page.
- Auth failures spike -> security channel.
- Job dead-letter growth -> platform channel.
- Health check failures on any dependency -> SRE channel.

Health monitoring: `/healthz` (liveness), `/readyz` (dependency probes). Synthetic checks per region.

---

## 14. Performance Considerations

- **Minimal overhead**: typed exceptions are plain objects; no expensive metadata by default.
- **Efficient logging**: async batched writes; sampling for high-volume debug logs; 100% capture for `error`+.
- **Lazy stack traces**: only computed when severity >= `error` and destination is Sentry.
- **Async logging**: never block the request path on log I/O.
- **Memory optimization**: cap `context` payload size; truncate large fields; never attach full request body.
- **High-volume errors**: dedupe/roll up in Sentry; adaptive sampling to protect budget while preserving signal.

---

## 15. Background Job Exception Handling

- **Scheduled jobs (pg_cron / edge cron)**: wrapped in `jobHandler`; on failure -> retry per policy, then dead-letter row with `last_error`, `attempts`, `next_retry_at`.
- **Queue workers**: same pattern; ack only after success; nack triggers backoff.
- **Batch processing**: per-item try/catch; failed items dead-letter individually; batch summary logged.
- **Email processing**: transient errors retried; hard bounces recorded and suppression list updated.
- **Notification delivery**: fanout uses outbox; each channel failure isolated (email failing doesn't block push).
- **Future async tasks**: adopt the same `jobHandler` contract; no bespoke error handling per job.

All jobs write `last_run_at`, `last_error`, `last_error_at`, `attempts` for observability.

---

## 16. External Service Exception Handling

Every external dependency is called through an **adapter** in `src/services/*/infrastructure/`. Adapters:

- Enforce timeout (default 5s, configurable per call).
- Retry with exponential backoff + jitter (default 3 attempts).
- Sit behind a circuit breaker (open on N failures in W seconds).
- Emit `IntegrationException` subclass with provider + upstream id.
- Support a fallback callback where a stale/cached response is acceptable.

| Provider | Adapter | Fallback |
|---|---|---|
| Resend (email) | `EmailAdapter` | Queue for later retry. |
| Supabase Storage | `StorageAdapter` | Signed-URL cache; degrade uploads to "processing". |
| Payment gateways (future) | `PaymentAdapter` | No fallback (fail loud); idempotency-key retries only. |
| Marketplace integrations | per-integration adapter | Provider-specific. |
| AI providers (future) | `AIAdapter` | Provider failover list; final fallback = user-facing error. |

Timeouts, retries, and breaker settings are declared in `constants/` and reviewed per quarter.

---

## 17. Testing Strategy

| Test | Scope | Tool |
|---|---|---|
| Unit | Exception classes, code registry, filters, mappers | Vitest |
| Integration | Repository translation, controller mapping, edge handler | Vitest + supabase test db |
| Negative | Every error `code` reachable by at least one test | Vitest table tests |
| Chaos | Inject failures in adapters (timeouts, 500s, malformed JSON) | Adapter fault-injection wrapper |
| Load | Error path latency under stress; log/backpressure behavior | k6 |
| Security | Attempt to trigger info disclosure; assert responses safe | Playwright + Vitest |
| Failure simulation | Kill DB connection mid-request; assert graceful 5xx | Local docker + toxiproxy-style shim |
| Recovery | Retry/backoff/idempotency verified with fault injection | Vitest |

CI gate: every new exception class must ship with tests and a registry entry.

---

## 18. Documentation Standards

- **Exception catalog**: auto-generated from the registry; published to internal docs + public developer portal (public subset).
- **Error codes**: each entry documents `code`, `status`, `retryable`, `user_message`, `developer_notes`, `remediation`.
- **Recovery procedures**: per adapter and per critical code, one-page runbook.
- **Troubleshooting**: symptom -> likely code -> next step; searchable in ops portal.
- **Operational runbooks**: for `critical` codes; owner, escalation, mitigation, comms template.
- **Incident response**: severity ladder (SEV1-SEV4), roles (IC, comms, scribe), postmortem template.
- **Developer guide**: how to add a new exception (subclass, register code, add tests, update docs) as a single checklist.

---

## 19. Scalability

- **Millions of users**: exceptions are lightweight; logging pipeline batched and back-pressure aware.
- **High request volume**: sampling policy protects Sentry/PostHog budget while preserving all `error`+ events.
- **Distributed systems**: correlation and causation ids propagated across regions and services.
- **Future microservices**: same envelope + registry adopted service-by-service; each service owns its subclasses.
- **Event-driven architecture**: outbox + dead-letter provide durable failure handling; every event has an idempotency key.
- **Marketplace / Billing / Plugins / AI**: reserved code prefixes; adapters follow the circuit-breaker contract; per-tenant error budgets.
- **Enterprise customers**: per-tenant dashboards; SLA-linked alerting; tenant-scoped audit exports.

---

## 20. Common Exception Handling Mistakes

| Mistake | Avoidance |
|---|---|
| Swallowing exceptions | Lint rule bans empty catch; catches must log and re-throw or translate. |
| Generic catch blocks | Catch narrowly by type; only global handler catches broadly. |
| Exposing stack traces | Filters strip stack from responses; verified by response-shape tests. |
| Ignoring logging | Every thrown `AppException` logs via base constructor. |
| Inconsistent responses | Single `problem+json` builder; controllers cannot bypass it. |
| Duplicate handling | Only one layer maps each failure; upper layers re-throw or short-circuit. |
| Silent failures | Async paths use `jobHandler`; unhandled rejections crash-loop with alert. |
| Retry loops | Retry budgets bounded; idempotency keys prevent duplicate side effects. |
| Missing monitoring | New exception class blocked in CI without registry entry + metric wiring. |
| Leaking PII in logs | Central scrubber applied before write; failing scrubber tests block PR. |

---

## 21. Enterprise Best Practices

- **Architecture**: exceptions are types, not strings; hierarchy is public and stable.
- **Security**: fail secure (deny by default); audit all authz failures; never leak internals.
- **Observability**: correlation across regions; dashboards per tenant; SLOs per critical journey.
- **Maintainability**: registry-first (add code -> add class -> add tests -> add docs).
- **Performance**: async logging; lazy traces; adaptive sampling.
- **Reliability**: circuit breakers, retries with budgets, idempotency, outbox, dead-letters.
- **Operational excellence**: runbooks for every `critical`; on-call rotations; blameless postmortems; error budget policy tied to release cadence.

---

## 22. Implementation Roadmap

| Phase | Objectives | Deliverables | Dependencies | Priority | Complexity |
|---|---|---|---|---|---|
| 1. Foundations | Base classes, hierarchy, registry, problem+json builder | `exceptions/base`, `codes/`, `responses/` | 00e, 00f, 00g | P0 | Low |
| 2. Global handlers | Edge global handler, controller guard, UI error boundary | `handlers/` complete | Phase 1 | P0 | Medium |
| 3. Repository translation | SQLSTATE mapping, driver error normalization | Repository adapters return typed errors | 00c | P0 | Medium |
| 4. Logging & telemetry | Structured logger, Sentry/PostHog adapters, correlation ids | `logging/`, `monitoring/` wired | Phase 1 | P0 | Medium |
| 5. Security & audit | Authz/authn exceptions, audit-log integration, PII scrubbers | `security/`, `filters/` | Phase 1-4 | P1 | Medium |
| 6. Recovery primitives | Retry, backoff, circuit breaker, idempotency helpers | Adapter framework | Phase 3-4 | P1 | Medium |
| 7. Background jobs | `jobHandler`, dead-letter tables, retry policies | All jobs migrated | Phase 6 | P1 | Medium |
| 8. External adapters | Provider adapters conforming to Phase 6 contract | Email/Storage adapters shipped | Phase 6 | P1 | Medium |
| 9. Runbooks & docs | Exception catalog, runbooks, incident templates | Docs site + internal wiki | All | P2 | Low |
| 10. Chaos & load | Failure injection, load tests, recovery drills | Quarterly game-days | All | P2 | Medium |
| 11. Future modules | Billing/Marketplace/Plugins/AI subclasses on-ramp | Per-module exception packs | Phases 1-8 | P3 | Variable |

Validation checklist per phase: subclasses registered, tests added, logs verified, dashboards updated, docs written.

---

## 23. Future Readiness

- **Billing** | `billing.*` codes; payment adapter with hard idempotency; webhook signature verification; compensation for partial charges.
- **Marketplace** | `marketplace.*` codes; per-seller error budgets; escrow-safe compensation flows.
- **Plugin System** | `plugin.*` codes; sandboxed plugin failures isolated (never crash host); manifest-declared capabilities gate error surface.
- **Workflow Automation** | `workflow.*` codes; per-step retry/compensation; saga coordinator built on outbox.
- **Event-Driven Architecture** | causation-id propagation across events; dead-letter topics; replay tooling.
- **Public APIs** | error catalog subset published; versioned; SDKs auto-generated with typed errors.
- **AI Modules** | `ai.*` codes (moderation, token budget, provider failover); circuit breaker per provider.
- **Multi-tenancy** | tenant-scoped dashboards, budgets, and audit exports; cross-tenant leakage is a `security.tenant_bleed` critical.
- **Enterprise customers** | SLA-linked alerts; per-tenant runbooks; dedicated escalation paths.
- **Multi-region** | correlation ids include region tag; regional health beacons; regional failover documented per service.
