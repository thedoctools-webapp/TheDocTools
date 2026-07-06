# API Testing Architecture

Owner: Principal API Quality / Platform Engineering
Audience: API engineers, backend engineers, QA automation, DevOps, SRE, security engineering
Horizon: 2026 | 2030
Stack of record: Supabase Edge Functions (Deno) + PostgREST + PostgreSQL 15 | Vitest + Playwright APIRequest + Pact + Schemathesis + k6 + ZAP + Spectral | GitHub Actions | Docker / Kubernetes (future)

> Scope: this document defines the API Testing architecture only. Unit (`00br`), integration (`00bs`), end-to-end, load, and chaos testing live in sibling modules. API tests overlap with integration tests at the HTTP boundary; the split is: integration tests focus on cross-collaborator behavior, API tests focus on the wire contract, security posture, and performance of the API surface itself.

---

## 1. API Testing Platform Overview

### 1.1 Purpose
Guarantee that every REST endpoint, future GraphQL operation, webhook, and SDK call exposed by the platform is correct, backward-compatible, secure, performant, and observable. The API surface is the product for external customers and internal services alike; regressions here are customer-visible.

### 1.2 Business goals
- Zero unannounced breaking changes in public APIs (SDK and integrations).
- Provide auditable evidence of OWASP API Security Top 10 coverage for SOC 2 / ISO 27001.
- Enable weekly public API releases with quantified risk.
- Reduce API-related incidents by |ge 70% versus untested baseline.

### 1.3 Technical goals
- Deterministic, hermetic API tests running against ephemeral edge functions + Postgres.
- p95 single API test < 1.5 s; full suite < 10 min in CI.
- 100% endpoint coverage: happy + auth + validation + error envelope + pagination + rate limit.
- Consumer-driven contracts enforced between SDK, frontend, integrations, and API.
- Continuous security scanning of every endpoint on every merge.

### 1.4 Responsibilities
- Verify request/response wire format against OpenAPI + JSON Schema.
- Verify authentication (JWT, API key, future OAuth) and authorization (role x endpoint matrix).
- Verify error envelope, pagination, filtering, sorting, idempotency semantics.
- Verify rate limits, quotas, and abuse controls.
- Verify performance budgets and detect regressions.
- Emit coverage, contract, security, and performance telemetry to observability and security audit.

### 1.5 Testing scope
In scope: every HTTP endpoint served by edge functions and PostgREST, webhooks (in and out), SDK-generated clients, API key auth, JWT auth, future GraphQL, future OAuth server.
Out of scope: browser UI behavior (E2E), business-logic unit branches (unit tests), infrastructure load (performance module owns full load runs; API testing runs micro-benchmarks only).

### 1.6 Integration strategy
- Three environments: local docker-compose stack, ephemeral per-PR env in CI, nightly extended matrix against staging.
- Single reusable GitHub Actions workflow `api-tests.yml`.
- Contract source of truth: `openapi.yaml` per service, versioned in the same repo as the code.

---

## 2. API Testing Domain Model

| Entity | Responsibility |
|---|---|
| API Test Suite | Group of test cases for a resource, feature, or contract version. |
| API Test Case | Single verified interaction against one endpoint under one scenario. |
| API Endpoint | Method + path + auth requirement + declared contract. |
| API Contract | OpenAPI + JSON Schema definition; source of truth. |
| Request Schema | Validated shape of headers, path, query, body. |
| Response Schema | Validated shape of status, headers, body, error envelope. |
| Authentication Profile | Named credential set (anon, user, admin, service, api_key, expired, tampered). |
| Authorization Rule | Declarative mapping of role/permission x endpoint x expected outcome. |
| Webhook Test | Verifies signature, retry, idempotency, DLQ for outbound and inbound webhooks. |
| SDK Test | Language-specific smoke suite invoking generated clients. |
| Contract Version | Immutable snapshot of a contract at a git ref; drives compatibility checks. |
| API Mock | Deterministic HTTP substitute for out-of-scope third-party services. |
| Test Environment | Reproducible topology (edge functions, DB, cache, feature flags). |
| Test Execution | One suite run in an environment with a config. |
| Quality Gate | CI policy blocking merge on contract, security, performance, or coverage regressions. |

---

## 3. API Testing Scope by Surface

| Surface | Strategy |
|---|---|
| Authentication APIs | Sign-in, refresh, MFA, OAuth callback, session invalidation; token audience + expiry checks. |
| Authorization APIs | Role x endpoint matrix; forbid missing coverage; verify 401 vs 403 semantics. |
| User APIs | CRUD, profile updates, deletion (GDPR), enumeration protection. |
| Organization APIs | Multi-tenant isolation; cross-tenant access forbidden by policy tests. |
| Team APIs | Membership, invitations, role changes; audit-log side effects. |
| Role APIs | Role assignment via `user_roles`; verify `has_role` / `has_permission` behavior. |
| Permission APIs | Slug-based checks; deny-by-default; positive + negative matrix. |
| Billing APIs | Coupons, proration, invoice generation; integer minor units; currency. |
| Payment APIs | Stripe/Paddle sandbox flows; webhook signature verification; idempotency keys. |
| Analytics APIs | Query shape, aggregation windows, permission scoping. |
| Notification APIs | Preference respect, throttling, dedup keys. |
| Media APIs | Signed URL issuance, ACL, size + MIME limits. |
| Webhook APIs | HMAC signatures, retry with backoff, DLQ, replay protection. |
| AI Platform APIs | Credit debit atomicity, streaming, provider failover, rate limits. |
| Administration APIs | Elevated-token suite; audit-log emission required. |
| Public APIs | SDK contract coverage; deprecation headers; version negotiation. |
| Internal APIs | Service-to-service auth; mTLS or signed service tokens (future). |
| Future GraphQL | Operation-per-file tests, schema diff gate, persisted queries. |

---

## 4. API Test Lifecycle

1. Environment provisioning | ephemeral edge functions + Postgres via Testcontainers / k8s.
2. Schema validation | lint OpenAPI with Spectral; fail on style, security, or breaking issues.
3. Authentication | mint test tokens per profile with signed test JWKS.
4. Request execution | Playwright APIRequest client; retries disabled by default.
5. Response validation | status, headers, body validated against JSON Schema.
6. Contract verification | Pact broker verification and OpenAPI diff vs baseline.
7. Security validation | Schemathesis property-based fuzzing + ZAP baseline scan.
8. Performance validation | k6 micro-benchmark per critical endpoint; assert p95 budget.
9. Reporting | JUnit + HTML + contract diff + security + performance artifacts.
10. Regression analysis | diff vs baseline; auto-open ticket for new failures.
11. CI verification | quality gates block merge on any gate failure.

---

## 5. API Validation Architecture

- REST | OpenAPI 3.1 source of truth; runtime validation in tests via `ajv` + `openapi-validator`.
- GraphQL (future) | schema-first; graphql-inspector diff gate; per-operation tests.
- OpenAPI validation | Spectral ruleset with security + style rules; blocks non-conformant PRs.
- JSON Schema | shared components under `tests/schemas/`; versioned semantically.
- Version compatibility | additive-only for minor; breaking requires major + deprecation window.
- Error handling | canonical error envelope `{ error: { code, message, details? } }` enforced.
- Pagination | cursor-based standard; `limit`, `next_cursor`, monotonic ordering asserted.
- Filtering / sorting | whitelist parameters; forbid unbounded LIKE; validate types.
- Rate limiting | assert 429 with `Retry-After`; verify per-key + per-IP buckets.
- Idempotency | mutations accept `Idempotency-Key`; identical replays return identical response.

---

## 6. Security Testing

- Authentication | valid/expired/tampered/missing token matrices per endpoint.
- Authorization | full role x endpoint matrix; test principle of least privilege.
- RBAC | negative tests for privilege escalation via body/query tampering.
- JWT | signature, `aud`, `iss`, `exp`, `nbf`, key rotation, algorithm confusion.
- API keys | scope enforcement, rotation, revocation, hashed-at-rest verification.
- OAuth (future) | authorization code + PKCE, refresh, scope down-scoping.
- Input validation | schema-driven fuzzing via Schemathesis; property-based edge cases.
- OWASP API Security Top 10 | mapped to test suites (BOLA, BFLA, mass assignment, SSRF, etc.).
- Rate limiting | burst + sustained tests; verify quota headers.
- Injection prevention | SQL, NoSQL, header, path, prompt injection tests; verify parameterization.
- Baseline scan | ZAP baseline in CI, full active scan nightly against ephemeral env.

---

## 7. Relationships

| Peer | Interaction |
|---|---|
| Integration testing (00bs) | Shares fixtures, factories, ephemeral env; API tests are HTTP-boundary specialization. |
| E2E testing | Consumes API contract snapshots for stable seed of user journeys. |
| CI/CD (00bk) | Required check per PR; nightly extended matrix. |
| Monitoring (00bm) | Exports latency, error rate, coverage, contract-drift metrics. |
| Security audit (00bq) | OWASP API Top 10 coverage is a compliance control. |
| Performance (00bp) | k6 micro-benchmarks are the first line of defense before full load runs. |
| SDK platform | SDK generated from OpenAPI; SDK tests re-verify contract per language. |
| Developer platform | Playground uses same OpenAPI; drift = failed build. |
| Analytics (06) | Event schema drift caught by API contract tests. |
| Administration (10) | Elevated-token suite mandatory. |

---

## 8. Test Organization

- Endpoint tests | one file per resource; ordered by HTTP method.
- Contract tests | Pact per consumer; OpenAPI diff per PR.
- Security tests | OWASP-mapped suites in `tests/api/security/`.
- Performance tests | k6 scripts colocated with endpoint tests.
- Webhook tests | inbound + outbound; signature and retry matrices.
- SDK tests | per-language smoke suites in `tests/sdk/<lang>/`.
- Regression tests | permanent tests per fixed production defect.
- Shared fixtures | canonical seeds under `tests/fixtures/`.
- Reusable assertions | `expectErrorEnvelope`, `expectPaginated`, `expectRateLimited`.

---

## 9. Folder Structure

```text
tests/
  api/
    auth/
    users/
    orgs/
    teams/
    roles/
    permissions/
    billing/
    payments/
    analytics/
    notifications/
    media/
    ai/
    admin/
    public/
    security/
    performance/
  contracts/
    openapi/
    pact/
    events/
  schemas/                 # shared JSON Schemas
  fixtures/
  mocks/                   # MSW / WireMock definitions
  webhooks/                # inbound + outbound harnesses
  sdk/
    ts/
    python/
    go/
  security/                # ZAP configs, OWASP mappings
  performance/             # k6 scripts, thresholds
  reports/                 # generated, gitignored
  coverage/                # generated, gitignored
  config/                  # per-runner + per-env config
  documentation/           # ADRs, conventions, runbooks
  shared/                  # cross-runner utilities
```

- `contracts/` is versioned; breaking diffs block PRs.
- `security/` maps directly to OWASP API Top 10 for audit traceability.
- `performance/` holds k6 thresholds; violations fail CI.

---

## 10. Validation Rules

- Requests | headers, path, query, body validated against OpenAPI; forbid extra fields for mutations.
- Responses | status, headers, body validated; deny undocumented fields.
- Headers | assert `content-type`, `x-request-id`, `retry-after`, deprecation, rate-limit headers.
- Authentication | assert 401 (missing/invalid) vs 403 (insufficient).
- Authorization | assert per-role expected outcome; missing role coverage fails CI.
- Contracts | Pact broker "can-i-deploy" gate; OpenAPI diff gate.
- Schemas | shared components with semver; breaking changes flagged.
- Error responses | canonical envelope; stable machine-readable `code`.
- Rate limits | assert 429 + headers; verify quota reset semantics.
- Pagination | cursor stability, ordering, total-count opt-in.

Enforced by Spectral, `openapi-diff`, Pact broker, and custom lint rules.

---

## 11. Quality Standards

| Standard | Target |
|---|---|
| API coverage | 100% endpoints have happy + auth + validation + error tests. |
| Contract stability | zero unapproved breaking changes; deprecation window |ge 90 days. |
| Response consistency | canonical error envelope everywhere. |
| Error handling | negative coverage |ge 60% of positive count. |
| Performance | per-endpoint p95 budgets enforced in CI. |
| Security compliance | OWASP API Top 10 mapped and covered. |
| Maintainability | fixtures via factories; no copy-paste. |
| Review | contract + security test changes require QA + API owner review. |

---

## 12. Performance

- Parallel execution | Vitest workers + sharded matrix in CI.
- Selective testing | affected-graph gates unrelated suites; contract changes always run.
- Environment reuse | warm containers within a job; per-test schema isolation for Postgres.
- Containerized envs | pinned images; local registry mirror.
- Caching | Vitest cache, Docker layer cache, k6 result cache.
- Connection pooling | shared HTTP client per worker; keep-alive.
- Execution optimization | avoid full DB dumps; use factories.
- CI optimization | Docker layer cache; artifact merge post-run.

---

## 13. Reporting

- Endpoint coverage | matrix of method x role x scenario, published per PR.
- Contract validation | OpenAPI diff, Pact verification results.
- Performance | p50/p95/p99 per endpoint with baseline delta.
- Security | OWASP mapping, ZAP findings, Schemathesis property counterexamples.
- Regression | diff vs main baseline; auto-triage to owning team.
- Trends | duration, flake, coverage timeseries in observability.
- Quality gates | pass/fail per gate on PR.
- Build status | per-service badge in README.

---

## 14. Logging

- Request logs | structured JSON with test id, correlation id, tenant id.
- Response logs | status, timing, size; body captured on failure only, scrubbed.
- Security logs | fuzz counterexamples, ZAP findings.
- Execution logs | duration, worker id, seed, container digests.
- Performance logs | k6 raw + summary; regressions flagged.
- Failure diagnostics | dossier: request/response + fixture + env + logs.
- CI logs | annotated with GitHub problem matchers.
- Audit logs | run metadata (commit, actor, env, gates) persisted to observability for compliance.

---

## 15. Event-Driven Operations

| Event | Consumer |
|---|---|
| `api_test.started` | Dashboard, CI progress. |
| `api_test.passed` | Metrics counter, coverage merge. |
| `api_test.failed` | PR annotator, on-call notifier if on main. |
| `contract.changed` | API owner, SDK/frontend teams, docs pipeline. |
| `security.validation_failed` | Security engineering, incident channel. |
| `performance.threshold_exceeded` | Perf engineering, release gate. |
| `quality_gate.failed` | Block merge, notify author + reviewers. |
| `regression.detected` | Release manager, feature owner. |

Transport: GitHub Actions job outputs today; Kafka `qa.events` when platform matures.

---

## 16. Testing Strategy

- Positive | happy-path per endpoint per role allowed.
- Negative | invalid payload, missing scope, tampered token, replayed webhook.
- Boundary | min/max sizes, empty arrays, unicode, RTL, huge inputs (bounded).
- Schema | strict validation both directions; deny unknown fields for writes.
- Contract | Pact consumer-driven; OpenAPI diff gate.
- Security | full OWASP API Top 10 mapping; property-based fuzzing.
- Performance | per-endpoint micro-benchmarks with budgets.
- Regression | permanent test per production defect.
- Compatibility | multi-version matrix for public API; deprecated versions kept green.

---

## 17. Scalability

- Thousands of endpoints | sharded execution; affected-graph gating.
- Millions of requests (perf) | k6 scaled via distributed runners.
- Enterprise customers | per-tenant contract snapshots; multi-tenant isolation tests.
- Distributed services | Pact broker scales linearly with services.
- Microservices | one contract per service, one workflow per service.
- Global regions | multi-region smoke tests nightly.
- Parallel execution | worker count sized to CI vCPUs.
- Multi-version APIs | version-in-path (`/v1`, `/v2`); each version has its own suite.

---

## 18. Common Anti-Patterns

| Anti-pattern | Avoidance |
|---|---|
| Ignoring contracts | Pact + OpenAPI diff gate; broker "can-i-deploy" required. |
| Hardcoded test data | Factories with fixed seed; forbid literal ids. |
| Weak error validation | Enforce canonical error envelope schema. |
| Only testing success | Negative-coverage ratio gate |ge 60%. |
| Ignoring security | OWASP mapping required; ZAP + Schemathesis in CI. |
| No version testing | Multi-version matrix for public API. |
| No performance testing | k6 micro-benchmarks per critical endpoint. |
| Poor test isolation | Per-test tenant/user; per-test schema or transaction. |
| Flaky tests | Root-cause within 24 h; blanket retries banned. |
| Real credentials in tests | Secret scanning; sandbox-only credentials. |

---

## 19. Enterprise Best Practices

- API-first + contract-first; contracts reviewed like APIs.
- Own your test data; factories over fixtures.
- Ephemeral, hermetic environments; no shared staging bottleneck.
- Quality gates required, not advisory.
- Fast feedback under 10 minutes on PR.
- Nightly extended matrix against provider sandboxes.
- Observability parity: tests emit same signals as production.
- DevSecOps: secret scanning, signature verification, OWASP mapping, dependency scan gate the merge.
- Deprecation policy: 90-day window minimum; deprecation headers in responses.
- Runbooks per common failure shipped in `tests/documentation/`.

---

## 20. Implementation Roadmap

### Phase 1 | Foundation (weeks 1-2)
- Objectives: HTTP client, OpenAPI validator, error envelope schema, endpoint scaffolding.
- Deliverables: `tests/api/` skeleton, CI job, factories, seed helpers.
- Dependencies: Integration Testing (00bs), CI/CD (00bk).
- Priority: P0. Complexity: medium.
- Checklist: green suite, OpenAPI lint gate, error envelope enforced.

### Phase 2 | Auth + RBAC matrix (weeks 3-4)
- Deliverables: token minting helper, role x endpoint matrix generator, 401 vs 403 assertions.
- Priority: P0. Complexity: medium.
- Checklist: 100% endpoint role coverage; RLS violations caught.

### Phase 3 | Contracts (weeks 5-6)
- Deliverables: Pact broker, OpenAPI diff gate, consumer tests for SDK + frontend.
- Priority: P0. Complexity: medium.
- Checklist: breaking change blocks PR; can-i-deploy gate on release.

### Phase 4 | Security (weeks 7-9)
- Deliverables: Schemathesis fuzzing, ZAP baseline in CI, OWASP mapping doc.
- Priority: P0. Complexity: high.
- Checklist: OWASP API Top 10 covered; findings tracked.

### Phase 5 | Performance (weeks 10-11)
- Deliverables: k6 micro-benchmarks per critical endpoint; budgets enforced.
- Priority: P1. Complexity: medium.
- Checklist: p95 budget CI gate; baselines stored.

### Phase 6 | Webhooks + SDK (weeks 12-14)
- Deliverables: signature + retry + DLQ suites; per-language SDK smoke.
- Priority: P1. Complexity: high.
- Checklist: all webhooks signed and idempotent; SDKs green.

### Phase 7 | Reporting + observability (weeks 15-16)
- Deliverables: dashboards, flake tracker, weekly API quality report.
- Priority: P1. Complexity: medium.
- Checklist: SLOs published; on-call rotation live.

### Phase 8 | AI-assisted (2027+)
- Deliverables: AI test generation from OpenAPI + traffic samples; intelligent selection; self-healing.
- Priority: P3. Complexity: high.
- Checklist: measurable defect-catch improvement vs baseline.

---

## 21. Future Readiness

- AI-generated API tests | seeded from OpenAPI + production traffic samples; human-reviewed.
- Autonomous contract validation | continuous verification against traffic mirrors.
- Predictive failure detection | forecast API risk per PR from diff + history.
- Intelligent schema evolution | AI-suggested additive migrations with compatibility proofs.
- Self-healing tests | auto-update selectors/fixtures for safe refactors, gated by humans.
- Continuous compatibility | Pact broker + schema registry gate every deploy.
- AI-assisted RCA | failure dossier summarized with likely cause and owner.
- Multi-cloud validation | ephemeral envs across regions/providers for DR parity.
- Autonomous quality gates | threshold tuning from historical signal.
- Fully autonomous API QE | closed-loop generation, execution, prioritization with human oversight.

---

## 22. Non-goals

- Full user-journey browser testing (E2E module).
- Full load and stress testing (performance module).
- Manual exploratory API testing (QA process doc).
- Business-logic unit branches (unit testing module).

---

## 23. Open questions

- Pact broker: self-hosted vs. PactFlow SaaS.
- ZAP vs. Burp Enterprise vs. StackHawk for continuous DAST.
- Schemathesis vs. RESTler for property-based API fuzzing.
- k6 Cloud vs. self-hosted distributed runners for large perf runs.
- Ownership and SLA for shared `@doctools/api-testing` internal package.
