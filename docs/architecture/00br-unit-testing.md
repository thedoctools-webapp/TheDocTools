# Unit Testing Architecture

Owner: Principal Test Architecture / Quality Engineering
Audience: QA engineers, software engineers, test automation engineers, DevOps, platform engineering
Horizon: 2026 | 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 (frontend) | Supabase / PostgreSQL 15 / Deno Edge Functions (backend) | Vitest + Testing Library + MSW (test tooling) | GitHub Actions (CI)

> Scope: this document defines the Unit Testing architecture only. Integration, end-to-end, load, and chaos testing are covered by sibling architecture modules.

---

## 1. Unit Testing Overview

### 1.1 Purpose
Validate every individual software unit (function, hook, component, service, policy, edge function handler) in complete isolation so that defects are caught at the earliest, cheapest layer of the test pyramid. Unit tests are the primary correctness contract of every module in this SaaS platform.

### 1.2 Business goals
- Reduce production defect escape rate by |ge 80% versus untested baseline.
- Enable safe daily deploys through automated regression prevention.
- Shorten mean time to detect (MTTD) of code defects to seconds (developer laptop) instead of hours (staging).
- Protect enterprise SLAs and audit posture (SOC 2, ISO 27001 evidence of QA controls).
- Improve engineer throughput by replacing manual QA cycles with automated verification.

### 1.3 Technical goals
- Deterministic, hermetic, fast (< 5 ms median per test) unit tests.
- |ge 80% statement, |ge 75% branch coverage on business-critical modules; |ge 90% on billing, auth, permissions, AI orchestration.
- Zero external network, filesystem, or clock dependencies inside unit tests.
- Full suite < 90 s locally (watch mode < 1 s per change) and < 5 min in CI on cold cache.
- Single, versioned test runner and mocking stack across frontend, backend, and shared libraries.

### 1.4 Responsibilities
- Prove correctness of pure logic and small units.
- Prevent regressions via CI quality gates.
- Document intended behavior through executable specifications.
- Provide fast feedback loop to developers (< 2 s watch cycle).
- Emit coverage, timing, and quality telemetry to the observability platform.

### 1.5 Testing scope
In scope: functions, classes, React components, custom hooks, contexts, reducers, selectors, validators, mappers, adapters, edge function handlers (pure logic paths), SQL helper functions (via pgTAP where practical).
Out of scope: multi-service integration, full user journeys, real Supabase network calls, real Stripe/Paddle calls, real AI provider calls.

### 1.6 Integration strategy
- Runs in three environments: developer laptop (watch), pre-push git hook (changed files), CI (full suite + coverage + mutation sample).
- Publishes results to CI/CD (module 00bk), observability (17), and security audit (00bq) as compliance evidence.

---

## 2. Testing Domain Model

| Entity | Responsibility |
|---|---|
| Test Suite | Logical grouping of test cases for a single unit or feature; owns setup/teardown. |
| Test Case | Single behavioral assertion of one unit under one scenario. |
| Test Scenario | Named condition (Given/When/Then) exercised by a test case. |
| Test Fixture | Deterministic, reusable input state (data, DOM, mocked env) prepared before execution. |
| Mock | Replacement object with programmable behavior + call verification. |
| Stub | Replacement returning canned values, no verification. |
| Spy | Wrapper that records calls to a real implementation. |
| Fake | Lightweight working substitute (e.g., in-memory repository). |
| Assertion | Verifiable expectation on state, return, or interaction. |
| Coverage Report | Machine-readable artifact (lcov, json-summary) with line/branch/function/statement metrics. |
| Test Result | Pass/fail/skipped status + duration + error snapshot. |
| Test Runner | Executor (Vitest for TS, Deno test for edge functions, pgTAP for SQL). |
| Test Configuration | Declarative config (env, timeouts, reporters, coverage thresholds). |
| Test Data | Factory- or builder-produced deterministic input. |
| Test Execution | A single run of a suite in a runner with a config. |
| Quality Gate | CI policy that blocks merge when thresholds fail. |

---

## 3. Testing Scope by Layer

| Layer | Strategy |
|---|---|
| Frontend components | Render with Testing Library; assert on accessible roles/text; snapshot only for stable primitives. |
| Custom hooks | `renderHook` + act; assert state transitions and side effects via mocks. |
| React context | Test provider + consumer pair with fake dependencies. |
| Utility functions | Pure input/output tests; property-based tests (fast-check) for invariants. |
| API services (client) | Mock `supabase-js` and edge function `fetch` via MSW; assert request shape and error handling. |
| Business logic | Extract to pure functions; test in complete isolation. |
| Validation layer | Zod schemas: valid/invalid/boundary cases including i18n error messages. |
| Auth logic | Mock `supabase.auth`; test session parsing, refresh handling, redirect rules. |
| Permissions / RBAC | Table-driven tests for `has_role` / `has_permission` wrappers; policy tests via pgTAP. |
| Role management | State-machine tests for role transitions. |
| Notifications | Test template rendering, throttling, dedup keys with fake time. |
| Billing engine | Deterministic tests over price math in integer minor units, coupon, proration. |
| Analytics engine | Test aggregator functions with fixed windows and fake clock. |
| Storage services | Fake storage adapter; assert bucket/path derivation and content-type. |
| AI platform | Mock provider clients; assert prompt assembly, tool routing, credit accounting. |
| Shared libraries | Highest coverage bar (|ge 95%); breaking changes gated on mutation score. |

---

## 4. Unit Test Lifecycle

1. Test planning | derive test cases from acceptance criteria and code contract.
2. Test design | Given/When/Then; one behavior per test; AAA (Arrange, Act, Assert).
3. Fixture preparation | factories/builders produce minimal deterministic state.
4. Dependency mocking | replace external collaborators via DI seam or module mocks.
5. Execution | runner isolates each test; fake timers and stable seeds.
6. Assertions | value + interaction + negative expectations; no snapshot-only tests for logic.
7. Coverage collection | v8 provider produces lcov + json-summary per run.
8. Reporting | JUnit XML + HTML + coverage badges published as CI artifacts.
9. Regression validation | diff coverage on PR; flaky retries disabled by default.
10. CI verification | quality gates enforce thresholds; failures block merge.

---

## 5. Test Architecture

- Pure function testing | first-class; extract logic out of components/handlers.
- Dependency injection | constructor / factory / hook parameter seams; no service locators.
- Mock services | one interface, one fake per bounded context, shared in `tests/mocks/`.
- Repository testing | test against fake repository; real repository tested at integration layer.
- Service layer testing | inject fakes for repos, clock, id generator, logger.
- Controller / edge function testing | invoke handler with synthetic `Request`; assert `Response`.
- Validation testing | schema-first, exhaustive positive/negative matrix.
- Utility testing | property-based for algorithmic invariants; example-based for edge cases.
- Configuration testing | assert defaults, overrides, and invalid config rejections.
- Error handling testing | assert typed errors, messages, and observability side effects.

---

## 6. Mocking Strategy

| Concern | Approach |
|---|---|
| API calls | MSW request handlers per test file; deny-by-default for un-mocked routes. |
| Supabase client | Thin wrapper `src/lib/db.ts`; tests import a fake implementing the same interface. |
| Auth | Fake `AuthProvider` and mock `supabase.auth.getSession/onAuthStateChange`. |
| Database | Fakes for unit; pgTAP + ephemeral Postgres containers for policy/DB unit tests. |
| Storage | In-memory `StorageAdapter` fake. |
| Third-party (Stripe, Paddle, Resend, AI providers) | HTTP mocks via MSW; typed SDK fakes for compile-time safety. |
| Timers | `vi.useFakeTimers()`; never `setTimeout` in tests. |
| Env vars | `vi.stubEnv`; restored in `afterEach`. |
| Config | Inject config objects; no reads from `process.env` inside units. |

Rule: mock at the boundary of the unit under test, never mock the unit itself, never mock language primitives.

---

## 7. Relationships

| Peer | Interaction |
|---|---|
| CI/CD (00bk) | Test job is a required check; publishes JUnit + coverage. |
| Monitoring (00bm) | Coverage %, flake rate, and duration exported as metrics. |
| Security audit (00bq) | Coverage of security-critical modules is a compliance control. |
| Performance (00bp) | Micro-benchmarks colocated with unit tests using `bench()`. |
| API platform (09, 00f) | Handler-level unit tests validate contract enforcement. |
| Administration (10) | Admin-only paths require dedicated permission unit tests. |
| Analytics (06) | Event emitter unit tests protect schema stability. |
| GitHub Actions | Reusable workflow `unit-tests.yml` invoked by every service. |
| Future AI testing platform | Emits per-test metadata for AI test-selection and generation. |

---

## 8. Test Organization

- Feature-based | tests live next to source (`Component.test.tsx`) for locality.
- Module-based | cross-cutting tests (config, logger) live in `tests/unit/<module>/`.
- Shared fixtures | `tests/fixtures/` versioned JSON/TS builders.
- Reusable mocks | `tests/mocks/{supabase,stripe,paddle,ai,storage}.ts`.
- Common assertions | `tests/assertions/` (e.g., `expectValidationError`).
- Test utilities | `tests/helpers/` (`renderWithProviders`, `createTestUser`).
- Factories | `tests/factories/` (Faker with fixed seed).
- Builders | fluent builders for aggregates (e.g., `InvoiceBuilder().withCoupon(...).build()`).

---

## 9. Folder Structure

```text
tests/
  unit/
    frontend/
    backend/
    shared/
  fixtures/
  mocks/
  factories/
  builders/
  helpers/
  assertions/
  coverage/            # generated, gitignored
  reports/             # generated, gitignored
  config/              # vitest.*.ts, deno.jsonc test profiles
  shared/              # cross-runner utilities
  documentation/       # test conventions, examples, ADRs
```

Colocated `*.test.ts(x)` remain the default for feature code; `tests/unit/**` holds tests that cannot live next to source (edge functions, SQL, cross-module).

---

## 10. Validation Rules

- Naming | `describe('<Unit>')` + `it('does X when Y')`; no `it('works')`.
- Assertions | at least one meaningful assertion; forbid `expect(true).toBe(true)` outside `example.test.ts`.
- Coverage | PR fails if diff coverage < 80% on changed lines.
- Fixtures | must be pure and deterministic; no `Date.now()`, `Math.random()`.
- Mocks | reset in `afterEach`; forbid module-level stateful mocks.
- Factories | seeded RNG; no I/O.
- Dependencies | forbid importing production singletons; require injection.
- Isolation | forbid shared mutable state across tests; parallel-safe.

Enforced by ESLint plugin `eslint-plugin-vitest` + custom rules + CI lint step.

---

## 11. Quality Standards

| Standard | Target |
|---|---|
| Line coverage | |ge 80% overall, |ge 90% security/billing/AI |
| Branch coverage | |ge 75% overall |
| Cyclomatic complexity per unit | |le 10 (measured, not tested) |
| Mutation score (Stryker, sampled) | |ge 60% on critical packages |
| Naming | AAA + Given/When/Then in description |
| Assertion quality | behavior-based, not implementation-based |
| Maintainability | one behavior per test; DRY via factories, not shared state |
| Readability | test reads like the spec; no cleverness |
| Review | test diff reviewed with same rigor as production code |

---

## 12. Performance

- Parallel execution | Vitest thread pool; per-file isolation.
- Incremental | `vitest --changed` locally, `--related` in pre-push.
- Selective | Turborepo / Nx affected graph in CI monorepo.
- Caching | Vitest cache + CI cache keyed by lockfile + config hash.
- Execution optimization | avoid heavy providers; render minimum tree.
- Memory | teardown DOM after each test; avoid global module state.
- CI optimization | shard by file count across runners; upload merged coverage.
- Resource | one test |le 50 ms p95; whole suite |le 5 min CI cold.

---

## 13. Reporting

- Coverage | HTML + lcov + json-summary uploaded per run; delta on PR.
- Failures | JUnit XML consumed by CI UI; error grouping by fingerprint.
- Duration | per-test and per-file histograms; slowest 20 published weekly.
- Trends | coverage/flake/duration timeseries in observability.
- Quality gates | pass/fail summary posted as PR comment.
- Regression | diff report vs main branch baseline.
- Module health | per-module scorecard (coverage, flake, complexity).
- Build status | badges in README per package.

---

## 14. Logging

- Test logs | captured per test, printed only on failure.
- Assertion logs | rich diff output (Vitest default).
- Execution logs | duration, worker id, seed value.
- Coverage logs | files without coverage, uncovered branches.
- CI logs | annotated with GitHub Actions problem matchers.
- Failure diagnostics | stack + last 20 lines of test log + serialized fixture.
- Debug | opt-in via `DEBUG=` env; stripped in CI unless failure.
- Audit | test run metadata (commit, actor, duration, result) persisted to observability for compliance evidence.

---

## 15. Event-Driven Operations

| Event | Consumer |
|---|---|
| `test.started` | Live dashboard, CI progress. |
| `test.passed` | Metrics counter; coverage merge. |
| `test.failed` | PR annotator, Slack alert if on main. |
| `coverage.generated` | Coverage service, PR bot. |
| `regression.detected` | Release gate, on-call notifier. |
| `quality_gate.failed` | Block merge, notify author + reviewer. |
| `build.blocked` | Release manager, incident channel if repeated. |
| `test_suite.completed` | Aggregator: publishes final artifact set. |

Transport: GitHub Actions job outputs today; Kafka `qa.events` topic when platform matures.

---

## 16. Testing Strategy

- Positive | happy-path expected behavior.
- Negative | invalid inputs, unauthorized calls, downstream failures.
- Boundary | min/max, empty, single-element, off-by-one.
- Edge cases | timezone shifts, DST, unicode, RTL, huge inputs (bounded).
- Exception | expected typed errors and unexpected error propagation.
- Mutation | Stryker on critical packages nightly; findings tracked as debt.
- Regression | every fixed bug ships with a failing-then-passing unit test.
- Deterministic | fixed seeds, fake clocks, no network, no filesystem.

---

## 17. Scalability

- Thousands of tests | sharded execution; median file < 500 ms.
- Millions of assertions | streaming reporters; avoid in-memory accumulation.
- Enterprise teams | codeowners per test directory; ownership scorecards.
- Multi-repo | shared internal `@doctools/testing` package (helpers, fakes).
- Distributed CI | matrix + shard strategy; artifact merge at end.
- Parallel | thread pool sized to CI vCPUs; leak detection enabled.
- Monorepo | Turborepo / Nx affected graph gates unnecessary work.
- Microservices | each service ships its own suite + reusable workflow.

---

## 18. Common Anti-Patterns

| Anti-pattern | Avoidance |
|---|---|
| Testing multiple units together | Extract collaborators behind interfaces; test one unit. |
| Over-mocking | Prefer fakes; mock only at boundaries. |
| Brittle tests | Assert on behavior, not implementation details / DOM structure. |
| Duplicate test logic | Extract factories, builders, custom matchers. |
| Shared mutable state | Reset per test; ban module-level fixtures. |
| Poor naming | Enforce lint rule for descriptive `it(...)`. |
| Ignoring edge cases | Coverage + mutation gate reveals gaps. |
| Low coverage | Diff coverage gate on PR + module scorecards. |
| Snapshot-only tests | Allowed only for stable presentational primitives. |
| Time/network flakiness | Fake timers, MSW, seeded RNG mandatory. |

---

## 19. Enterprise Best Practices

- Treat tests as production code (review, refactor, own).
- One behavior per test; readable Given/When/Then.
- TDD for pure logic and bug fixes; test-after acceptable for UI plumbing.
- BDD phrasing at the `describe/it` layer for shared vocabulary with product.
- Quality gates | required, not advisory.
- Maintainability | factories/builders over duplication; helpers over cleverness.
- Developer experience | < 2 s watch feedback; friendly failure messages.
- Scalability | sharding, caching, affected graph.
- Operational excellence | flake budget, weekly quality review, mutation debt tracked.

---

## 20. Implementation Roadmap

### Phase 1 | Foundation (weeks 1-2)
- Objectives: standardize runner, config, coverage.
- Deliverables: Vitest config, `tests/` skeleton, coverage in CI, ESLint plugin.
- Dependencies: CI/CD (00bk).
- Priority: P0. Complexity: low.
- Checklist: green suite, coverage report artifact, PR check required.

### Phase 2 | Mocking + fixtures (weeks 3-4)
- Deliverables: MSW handlers, Supabase fake, factories, builders, seeded RNG.
- Priority: P0. Complexity: medium.
- Checklist: zero network calls in unit suite; deterministic runs across 10 consecutive CI executions.

### Phase 3 | Coverage + quality gates (weeks 5-6)
- Deliverables: thresholds enforced, diff coverage bot, module scorecards.
- Priority: P0. Complexity: medium.
- Checklist: PRs blocked below thresholds; scorecards visible in dashboard.

### Phase 4 | Backend + edge functions (weeks 7-8)
- Deliverables: Deno test profile, handler test kit, pgTAP for RLS unit tests.
- Priority: P1. Complexity: medium.
- Checklist: critical policies covered; edge function handlers |ge 85%.

### Phase 5 | Performance + parallelization (weeks 9-10)
- Deliverables: sharded CI, cache, affected graph.
- Priority: P1. Complexity: medium.
- Checklist: CI cold |le 5 min; warm |le 2 min.

### Phase 6 | Mutation testing (weeks 11-12)
- Deliverables: Stryker nightly on critical packages; debt board.
- Priority: P2. Complexity: high.
- Checklist: |ge 60% mutation score on billing/auth/AI.

### Phase 7 | Reporting + observability (weeks 13-14)
- Deliverables: metrics export, flake tracker, weekly quality report.
- Priority: P1. Complexity: medium.
- Checklist: dashboards live, on-call rotation for build health.

### Phase 8 | AI-assisted testing (2027+)
- Deliverables: AI test generation on PR, intelligent selection, self-healing.
- Priority: P3. Complexity: high.
- Checklist: measurable defect-catch improvement vs baseline.

---

## 21. Future Readiness

- AI-generated unit tests | scaffold from function signatures + examples; human-reviewed.
- AI-based optimization | prune redundant tests using coverage + mutation overlap.
- Intelligent prioritization | run tests most likely to fail first (ML on history).
- Mutation testing automation | continuous mutation on changed files.
- Autonomous regression detection | compare behavior across commits.
- Self-healing tests | auto-update selectors/snapshots for known-safe refactors, gated by human approval.
- Predictive quality analysis | forecast defect risk per PR from diff + test signals.
- Continuous quality intelligence | unified QA data lake feeding dashboards.
- AI-assisted code review | test-gap suggestions inline on PRs.
- Autonomous SQE | closed-loop generation, execution, and prioritization with human oversight.

---

## 22. Non-goals

- End-to-end user journey testing (separate module).
- Load, stress, soak, chaos testing (performance / resilience modules).
- Manual exploratory testing (QA process doc).
- Contract testing across services (integration testing module).

---

## 23. Open questions

- Adopt Stryker vs. custom mutation harness on Deno edge functions?
- Standardize on Testing Library queries only, or allow `data-testid` escape hatch?
- Introduce Playwright component tests for complex UI units, or stay Vitest-only?
- Owner and SLA for the shared `@doctools/testing` internal package.
