# Service Layer Architecture Blueprint

Owner: Principal Architecture
Audience: Senior engineers, tech leads, backend platform team
Horizon: 2026 → 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 (frontend) | Supabase (Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | Zod (validation) | Vercel + Supabase (deploy) | Sentry + PostHog (observability)

Companion documents:
- [README](./README.md) — module index and cross-cutting invariants
- [00 Project initialization](./00-project-initialization.md)
- [00b Environment & configuration](./00b-environment-config-management.md)
- [00c Database layer](./00c-database-layer.md) — physical database
- [00d Database model architecture](./00d-database-model-architecture.md) — logical domain models

This document defines **how business logic is organized, executed, and evolved** on top of the domain models in `00d` and the physical database in `00c`. It is deliberately implementation-ready but framework-thin: every recommendation must survive a future migration from a Supabase-centric BFF to a polyglot microservice fleet without rewrites of the domain.

---

## 1. Service Layer Overview

### 1.1 Purpose
The service layer is the **single home for business logic**. It transforms authenticated intent (from an HTTP request, a scheduled job, a webhook, or a UI action) into consistent state changes and side effects across the database, storage, external systems, and event streams.

### 1.2 Responsibilities
1. Enforce **business rules** ("a workspace owner cannot be removed", "a blog post cannot be published without a title").
2. Enforce **authorization** on top of RLS (defense-in-depth, resource-level ownership).
3. Orchestrate **transactions** and side effects (DB write + storage move + notification + audit log).
4. Produce **domain events** on state transitions.
5. Translate between **DTOs and domain models** via mappers.
6. Guarantee **idempotency** for anything user-retryable or externally triggered.
7. Emit **observability signals** (traces, metrics, structured logs, Sentry breadcrumbs).

### 1.3 What the service layer must NOT do
- Talk to `req`/`res`, `Request`, `Response`, or Supabase Edge `Deno.serve` primitives directly.
- Build SQL, call `supabase.from(...)`, or touch `storage.from(...)` (that is the repository/infrastructure layer).
- Render markup, format currency for display, or read `window`/`document`.
- Own transport-level concerns (CORS, rate limits, HTTP status codes).

### 1.4 Relationships

```text
┌──────────────┐      ┌────────────────┐      ┌────────────────┐      ┌─────────────┐
│  Controller  │─────▶│  Application   │─────▶│    Domain      │─────▶│ Repository  │
│ (Edge Fn /   │      │    Service     │      │    Service     │      │ (Postgres,  │
│  React hook) │      │ (orchestrator) │      │ (pure rules)   │      │  Storage)   │
└──────────────┘      └────────┬───────┘      └────────────────┘      └─────────────┘
                               │
                               ▼
                       ┌────────────────┐
                       │  Infra Services │  (email, webhooks, AI, payments,
                       │  (adapters)     │   search, cache, queue)
                       └────────────────┘
```

- **Controllers** (Edge Functions, React Query mutations, cron entrypoints) are thin: parse input, call one application service method, translate the result to the transport.
- **Application services** orchestrate a use case end-to-end. They open transactions, call domain services and repositories, emit events, and return a response DTO.
- **Domain services** hold pure business rules and invariants. They accept and return domain objects; they never do I/O.
- **Repositories** own persistence. They speak Postgres and Storage, and expose collection-like APIs (`findById`, `save`, `list`, `softDelete`).
- **Infrastructure services** wrap external systems behind interfaces so they can be swapped or mocked.

### 1.5 Benefits of separation
- **Testability**: pure domain services test in milliseconds, no DB required.
- **Portability**: application services are transport-agnostic; the same `PublishPost` use case runs from an Edge Function today and a Node worker tomorrow.
- **Auditability**: business rules live in one place, versioned as code, reviewable in isolation.
- **Change velocity**: schema and vendor changes stop at the repository boundary; UI changes stop at the controller.

---

## 2. Service Layer Architecture

### 2.1 Layering (Clean Architecture, inside-out)

1. **Domain** (`services/*/domain/`)
   - Entities, value objects, domain events, domain services, invariants.
   - Zero framework dependencies. No `supabase`, no `deno`, no `react`.
2. **Application** (`services/*/application/`)
   - Use cases (`PublishBlogPost`, `InviteMember`, `RotateApiKey`).
   - Depends on domain + repository/infrastructure **interfaces**, never implementations.
3. **Infrastructure** (`services/*/infrastructure/`)
   - Repository implementations (Supabase), external adapters (Resend, Paddle, Lovable AI Gateway).
   - Depends on application interfaces (dependency inversion).
4. **Interface / Delivery** (`supabase/functions/*`, `src/hooks/*`)
   - HTTP handlers, cron entrypoints, React Query hooks, CLI commands.
   - Depends on application services via a composition root.

### 2.2 Service categories

| Category | Purpose | Lifetime | Example |
|---|---|---|---|
| **Domain service** | Multi-entity business rule that doesn't fit on one entity | Per call, stateless | `RolePolicy.canGrant(actor, target, role)` |
| **Application service** | One user-visible use case, orchestrates repos + infra | Per request | `PublishBlogPostService.execute(cmd)` |
| **Shared service** | Cross-cutting, reusable primitives | Singleton | `Clock`, `IdGenerator`, `Logger`, `Cache` |
| **Infrastructure service** | Adapter to a specific external system | Singleton | `SupabaseUserRepository`, `ResendEmailer` |

### 2.3 Boundaries
- One **bounded context per top-level domain folder** (`identity/`, `cms/`, `files/`, `billing/`, `analytics/`, `notifications/`, `admin/`, `ai/`, `marketplace/`, `workflow/`).
- Cross-context calls go through **published application services or domain events only**, never by importing another context's repository.
- Shared kernel (`shared/`) contains **only** types and utilities that every context legitimately needs (`Money`, `Result`, `Clock`, `Paginated<T>`).

### 2.4 Dependency & communication flow
- Dependencies point **inward** (delivery → application → domain). Domain depends on nothing.
- Runtime communication is **synchronous by default** inside a use case, **asynchronous via events** across contexts.
- All outward-facing dependencies (DB, HTTP, queues, storage) are injected via interfaces at the composition root.

### 2.5 Ownership
- Each context has a **codeowner** (`CODEOWNERS` file) responsible for its public API stability, migrations, and event contracts.
- Cross-context event schemas live in `shared/events/` and are owned by the platform team.

---

## 3. Folder Structure

```text
src/
  services/
    identity/                          # bounded context (auth, users, roles, teams)
      domain/
        entities/                      # User, Role, Workspace, Membership
        value-objects/                 # Email, PasswordHash, TenantId
        events/                        # UserCreated, RoleGranted, MemberInvited
        services/                      # RolePolicy, MembershipPolicy
        errors/                        # DomainError subclasses
      application/
        use-cases/                     # one file per use case
          RegisterUserService.ts
          InviteMemberService.ts
          GrantRoleService.ts
        interfaces/                    # ports: repository + infra contracts
          UserRepository.ts
          RoleRepository.ts
          Emailer.ts
        dto/                           # RegisterUserCommand, InviteMemberCommand
        mappers/                       # UserMapper (domain <-> persistence <-> DTO)
      infrastructure/
        repositories/
          SupabaseUserRepository.ts    # implements UserRepository
          SupabaseRoleRepository.ts
        adapters/
          ResendEmailer.ts
        composition.ts                 # wires interfaces to impls for this context
    cms/
    files/
    notifications/
    analytics/
    audit/
    settings/
    admin/
    billing/                           # future
    marketplace/                       # future
    workflow/                          # future
    ai/                                # future

    shared/
      base/                            # BaseEntity, AggregateRoot, DomainEvent, ValueObject
      interfaces/                      # Clock, Logger, IdGenerator, UnitOfWork, EventBus, Cache
      implementations/                 # SystemClock, ConsoleLogger, Uuidv7Generator, PgUnitOfWork
      helpers/                         # Result<T,E>, Guard, invariant()
      mappers/                         # generic MapperBase
      strategies/                      # pluggable rules (PricingStrategy, ExportStrategy)
      validators/                      # Zod schema registry + validate() helper
      transactions/                    # UnitOfWork, TransactionRunner
      events/                          # EventBus, InMemoryEventBus, OutboxDispatcher, event registry
      utilities/                       # date, string, id, money, pagination

    composition-root.ts                # wires every context; single place for DI
```

### 3.1 Folder purposes

- **`services/<context>/domain/`** — pure business model. Deletable and reboot-able without any infra.
- **`services/<context>/application/`** — use cases (verbs). One class per use case (SRP).
- **`services/<context>/application/interfaces/`** — the **ports** the use cases depend on. Repositories and external services are declared here as TypeScript interfaces.
- **`services/<context>/infrastructure/`** — the **adapters** that implement those ports using Supabase / Resend / Paddle / Lovable AI Gateway.
- **`services/<context>/application/dto/`** — commands (write) and queries (read). Never leak Postgres row shapes upward.
- **`services/<context>/application/mappers/`** — bidirectional conversion between DTO ↔ Domain ↔ Persistence.
- **`shared/base/`** — abstract base classes: `AggregateRoot` (tracks pending events), `Entity`, `ValueObject`, `DomainEvent`.
- **`shared/interfaces/`** — cross-cutting ports (`Clock`, `Logger`, `EventBus`, `UnitOfWork`, `Cache`, `FeatureFlags`).
- **`shared/implementations/`** — default implementations (SystemClock, PostgresUnitOfWork, OutboxEventBus).
- **`shared/helpers/`** — `Result<T,E>` for expected failures, `Guard.against*` for invariants.
- **`shared/mappers/`** — generic mapping utilities and a mapper registry.
- **`shared/strategies/`** — the Strategy pattern lives here (e.g., `TaxCalculationStrategy`, `SearchIndexStrategy`, `ExportStrategy`).
- **`shared/validators/`** — Zod schemas keyed by DTO name; a single `validate(schema, input)` helper.
- **`shared/transactions/`** — `UnitOfWork` abstraction; the Postgres implementation opens a transaction, tracks aggregates, flushes them, and dispatches collected events.
- **`shared/events/`** — event registry, in-memory bus (dev/test), outbox dispatcher (prod), event schema registry.
- **`shared/utilities/`** — pure helpers only (no I/O).
- **`composition-root.ts`** — the **only** file allowed to `new` concrete adapters. Every context contributes a `register(container)` function.

---

## 4. Service Organization

One application-service group per module. Each group exports a set of use cases; controllers call use cases, never repositories.

| Context | Application services (use cases) | Why it exists |
|---|---|---|
| **Identity — Auth** | `RegisterUser`, `SignIn`, `EnrollMfa`, `VerifyMfa`, `RotateRefreshToken`, `RequestPasswordReset` | Owns the authentication lifecycle; wraps GoTrue with business rules (HIBP check, MFA enforcement for admins). |
| **Identity — Users** | `UpdateProfile`, `DeleteAccount`, `ExportPersonalData` | Profile + GDPR obligations. |
| **Identity — Roles** | `GrantRole`, `RevokeRole`, `AssertPermission` | RBAC operations on top of `user_roles`. Enforces delegated-admin rule. |
| **Identity — Permissions** | `SyncPermissionCatalog`, `AssignPermissionToRole` | Manages `permissions` + `role_permissions`. |
| **Identity — Teams** | `CreateWorkspace`, `InviteMember`, `AcceptInvite`, `RemoveMember`, `TransferOwnership` | Workspace lifecycle + invite flow. |
| **CMS** | `CreateBlogPost`, `UpdateBlogPost`, `PublishBlogPost`, `UnpublishBlogPost`, `CreateRevision`, `RestoreRevision` | Editorial workflow + revisions. |
| **Categories** | `CreateCategory`, `MoveCategory`, `MergeCategories` | Taxonomy hierarchy invariants. |
| **Tags** | `CreateTag`, `MergeTags`, `RenameTag` | Free-form taxonomy. |
| **Media** | `UploadMedia`, `GenerateSignedUrl`, `SoftDeleteMedia`, `EnforceQuota`, `ScanUpload` | Storage + quota + AV hook. |
| **Notifications** | `EnqueueNotification`, `MarkAsRead`, `UpdatePreferences`, `DispatchDigest` | User + system messaging. |
| **Settings** | `GetSetting`, `UpdateSetting`, `RolloutFeatureFlag`, `SetOverride` | Site settings + feature flags. |
| **Analytics** | `IngestEvent`, `RollUpDaily`, `QueryFunnel` | Event ingestion + rollups. |
| **Activity Log** | `RecordActivity`, `QueryActivity` | User-visible activity. |
| **Audit Log** | `RecordAuditEntry`, `QueryAudit`, `ArchiveAudit` | Immutable, tamper-resistant admin trail. |
| **API (public)** | `IssueApiKey`, `RotateApiKey`, `RevokeApiKey`, `AuthorizeApiRequest` | Public REST API keys + scopes. |
| **Administration** | `Impersonate`, `EndImpersonation`, `BreakGlass` | Operator superpowers with audit. |
| **Dashboard** | `GetDashboardOverview`, `GetActivityFeed` | Read-model aggregators; no writes. |
| **Feature Flags** | `EvaluateFlag`, `ListFlagsForUser` | Runtime toggles (composes with Settings). |
| **Future — Billing** | `StartCheckout`, `HandlePaddleWebhook`, `ChangePlan`, `EnforceEntitlement`, `ChargeUsage` | Subscription lifecycle + entitlements. |
| **Future — Marketplace** | `PublishListing`, `InstallListing`, `PayoutSeller` | Third-party listings + payouts. |
| **Future — Plugin System** | `RegisterPlugin`, `InvokePluginHook`, `IsolatePlugin` | Extensibility. |
| **Future — Workflow** | `CreateWorkflow`, `RunWorkflow`, `ResumeWorkflow` | Long-running orchestrations. |
| **Future — AI** | `RunAiJob`, `EstimateCredits`, `SelectProvider` | Provider-agnostic AI adapter. |
| **Future — Multi-tenant** | `CreateTenant`, `VerifyDomain`, `ApplyTheme`, `ConfigureSso` | Tenant lifecycle + branding. |

Every service exists to **encapsulate one cohesive capability**. When a service accumulates more than ~7 use cases or serves more than one aggregate, split it.

---

## 5. Service Responsibilities (contract template)

Every application service is documented in code with the following block, so behavior is discoverable without reading the implementation.

**Template**
- **Purpose** — one sentence describing the user-visible outcome.
- **Responsibilities** — bulleted list of what it does end-to-end.
- **Inputs** — Command DTO (Zod-validated).
- **Outputs** — Result DTO or `Result<T, DomainError>`.
- **Dependencies** — declared interfaces (repositories, infra).
- **Business rules** — enumerated invariants enforced.
- **Ownership** — which context, which codeowner, which permission slug.
- **Lifecycle** — transactional boundaries, event emissions, retries, idempotency key strategy.

**Worked example — `PublishBlogPostService`**
- Purpose: transitions a draft post to `published` and makes it publicly readable.
- Responsibilities: load post, check state, verify permission, validate SEO minimums, snapshot a revision, flip status, index into search, emit `BlogPostPublished`, audit-log.
- Inputs: `PublishBlogPostCommand { postId, actorId }`.
- Outputs: `Result<BlogPostDto, DomainError>`.
- Dependencies: `BlogPostRepository`, `RevisionRepository`, `PermissionChecker`, `SearchIndexer`, `EventBus`, `AuditLogger`, `Clock`.
- Business rules: `title.length ≥ 10`, `slug.unique`, `status ∈ {draft, scheduled}`, actor holds `blog.publish`.
- Ownership: `cms/` context, codeowner `@cms-team`, slug `blog.publish`.
- Lifecycle: single Postgres transaction; publishes event via outbox on commit; retriable with `Idempotency-Key` header.

---

## 6. Business Logic Strategy

Business logic decomposes into **seven concerns**, each with a designated home:

| Concern | Home | Notes |
|---|---|---|
| **Validation** (shape, types, ranges) | Zod schema at the controller edge + `Guard` in domain constructors | Two layers: reject malformed input early; still assert invariants inside the domain. |
| **Authorization** | `PermissionChecker` at the start of every application service; RLS in Postgres as the last line of defense | Never rely on a single layer. |
| **Business rules** | Domain services and entity methods | Pure, side-effect free. |
| **Calculations** | Domain services / value objects (`Money.add`, `Quota.remaining`) | Deterministic, testable. |
| **Transformations** | Mappers | DTO ↔ domain ↔ persistence. |
| **State changes** | Aggregate root methods only (`post.publish()`, not `post.status = 'published'`) | Guarantees invariants. |
| **Side effects** (notifications, events, webhooks, indexing) | Application service, **after** persistence, via outbox | Prevents "sent email, DB rolled back" bugs. |
| **Transactions** | `UnitOfWork` opened by the application service | Only the orchestration layer opens transactions. |

**Rule of thumb**: if a method both validates and mutates and sends an email, it is at least three methods.

---

## 7. Service Communication

### 7.1 Allowed paths
| Caller | Callee | How |
|---|---|---|
| Controller | Application service | Direct call (composition root injected). |
| Application service | Repository | Via injected interface. |
| Application service | Infrastructure service (email, webhooks, AI) | Via injected interface. |
| Application service | Another context's application service | Via a **published contract** (interface in `shared/`), never by importing internals. |
| Application service | Another context (async) | By emitting a domain event; the other context subscribes. |
| Domain service | Anything I/O | **Forbidden.** |

### 7.2 Loose coupling rules
- Contexts communicate **inbound synchronously** (queries) and **outbound asynchronously** (events).
- No context imports another context's `domain/` or `infrastructure/`.
- Shared types live in `shared/` or in the emitting context's `events/` folder (published contract).
- No circular dependencies between contexts — enforced by an ESLint boundary rule (`eslint-plugin-boundaries`).

### 7.3 External systems
Every external system (Resend, Paddle, Lovable AI Gateway, Sentry, PostHog, Search) sits behind a **single interface** in `application/interfaces/` with **at least two implementations** available conceptually (real + in-memory test double). This preserves testability and vendor swap-ability.

---

## 8. Transactions

### 8.1 Unit of Work
An application service opens exactly **one** `UnitOfWork` per use case. All repository calls within that use case participate in the same Postgres transaction. On commit, collected domain events are handed to the **outbox dispatcher**; on rollback, they are dropped.

```text
BEGIN
  loadAggregate()
  aggregate.mutate()
  repo.save(aggregate)     ← still in TX
  outbox.append(events)    ← same TX
COMMIT
  dispatcher picks up outbox rows and publishes them (at-least-once)
```

### 8.2 Nested operations
No nested transactions. If a sub-operation needs its own transaction (e.g., a background job), the parent enqueues a **command** (via outbox) and returns; the sub-operation runs in its own UoW.

### 8.3 Rollback strategy
- Any thrown `DomainError` inside the UoW triggers rollback.
- External side effects (email send, webhook fire) **must** go through the outbox so they only happen after commit.
- Non-transactional systems (Storage uploads) use **compensating actions**: upload to a temp key, move on commit, delete on rollback.

### 8.4 Consistency
- **Strong consistency** inside an aggregate (single transaction).
- **Eventual consistency** across aggregates and across contexts (via events).
- Read models (dashboards, search) are eventually consistent by design.

### 8.5 Concurrency
- Optimistic locking via the `version` column on every aggregate root (see `00d`).
- `UPDATE ... WHERE id = $1 AND version = $2` — mismatch throws `ConcurrencyError`, which controllers translate to HTTP 409.

### 8.6 Idempotency
- Every mutation endpoint accepts an `Idempotency-Key` header for at-least-once callers (billing, webhooks, retries).
- Application services persist `(idempotency_key, actor_id, response_hash)` in `system.idempotency_keys` inside the same UoW; a repeat call returns the stored response.

---

## 9. Mapping Strategy

Four representations, three boundaries, one direction of translation at each boundary.

```text
HTTP JSON  ──Zod──▶  Command DTO  ──Mapper──▶  Domain Aggregate  ──Mapper──▶  Persistence Row
                                                     │
                                                     └──Mapper──▶  Response DTO  ──JSON──▶  HTTP
```

- **Request DTO (Command / Query)**: plain data, validated by a Zod schema. Never contains domain methods.
- **Domain model**: rich objects with behavior and invariants; construction is guarded.
- **Persistence row**: shape matching the Postgres table (snake_case). Only repositories see this shape.
- **Response DTO**: shape the client expects; strips sensitive fields (`password_hash`, `stripe_customer_id`, internal IDs).

### 9.1 Mapper rules
- Mappers are **pure functions or stateless classes**.
- One mapper per direction (`toDomain`, `toPersistence`, `toResponse`).
- No mapping in controllers, no mapping in repositories beyond `toDomain`/`toPersistence`.
- **Never expose** database column names in the API. Rename in the response mapper.

### 9.2 Serialization
- All datetimes serialized as ISO-8601 UTC strings.
- Money serialized as `{ amount_cents: number, currency: "USD" }`.
- IDs serialized as strings (JS number precision).
- Enums serialized as their string label.

---

## 10. Authorization

Authorization is enforced in **three layers**, in this order:

1. **Route/controller** — coarse permission check (`RequirePermission('blog.publish')`) to fail fast and to shape the UI.
2. **Application service** — resource-level authorization: ownership, workspace membership, tenant scope. Called via `PermissionChecker.assert(actor, action, resource)`. This is the authoritative gate.
3. **Row Level Security in Postgres** — last line of defense. Even if the service layer is bypassed, RLS refuses the query.

### 10.1 What each layer decides
| Layer | Decides | Example |
|---|---|---|
| Route | "Does this user have this permission slug at all?" | Can this user access `/admin/*`? |
| Application service | "For this specific resource, is the action allowed?" | Can user X publish post Y in workspace Z? |
| RLS | "Would the DB row be visible to this session at all?" | `workspace_id = current_setting('app.workspace_id')` |

### 10.2 Rules
- **RBAC** via `has_role(uid, role)` and `has_permission(uid, slug)` (see module 02).
- **Ownership** via aggregate root fields (`owner_id`, `workspace_id`); checked in application service, mirrored in RLS.
- **Least privilege** — grant the narrowest slug that satisfies the use case; new slugs default to `super_admin` only.
- **Administrative operations** always audit-log the actor, target, previous value, new value, and reason.
- **Delegated admin** — a role can grant only strictly lesser roles; enforced in `RolePolicy.canGrant`.

---

## 11. Error Handling

### 11.1 Error taxonomy
| Class | Meaning | HTTP mapping | Retryable |
|---|---|---|---|
| `DomainError` (abstract) | Base for all business errors | — | — |
| `ValidationError` | Input failed schema or invariant | 400 | No |
| `AuthorizationError` | Actor lacks permission | 403 | No |
| `NotFoundError` | Aggregate not found | 404 | No |
| `ConflictError` | State conflict (e.g., duplicate slug) | 409 | No |
| `ConcurrencyError` | Version mismatch (optimistic lock) | 409 | Yes (client re-reads and retries) |
| `RateLimitError` | Quota exceeded | 429 | Yes |
| `ExternalServiceError` | Downstream (email, payments, AI) failed | 502 | Sometimes |
| `InfrastructureError` | DB, network, misconfig | 500 | Sometimes |

### 11.2 Result vs exception
- Expected failures (validation, authorization, not-found, conflict) → return `Result.err(DomainError)`. No exceptions in the happy or expected-sad path.
- Unexpected failures (DB down, bug) → throw. Caught at the delivery boundary, reported to Sentry, mapped to 500.

### 11.3 Rules
- Services **never** log-and-swallow. Either handle or propagate.
- Services **never** throw strings or plain `Error`. Always a `DomainError` subclass carrying a machine-readable `code`.
- Repositories translate driver errors (unique violation, deadlock) into domain errors (`ConflictError`, `ConcurrencyError`) at their boundary.
- Sentry receives the exception with breadcrumbs; PostHog receives a `service.error` event with `{ context, use_case, code }` (no PII).
- External-service failures use **circuit breakers** and **exponential backoff with jitter** at the adapter, not the service.

### 11.4 Recovery
- Outbox events are retried by a background dispatcher with exponential backoff and a poison-message queue after N attempts.
- Long-running workflows checkpoint after each step so a resumed run picks up where it left off.

---

## 12. Event Handling

### 12.1 When to publish
Publish a domain event when a state transition is meaningful to **any other context**, now or plausibly in the future.

| Event | Emitted by | Consumers |
|---|---|---|
| `UserRegistered` | Identity | Notifications (welcome), Analytics, Billing (trial start) |
| `RoleGranted` | Identity | Audit, Notifications, Search reindex |
| `MemberInvited` / `InviteAccepted` | Identity | Notifications, Analytics |
| `BlogPostPublished` | CMS | Search indexer, Notifications (subscribers), Analytics, Webhooks |
| `MediaUploaded` | Files | AV scan, Quota, Analytics |
| `SettingsChanged` | Settings | Audit, Cache invalidation |
| `NotificationSent` | Notifications | Analytics, Audit |
| `AuditRecorded` | Audit | Cold-storage archiver |
| `SubscriptionActivated` (future) | Billing | Entitlements, Notifications, Analytics |

### 12.2 Contract
Every event is:
- Named in past tense (`X-Verbed`).
- Versioned (`v1`, `v2`) — new fields additive; breaking changes create `v2`.
- Serialized with `{ id, name, version, occurred_at, actor_id, tenant_id, workspace_id, payload }`.
- Schema-registered in `shared/events/registry.ts` with a Zod validator.

### 12.3 Delivery
- **Transactional outbox** in Postgres (`system.event_outbox`) — inserted in the same transaction as the state change.
- A background dispatcher publishes to the in-process **EventBus** today; swappable for NATS/Kafka/Redpanda tomorrow without touching services.
- Consumers are idempotent (dedupe by `event.id`).

---

## 13. Performance

- **Caching readiness** — every read use case accepts an optional `Cache` (interface in `shared/`); default no-op cache. Add Redis later without changing use-case signatures.
- **Batch and bulk operations** — every list write API accepts arrays (`inviteMembers(emails[])`), executed in a single transaction with `INSERT ... SELECT`.
- **Lazy loading** — aggregates load only what they need; child collections behind explicit fetch methods.
- **Efficient querying** — repositories return **projections** for read-only paths (avoid rehydrating aggregates for list views).
- **Background processing** — anything > 200 ms or externally dependent (email, indexing, AV scan, AI) runs off the request path via outbox + worker.
- **Memory** — never materialize unbounded lists; all list APIs are keyset-paginated (`00c §12`).
- **Concurrency** — per-aggregate optimistic locking; per-user rate limits at the edge; per-tenant fair-share queues for workers.
- **N+1 discipline** — repositories expose `findMany(ids[])`; mappers accept a preloaded map. Application services never loop `findById`.

---

## 14. Security

Service-layer obligations (defense-in-depth, complementing RLS and edge protections):

- **Input validation** — Zod schema at the edge; domain constructors re-assert invariants (`Guard.againstEmpty`, `Guard.againstOutOfRange`).
- **Output sanitization** — response mappers strip sensitive fields; markdown/HTML rendered content is sanitized (DOMPurify-equivalent) before persistence, not just on render.
- **Permission checks** — every use case starts with `permissions.assert(actor, action, resource)`. No exceptions.
- **Sensitive data handling** — passwords, tokens, API keys, webhook secrets are **hashed or encrypted at rest**; never returned in responses; never logged.
- **Encryption readiness** — value objects (`EncryptedString`) hide the crypto envelope; adapter uses Supabase Vault today, KMS tomorrow.
- **Audit logging** — every admin action, role change, and financial event writes to `audit_logs` inside the same transaction.
- **OWASP** — injection (parameterized queries only, no string SQL in services); broken access control (three-layer authZ); SSRF (allow-list of outbound URLs in webhook dispatcher); insecure deserialization (Zod on every boundary); logging failures (Sentry + PostHog); vulnerable dependencies (`code--dependency_scan` in CI).

---

## 15. Testing Strategy

| Layer | Type | Tooling | Coverage target |
|---|---|---|---|
| Domain | Unit, pure | Vitest | 95% branches |
| Application | Unit with in-memory repositories and fakes | Vitest + hand-written fakes | 90% |
| Application ↔ Postgres | Integration | Vitest + Testcontainers (Postgres) or a dedicated Supabase branch | Critical paths |
| RLS | pgTAP / `supabase test db` | Supabase CLI | Every policy |
| End-to-end use case | Playwright + Supabase test project | Playwright | Happy path per feature |
| Contracts (events, DTOs) | Schema tests | Zod round-trip | 100% |

### 15.1 Rules
- **In-memory repositories** (implement the same interface) are the default test double; no mocking library needed.
- **No mocks in domain tests** — pure functions only.
- **Business rules have named tests** — `it('rejects publishing when title shorter than 10 chars')`, not `it('works')`.
- **Edge cases enumerated** — empty, max, unicode, null, negative, concurrent, retried, unauthorized, cross-tenant.
- **Performance smoke tests** — `expect(duration).toBeLessThan(50)` for hot use cases.

---

## 16. Scalability

The service layer is designed so that **transport, deployment topology, and datastore can change without touching business logic**.

- **Millions of users** — stateless services, keyset pagination, cached reads, partitioned tables (`00c`).
- **Microservices migration** — each bounded context can be extracted into its own deployable. Because contexts already communicate via published contracts + events, extraction is a packaging change.
- **Message queues** — the `EventBus` interface has an in-process implementation today; swap to NATS/Kafka/Redpanda by writing one adapter.
- **Plugins** — plugin hooks are just event subscribers on an isolated bus with capability-limited adapters injected.
- **Marketplace** — a bounded context with its own aggregates (`Listing`, `Install`, `Payout`); communicates with Billing via events.
- **Billing** — entitlement checks exposed as a `PermissionChecker` decorator (`EntitlementChecker`), so use cases stay unaware of plans.
- **Workflow automation** — a workflow engine subscribes to events and issues commands via the same application services users trigger.
- **AI modules** — behind a `AiProvider` port; providers (OpenAI, Anthropic, Lovable AI Gateway) are adapters selected by strategy.
- **Multi-tenancy** — `TenantContext` injected into every use case; RLS enforces isolation; branding is a read-model per tenant.
- **Multiple databases / search** — repositories per aggregate; some aggregates can migrate to a different store (e.g., search to OpenSearch, analytics to ClickHouse) without touching services.

---

## 17. Service Standards

### 17.1 Naming
- Contexts: singular noun (`identity`, `cms`, `billing`).
- Aggregates: singular PascalCase (`BlogPost`, `Workspace`).
- Application services: verb + noun + `Service` (`PublishBlogPostService`).
- Commands: verb + noun + `Command` (`PublishBlogPostCommand`).
- Events: noun + past-tense verb (`BlogPostPublished`).
- Interfaces: capability noun (`Emailer`, `SearchIndexer`) or `<Aggregate>Repository`.

### 17.2 Method naming
- Use cases expose a single `execute(command): Promise<Result<T, DomainError>>` method.
- Repository methods: `findById`, `findByX`, `list`, `save`, `softDelete`.
- Domain methods reflect the business verb (`post.publish()`, not `post.setStatus('published')`).

### 17.3 Method size
- Application service `execute` ≤ 40 lines; longer means the use case should decompose.
- Domain methods ≤ 20 lines; longer usually hides multiple rules.
- Cyclomatic complexity ≤ 10 (enforced by ESLint).

### 17.4 Return types
- Use cases return `Result<ResponseDto, DomainError>` (never bare exceptions for expected paths).
- Repositories return domain objects or `null` (not `undefined`).
- Queries return `Paginated<T>` for lists.

### 17.5 Documentation
- Each application service ships with a JSDoc block matching §5's template.
- Each event has a schema + a comment describing when it fires and who consumes it.
- Each context has a `README.md` summarizing aggregates, use cases, events, and public contracts.

### 17.6 Dependencies
- Application services depend **only on interfaces**, injected via constructor. No `import { supabase }` inside `application/`.
- Domain has zero runtime dependencies beyond `shared/base` and `shared/helpers`.

### 17.7 Versioning
- Public contracts (events, API DTOs) are versioned. Breaking changes create a new version; old versions supported until deprecation window closes.

### 17.8 Consistency
- One folder layout, one Result type, one Guard helper, one EventBus interface, one UnitOfWork interface — repeated verbatim across contexts.

---

## 18. Anti-Patterns (and how to avoid them)

| Anti-pattern | Symptom | Prevention |
|---|---|---|
| **God service** | One service does auth, CMS, billing | One aggregate per service; one context per folder; codeowners on the boundary. |
| **Fat service** | 20+ methods, 2000 lines | One use case = one class = one `execute` method. |
| **Business logic in controllers** | `if (user.role === 'admin')` in an Edge Function | Controllers only parse, call, translate. Lint rule: no `role`/`permission` strings outside `services/`. |
| **Business logic in repositories** | Repo computes discounts, sends emails | Repositories only load and save. Reviewer checklist. |
| **Anemic domain** | Entities are property bags; all rules in services | Behavior on aggregates; services orchestrate. |
| **Circular dependencies between contexts** | `cms` imports `billing` which imports `cms` | ESLint boundary rule; cross-context via events only. |
| **Duplicate logic** | Same rule reimplemented in two use cases | Extract to a domain service; add a test that both call it. |
| **Tight coupling to Supabase** | `services/` files `import { supabase }` | Repositories only; injected via interface. |
| **Service inheritance abuse** | `class SpecialUserService extends UserService` | Prefer composition + strategies; inheritance only for framework base classes. |
| **Shared mutable state** | Singletons with fields | Singletons are stateless adapters; per-request state lives in the use-case scope. |
| **Leaky abstractions** | Postgres row shapes returned to controllers | Mandatory response mappers; API tests assert shape. |
| **Silent failures** | `try { ... } catch {}` | Lint rule against empty catches; every error either handled or propagated. |
| **Event sourcing by accident** | Storing events as the source of truth without design | Outbox pattern only; state stays in aggregates until an intentional migration. |

---

## 19. Enterprise Best Practices

- **Architecture** — Clean Architecture with dependency inversion; one bounded context per folder; published contracts between contexts.
- **Maintainability** — small use-case classes; explicit interfaces; ADRs (`docs/adr/`) for every non-trivial decision.
- **Security** — three-layer authorization; secrets via Supabase Vault; every admin action audit-logged; MFA required for admins.
- **Performance** — caching-ready interfaces; keyset pagination; background workers for anything > 200 ms; outbox for side effects.
- **Testing** — pyramid: many unit, some integration, few E2E; in-memory repositories as first-class citizens.
- **Code quality** — TypeScript `strict`, `noUncheckedIndexedAccess`, ESLint with boundary + complexity rules, Prettier, mandatory reviews from codeowners.
- **Scalability** — statelessness, idempotency, event-driven cross-context communication, adapter-swappable infra.
- **Operational excellence** — traces via OpenTelemetry, structured logs with correlation IDs, Sentry on unexpected errors, PostHog for product analytics, feature flags for progressive rollout, runbooks per context.

---

## 20. Implementation Roadmap

Each phase is deliverable in 1–3 sprints and shippable independently.

### Phase 1 — Foundations (Critical)
- Objectives: create `services/`, `shared/`, composition root; establish base classes, Result, Guard, Clock, Logger, UnitOfWork (Postgres impl), in-memory EventBus.
- Services: none yet — plumbing only.
- Dependencies: none.
- Complexity: Medium.
- Validation: unit tests for `AggregateRoot`, `Result`, `Guard`, `UnitOfWork` rollback, `EventBus` publish/subscribe.

### Phase 2 — Identity Context (Critical)
- Objectives: extract auth/users/roles/teams into `services/identity/`.
- Services: `RegisterUser`, `SignIn`, `GrantRole`, `InviteMember`, `AcceptInvite`, `CreateWorkspace`.
- Dependencies: Phase 1.
- Complexity: High (touches existing code).
- Validation: RLS pgTAP suite green; E2E signup + invite flow; no controller imports `supabase` for identity flows.

### Phase 3 — CMS + Taxonomy (Critical)
- Objectives: `services/cms/`, `services/categories/`, `services/tags/`.
- Services: `CreateBlogPost`, `PublishBlogPost`, `CreateRevision`, `MoveCategory`, `MergeTags`.
- Dependencies: Phase 1.
- Complexity: Medium.
- Validation: revisions immutable; publish event fires exactly once per commit.

### Phase 4 — Files, Notifications, Settings, Audit, Activity (Recommended)
- Objectives: extract remaining current modules.
- Services: `UploadMedia`, `EnforceQuota`, `EnqueueNotification`, `UpdateSetting`, `RecordAuditEntry`.
- Dependencies: Phases 1–3.
- Complexity: Medium.
- Validation: outbox dispatcher drains; quota enforced under concurrent uploads.

### Phase 5 — Analytics, API, Administration (Recommended)
- Objectives: `services/analytics/`, `services/api/`, `services/admin/`.
- Services: `IngestEvent`, `RollUpDaily`, `IssueApiKey`, `Impersonate`.
- Dependencies: Phases 1–4.
- Complexity: Medium.
- Validation: ingestion sustains 1k events/sec on a single Edge Function; impersonation always audit-logged.

### Phase 6 — Billing + Multi-tenancy (Future)
- Objectives: introduce billing entitlements and tenant context.
- Services: `StartCheckout`, `EnforceEntitlement`, `CreateTenant`, `VerifyDomain`.
- Dependencies: Phases 1–5; Paddle account.
- Complexity: High.
- Validation: entitlement decorator blocks over-quota use cases without service changes.

### Phase 7 — Marketplace, Plugins, Workflow, AI (Future)
- Objectives: extensibility surface.
- Services: `PublishListing`, `InvokePluginHook`, `RunWorkflow`, `RunAiJob`.
- Dependencies: Phases 1–6.
- Complexity: High.
- Validation: plugin sandbox refuses forbidden capabilities; workflow resumes across restarts.

### Phase 8 — Message-queue migration (Optional, when scale demands)
- Objectives: swap in-process EventBus for NATS/Kafka.
- Services: unchanged.
- Dependencies: all prior phases.
- Complexity: Medium (single adapter swap).
- Validation: at-least-once delivery + idempotent consumers verified under chaos test.

---

## 21. Future Readiness

The design is future-proof because **every future capability is either a new context or a new adapter** — never a rewrite.

- **Billing** — new context `billing/`; entitlements exposed as a `PermissionChecker` decorator; consumes `UserRegistered`, emits `SubscriptionActivated`.
- **Marketplace** — new context `marketplace/`; uses existing Media + Billing; publishes `ListingInstalled`.
- **Plugin system** — plugins are event subscribers + narrow capability adapters; loaded through the composition root behind a feature flag.
- **Workflow automation** — a workflow engine issues the same commands users issue; no service changes required.
- **AI platform** — `AiProvider` interface with provider adapters; use cases like `SummarizeDocument` remain provider-agnostic.
- **Enterprise features** (SSO, SCIM, audit exports) — extensions of Identity and Audit contexts; no cross-context impact.
- **Multi-tenancy** — `TenantContext` injected into UoW; already reserved by `tenant_id` on aggregates (`00d`).
- **Multiple databases** — repositories per aggregate; hot aggregates can move to Redis/OpenSearch/ClickHouse behind the same interface.
- **Search engine integration** — a `SearchIndexer` adapter subscribes to `*Published` / `*Updated` events; Postgres FTS today, OpenSearch tomorrow.
- **Event-driven architecture** — outbox + published events already in place; upgrading to a message bus is one adapter and zero service changes.

The invariant: **business logic changes only when business rules change.** Everything else is an adapter swap.
