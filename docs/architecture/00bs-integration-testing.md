# Integration Testing Architecture

Owner: Principal Test Architecture / Quality Engineering
Audience: QA engineers, software engineers, test automation engineers, DevOps, SRE, platform engineering
Horizon: 2026 | 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 (frontend) | Supabase / PostgreSQL 15 / Deno Edge Functions (backend) | Vitest + Testing Library + MSW + Playwright API + Testcontainers + Pact (test tooling) | GitHub Actions (CI) | Docker / Kubernetes (future ephemeral envs)

> Scope: this document defines the Integration Testing architecture only. Unit tests are covered in `00br-unit-testing.md`. Full user-journey end-to-end, load, chaos, and security testing are covered by sibling architecture modules.

---

## 1. Integration Testing Overview

### 1.1 Purpose
Verify that independently-developed modules, APIs, databases, auth, queues, storage, and third-party services collaborate correctly under realistic conditions. Integration tests are the middle layer of the pyramid: broader than unit tests, narrower and faster than end-to-end tests, and the primary defense against contract drift and environment-shaped bugs.

### 1.2 Business goals
- Catch cross-module defects before production, protecting revenue-critical flows (auth, billing, AI runs, webhooks).
- Enable weekly (target: daily) production releases with quantifiable release risk.
- Provide auditable evidence of integration correctness for SOC 2 / ISO 27001 controls.
- Reduce third-party incident blast radius through sandbox-first verification.

### 1.3 Technical goals
- Deterministic, hermetic integration tests using ephemeral Postgres + service virtualization.
- p95 single integration test < 2 s; suite < 10 min in CI on cold cache.
- Zero coupling to shared long-lived environments (no "staging is broken" bottleneck).
- Consumer-driven contracts between frontend, edge functions, public API, SDK.
- One authoritative integration harness across all services; no per-team drift.

### 1.4 Responsibilities
- Validate wire contracts (HTTP, SQL, event payloads).
- Validate RLS policies with realistic role matrices.
- Validate transactional boundaries and data integrity.
- Validate external adapter behavior against provider sandboxes / recorded mocks.
- Publish results and telemetry to CI/CD, observability, and security audit.

### 1.5 Testing scope
In scope: HTTP handlers, edge functions, Postgres + RLS, Storage, Auth flows executed against a real GoTrue-compatible instance, Redis / Kafka behavior (future), Stripe/Paddle sandboxes, Resend sandbox, AI provider sandboxes or recorded fixtures, webhook dispatch and receive paths.
Out of scope: full multi-page user journeys through the browser (E2E), production load, real money movement, real customer data.

### 1.6 Integration strategy
- Runs in three environments: developer laptop (docker-compose stack), pre-merge CI (ephemeral env per PR), nightly (extended matrix, provider sandboxes).
- Owns a single reusable GitHub Actions workflow `integration-tests.yml` composed by every service repo.
- Emits JUnit, coverage, contract, and event telemetry to the observability platform (17, 00bm).

---

## 2. Testing Domain Model

| Entity | Responsibility |
|---|---|
| Integration Test Suite | Grouping of integration test cases sharing an environment profile. |
| Integration Test Case | Single verified interaction across |ge 2 collaborators (API, DB, queue, provider). |
| Integration Scenario | Named Given/When/Then across services. |
| Environment | Reproducible topology (containers, ports, seeded data, feature flags). |
| Dependency | External or internal collaborator the test needs (Postgres, Storage, Stripe sandbox). |
| Contract | Machine-readable interface spec (OpenAPI, Pact, JSON Schema, event schema). |
| API Mock | Deterministic HTTP substitute for out-of-scope services (MSW, WireMock). |
| Service Virtualization | Stateful simulator with programmable behaviors and latencies. |
| Database Fixture | Deterministic SQL / factory-produced seed applied inside a transaction. |
| Event Fixture | Canned event payload replayed onto the bus. |
| Test Execution | One run of a suite in an environment with a config. |
| Coverage Report | Endpoint / handler / policy coverage artifact. |
| Integration Result | Pass/fail/skipped + timing + provider correlation IDs. |
| Test Runner | Vitest (TS), Deno test (edge fn), Playwright API (HTTP), Pact CLI (contracts). |
| Quality Gate | CI policy blocking merge on failure, coverage, or contract regressions. |

---

## 3. Integration Testing Scope

| Boundary | Strategy |
|---|---|
| Frontend to Backend | MSW-backed integration tests exercising React query hooks against recorded / contract-derived responses; nightly run against ephemeral edge functions. |
| Frontend to Auth | Real GoTrue in Docker; test sign-in, refresh, MFA, OAuth callback plumbing. |
| Backend to Database | Testcontainers Postgres; run migrations, execute handlers, assert rows + RLS. |
| Backend to Storage | Real Storage or MinIO fallback; verify upload, signed URLs, ACLs. |
| Backend to Redis | Testcontainers Redis; verify caching, rate limiting, dedup keys. |
| Backend to Kafka | Testcontainers Kafka (Redpanda); verify producers/consumers, retries, DLQ. |
| API to Auth | JWT injection with signed test tokens; verify audience, expiry, tenant claims. |
| API to Permissions | Role matrix tests (`user`, `moderator`, `admin`, `super_admin`) against every endpoint. |
| Billing to Payments | Stripe / Paddle sandbox; verify checkout, webhook signature, proration, refund. |
| Notifications to Email | Resend sandbox / SMTP sink (MailHog); assert template + throttling. |
| Notifications to SMS | Provider sandbox with recorded fixtures for offline runs. |
| Analytics to Database | Real Postgres; verify rollup functions, idempotency, partition routing. |
| AI Platform to Providers | Recorded VCR-style fixtures for deterministic runs; live sandbox nightly. |
| Webhooks to Third-Party | Local receiver + signature verification tests; outbound dispatch retries. |
| SDK to API Platform | Language-specific smoke suites hitting ephemeral API. |
| Administration to Platform | Admin-only endpoint matrix with elevated tokens. |

---

## 4. Integration Test Lifecycle

1. Environment provisioning | `docker compose up` locally, Testcontainers or ephemeral k8s namespace in CI.
2. Dependency initialization | wait for readiness probes (Postgres, Redis, Kafka, auth); fail fast on drift.
3. Fixture loading | migrations, seed data via factories, feature flags set.
4. Test execution | isolated per-test transaction where possible; per-suite schema otherwise.
5. Validation | assert response, DB state, emitted events, external mock calls.
6. Cleanup | rollback transaction, truncate tables, drop container, reset flags.
7. Coverage collection | endpoint hit map + policy coverage + contract compliance.
8. Reporting | JUnit + HTML + contract diff + provider correlation IDs.
9. Regression analysis | compare to baseline; auto-open ticket for new failures.
10. CI verification | quality gates enforce success rate, coverage, contract compatibility.

---

## 5. Integration Architecture

- REST APIs | Playwright APIRequest / supertest-style client against edge functions; schema validated by OpenAPI.
- GraphQL (future) | operation-per-file tests + schema diff gate.
- WebSockets | client harness verifies handshake, auth, subscribe, backpressure.
- Queues | producer test asserts enqueue; consumer test asserts side effect + ack/DLQ.
- Event bus | schema-registry-backed tests; forbid breaking schema changes.
- Storage | upload/download/signed URL/ACL matrix; malware-scan hook stubbed.
- Authentication | real GoTrue; test password, OAuth, MFA, refresh.
- Authorization | role and permission matrix generated from `has_permission` inventory.
- Database transactions | assert commit/rollback semantics, isolation, retry on serialization failure.
- Background workers | trigger and observe via event bus + persisted state.

---

## 6. Service Virtualization and Test Dependencies

| Dependency | Approach |
|---|---|
| Mock APIs | MSW (Node + browser); WireMock for stateful sims. |
| Sandbox environments | Provider-official sandboxes (Stripe, Paddle, Resend) for nightly. |
| Supabase test env | Local Supabase CLI stack + Testcontainers Postgres for schema tests. |
| Database seeding | Factories with fixed seed; migrations applied fresh per env. |
| Payment providers | Stripe CLI + `stripe listen`; Paddle sandbox webhooks tunneled locally. |
| Email | MailHog / Resend sandbox; assert on captured messages. |
| SMS | Provider sandbox + recorded fixtures. |
| AI providers | Recorded HTTP cassettes (`polly.js`-style) for deterministic; live sandbox nightly with drift alerts. |
| Webhook receivers | Local Express listener; signature verification exercised. |
| Feature flags | In-memory flag driver in CI, LaunchDarkly relay in nightly. |

Rule: prefer real containers for owned dependencies (DB, cache, queue), virtualization for third parties, sandboxes for money-adjacent flows.

---

## 7. Relationships

| Peer | Interaction |
|---|---|
| Unit Testing (00br) | Integration tests never re-verify unit-level branches; they focus on collaboration. |
| End-to-End Testing | Feeds prioritized flows to E2E; shares fixtures and factories. |
| CI/CD (00bk) | Integration job is a required check per PR; nightly extended matrix. |
| Monitoring (00bm) | Duration, flake rate, provider error rate exported as metrics. |
| Security Audit (00bq) | RLS matrix results are compliance evidence. |
| Performance (00bp) | Integration benches attached to critical endpoints. |
| API Platform (09) | Contract tests generated from OpenAPI; breaks the build on incompatible change. |
| Analytics (06) | Event-schema tests protect downstream aggregates. |
| Administration (10) | Elevated-token suite validates admin-only surfaces. |
| Future AI testing platform | Consumes contract + coverage telemetry for test generation and prioritization. |

---

## 8. Test Organization

- Feature tests | grouped by product feature (billing, ai-run, webhooks).
- Module tests | grouped by internal module (analytics rollups, notifications engine).
- API tests | one file per endpoint or resource, ordered by HTTP method.
- Database tests | RLS policy suites and SQL function suites.
- Integration contracts | Pact / OpenAPI diffs live under `tests/contracts/`.
- Shared fixtures | canonical seed sets under `tests/fixtures/`.
- Factories | seeded Faker-based factories per aggregate.
- Builders | fluent builders for complex aggregates (Invoice, AiRun, Webhook).
- Reusable utilities | auth token minting, tenant provisioning, event replay helpers.

---

## 9. Folder Structure

```text
tests/
  integration/
    api/
    db/
    auth/
    billing/
    notifications/
    ai/
    webhooks/
    sdk/
  contracts/
    openapi/
    pact/
    events/
  fixtures/
  factories/
  builders/
  mocks/
  virtualization/       # WireMock mappings, MSW handlers, cassettes
  helpers/              # token mint, tenant seed, event replay
  reports/              # generated, gitignored
  coverage/             # generated, gitignored
  config/               # per-runner + per-env configs
  documentation/        # ADRs, conventions, runbooks
  shared/               # cross-runner utilities
```

- `integration/` groups tests by feature so ownership maps to CODEOWNERS.
- `contracts/` is versioned and reviewed like production code; breaking diffs block PRs.
- `virtualization/` stores deterministic third-party behavior definitions.
- `helpers/` centralizes auth token minting and tenant seeding to avoid duplication.

---

## 10. Validation Rules

- API contracts | responses validated against OpenAPI; requests validated against schema.
- Database state | assert row counts, columns, and RLS visibility per role.
- Authentication | assert token audience, expiry, refresh, session invalidation.
- Permissions | every endpoint verified against full role matrix; missing coverage fails CI.
- Data integrity | foreign keys, unique constraints, cascades explicitly tested.
- Events | payload validated against schema registry; ordering asserted where required.
- Third-party responses | virtualization must respond within realistic latency bands.
- Environment configuration | required env vars validated at boot; missing vars fail loudly.

Enforced by lint (`eslint-plugin-vitest`, custom rules) + `spectral` on OpenAPI + Pact broker gate.

---

## 11. Quality Standards

| Standard | Target |
|---|---|
| Endpoint coverage | 100% of public + admin endpoints have at least one happy + one negative test. |
| Integration success rate | |ge 99.5% (flake budget < 0.5%). |
| API compatibility | zero unapproved breaking changes; Pact verification required. |
| Dependency isolation | zero shared mutable resources across suites. |
| Data integrity | zero cross-test data leakage; enforced by per-test schema/transaction. |
| Error handling | negative-path coverage |ge 60% of positive-path count. |
| Maintainability | fixtures shared via factories, not copied. |
| Review | contract changes require QA + owning-service reviewer. |

---

## 12. Performance

- Parallel execution | Vitest workers + suite-level parallelism in CI matrix.
- Containerized envs | Testcontainers with image pinning + local registry mirror.
- Ephemeral envs | one k8s namespace per PR when introduced; TTL 4 h.
- Selective testing | affected-graph via Turborepo / Nx; changed contracts always run.
- Dependency reuse | shared container pool with per-test schema isolation for Postgres.
- Resource optimization | reuse warm containers within a job; cold-start budget < 30 s.
- CI optimization | sharded matrix; cache Docker layers + Vitest cache.
- Scheduling | fast suite on PR, extended sandbox suite nightly, provider drift check hourly.

---

## 13. Reporting

- Integration results | JUnit XML + HTML rollup; PR comment summary.
- API coverage | endpoint hit map with method + role coverage.
- Dependency health | uptime of provider sandboxes; drift alerts.
- Trends | duration, flake, coverage timeseries in observability.
- Regression | diff vs main baseline; auto-open Jira with owning team.
- Quality gates | pass/fail summary per gate visible on PR.
- Build status | per-service badge in README.
- Environment status | live status page for ephemeral envs.

---

## 14. Logging

- Integration logs | structured JSON with test id, correlation id, tenant id.
- API logs | request/response captured on failure; scrubbed of secrets.
- Database logs | slow query log + statement trace on failure.
- Dependency logs | container logs archived on failure only.
- Execution logs | duration, worker id, seed, container digests.
- Failure diagnostics | assembled dossier: logs + fixture + response + provider correlation id.
- CI logs | annotated with GitHub problem matchers.
- Audit logs | run metadata (commit, actor, env, result) persisted to observability for compliance.

---

## 15. Event-Driven Operations

| Event | Consumer |
|---|---|
| `integration.started` | Live dashboard, CI progress. |
| `integration.passed` | Metrics counter, coverage merge. |
| `integration.failed` | PR annotator, on-call notifier if on main. |
| `contract.validation_failed` | Contract owner, API platform team. |
| `dependency.unavailable` | SRE on-call, incident channel; auto-retries with backoff. |
| `quality_gate.failed` | Block merge, notify author + reviewers. |
| `environment.provisioned` | Test scheduler; releases held tests. |
| `regression.detected` | Release manager, feature owner. |

Transport: GitHub Actions job outputs today; Kafka `qa.events` when platform matures. Consumers include CI/CD, observability, security audit, and the future AI testing platform.

---

## 16. Testing Strategy

- API integration | happy path + auth + validation + rate-limit + error-envelope + pagination.
- Database integration | migration up/down, RLS per role, function outputs, transaction semantics.
- Authentication | login, refresh, MFA, OAuth callback, session invalidation.
- Authorization | full role x endpoint matrix; forbid missing coverage.
- Contract tests | consumer-driven (Pact) between frontend/SDK and edge functions/public API.
- Event-driven | producer-consumer round-trips, ordering, retries, DLQ, idempotency keys.
- Negative | invalid payloads, missing scopes, tampered signatures, replayed webhooks.
- Regression | every production incident yields a permanent integration test.

---

## 17. Scalability

- Thousands of tests | sharded across CI runners; artifact merge post-run.
- Enterprise teams | ownership via CODEOWNERS per test directory.
- Distributed systems | contract testing scales linearly with service count.
- Microservices | each service publishes and verifies its own pacts.
- Global environments | ephemeral envs provisioned in nearest region.
- Containerized testing | Testcontainers today, k8s Jobs at scale.
- Parallel execution | worker count sized to CI vCPUs; container pool sized to worker count.
- Monorepo | affected-graph gates unnecessary suites; changed contracts always run.

---

## 18. Common Anti-Patterns

| Anti-pattern | Avoidance |
|---|---|
| Testing everything end-to-end | Reserve E2E for user journeys; verify collaboration at integration layer. |
| Ignoring API contracts | Enforce Pact + OpenAPI diff gate. |
| Using production services | Ban prod credentials from CI; secret scanning + policy. |
| Shared test data | Per-test tenant/user; per-test schema or transaction. |
| Flaky tests | Root-cause and fix or quarantine within 24 h; ban blanket retries. |
| Poor env isolation | One env per PR; no shared mutable staging. |
| No cleanup | Enforce rollback/truncate hooks; leak detection on container teardown. |
| Weak error validation | Assert error envelope shape, code, and observability side effects. |

---

## 19. Enterprise Best Practices

- Contract-first development; contracts reviewed like APIs.
- Own your test data; factories over fixtures over dumps.
- Ephemeral, hermetic environments; never share.
- Quality gates are required, not advisory.
- Fast feedback under 10 minutes for PR gate.
- Nightly extended matrix against real provider sandboxes.
- Observability parity: tests emit the same signals as production.
- DevSecOps: secret scanning, signature verification, RLS matrix, dependency scan gate the merge.
- Runbooks for common failures shipped in `tests/documentation/`.

---

## 20. Implementation Roadmap

### Phase 1 | Foundation (weeks 1-2)
- Objectives: baseline runner, Postgres via Testcontainers, MSW, factories.
- Deliverables: `tests/integration/` skeleton, CI job, seed helpers.
- Dependencies: CI/CD (00bk), Unit Testing (00br).
- Priority: P0. Complexity: medium.
- Checklist: green suite, ephemeral Postgres per job, deterministic seeds.

### Phase 2 | Auth + RBAC matrix (weeks 3-4)
- Deliverables: real GoTrue in docker-compose, token minting helper, full role matrix generator.
- Priority: P0. Complexity: medium.
- Checklist: every endpoint hit by every role; RLS violations caught.

### Phase 3 | API contracts (weeks 5-6)
- Deliverables: OpenAPI diff gate, Pact broker, consumer tests for frontend + SDK.
- Priority: P0. Complexity: medium.
- Checklist: breaking API change blocks PR.

### Phase 4 | Third-party sandboxes (weeks 7-9)
- Deliverables: Stripe/Paddle/Resend/AI provider harnesses; cassettes for offline.
- Priority: P1. Complexity: high.
- Checklist: nightly sandbox suite green; provider drift alerts wired.

### Phase 5 | Events + queues (weeks 10-12)
- Deliverables: Redpanda/Redis containers, schema registry, DLQ tests.
- Priority: P1. Complexity: high.
- Checklist: producer-consumer round trips; retries + DLQ validated.

### Phase 6 | Ephemeral k8s envs (weeks 13-16)
- Deliverables: per-PR namespace, TTL controller, cost budget.
- Priority: P2. Complexity: high.
- Checklist: PR gate under 10 min; cost per PR within budget.

### Phase 7 | Reporting + observability (weeks 17-18)
- Deliverables: dashboards, flake tracker, weekly QA report.
- Priority: P1. Complexity: medium.
- Checklist: on-call rotation for build health; SLOs published.

### Phase 8 | AI-assisted (2027+)
- Deliverables: test generation from OpenAPI, intelligent selection, self-healing envs.
- Priority: P3. Complexity: high.
- Checklist: measurable defect-catch improvement vs baseline.

---

## 21. Future Readiness

- AI-generated integration tests | seeded from OpenAPI + traffic samples; human-reviewed.
- Autonomous contract validation | continuous verification against production traffic mirrors.
- Intelligent dependency virtualization | ML-tuned latency and error injection.
- Predictive failure detection | forecast integration risk per PR from diff + history.
- Self-healing environments | auto-recreate failed containers, retry with jitter, quarantine flaky suites.
- AI-assisted RCA | failure dossier summarized with likely root cause and owner.
- Continuous compatibility | pact broker + schema registry gate for every deploy.
- Autonomous quality gates | threshold tuning from historical signal.
- Multi-cloud infrastructure | ephemeral envs across regions/providers for DR parity.
- Fully autonomous QE | closed-loop generation, execution, prioritization with human oversight.

---

## 22. Non-goals

- End-to-end browser journeys (dedicated module).
- Load, stress, soak, chaos (performance / resilience modules).
- Manual exploratory testing (QA process doc).
- Production data validation (data quality module).

---

## 23. Open questions

- Pact broker: self-hosted vs. PactFlow SaaS.
- WireMock vs. Prism for stateful third-party sims.
- Standard container runtime in CI: Docker-in-Docker vs. rootless Podman.
- Ownership and SLA for shared `@doctools/integration-testing` internal package.
