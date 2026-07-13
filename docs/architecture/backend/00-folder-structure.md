# TheDocTools | Enterprise Backend Folder Structure Blueprint

Status: Phase 1 | Prompt 03 deliverable
Owners: Principal Software Architect, Platform Engineering, DevOps, SRE
Target stack: NestJS + TypeScript + Prisma + PostgreSQL + Redis + BullMQ; Docker/K8s/Terraform; OTel/Prom/Grafana/Loki/Sentry
Shape: pnpm/Turborepo monorepo, modular monolith today, microservice-ready tomorrow.

This blueprint defines directory shape, ownership, and dependency rules. No source code, no placeholders without justification.

Note on the current project: the running TheDocTools app is a Vite/React client backed by Lovable Cloud (managed Postgres + edge functions). This document defines the target enterprise backend layout that the codebase will migrate into as server-side surfaces graduate out of edge functions. Nothing here contradicts the client-side privacy constraint: server modules host only what must run server-side (auth, billing, AI orchestration, admin, webhooks, audit).

---

## 1. Executive Summary

Goals
- One repository, many deployables. Modular monolith first; each module can be extracted into a service without a rewrite.
- Business-domain-first folders. Technical concerns are cross-cutting and live in `shared/` or `core/`, not at the top.
- Strict dependency direction: `apps -> modules -> core/shared -> infrastructure`. No back-edges.
- API-first, event-driven, test-first. Every module exposes contracts (OpenAPI + async event schemas) that are versioned and consumer-verified.

Non-goals
- Distributed tracing across N services at day one. OTel is wired, but a single deploy is the norm until traffic demands a split.
- Micro-frontends. The React app is separate and stays that way.

---

## 2. Monorepo Structure

```text
thedoctools/
├── apps/                         # deployable units
│   ├── api/                      # NestJS HTTP + GraphQL gateway (public + internal)
│   ├── worker/                   # BullMQ workers, schedulers, outbox pump
│   ├── admin-api/                # internal-only admin surface (separate deploy, stricter authz)
│   ├── webhooks/                 # inbound webhook ingress (Stripe, providers)
│   ├── ai-runner/                # long-running AI job runner (GPU/large-mem pool)
│   ├── edge/                     # Cloudflare/edge functions (short, stateless)
│   └── web/                      # existing React app (Vite) - kept for reference only, not built here
├── packages/                     # shared libraries (published internally)
│   ├── contracts/                # OpenAPI, JSON Schema, Zod, event contracts, SDK types
│   ├── sdk-ts/                   # generated TS SDK for public API
│   ├── sdk-py/                   # generated Python SDK
│   ├── core-domain/              # shared domain primitives (Money, Email, Slug, Result)
│   ├── core-errors/              # AppException, ProblemDetails, error codes
│   ├── core-logging/             # structured logger, OTel context
│   ├── core-config/              # typed config loader, env schema
│   ├── core-auth/                # JWT/session verifier, role/permission types
│   ├── core-cache/               # Redis client + cache primitives
│   ├── core-db/                  # Prisma client factory, migration helpers, tenancy guard
│   ├── core-events/              # event bus abstraction, outbox contracts
│   ├── core-queue/               # BullMQ wrappers, job schema
│   ├── core-storage/             # S3/R2/MinIO adapters
│   ├── core-search/              # PG FTS + pgvector helpers, RRF fusion
│   ├── core-observability/       # OTel spans, metrics, Sentry init
│   ├── core-testing/             # factories, fakers, test containers helpers
│   └── eslint-config/            # shared lint + tsconfig bases
├── infra/                        # infrastructure as code
│   ├── terraform/                # cloud resources (per env stack)
│   ├── kubernetes/               # base manifests
│   ├── helm/                     # helm charts per app
│   ├── docker/                   # Dockerfiles, compose stacks (dev/test)
│   ├── env/                      # per-env configuration (non-secret)
│   └── policies/                 # OPA/Gatekeeper policies, network policies
├── ops/                          # runbooks, SLOs, dashboards, alerts
│   ├── dashboards/
│   ├── slo/
│   ├── runbooks/
│   ├── incident-templates/
│   └── log-drain/
├── tests/                        # cross-cutting test suites
│   ├── contract/                 # Pact provider/consumer suites
│   ├── e2e/                      # Playwright API/E2E
│   ├── load/                     # k6 scripts
│   └── security/                 # ZAP, semgrep configs
├── tools/                        # dev-only CLIs and codegen
│   ├── codegen/                  # OpenAPI, Prisma, SDK generators
│   ├── scripts/                  # dev + CI scripts (bash/ts)
│   └── generators/               # nest module scaffolder
├── docs/                         # documentation (see section 15)
├── .github/                      # CI/CD workflows, CODEOWNERS, issue templates
├── .changeset/                   # release notes and versioning
├── turbo.json / nx.json          # task graph
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── package.json
└── README.md
```

Ownership
- `apps/*`: one team per app (Platform, AI, Admin, Payments).
- `packages/core-*`: Platform Engineering.
- `packages/contracts`: owned jointly by API and consuming teams; changes require CODEOWNERS review.
- `infra/`, `ops/`: DevOps + SRE.

---

## 3. Backend Structure (per NestJS app, e.g. `apps/api/`)

```text
apps/api/
├── src/
│   ├── main.ts                   # bootstrap only
│   ├── app.module.ts             # composition root; imports domain modules
│   ├── config/                   # env loading, validation, feature flags binding
│   ├── core/                     # cross-cutting Nest wiring
│   │   ├── filters/              # exception filters (Problem+JSON)
│   │   ├── guards/               # AuthGuard, RolesGuard, TenantGuard
│   │   ├── interceptors/         # logging, timeout, idempotency, cache
│   │   ├── pipes/                # ZodValidationPipe, TrimPipe
│   │   ├── decorators/           # @CurrentUser, @Tenant, @Roles, @IdempotencyKey
│   │   ├── middleware/           # request-id, correlation, rate-limit binding
│   │   └── health/               # /healthz, /readyz, /livez
│   ├── modules/                  # business domains (see section 4)
│   │   ├── identity/
│   │   ├── tenancy/
│   │   ├── authz/
│   │   ├── tools/
│   │   ├── cms/
│   │   ├── media/
│   │   ├── search/
│   │   ├── ai/
│   │   ├── billing/
│   │   ├── notifications/
│   │   ├── integrations/
│   │   ├── analytics/
│   │   ├── compliance/
│   │   ├── community/
│   │   ├── admin/
│   │   └── marketplace/
│   ├── infrastructure/           # adapters implementing ports declared in modules
│   │   ├── database/             # Prisma module, tenancy interceptor, transactional decorator
│   │   ├── cache/                # Redis
│   │   ├── queue/                # BullMQ producer bindings
│   │   ├── storage/              # R2/S3/MinIO adapters
│   │   ├── search/               # PG FTS + pgvector clients
│   │   ├── messaging/            # event bus (in-proc today, NATS/Kafka tomorrow)
│   │   ├── ai-gateway/           # Lovable AI Gateway / OpenAI / Anthropic clients
│   │   ├── email/                # provider adapters
│   │   ├── telemetry/            # OTel, Sentry init
│   │   └── secrets/              # secret manager clients
│   ├── api/                      # HTTP transport composition
│   │   ├── rest/                 # v1 controllers grouped by domain (thin, delegate only)
│   │   ├── graphql/              # federation-ready schema (optional, deferred)
│   │   ├── webhooks/             # signed inbound webhook controllers
│   │   ├── openapi/              # doc generation + serve
│   │   └── docs/                 # per-endpoint markdown fragments
│   └── cli/                      # nest-commander scripts (backfills, one-off)
├── test/                         # jest e2e for this app only
├── nest-cli.json
├── tsconfig.json
├── package.json
└── Dockerfile
```

Why
- `modules/` is business-first. `infrastructure/`, `core/`, `api/` are all support for the modules.
- Controllers live under `api/rest/` and are thin: they only bind routes to module services. This lets us later swap NestJS or move a module to its own service without dragging HTTP concerns.
- `cli/` avoids one-off scripts scattered around the repo.

---

## 4. Module Template

```text
modules/<domain>/
├── <domain>.module.ts            # Nest module wiring
├── domain/                       # pure domain (no framework imports)
│   ├── entities/                 # aggregates, value objects
│   ├── events/                   # domain events (past-tense)
│   ├── errors/                   # domain-specific errors
│   ├── policies/                 # invariants, specifications
│   └── services/                 # domain services (pure)
├── application/                  # use cases (orchestration)
│   ├── commands/                 # write use cases (one class per action)
│   ├── queries/                  # read use cases
│   ├── handlers/                 # event handlers
│   ├── sagas/                    # long-running processes
│   ├── ports/                    # interfaces: Repository, Publisher, Gateway
│   └── dto/                      # input/output DTOs (Zod schemas)
├── infrastructure/               # adapters implementing ports
│   ├── persistence/              # Prisma repositories, mappers
│   ├── messaging/                # publishers, subscribers
│   ├── external/                 # third-party integrations
│   └── jobs/                     # BullMQ processors
├── interface/                    # transport bindings for this module
│   ├── controllers/              # REST controllers (thin)
│   ├── resolvers/                # optional GraphQL
│   ├── validators/               # request schemas (Zod)
│   └── docs/                     # OpenAPI fragments
├── contracts/                    # public event + API contracts (re-exported into packages/contracts)
├── config/                       # module-scoped config schema
├── constants.ts
├── types.ts
├── index.ts                      # public barrel (only re-exports what other modules may consume)
└── __tests__/                    # unit tests, close to code; e2e lives at app level
    ├── unit/
    ├── integration/
    └── fixtures/
```

Rules
- Domain has zero dependencies on Nest, Prisma, or transport.
- Application depends only on domain and its own ports.
- Infrastructure depends on application ports (implements them) and the domain (reads types).
- Interface depends on application only.
- `index.ts` defines the module's public surface. Cross-module imports must go through this barrel.

---

## 5. Shared Packages

| Package | Responsibility | Boundary |
|---|---|---|
| `contracts` | OpenAPI, Zod, event JSON Schemas, Pact contracts, versioned. | Zero runtime deps beyond zod. Consumed by API, workers, SDKs. |
| `sdk-ts` / `sdk-py` | Generated clients. | Read-only, published on release. |
| `core-domain` | Value objects (Money, Email, Slug, Result, Id). | Pure TS. |
| `core-errors` | AppException hierarchy, Problem+JSON, error codes. | Pure TS. |
| `core-logging` | Pino logger + OTel context propagation. | Depends on core-observability. |
| `core-config` | Typed config loader (Zod). | Reads env only via injected reader. |
| `core-auth` | JWT/session verify, role/permission types, guards helpers. | Framework-agnostic core; Nest binding lives in app. |
| `core-cache` | Redis client + cache-aside/write-through primitives. | Depends on core-observability. |
| `core-db` | Prisma factory, tenancy GUC setter, tx helper. | App composes; no domain leakage. |
| `core-events` | Event bus port + in-proc + outbox adapters. | Contracts sourced from `contracts`. |
| `core-queue` | BullMQ typed job registry. | Contracts sourced from `contracts`. |
| `core-storage` | Signed URLs, multipart, adapters. | Provider-agnostic. |
| `core-search` | tsvector helpers, pgvector helpers, RRF fusion. | Depends on core-db. |
| `core-observability` | OTel init, metric registry, Sentry init. | Pure infra. |
| `core-testing` | Factories, fakers, test containers helpers. | Test-only. |
| `eslint-config` | Lint + tsconfig bases. | Dev-only. |

Package rules
- `core-*` packages never import from `apps/*` or from other `core-*` at a higher level. A dependency graph doc lives in `docs/architecture/backend/dependency-graph.mmd`.
- Public API is `src/index.ts`. Deep imports are lint-forbidden.

---

## 6. Services Layer

Three layers, per DDD/Clean:
- Domain services: pure, encode business rules that don't fit one entity. Example: `AiCreditPolicy`.
- Application services (use cases): orchestrate domain + ports. One class per action, one method `execute`. Example: `RunAiPromptCommand`.
- Infrastructure services: adapters to external systems. Example: `LovableAiGatewayClient`, `StripeGateway`.

Cross-module coordination happens exclusively via
1. Contracts + events (`packages/contracts` + `core-events`), or
2. A well-defined port re-exported from a module's `index.ts`.

Never via direct repository import across modules.

---

## 7. Utilities

```text
packages/core-domain/src/utils/    # date, id, slug, money, result
packages/core-*/src/utils/         # only within a core package
apps/api/src/modules/<x>/utils/    # module-private helpers
```

Rules
- No `apps/api/src/utils/` grab bag. If two modules need it, it moves to a `core-*` package.
- Utilities contain no business logic and no I/O.

---

## 8. Configuration

```text
apps/<app>/src/config/
├── env.schema.ts                  # zod schema for process.env
├── config.module.ts               # composition of typed configs
├── database.config.ts
├── redis.config.ts
├── storage.config.ts
├── ai.config.ts
├── auth.config.ts
├── billing.config.ts
├── notifications.config.ts
├── observability.config.ts
├── feature-flags.config.ts
└── secrets.config.ts

infra/env/
├── local.env.example
├── dev/
├── staging/
├── prod/
└── README.md
```

Rules
- Secrets never in Git. `.env.example` documents keys.
- Config is validated at boot; failure exits non-zero.
- Feature flags at runtime read from DB (`admin.feature_flags`); env is used only for kill switches.

---

## 9. Infrastructure

```text
infra/
├── terraform/
│   ├── modules/                   # reusable (vpc, rds, redis, k8s)
│   ├── stacks/
│   │   ├── dev/
│   │   ├── staging/
│   │   └── prod/
│   └── backends/                  # state config
├── kubernetes/
│   ├── base/                      # kustomize base per app
│   └── overlays/                  # per env
├── helm/
│   └── charts/<app>/
├── docker/
│   ├── api.Dockerfile
│   ├── worker.Dockerfile
│   ├── ai-runner.Dockerfile
│   └── compose/                   # dev + integration test stacks
├── env/                           # non-secret env per environment
└── policies/                      # OPA, network policies, PSP replacement
```

Deployment boundaries
- Each `apps/*` compiles to its own image.
- Each app has its own Helm chart. Shared values live in `helm/values-common.yaml`.
- Migrations run as a Kubernetes Job before rollout of `apps/api`.

---

## 10. Event System

```text
packages/contracts/src/events/
├── identity/
├── tenancy/
├── tools/
├── ai/
├── billing/
├── notifications/
└── ...                            # one folder per bounded context, JSON Schema + TS types

apps/api/src/modules/<x>/domain/events/         # domain events (in-process)
apps/api/src/modules/<x>/application/handlers/   # subscribers
apps/api/src/infrastructure/messaging/           # bus + outbox
```

Rules
- Domain events are past-tense (`OrderPaid`, `AiRunCompleted`).
- Integration events published via the outbox table only; the pump lives in `apps/worker`.
- Sagas live in `application/sagas/` with explicit state.

---

## 11. Queue System

```text
apps/worker/src/
├── main.ts
├── queues/                        # queue definitions (typed BullMQ)
├── processors/                    # one processor per job type
│   ├── ai/
│   ├── notifications/
│   ├── billing/
│   ├── search/
│   └── audit/
├── schedulers/                    # cron + recurring jobs
├── pipelines/                     # multi-step workflows
├── dead-letter/                   # DLQ inspector + replay CLI
└── monitoring/                    # BullBoard config, metrics
```

Rules
- Job payloads defined in `packages/contracts/src/jobs/`.
- Every processor is idempotent and uses `idempotency_keys`.
- Retry policy per job, defaults in `core-queue`.

---

## 12. API Layer

```text
apps/api/src/api/
├── rest/
│   └── v1/                        # semantic versioning at URL level
│       ├── identity/
│       ├── tools/
│       ├── ai/
│       ├── billing/
│       └── ...
├── graphql/                       # optional; federated later
├── webhooks/
│   ├── stripe/
│   ├── paddle/
│   └── providers/
├── openapi/
│   ├── generator.ts
│   └── security-schemes.ts
└── docs/
```

Rules
- Controllers are thin: parse -> call use case -> map to response.
- Versioning at URL (`/v1`) plus per-endpoint deprecation headers.
- Errors are always Problem+JSON (RFC 7807).

---

## 13. Security Layer

```text
apps/api/src/core/guards/
apps/api/src/core/interceptors/
apps/api/src/modules/authz/
apps/api/src/modules/identity/
packages/core-auth/
packages/core-errors/
```

Coverage
- AuthN: JWT + session, MFA hooks, refresh-token rotation (module `identity`).
- AuthZ: RBAC via `authz.user_roles`; ABAC via policy objects per module (`domain/policies`).
- Guards: `AuthGuard`, `RolesGuard`, `TenantGuard`, `RateLimitGuard`.
- Secrets: never in code; loaded via `secrets/` adapter.
- Audit: every write use case emits an `AuditRecorded` domain event; the audit module persists.
- Compliance: DSR flows live in `modules/compliance`.

---

## 14. Testing Structure

```text
apps/<app>/src/**/__tests__/       # unit + module-integration (near code)
apps/<app>/test/                   # app-level e2e (supertest)
tests/
├── contract/                      # Pact provider + consumer
│   ├── providers/
│   └── consumers/
├── e2e/                           # Playwright API/E2E
├── load/                          # k6 scenarios
├── security/                      # ZAP, semgrep, gitleaks configs
└── fixtures/                      # shared seed data
packages/core-testing/             # factories, fakers, containers
```

Standards
- Unit: pure domain, no I/O. Coverage gate 90 percent on `domain/`.
- Integration: with Prisma + Testcontainers Postgres + Redis.
- E2E: booted app, mocked third parties.
- Contract: every published event and public API has a Pact.
- Load: nightly against staging; budgets in `ops/slo/`.

---

## 15. Deployment Structure

```text
.github/workflows/
├── ci.yml                         # lint, typecheck, test, build
├── contract.yml                   # Pact publish/verify
├── release.yml                    # semantic-release, publish SDKs, tag images
├── deploy-dev.yml
├── deploy-staging.yml
├── deploy-prod.yml
├── security.yml                   # SAST, dep scan, container scan
└── preview.yml

infra/kubernetes/overlays/<env>/
infra/helm/charts/<app>/
infra/terraform/stacks/<env>/
ops/runbooks/
ops/dashboards/
ops/slo/
```

Standards
- Environments: `dev`, `staging`, `prod` (+ ephemeral preview envs per PR for `apps/api`).
- Migrations: `apps/api` chart runs a pre-install/pre-upgrade Job.
- Rollback: Helm revision + DB forward-compatible migrations (Expand/Migrate/Contract; see DB blueprint).
- Secrets: External Secrets Operator; source is the platform secret manager.

---

## 16. Documentation Structure

```text
docs/
├── architecture/
│   ├── backend/                   # this document + ADRs, dep graphs
│   ├── database/                  # DB blueprint (Phase 1 | Prompt 02)
│   ├── frontend/
│   └── platform/
├── adr/                           # numbered ADRs across the org
├── api/                           # generated OpenAPI + curated guides
├── database/                      # schema notes, ERDs
├── deployment/
├── operations/                    # runbooks entry points (details in ops/)
├── security/                      # threat models, controls, SOC 2 evidence index
├── onboarding/                    # dev setup, code tour
├── troubleshooting/
└── changelog/                     # human-facing release notes
```

---

## 17. Naming Conventions

- Folders: kebab-case (`ai-runner`, `feature-flags`).
- Files: kebab-case for modules and utilities (`run-ai-prompt.command.ts`), PascalCase only for classes inside a file, one class per file where feasible.
- Modules: `<domain>.module.ts`.
- Services: `<Noun><Role>.service.ts` (application) or `<Noun>Policy.ts` (domain).
- Commands/queries: `<Verb><Noun>.command.ts` / `.query.ts`.
- DTOs: `<verb>-<noun>.dto.ts` for input; `<noun>.view.ts` for output.
- Entities: `<noun>.entity.ts`.
- Repositories: port `<Noun>Repository` interface + adapter `Prisma<Noun>Repository`.
- Events: past tense, `<noun>-<verb-ed>.event.ts` (`ai-run-completed.event.ts`).
- Jobs: `<noun>-<verb>.job.ts` (`email-send.job.ts`).
- Tests: co-located `*.spec.ts` (unit), `*.int-spec.ts` (integration), `*.e2e-spec.ts` (e2e).
- Env keys: SCREAMING_SNAKE_CASE with domain prefix (`AI_GATEWAY_URL`, `STRIPE_WEBHOOK_SECRET`).

---

## 18. Dependency Rules

Allowed direction
```text
apps/*  ->  modules  ->  application  ->  domain
                     \->  interface
                     \->  infrastructure  ->  packages/core-*
```

Rules
- Domain never imports from Nest, Prisma, Redis, HTTP, or any infrastructure.
- Application depends on domain and on its own ports; never on infrastructure directly.
- Interface (controllers) depends on application only.
- Infrastructure depends on application ports (implements) and on `packages/core-*`.
- Modules never import from another module's internal folders. Only through `modules/<x>/index.ts` or via events.
- `packages/core-*` never import from `apps/*` or from another `core-*` at the same layer without a documented reason. A dependency graph is enforced with `dependency-cruiser` in CI.
- Circular deps forbidden and CI-enforced.
- Shared kernel (`core-domain`) is the only package every layer may import.

---

## 19. Architecture Decision Records (index)

- ADR-BE-001: pnpm + Turborepo monorepo, single VCS.
- ADR-BE-002: Modular monolith with microservice-ready boundaries.
- ADR-BE-003: NestJS as the composition framework; domain remains framework-free.
- ADR-BE-004: Prisma for data access; repositories abstract Prisma from domain.
- ADR-BE-005: BullMQ + Redis for queues; outbox pattern for integration events.
- ADR-BE-006: Contracts package as the single source of truth for API and events.
- ADR-BE-007: Zod for runtime validation across boundaries.
- ADR-BE-008: OpenTelemetry as the default observability spine.
- ADR-BE-009: One image per `apps/*`; Helm charts per app; Terraform per stack.
- ADR-BE-010: Expand/Migrate/Contract for every breaking change (DB and API).

Each ADR expanded in `docs/adr/`.

---

## 20. Scalability Roadmap

Stage 1 (today): modular monolith
- All modules deployed in `apps/api`. Workers in `apps/worker`. Ingress in `apps/webhooks`.
- Events via in-proc bus + outbox table.

Stage 2: split by pressure, not by fashion
- Extract `ai-runner` (already isolated) to its own cluster/pool when GPU or memory profile diverges.
- Extract `admin-api` to its own deploy for stricter network and authz posture.

Stage 3: per-bounded-context services
- Promote a module to a service by moving its `modules/<x>/` folder into `apps/<x>-svc/` and swapping the in-proc bus for NATS/Kafka. No domain code changes because domain was framework-free.
- Contracts stay in `packages/contracts`; consumers unchanged.

Stage 4: multi-region + data locality
- Tenant-region routing via `tenancy` module; region-local read replicas; cross-region async events.

Team scaling
- CODEOWNERS per `modules/<x>/` and per `packages/core-*`.
- Independent release trains via changesets; contracts gate breaking changes.
- Plugin architecture for tools: `modules/tools` exposes a tool SPI so new tools ship as feature-flagged plugins without touching the core.

---

## 21. Production Readiness Checklist

- [ ] Every module has: domain, application, infrastructure, interface, contracts, tests, docs fragment.
- [ ] Every cross-module call is via `index.ts` barrel or via a versioned event.
- [ ] Every public endpoint has an OpenAPI entry and a Pact.
- [ ] Every job is idempotent and has a DLQ policy.
- [ ] Every write use case emits an audit event.
- [ ] Every app has: Dockerfile, Helm chart, health endpoints, OTel init, Sentry init.
- [ ] `dependency-cruiser` green (no forbidden or circular deps).
- [ ] Config schema validated at boot; no bare `process.env` reads outside `config/`.
- [ ] Secrets sourced from the secret manager; `.env.example` covers every key.
- [ ] CI: lint, typecheck, unit, integration, contract, security scans, image scan, IaC scan.
- [ ] CD: preview envs for API PRs; migrations pre-install; rollback tested.
- [ ] Runbook per app in `ops/runbooks/`.
- [ ] SLOs and alerts wired in `ops/slo/` and `ops/dashboards/`.
