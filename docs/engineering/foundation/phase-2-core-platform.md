# Phase 2 | Core Platform | TheDocTools

Owner: Enterprise Architecture Board
Status: Authoritative | v1.0 | 2026-07-11
Inherits: Loop 0 (`docs/discovery/loop-0-enterprise-discovery.md`), Phase 1 (`docs/engineering/foundation/phase-1-enterprise-foundation.md`), Volume 2 matrix (`docs/engineering/volume-2/02-bounded-context-ownership-matrix.md`)
Rule: This is the platform contract. Every future module must comply. Amendments require an ADR referencing this file by section.

Enterprise Readiness Score (Core Platform, v1.0): **80 / 100.** Go for Phase 3.

---

## 0. Executive Core Platform Summary

The Core Platform is the reusable backbone every feature inherits without asking. It defines: layers and dependency direction (Clean Architecture), domain shape (DDD anchored on the Volume 2 matrix), shared libraries and utilities (single owners, versioned surfaces), middleware pipelines (identical order on every edge function), the error/exception taxonomy (one contract from thrown to rendered), validation (zod at every boundary), API standards (REST /v1, RFC 7807, cursor pagination), and cross-cutting services (logging, tracing, metrics, cache, event bus, flags, health).

Nothing here is business logic. Everything here is a rule a business module must follow.

Non-negotiables added by this phase:
- Dependency direction points **inward**: Presentation -> Application -> Domain; Infrastructure implements Domain-defined ports.
- Domain layer has **zero framework imports** (no React, no Supabase, no Deno).
- All external I/O behind an adapter with a domain-defined port.
- One middleware pipeline, one order, one implementation per runtime (edge, client).
- One error contract from throw to problem+json render.
- Zod is the runtime source of truth; TS types are derived.
- Repositories return domain objects, never DB rows.
- Cross-context integration through events; synchronous cross-context calls on write paths are prohibited.

---

## 1. Task 1 | Clean Architecture

### 1.1 Layers

| Layer | Purpose | Location | May depend on | Must NOT depend on |
|---|---|---|---|---|
| Presentation | Render UI, expose transport | `src/pages`, `src/components`, `supabase/functions/*/index.ts` | Application, Shared | Domain internals, Infrastructure internals |
| Application | Orchestrate use-cases, transactions, policies | `src/hooks/*`, `src/lib/<context>/services/*`, `supabase/functions/_shared/rest-v1/*` | Domain, Shared, Ports | Presentation, Infrastructure impls |
| Domain | Business rules, entities, aggregates, events | `src/lib/<context>/domain/*` | Shared kernel only | Anything else |
| Infrastructure | DB, HTTP, AI, email, storage, cache | `src/integrations/*`, `src/lib/<context>/adapters/*`, `supabase/functions/_shared/*` | Domain (via ports), Shared | Presentation, Application |
| Shared Kernel | Types, primitives, utilities allowed in Domain | `src/lib/shared/*`, `src/validation/shared/*` | none | anything with side effects |
| Cross-cutting | Logging, tracing, metrics, flags, cache, event bus | `src/lib/platform/*`, `supabase/functions/_shared/*` | Shared | Domain (only via ports) |

### 1.2 Dependency rules

- Dependencies point inward only. Presentation -> Application -> Domain. Infrastructure is called through interfaces owned by Domain/Application.
- Domain never imports from Infrastructure, Presentation, or transport shared code.
- Application never imports concrete Infrastructure; only ports.
- Composition Root wires concrete adapters into ports at edge-function boot and at React provider boot.

### 1.3 Dependency inversion

- Domain defines an interface (port). Infrastructure supplies an implementation (adapter). Application receives the port via constructor/argument, never imports the adapter.
- Example port shape (naming only): `ToolRunRepository`, `AiClient`, `EmailSender`, `EventPublisher`, `ClockService`, `IdGenerator`.

### 1.4 Composition Root

- **Edge functions:** `supabase/functions/<fn>/index.ts` wires adapters -> services -> handler once per cold start.
- **Client:** `src/main.tsx` + React providers wire client-side adapters (Supabase client, logger, feature-flag client) into contexts.
- No service locator. No global container. Explicit constructor wiring.

### 1.5 IoC strategy

- Constructor injection at boundaries. Function-argument injection inside a use-case. No global singletons except: Supabase client, logger, correlation context, feature-flag snapshot.
- Test doubles replace ports directly; no monkey-patching modules.

### 1.6 Module boundaries

- One folder per bounded context under `src/lib/<context>/`. Sub-folders: `domain/`, `services/`, `adapters/`, `ports.ts`, `index.ts` (public surface).
- `index.ts` re-exports only the public surface (services, ports, types). Everything else is private.

### 1.7 Use Cases, Services, Repositories, Adapters, Ports (patterns only)

- **Use Case:** one input, one output, one transaction. Named after the intent (`SubmitDsrRequest`, `PublishTool`).
- **Application Service:** groups related use-cases when they share dependencies. Thin.
- **Domain Service:** pure business logic that does not fit a single aggregate. No I/O.
- **Repository:** persistence port for one aggregate root. Returns domain objects.
- **Adapter:** infrastructure implementation of a port.
- **Port:** interface owned by Domain or Application.

### 1.8 Cross-cutting concerns

- Applied via middleware (edge) and providers (client). Never scattered inside use-cases.
- The five always-on cross-cuts: logging, tracing, metrics, error mapping, auth context.

### 1.9 Dependency flow diagram

<lov-artifact url="/__l5e/documents/Core_Platform_Layers.mmd" mime_type="text/vnd.mermaid"></lov-artifact>

---

## 2. Task 2 | Domain-Driven Design

### 2.1 Bounded contexts

Locked in Volume 2 matrix. Ten contexts: Identity & Access, Tool Catalog, Content/CMS, Media, Search, AI Systems, Analytics, Billing, Notifications, Platform Config. Plus cross-cutting: Compliance & Trust, Developer Platform, Admin, Observability. This phase does not modify ownership; it defines how domain modeling is done **inside** each context.

### 2.2 Ubiquitous language

- Each context ships a `docs/engineering/volume-3/<context>-glossary.md` (or the equivalent section in its volume).
- Terms are consistent within a context and may legitimately differ across contexts (a "user" in Identity vs a "recipient" in Notifications). Anti-Corruption Layers translate at boundaries.

### 2.3 Domain model building blocks

| Block | Rule |
|---|---|
| Aggregate Root | Sole transactional boundary. One root per unit of change. Small. |
| Entity | Has identity, mutable inside its aggregate. Never referenced by ID outside the aggregate. |
| Value Object | Immutable, compared by value. Prefer over primitives (`Email`, `Slug`, `Money`, `RegionCode`). |
| Domain Event | Named `context.entity.action vN`. Emitted by aggregate, published by Application. |
| Domain Service | Pure logic, no I/O. |
| Application Service | Orchestrates use-cases. |
| Repository | One per aggregate root. |
| Specification | Reusable predicate on an aggregate/entity. |
| Factory | Encapsulates non-trivial construction with invariants. |
| Policy | Encapsulates a business rule that changes over time. |

### 2.4 Context mapping

- **Shared Kernel:** `src/lib/shared/*` and `src/validation/shared/*`. Minimal, stable, versioned by ADR only.
- **Customer/Supplier:** most cross-context relationships (Notifications supplies delivery to any caller).
- **Conformist:** Search conforms to publishers' event schemas.
- **Anti-Corruption Layer:** required whenever an external system (Stripe, Paddle, AI provider) is integrated. Adapter translates external shape into domain shape.
- **Published Language:** the events matrix in Volume 2.

### 2.5 Domain events

- Immutable, past-tense names, versioned in the name (`v1`).
- Payload minimal: identifiers and the fields the smallest legitimate consumer needs.
- Emitted from aggregate; published via `EventPublisher` port; delivered through the transactional outbox.

### 2.6 Which domains stay independent

- Identity & Access and Platform Config are foundations; they never subscribe to other contexts.
- Analytics and Notifications are terminal consumers; they never publish for another context to consume.
- Tool Catalog, Content/CMS, Media, Search, AI Systems, Billing are the middle ring and integrate through events.

---

## 3. Task 3 | Shared Libraries

### 3.1 Layout

```text
src/lib/shared/
  types/           # cross-context value types (Id, Slug, RegionCode, Money, TenantId)
  constants/       # cross-context constants (limits, enums-as-unions)
  interfaces/      # cross-context ports (Clock, IdGenerator, Logger)
  helpers/         # pure helpers (date, currency, url, string)
src/validation/shared/
  primitives.ts    # zod primitives
  identifiers.ts   # id, slug, tenant id
  pagination.ts    # cursor, page, sort
```

### 3.2 Ownership rules

- Every shared file has one CODEOWNER team.
- A shared file may be modified only by its owner or via an ADR-approved PR.
- Anything used by more than two contexts is a candidate to move into `shared`; anything used by only one context must leave `shared`.

### 3.3 Versioning

- Shared surface follows SemVer inside the monorepo (documented in `docs/engineering/foundation/compatibility-matrix.md`).
- Breaking changes to shared types require: ADR, migration guide, and a codemod when feasible.

### 3.4 Categories (design surface only, no code)

- **Shared Types:** `Id`, `Slug`, `TenantId`, `OrgId`, `UserId`, `RegionCode`, `Money`, `Locale`, `Timezone`.
- **Constants:** limits, defaults, enums-as-string-unions.
- **Interfaces / Ports:** `Clock`, `IdGenerator`, `Logger`, `Tracer`, `Metrics`, `FeatureFlagClient`, `EventPublisher`, `Cache`.
- **DTOs:** transport shapes for the public API; owned by the transport layer, not domain.
- **Enums:** avoid TS enums; use string-literal unions.
- **Validators:** zod schemas in `src/validation/shared/*`.
- **Helpers:** date, currency, file, URL, API, security, auth, pagination, filter, search, logging, feature flags, common events, config.

---

## 4. Task 4 | Common Utilities

Design principles: pure, deterministic, no I/O, small. If a utility needs I/O it belongs in `platform` or `adapters`, not `shared/helpers`.

- **String:** slugify, truncate, normalize whitespace, replace em-dash (policy), safe interpolation.
- **Number:** clamp, round-half-even, format with locale.
- **Time:** UTC-only storage helpers, format at the edge, timezone conversion via `Timezone` VO.
- **File:** MIME sniff (via existing `fileSignature.ts`), size format, extension checks.
- **URL:** builder, safe join, query-string parser, hreflang builder.
- **Encryption / Hash:** wrappers over platform primitives; never roll crypto by hand.
- **Compression:** streaming helpers for worker use.
- **Retry:** exponential backoff with jitter, deadline-aware, idempotency-key propagation.
- **Serialization / Deserialization:** JSON with reviver for `Date`/`Money`; no `JSON.parse` in hot paths without a schema.
- **Object Mapping:** explicit mappers between DTO and domain; no reflection.
- **Reflection:** prohibited outside test utilities.
- **Validation Helpers:** wrappers around zod for consistent problem+json errors.
- **Cache Helpers:** typed cache read-through with SWR.
- **Environment Helpers:** typed env reader with fail-fast.
- **Performance:** memoize, debounce, throttle, batch, scheduler (idleCallback).

Anti-duplication: every utility category has exactly one home file. New utilities require a PR that either extends the existing file or provides an ADR for splitting.

---

## 5. Task 5 | Middleware Framework

One pipeline. One order. Applied identically by every edge function via a `withMiddleware` composer in `supabase/functions/_shared/`.

### 5.1 Order (top to bottom)

1. Correlation ID (accept `x-correlation-id` or generate).
2. Request ID (always generate).
3. Structured request log (method, path, ids; not body).
4. Security headers (HSTS, CSP, Referrer-Policy, X-Content-Type-Options).
5. CORS.
6. Compression negotiation.
7. API version detection (URL `/v1/` today).
8. Localization (accept-language -> `Locale`).
9. Tenant resolution (`x-tenant-id` or subdomain -> `TenantId`).
10. Authentication (JWT verify or API-key argon2id verify).
11. Authorization (scope + `has_permission`).
12. Rate limiting (per key + per user + per route).
13. Request validation (zod on body/query/params).
14. Idempotency (billing + external mutations).
15. Tracing span start.
16. Handler.
17. Response transformation (envelope, pagination meta).
18. Metrics (RED).
19. Audit log (for privileged actions).
20. Exception handling (fallthrough, maps to problem+json).
21. Structured response log (status, duration; not body).
22. Tracing span end.

### 5.2 Rules

- Middleware never mutates the handler's domain input; it enriches `ctx`.
- Every middleware is composable and testable in isolation.
- Failures short-circuit and emit problem+json.
- Client-side middleware mirrors this list where applicable (correlation, auth context, telemetry, error boundary).

---

## 6. Task 6 | Error Handling

### 6.1 Categories and codes

| Category | Prefix | Examples |
|---|---|---|
| Validation | `VAL_` | `VAL_REQUIRED_FIELD`, `VAL_INVALID_ENUM` |
| Auth (unauthenticated) | `AUTH_` | `AUTH_MISSING_TOKEN`, `AUTH_INVALID_TOKEN` |
| Authz (unauthorized) | `AUTHZ_` | `AUTHZ_FORBIDDEN`, `AUTHZ_SCOPE_MISSING` |
| Domain / Business | `DOM_` | `DOM_STATE_INVALID`, `DOM_QUOTA_EXCEEDED` |
| Not Found | `NF_` | `NF_RESOURCE`, `NF_ROUTE` |
| Conflict | `CONF_` | `CONF_IDEMPOTENCY_MISMATCH` |
| Rate Limit | `RL_` | `RL_TOO_MANY_REQUESTS` |
| Infrastructure | `INF_` | `INF_DB_UNAVAILABLE`, `INF_CACHE_MISS_FATAL` |
| External | `EXT_` | `EXT_AI_TIMEOUT`, `EXT_STRIPE_UNAVAILABLE` |
| Security | `SEC_` | `SEC_CSRF`, `SEC_SSRF_BLOCKED` |
| System | `SYS_` | `SYS_UNEXPECTED` |

### 6.2 Client responses (RFC 7807)

Every error emits `application/problem+json` with: `type` (URL to docs), `title`, `status`, `detail`, `instance`, `code`, `correlationId`, `errors[]` (field-level for validation).

### 6.3 Retry strategy

- Retry only on: `INF_` (transient), `EXT_TIMEOUT`, HTTP 502/503/504.
- Exponential backoff with jitter, capped by deadline.
- Idempotency key required for retried mutations.
- Never retry `VAL_`, `AUTH_`, `AUTHZ_`, `DOM_`, `CONF_`, `NF_`, `SEC_`.

### 6.4 Propagation

- Domain throws typed exceptions.
- Application maps to a transport-neutral `AppError`.
- Presentation/Edge middleware maps `AppError` -> problem+json.
- Never leak stack traces to clients.

### 6.5 Internal logging

- Every error logged with `code`, `category`, `correlation_id`, `tenant_id?`, `user_id?`, redacted `context`.
- `error` level for infra/external; `warn` for expected business rejections; `fatal` only when process integrity is at risk.

### 6.6 Security sanitization

- Scrub PII, secrets, tokens at the reporter boundary (`src/exceptions/filters/scrub.ts` present).
- Never include SQL, provider payloads, or auth tokens in client responses.

### 6.7 Localization

- `title` and `detail` are localized on the client using the code + params.
- Server always sends English + code + params; client renders locale.

---

## 7. Task 7 | Exception Framework

### 7.1 Hierarchy

```text
AppException                        (base, abstract)
├─ DomainException                  (business rules)
│  ├─ StateInvalidException
│  ├─ QuotaExceededException
│  └─ PolicyViolationException
├─ ApplicationException             (use-case orchestration)
│  ├─ ConflictException
│  ├─ NotFoundException
│  └─ IdempotencyMismatchException
├─ ValidationException              (schema + business rule)
├─ AuthException                    (unauthenticated)
├─ AuthorizationException           (unauthorized)
├─ SecurityException                (SSRF, CSRF, abuse)
├─ InfrastructureException          (retryable by default)
│  ├─ DatabaseException
│  ├─ CacheException
│  ├─ StorageException
│  └─ QueueException
├─ ExternalServiceException         (retryable by default)
│  ├─ AiProviderException
│  ├─ EmailProviderException
│  ├─ PaymentProviderException
│  └─ WebhookException
├─ ConfigurationException           (fatal)
└─ SystemException                  (fatal)
```

### 7.2 Contracts

- Every exception carries: `code`, `category`, `httpStatus`, `retryable: boolean`, `cause?`, `context?` (redacted).
- `retryable` derives from category unless overridden.
- No exception is `retryable: true` on validation/auth/authz/domain.

### 7.3 Present-day mapping

- Existing folders (`src/exceptions/domain`, `infrastructure`, `security`, `system`) map 1:1 to the hierarchy above. No renames; only additive.

---

## 8. Task 8 | Validation Framework

### 8.1 Layers

- **Transport validation:** zod on the raw payload at the edge. Rejects with `VAL_*` + problem+json.
- **Domain validation:** invariants enforced by aggregates/value objects. Never trust transport.
- **Business rule validation:** policies + specifications; can be async (rate limits, quotas).
- **Cross-field validation:** zod `refine`/`superRefine`.
- **File validation:** MIME sniff (`fileSignature.ts`), size caps, extension allow-list.
- **Config validation:** zod at boot; fail-fast.

### 8.2 Pipeline (per request)

1. Parse (zod, transport shape).
2. Normalize (trim, lower-case emails, canonical slugs).
3. Sanitize (strip control chars, HTML if applicable).
4. Convert to Domain input (mapper).
5. Domain invariants (aggregate constructors, value-object factories).
6. Business rules (policies).

### 8.3 Rules

- Reject on first error, aggregate field-level errors into `errors[]`.
- Never partial-accept. Never coerce silently.
- All error messages carry a `code`; UI localizes.
- Reusable schemas in `src/validation/shared/*`; context-specific under `src/validation/<context>/`.

---

## 9. Task 9 | API Standards Manual

### 9.1 Design

- REST, resource-oriented, plural nouns.
- URL: `/v1/<resource>[/<id>][/<sub-resource>]`; non-CRUD actions as sub-paths (`/run`).
- Versioning: URL only, `/v1`, `/v2`.
- Pagination: cursor on hot paths (`?cursor=`), offset only for admin.
- Sorting: `?sort=field,-other`.
- Filtering: `?filter[status]=active`.
- Search: `?q=` on documented resources.
- Batch: `POST /v1/<resource>/batch` with `items[]`; partial-success reported per item.
- Idempotency: `Idempotency-Key` on billing + external mutations.
- Partial updates: `PATCH` with a documented subset.
- Async operations: `202 Accepted` + `Location: /v1/jobs/<id>`; status via `GET /v1/jobs/<id>`.

### 9.2 Contracts

- Request body: JSON, `camelCase`.
- Response envelope: `{ data, meta?, links? }` for lists; bare object for singletons.
- Errors: RFC 7807.
- Status codes: 200, 201, 202, 204, 400, 401, 403, 404, 409, 410, 415, 422, 429, 500, 503.
- Headers required in/out: `x-correlation-id`, `x-request-id`, `RateLimit-*`, `Deprecation`, `Sunset`, `Cache-Control`.

### 9.3 Governance

- Every endpoint has an OpenAPI 3.1 entry.
- Every endpoint has an ADR-linked owner (bounded context).
- SDKs generated from OpenAPI (JS + Python) once the API GA (Phase 2 build-out).
- Deprecation: 12-month window with `Sunset`, migration guide, changelog, direct outreach to top-N tenants.
- Rate limits: per key, per user, per route; documented per endpoint.
- Security: HTTPS-only, HSTS, CSP, scope-checked, CORS allow-list per key.

### 9.4 Performance

- Response-time targets: p95 < 250ms excluding provider; p99 < 800ms; gateway overhead p95 < 40ms.
- Payload optimization: field selection (`?fields=`), pagination defaults tight.
- Compression: gzip/br negotiated.
- Caching: `Cache-Control: private, max-age=30` when safe; edge caches GETs.
- Streaming: `text/event-stream` for progress; chunked for large downloads.
- Large files: signed URLs to storage, never proxied through the API.

---

## 10. Task 10 | Cross-Cutting Services

Every module inherits these without opt-in.

- **Logging:** structured JSON via `_shared/log.ts` (present); correlation + tenant + user ids.
- **Observability:** metrics + logs + traces via OpenTelemetry; RED per service, USE per resource.
- **Distributed tracing:** propagate `traceparent`; span per middleware step + handler + adapter call.
- **Metrics:** counter, histogram, gauge; naming `context.event{labels}`; low-cardinality labels only.
- **Audit logging:** privileged actions via `log_audit` RPC; append-only; per-tenant queryable.
- **Feature flags:** `FeatureFlagClient` port; server evaluates, client hydrates.
- **Health checks:** `/healthz` on gateway; per-adapter readiness signals.
- **Diagnostics:** `/diag` (admin-only) with masked config snapshot and dependency status.
- **Performance profiling:** on-demand span sampling; client Web Vitals via `webVitals.ts` (present).
- **Caching abstraction:** `Cache` port with SWR helper; TTL + tags.
- **Event bus:** `EventPublisher` port implemented by outbox adapter; subscribers via matrix.
- **Notification bus:** thin wrapper over Notifications context API; never bypass.
- **Configuration service:** `ConfigClient` port; layered per Phase 1 precedence.
- **Localization:** `Locale` VO + i18n dictionary; server sends codes, client localizes.
- **Timezone management:** UTC in storage; `Timezone` VO in domain; format at the edge.
- **Background processing hooks:** `Scheduler` port (cron + on-demand); outbox for eventual consistency.

---

## 11. Task 11 | Platform Governance

- **Module creation:** new bounded context requires ADR, Volume 2 matrix entry, volume in `docs/engineering/volume-3/`, RLS + GRANT discipline, event vocabulary.
- **Dependency rules:** enforced by import lints. Cross-context read via `index.ts` only. Cross-context write via events only.
- **Layer violation detection:** lint rule that Domain files import only from `shared/*`.
- **ADRs:** required for architectural change; template in Phase 1 Section 20.
- **PR requirements:** Phase 1 Section 2.9 checklist.
- **Code review:** Phase 1 Section 2.10 checklist.
- **Package ownership:** CODEOWNERS aligned to bounded contexts.
- **Shared library governance:** ADR-gated changes; SemVer; codemods for breaking.
- **API governance:** OpenAPI + owner + rate limit + deprecation plan per endpoint.
- **Refactoring policy:** boy-scout rule inside a context; ADR to cross a context boundary.
- **Technical debt management:** `TODO` requires issue link + owner; quarterly audits; ratchets prevent regression.

---

## 12. Deliverables Index

1. Executive Core Platform Summary | Section 0
2. Clean Architecture Blueprint | Section 1
3. DDD Blueprint | Section 2
4. Bounded Context Map | Volume 2 matrix (authoritative)
5. Shared Library Architecture | Section 3
6. Common Utility Framework | Section 4
7. Middleware Architecture | Section 5
8. Error Handling Specification | Section 6
9. Exception Hierarchy Blueprint | Section 7
10. Validation Framework Specification | Section 8
11. API Standards Manual | Section 9
12. Cross-Cutting Services Blueprint | Section 10
13. Module Dependency Matrix | Volume 2 + Section 13 below
14. Dependency Injection Strategy | Sections 1.3-1.5
15. Platform Governance Handbook | Section 11
16. ADR Template | Phase 1 Section 20
17. Coding Pattern Catalog | Section 14 below
18. Reusable Component Catalog | Section 15 below
19. Platform Risk Assessment | Section 16 below
20. Technical Debt Prevention | Section 17 below
21. Scalability Review | Section 18.1
22. Security Review | Section 18.2
23. Performance Review | Section 18.3
24. Maintainability Review | Section 18.4
25. Extensibility Review | Section 18.5
26. Enterprise Readiness Score | Section 0 + 18.6
27. Top 100 Recommendations | Section 19

---

## 13. Module Dependency Matrix (Core Platform view)

Rows are consumers, columns are providers. `E` = via event, `A` = via port/adapter, `-` = forbidden.

|              | Identity | ToolCat | CMS | Media | Search | AI | Analytics | Billing | Notif | PlatformCfg |
|---           |---|---|---|---|---|---|---|---|---|---|
| Identity     | . | - | - | - | - | - | - | A (plan) | - | A |
| ToolCat      | A | . | - | E (media) | - | - | - | - | - | A |
| CMS          | A | E | . | A | - | - | - | - | - | A |
| Media        | A | - | - | . | - | - | - | - | - | A |
| Search       | - | E | E | - | . | - | - | - | - | A (weights) |
| AI           | A | E | E | - | - | . | - | E (budget) | - | A |
| Analytics    | E | E | E | E | E | E | . | E | E | A |
| Billing      | A/E | - | - | - | - | E | - | . | - | A |
| Notifications| E | E | E | E | - | E | - | E | . | A |
| PlatformCfg  | - | - | - | - | - | - | - | - | - | . |

Direct DB writes across contexts: **forbidden.** Synchronous cross-context calls on write paths: **forbidden.**

---

## 14. Coding Pattern Catalog

- **Repository Pattern:** one per aggregate root; returns domain objects.
- **Unit of Work:** implicit via Postgres transaction inside a use-case; explicit when multi-adapter (outbox + DB).
- **Outbox Pattern:** all cross-context events; retry with backoff; dead-letter table.
- **Idempotency Key:** required on billing + external mutations; stored with request hash + result.
- **Anti-Corruption Layer:** adapter translates provider shape into domain.
- **Circuit Breaker:** on every external adapter; open/half-open/closed with metrics.
- **Bulkhead:** separate pools/queues for AI heavy vs light.
- **Rate Limiter Token Bucket:** per key + per user + per route.
- **CQRS (where justified):** analytics reads from materialized views; writes go through domain path.
- **Materialized View:** for admin dashboards and hot reports.
- **Read-through Cache with SWR:** for config, flags, catalog.
- **Feature Flag Guard:** wrap risky paths.
- **Saga (short):** multi-step workflows via events + compensations; no long-running framework yet.
- **Domain Event Sourcing (selective):** audit trail only; not full event sourcing.
- **Specification Pattern:** composable predicates on aggregates.
- **Result / Either (light):** for expected failures inside a use-case; exceptions for unexpected.
- **Dependency Injection via constructor:** everywhere.
- **Composition Root:** one per runtime.

---

## 15. Reusable Component Catalog (Platform, not business)

- **HTTP layer:** middleware composer, envelope helper, problem+json builder, pagination helper.
- **Observability:** logger factory, tracer factory, metrics facade.
- **Config:** typed env reader, layered config reader, flag client.
- **Cache:** LRU wrapper, SWR wrapper, tag-based invalidation.
- **Retry / Backoff:** deadline-aware helper.
- **Circuit Breaker:** shared implementation.
- **Rate Limiter:** shared implementation over Postgres row + pluggable Redis backend.
- **Idempotency Store:** shared implementation with TTL.
- **Outbox:** producer + relay + subscriber contract.
- **Event Bus:** publisher port + Postgres-outbox adapter.
- **Health Check:** registry + dependency probes.
- **Correlation:** id generator + context propagation.
- **Zod utils:** consistent error mapping to `VAL_*`.
- **Mappers:** DTO <-> Domain helpers.
- **Time:** clock port + UTC helpers.
- **Ids:** ULID/UUIDv7 generator port.

---

## 16. Platform Risk Assessment

| # | Risk | L | I | Mitigation |
|---|---|---|---|---|
| 1 | Domain layer accidentally imports Infrastructure | M | H | Import lint; CI check; ADR for exceptions |
| 2 | Middleware order drift across edge functions | M | H | Single composer; no per-function ordering |
| 3 | Error contract divergence between edge and client | M | H | Shared problem+json builder; contract tests |
| 4 | Retry storm from misclassified error | L | H | Category -> retryable table; circuit breakers |
| 5 | Cache stampede on invalidation | M | M | SWR + jittered TTL |
| 6 | Outbox lag exceeds SLO | M | H | Relay metrics + alerting + dead-letter |
| 7 | Silent coupling via `shared` bloat | H | M | Ownership + ADR gates for `shared/*` |
| 8 | Idempotency store growth | M | M | TTL + partitioning |
| 9 | OpenAPI drift vs implementation | M | H | Generated from route registry; contract tests |
| 10 | Feature flag rot | H | M | Expiry + weekly report (Phase 1) |

---

## 17. Technical Debt Prevention (platform)

- Ratchets: layer-violation lint, em-dash lint, hardcoded-color lint, no-`manualChunks` lint.
- Weekly `knip` for unused exports.
- Quarterly platform audit under `docs/audits/`.
- Every deprecation carries a Sunset date and a remove-by ticket.
- ADRs for shared-kernel changes are mandatory.

---

## 18. Reviews

### 18.1 Scalability

- Stateless edge; horizontal by design.
- Postgres partitioning path for hot tables.
- Read replicas and materialized views for reads.
- Bulkheads for AI heavy vs light.
- Score: **8/10.** Gap: hot-row rate-limit fallback to Redis.

### 18.2 Security

- Zero-trust between services; JWT/API-key at every boundary.
- RLS + GRANT + policies discipline.
- Argon2id for API secrets; SSRF guard; CSP/HSTS.
- Score: **9/10.** Gap: SBOM + supply-chain policy formalization.

### 18.3 Performance

- Middleware overhead p95 < 40ms target.
- Cache + CDN + SWR.
- Workers off main thread; WASM lazy.
- Score: **8/10.** Gap: universal server-timing headers.

### 18.4 Maintainability

- Bounded contexts locked; ownership matrix authoritative.
- ADR-gated changes; per-context READMEs to add.
- Score: **8/10.**

### 18.5 Extensibility

- Ports/adapters allow provider swap.
- New context = ADR + volume + matrix entry.
- Marketplace plugin surface designed (Phase 2 build).
- Score: **8/10.**

### 18.6 Enterprise readiness (weighted)

**80 / 100.** Go for Phase 3.

---

## 19. Top 100 Core Platform Recommendations

**Clean Architecture (1-15)**
1. Presentation, Application, Domain, Infrastructure, Shared: only these five layers.
2. Dependencies point inward; enforce by import lint.
3. Domain has zero framework imports.
4. All I/O behind a port; adapter in Infrastructure.
5. Composition Root per runtime.
6. Constructor injection; no service locator.
7. Repository returns domain objects, never rows.
8. Use-cases: one input, one output, one transaction.
9. Application service is thin.
10. Domain service is pure.
11. Value Objects for money, id, slug, region, locale, timezone.
12. Aggregates small; one root per unit of change.
13. Cross-cutting via middleware, never inside use-cases.
14. No global singletons except logger + Supabase client + correlation.
15. Test doubles replace ports; no monkey-patching.

**DDD (16-28)**
16. Ubiquitous language per context.
17. ACL at every external boundary.
18. Domain events past-tense, versioned in name.
19. Payloads minimal; ids over embeds.
20. Shared kernel small, ADR-gated.
21. Foundations (Identity, PlatformCfg) never subscribe.
22. Terminals (Analytics, Notifications) never publish for others to consume.
23. Middle ring integrates by events.
24. Specifications for reusable predicates.
25. Factories for non-trivial construction.
26. Policies encapsulate changing rules.
27. Repositories one per aggregate.
28. Anti-Corruption Layers documented per adapter.

**Shared libs & utilities (29-40)**
29. Single home per utility category.
30. No I/O in `shared/helpers`.
31. Ownership per file.
32. Enums as string-literal unions.
33. Zod primitives in `validation/shared`.
34. Cross-context types in `shared/types`.
35. Ports in `shared/interfaces`.
36. SemVer for shared surface with compatibility matrix.
37. Codemods for breaking shared changes when feasible.
38. `knip` weekly for unused shared exports.
39. Time helpers UTC-only.
40. No reflection outside tests.

**Middleware (41-52)**
41. One composer, one order, one implementation.
42. Correlation + request id always.
43. Structured request/response logs; never bodies with PII.
44. Security headers on every response.
45. CORS allow-list per key.
46. API version detected from URL only.
47. Tenant resolved before auth.
48. Auth then authz then rate limit.
49. Validation via zod after authz.
50. Idempotency for billing + external mutations.
51. Metrics + tracing wrap the handler.
52. Exception middleware maps to problem+json.

**Errors & exceptions (53-63)**
53. Ten error categories, prefixed codes.
54. RFC 7807 problem+json on every error.
55. Never leak stack traces.
56. Retry only on transient categories.
57. Idempotency required for retried mutations.
58. Hierarchy under `AppException`.
59. `retryable` derives from category unless overridden.
60. Redact PII at the reporter.
61. Localize on the client from codes.
62. Correlation id on every error payload.
63. Contract tests for the error envelope.

**Validation (64-71)**
64. Zod at every external boundary.
65. Reject on first error, aggregate field errors.
66. Normalize + sanitize before mapping to domain.
67. Domain invariants enforced in aggregates/VOs.
68. Business rules as policies/specifications.
69. File validation via MIME sniff + size cap.
70. Config validated at boot; fail-fast.
71. Reusable schemas in `validation/shared`.

**API standards (72-82)**
72. REST, plural nouns, `/v1/`.
73. Cursor pagination on hot paths.
74. Filter/sort/search parameter grammar documented.
75. Batch endpoints report per-item results.
76. Idempotency-Key on billing + external.
77. Async ops via `202` + jobs endpoint.
78. Response envelope `{ data, meta?, links? }`.
79. RFC 7807 errors always.
80. OpenAPI 3.1 for every endpoint.
81. Deprecation via `Sunset` + 12-month window.
82. Rate limits documented per endpoint.

**Cross-cutting (83-93)**
83. OpenTelemetry as the wire format.
84. RED metrics per service; USE per resource.
85. Audit log for privileged actions.
86. Flags via `FeatureFlagClient` port.
87. `/healthz` + per-adapter readiness.
88. `/diag` admin-only with masked config.
89. Cache with SWR + tags.
90. Outbox for all cross-context events.
91. Config precedence per Phase 1.
92. Locale + Timezone as VOs.
93. Scheduler port for cron + on-demand.

**Governance (94-100)**
94. ADR for architectural change or new context.
95. CODEOWNERS aligned to contexts.
96. Import lints enforce boundaries.
97. Shared-kernel changes ADR-gated.
98. Every endpoint has an owner.
99. Ratchets prevent regression.
100. Quarterly platform audit.

---

**End of Phase 2.** Amendments require an ADR referencing this file by section.
