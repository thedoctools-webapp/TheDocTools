# 00g. Validation Architecture Blueprint

Owner: Principal Architecture | Security | Backend
Audience: Senior engineers, tech leads, security, QA
Horizon: 2026 -> 2030
Stack of record: React 18 + TypeScript 5 + Zod 3.x (frontend & edge) | Supabase (Postgres 15, PostgREST, GoTrue, Edge Functions on Deno) | Sentry + PostHog

Sibling docs:
- [README.md](./README.md) | module index and cross-cutting invariants
- [00-project-initialization.md](./00-project-initialization.md)
- [00b-environment-config-management.md](./00b-environment-config-management.md)
- [00c-database-layer.md](./00c-database-layer.md)
- [00d-database-model-architecture.md](./00d-database-model-architecture.md)
- [00e-service-layer.md](./00e-service-layer.md)
- [00f-rest-api.md](./00f-rest-api.md)

This blueprint defines the platform-wide validation strategy. It is transport-agnostic, DB-aware, and designed so a single Zod schema graph feeds Frontend forms, Edge Function controllers, Service DTOs, and OpenAPI generation | one source of truth, many enforcement points.

---

## 1. Validation Overview

### 1.1 Purpose
Guarantee that only structurally valid, semantically correct, and authorized data crosses every boundary of the system | UI, network, service, persistence, storage, third-party integration.

### 1.2 Responsibilities
- Reject malformed input at the earliest possible layer (Fail Fast).
- Enforce business invariants that transcend a single request (Defense in Depth).
- Preserve DB integrity when application code fails or is bypassed.
- Provide predictable, machine-readable errors for humans, SDKs, and integrations.
- Feed security telemetry (anomaly, abuse, injection attempts) to Sentry + PostHog.

### 1.3 Architectural goals
| Goal | How it is achieved |
|---|---|
| Single source of truth | Zod schemas in `src/validation/` power UI forms, API controllers, service DTOs, and OpenAPI generation. |
| Layered enforcement | UI -> Edge middleware -> Controller -> Service (domain) -> Repository -> Postgres constraints + RLS. |
| Deterministic errors | RFC 7807 problem+json envelope with stable `code` slugs and per-field `errors[]`. |
| Zero client trust | Every server boundary re-validates. UI validation is UX, not security. |
| Extensibility | New modules (Billing, Marketplace, Plugins, AI) plug into the same schema catalog and error contract. |

### 1.4 Why validation is critical
Validation is the primary control that prevents corrupted state, privilege escalation, injection, data leaks, and cascading service failures. It is the cheapest defect-prevention tool | rejecting a bad request costs microseconds; recovering from bad data costs engineer-days.

### 1.5 Benefits
Data integrity, security posture, developer velocity (typed contracts), reduced support load, auditability, and safer AI/automation because downstream consumers can trust their inputs.

---

## 2. Validation Architecture

Validation is enforced at every layer with different responsibilities. No layer is optional; each has an authoritative concern.

| Layer | Primary concern | Enforcement tool | Failure action |
|---|---|---|---|
| Frontend forms | UX, immediate feedback | Zod + react-hook-form resolver | Inline field errors, disable submit |
| API gateway / Edge middleware | Rate limit, size cap, auth presence, content-type | Deno middleware | 400/401/413/429 |
| Controller (transport) | Request DTO shape, path/query/body parsing, header contract | Zod request schemas | 400 with problem+json |
| Service (application) | Business rules, cross-aggregate invariants, authorization checks | Domain rule modules + `Result<T, DomainError>` | Domain error mapped to 4xx |
| Repository | Row shape, invariants that require a live read (uniqueness against snapshot) | Zod row schemas + typed queries | Repository error -> service |
| Database | Types, NOT NULL, CHECK, FK, UNIQUE, RLS, triggers | Postgres | SQL error -> mapped to domain error |
| External integrations | Payload signing, schema of third-party responses | Zod response schemas + HMAC verify | Integration error, retry/quarantine |
| Storage | MIME sniff, size, extension, checksum, virus-scan hook | Edge function + Supabase policies | Reject upload, purge object |
| Background jobs | Same request/DTO validation as sync path | Shared schemas | Job -> dead-letter with reason |

Rule: **any input that crosses a trust boundary is re-validated**. Trust boundaries include browser -> edge, edge -> service, service -> DB, service -> third party, and third party -> service.

---

## 3. Validation Lifecycle

End-to-end flow for a typical mutation request:

1. **Client input** | React form uses the shared Zod schema via `zodResolver`; user sees inline errors.
2. **API request** | HTTPS to the edge; TLS + HSTS terminate at CDN.
3. **Edge middleware** | size cap, content-type, `Idempotency-Key` presence for non-idempotent verbs, CORS, rate limit.
4. **Authentication** | JWT / API key verification; attach `principal` to request context. No principal on a protected route -> 401.
5. **Authorization** | Route-level RBAC guard via `has_permission()`; missing permission -> 403.
6. **Request validation** | Controller parses `path`, `query`, `headers`, `body` with dedicated Zod schemas. Fail -> 422 problem+json with per-field `errors[]`.
7. **Business validation** | Service loads aggregate(s), evaluates domain invariants (state machine, quotas, ownership, dependencies). Fail -> domain error (409/422/403).
8. **Database validation** | Postgres enforces types, FK, UNIQUE, CHECK, RLS. Unique-violation is caught and translated to a domain error (never leaked as SQLSTATE).
9. **Response validation** | Response DTO is parsed by the response Zod schema in non-prod builds to catch drift; in prod it is a compile-time contract.
10. **Error handling** | All failures funnel through a single `problem+json` mapper. `request_id` is echoed in headers and logs.
11. **Logging & telemetry** | Validation failures increment `validation.reject{layer,code}` in PostHog; suspicious patterns raise Sentry breadcrumbs.

Reads follow the same shape minus step 7 for pure fetches, but authorization + query validation are mandatory.

---

## 4. Validation Categories

| Category | Purpose |
|---|---|
| Input validation | Shape, type, length, format of raw request data. |
| Business rule validation | Invariants owned by the domain (quotas, workflow, uniqueness). |
| Authorization validation | Does the principal have the permission slug for the operation? |
| Permission validation | Fine-grained capability check (`blog.publish`, `users.impersonate`). |
| Ownership validation | Does the principal own or belong to the workspace of the resource? |
| Data validation | Semantic correctness of persisted data (dates coherent, enums consistent). |
| Schema validation | Zod (transport/service) + Postgres types (persistence). |
| Relationship validation | FK existence, cardinality, cross-aggregate integrity. |
| File validation | MIME, size, magic bytes, extension, checksum, virus-scan status. |
| Configuration validation | Env variables parsed at boot; app refuses to start on failure. |
| Environment validation | Runtime env matches expected shape per environment (dev/stg/prod). |
| API validation | Version header, content negotiation, pagination/filter grammar, idempotency. |
| Future validation | Billing (Money invariants), Marketplace (listing rules), Plugin manifests, Workflow triggers, AI prompt/output guardrails. |

Each category has a dedicated folder under `src/validation/` (see section 5) and is documented with its rule set and error codes.

---

## 5. Folder Structure

```
src/validation/
  schemas/              # Zod schemas grouped by bounded context
    identity/           # users, sessions, invitations
    cms/                # posts, pages, media
    catalog/            # categories, tags
    workspace/          # workspaces, memberships
    notifications/
    analytics/
    billing/            # reserved
    marketplace/        # reserved
    plugins/            # reserved
    ai/                 # reserved
  rules/                # Pure functions expressing business rules (framework-free)
    workflow/           # state machines (draft -> published -> archived)
    quotas/             # plan limits
    ownership/
  shared/               # Primitive schemas reused across contexts
    primitives.ts       # Email, Slug, Uuid, IsoDate, Url, Phone, Money
    pagination.ts       # cursor, limit, sort, filter grammar
    identifiers.ts
  middleware/           # Edge middleware validators (auth, size, rate, idempotency)
  helpers/              # parse(), safeParse(), coerce helpers, error mappers
  types/                # Inferred TypeScript types (`z.infer<>`) re-exported
  responses/            # Response DTO schemas (for OpenAPI + non-prod drift check)
  errors/               # DomainError classes, error code registry, problem+json mapper
  custom/               # Bespoke refinements (password entropy, credit card Luhn, etc.)
  index.ts              # Public barrel
```

Folder responsibilities:
- **schemas/** | transport + service DTO shapes, grouped by bounded context to mirror `src/services/` (see 00e).
- **rules/** | pure business predicates; no I/O; unit-tested in isolation.
- **shared/** | primitives that MUST be reused (never redefine `Email` in a feature schema).
- **middleware/** | validation that runs before controllers (auth, size, idempotency).
- **helpers/** | thin utilities so controllers stay one-line: `parseBody(schema, req)`.
- **types/** | inferred types; the app imports types from here, never re-declares them.
- **responses/** | response contracts to prevent silent breaking changes.
- **errors/** | the single problem+json mapper and the frozen error-code registry.
- **custom/** | refinements that are non-trivial and need shared logic + tests.

---

## 6. Schema Design Strategy

- **Reusable primitives**: `Uuid`, `Email`, `Slug`, `IsoDate`, `Url`, `Phone`, `Money`, `NonEmptyString(n)` live in `shared/primitives.ts`.
- **Composition over inheritance**: build feature schemas with `.merge()`, `.extend()`, and `.pick()`. Avoid deep class hierarchies.
- **Nested schemas** for aggregates (e.g., `BlogPostSchema` composes `AuthorRefSchema`, `SeoMetaSchema`, `TaxonomyRefsSchema`).
- **Variants** via discriminated unions on a `kind` field (e.g., notifications, webhook events).
- **Versioning**: breaking schema changes bump the API URI major (`/api/v1` -> `/v2`); minor additive changes remain within the same major with additive optional fields. Persisted JSONB payloads carry a `schema_version` field.
- **Naming**: PascalCase for schemas (`CreateBlogPostRequestSchema`), suffix `Schema` on the export, matching TS type without suffix (`CreateBlogPostRequest`).
- **Organization**: one file per aggregate (`schemas/cms/blog-post.ts`) exporting `Row`, `Create`, `Update`, `Response` variants. Barrel re-exports keep import paths short.
- **No business logic in schemas**: refinements only cover shape/format. Cross-record or DB-dependent checks belong in `rules/` or services.

---

## 7. Input Validation

Baseline rules (enforced via shared primitives; teams MUST use them):

| Type | Rule |
|---|---|
| Strings | `.trim()`, max length always set, `.min(1)` unless explicitly optional; reject control chars for user-visible text. |
| Numbers | Explicit `.int()` / `.finite()`; ranges declared; never accept `NaN`; monetary values use integer minor units (`Money.amount_cents`). |
| UUIDs | `.uuid()` v4/v7; never accept arbitrary strings for IDs. |
| Booleans | Strict `z.boolean()`; no string coercion at API boundary. |
| Dates | ISO 8601 UTC via `IsoDate`; server converts to `timestamptz`; never accept locale-formatted dates. |
| Enums | `z.enum([...])` mirroring Postgres enum; enum drift caught by CI check. |
| Arrays | Always bounded `max()`; unique-item enforcement where semantic. |
| Objects | `.strict()` by default at API boundary to reject unknown keys (prevent mass assignment). |
| JSON | For `jsonb` columns, define a Zod schema and store the version; never accept opaque JSON at trust boundaries. |
| URLs | `.url()`; scheme allow-list (`https:` only for user content); block private IP ranges for SSRF-prone flows. |
| Email | RFC-compliant + normalization (lowercase, trim); MX check only in async job, not at request time. |
| Phone | E.164 format; use a single parser; store normalized form. |
| Passwords | Min 12 chars, breached-password check (async), entropy score, never logged. |
| Slugs | `^[a-z0-9]+(?:-[a-z0-9]+)*$`, max 64, reserved-word list. |
| Files | See section 11. |
| Images | See section 11. |

Principle: **whitelist, never blacklist**. Reject unknown; explicitly allow the known.

---

## 8. Business Rule Validation

Business rules live in `src/validation/rules/` and are invoked by services, not controllers. Examples:

- **Unique constraints**: enforced in Postgres (`UNIQUE` index) and pre-checked in service for a friendly error; the DB is the tie-breaker.
- **Role restrictions**: only `admin` may grant `admin`; only `super_admin` may grant `super_admin`; last-super-admin removal blocked by DB trigger.
- **Workflow states**: state machines (`draft -> in_review -> published -> archived`) declared in `rules/workflow/*` and reused by triggers/services.
- **Ownership**: `resource.workspace_id === principal.active_workspace_id` OR `has_role('admin')`.
- **Maximum limits / quotas**: per-plan quotas (posts/month, storage GB, seats). Enforced in service + counter table + Postgres CHECK where cheap.
- **Minimum requirements**: publish requires title, hero image, category, SEO description.
- **Duplicate prevention**: `Idempotency-Key` for POST + unique index on `(idempotency_key, endpoint, principal_id)`.
- **State transitions**: rejected if not in the state machine's allowed edges; returns `409 conflict.invalid_state`.
- **Dependencies**: cannot delete a category that still has posts unless `?cascade=true` and permission `catalog.cascade_delete`.

Rules are pure functions returning `Result<Ok, DomainError>`; they are unit-tested with fixtures independent of Postgres.

---

## 9. Authentication & Authorization Validation

| Check | Location | Mechanism |
|---|---|---|
| Auth presence | Edge middleware | `Authorization` header required on protected routes; missing -> 401. |
| JWT validation | Edge middleware | Supabase JWT verified via JWKS; expiry, issuer, audience checked. |
| Session validity | Service | Session row exists and not revoked; sliding refresh. |
| RBAC | Route guard | `has_role(uid, role)` SECURITY DEFINER. |
| Permissions | Route guard + service | `has_permission(uid, slug)`; slug registered in `permissions` catalog. |
| Ownership | Service | Aggregate loaded, `workspace_id` compared to principal context. |
| Resource access | RLS | Final defense-in-depth in Postgres. |
| API keys (future) | Edge middleware | Prefix lookup, argon2id verify, scope check, rate limit per key. |

Rule: authorization is checked at **three** layers (route, service, DB). Never rely on only one.

---

## 10. Database Validation

Postgres is the last line of defense; it must remain internally consistent even if application code has bugs.

- **Types & NOT NULL**: every column typed strictly; nullable only when semantically optional.
- **Foreign Keys**: `ON DELETE` behavior explicit per relationship (see 00d cascade matrix).
- **UNIQUE**: on natural keys (`slug`, `email`), and composite where required.
- **CHECK constraints**: only for immutable predicates (length, enum ranges, `amount_cents >= 0`). Time-dependent rules use triggers (see 00c).
- **RLS**: every `public` table has `ENABLE ROW LEVEL SECURITY` + at least one policy; grants explicit per role.
- **Triggers**: for time-dependent invariants (expiry, status transitions, audit stamping), soft-delete cascades, and last-super-admin protection.
- **Referential integrity**: no application-managed FK; DB owns it.
- **Enum drift check**: CI compares Postgres enums to Zod enums; mismatch fails the build.

---

## 11. File Validation

All uploads flow through an edge function that validates before the object is committed to the Supabase Storage bucket.

| Check | Rule |
|---|---|
| MIME allow-list | Per bucket: `images/*`, `documents/*`, etc. |
| Magic bytes sniff | `file-type` on the first 4KB; must match declared MIME. |
| Extension | Must match sniffed MIME; reject double extensions. |
| Size | Per-plan cap enforced server-side (edge + storage policy). |
| Dimensions (images) | Max width/height; reject decompression bombs. |
| Duration (audio/video) | Max seconds per plan. |
| Checksum | SHA-256 recorded for dedupe and integrity. |
| Virus scan hook | Async job posts result to `media.scan_status`; object gated behind `status='clean'`. |
| Metadata | EXIF stripped for user-uploaded images by default (privacy). |
| Storage rules | Bucket policies enforce path prefix = `workspace_id/`; RLS-equivalent policy on Storage. |

---

## 12. API Validation

| Aspect | Rule |
|---|---|
| Headers | `Content-Type`, `Accept`, `Accept-Version`, `Idempotency-Key` (for non-idempotent POST), `Authorization` validated in middleware. |
| Body | Parsed with request Zod schema; `.strict()`; max 1MB default, configurable per route. |
| Path params | Typed with a path schema; UUIDs validated. |
| Query params | Grammar defined in `shared/pagination.ts` (`filter[field]`, `sort`, `q`, `fields`, `cursor`, `limit`). |
| Pagination | Keyset (cursor) default; `limit` bounded [1,100]. |
| Sorting | Allow-list per resource; unknown fields rejected. |
| Filtering | Operator allow-list (`eq`, `neq`, `in`, `gte`, `lte`, `like`); field allow-list per resource. |
| Search | `q` length bounded; escaped for tsquery. |
| Response format | Envelope `{data, meta, links}`; validated in non-prod. |
| API versioning | Major in URI (`/api/v1`), date in header for minor; version required. |

---

## 13. Error Handling

Single response contract (RFC 7807 problem+json):

```
{
  "type": "https://errors.doctools.app/validation.field_invalid",
  "title": "Validation failed",
  "status": 422,
  "code": "validation.field_invalid",
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/blog-posts",
  "request_id": "01J...",
  "errors": [
    { "path": "title", "code": "string.too_short", "message": "Title must be at least 3 characters." }
  ]
}
```

- **Error codes** live in `src/validation/errors/registry.ts`, are dot-namespaced (`domain.reason`), frozen, and versioned. Never renamed, only deprecated.
- **Field-level errors** map 1:1 to Zod `issue.path` for form binding.
- **Localization readiness**: `message` is English default; clients render translated copy from `code` + `path` via a message catalog.
- **Logging**: full error object + `request_id` + principal id to Sentry (PII scrubbed); PostHog counter on `code`.
- **Recovery**: idempotent retries safe when the same `Idempotency-Key` is reused.
- **Developer vs user messages**: `detail` is user-safe; internal context stays in Sentry, never in the response.

---

## 14. Security Validation

- **OWASP alignment**: Top 10 checklist reviewed each major release; findings tracked as issues.
- **Injection**: parameterized queries only; no dynamic SQL from user input; JSONB values Zod-validated.
- **XSS**: React escapes by default; `dangerouslySetInnerHTML` is banned outside a review-gated allow-list; server-side HTML sanitized with a hardened sanitizer.
- **CSRF**: token-based auth (Bearer JWT) removes classical CSRF; when cookies are used (SSR paths), enforce SameSite=Lax and CSRF tokens on mutations.
- **Rate limiting**: per-IP, per-principal, per-API-key buckets via `check_rate_limit` (see 00c/00f); anomaly counters feed Sentry.
- **Request size limits**: edge middleware caps body size (`413` on exceed).
- **File uploads**: see section 11; scan gate before public access.
- **Sensitive data**: passwords, tokens, secrets never validated by echo; never logged; hashed with argon2id.
- **Output sanitization**: user-generated HTML sanitized on **write** and re-checked on **render** for defense in depth.
- **SSRF**: URL primitive blocks private IP ranges and non-https for outbound fetches.

---

## 15. Performance

- **Schema reuse**: build schemas once at module load; reuse across requests.
- **Validation caching**: for expensive refinements (e.g., breached-password lookup), cache with short TTL keyed by hash.
- **Lazy validation**: prefer `safeParse` in hot paths and short-circuit on first structural failure; deep refinements only run when the shape is valid.
- **Early exits**: middleware order = cheapest first (size -> content-type -> auth -> schema -> business).
- **Batch validation**: bulk endpoints validate the array shape once, then each item with the reused item schema; report per-index errors.
- **Large payloads**: stream (multipart) rather than JSON when > 1MB; validate metadata separately from bytes.
- **Memory**: avoid materializing whole files in memory; use streams and content-length gates.

---

## 16. Reusable Validation Components

Located in `src/validation/shared/` and `src/validation/custom/`. Teams MUST reuse; forbidden to redefine.

| Utility | Responsibility |
|---|---|
| `Email` | RFC + normalization + max 254. |
| `Password` | Length, entropy, breached-password check (async). |
| `Uuid` | v4/v7. |
| `Slug` | Regex, reserved-word list. |
| `Pagination` | Cursor + limit + sort + filter grammar. |
| `File` | MIME/size/dimensions/checksum. |
| `Permission` | Slug exists in permissions catalog. |
| `Role` | Enum matches `app_role`. |
| `Money` | `amount_cents bigint`, `currency` ISO 4217. |
| `IsoDate` | UTC, bounded range. |
| `Url` | Scheme + SSRF guard. |

Reuse strategy: **import-only**, never copy. A CI lint scans for ad-hoc regexes and forbids them where a shared primitive exists.

---

## 17. Validation Standards

- **Naming**: `XxxSchema` for schemas, `Xxx` for inferred type, `xxxRule` for pure business rules, `xxxGuard` for middleware.
- **Schema organization**: one aggregate per file; barrel per context; no cross-context imports except via `shared/`.
- **Rule organization**: pure functions, no I/O; injected repos when a rule needs data.
- **Error messages**: user-safe, concise, no stack info, no PII.
- **Validation order**: structure -> semantics -> authorization -> business -> DB.
- **Code organization**: controllers stay under 30 lines; heavy logic lives in services/rules.
- **Documentation**: every schema file starts with a docblock listing invariants and error codes.
- **Consistency**: strict mode everywhere; no unknown-key silent passes.

---

## 18. Testing Strategy

| Test type | Scope | Tool |
|---|---|---|
| Unit | Primitives, rules, refinements | Vitest |
| Integration | Controller + service + DB (fixtures) | Vitest + supabase test db |
| Negative | Every schema has a matrix of invalid inputs asserting expected `code` | Vitest table tests |
| Boundary | min/max length, min/max number, empty arrays, huge arrays | Vitest |
| Security | Injection, XSS payloads, path traversal, SSRF, oversized bodies | Vitest + Playwright |
| Performance | 10k-item batch validation p95 budget; schema parse benchmarks | Vitest bench |
| Regression | Snapshot of error registry; enum-drift check vs Postgres | CI job |

Coverage target: 100% on primitives and rules; 90% on schemas; every error code exercised by at least one test.

---

## 19. Monitoring

Metrics (PostHog + Sentry):

- `validation.reject{layer, code, route}` counter (100% sampled).
- `validation.latency_ms{layer}` histogram.
- `auth.denied{reason}` counter.
- `ratelimit.hit{bucket}` counter.
- `upload.rejected{reason}` counter.

Alerts:
- Sudden spike (>10x baseline) in a single `code` on a single route -> Sentry alert.
- Rise in `auth.denied.jwt_invalid` -> potential attack.
- Increase in `upload.rejected.magic_mismatch` -> potential abuse.

Dashboards: per-route rejection rate, top 10 error codes, per-tenant rejection anomalies.

---

## 20. Scalability

- **Millions of users**: stateless validation, no per-request DB calls beyond what business rules require; primitives cached in-process.
- **High request volumes**: cheapest checks first (size, headers) before expensive ones (schema, DB).
- **Multi-tenancy**: `tenant_id` (workspace) validated on every request; RLS enforces isolation as last line.
- **Marketplace**: listing schemas versioned; forward-compatible with additive fields.
- **Plugins**: plugin manifests validated at install and at runtime load; version negotiated.
- **Billing**: `Money` primitive + currency allow-list; webhook signatures validated.
- **Workflow Automation**: trigger + action DTOs share the platform schemas; unknown steps rejected.
- **AI modules**: prompt/output guardrail schemas (max tokens, no PII exfil, moderation flags).
- **Enterprise**: per-tenant custom rules loaded via `rules/tenant-overrides/`; never allowed to weaken baseline rules.

---

## 21. Common Validation Mistakes

| Mistake | Avoidance |
|---|---|
| Duplicate validation | Import shared primitives; lint against ad-hoc regex duplicates. |
| Missing validation | Every controller MUST pass through `parseBody/parseQuery/parsePath`. CI check. |
| Business logic in validators | Refinements only cover shape; business logic in `rules/`. |
| Inconsistent schemas | One aggregate per file, barrel exports; PR template requires schema review. |
| Weak password rules | Enforce shared `Password` primitive; breached-password check. |
| Trusting client validation | Server re-validates every field. UI validation is UX only. |
| Poor error messages | Every error has a `code` from the registry + user-safe `message`. |
| Validation after DB write | Validate before persistence; DB is the last defense, not the first. |
| Silent unknown-key acceptance | `.strict()` everywhere at API boundary. |
| Coercion at API boundary | Explicit types; coercion only in UI form layer. |

---

## 22. Enterprise Best Practices

- **Governance**: a "Validation Council" reviews additions to the shared primitives and the error-code registry; changes require RFC.
- **Documentation**: every schema documented with invariants, error codes, and examples auto-included in OpenAPI.
- **Security**: annual pen-test with focus on boundary validation; automated SAST scanning schemas for weak refinements.
- **Maintainability**: strict lint rules (no inline regexes, no untyped `any` in schemas, no direct `parse` in controllers | must go through helper).
- **Performance**: continuous benchmark of hot schemas; regression fails CI on >20% slowdown.
- **Scalability**: schemas versioned with the API; deprecations honored for 12 months minimum.
- **DX**: single import path (`@/validation`); inferred types feed the whole app; storybook uses the same schemas for form generation.

---

## 23. Implementation Roadmap

| Phase | Objectives | Deliverables | Dependencies | Priority | Complexity |
|---|---|---|---|---|---|
| 1. Foundations | Shared primitives, error registry, problem+json mapper | `src/validation/shared/`, `errors/`, `helpers/parseBody` | 00e, 00f | P0 | Low |
| 2. Middleware | Edge middleware (size, content-type, auth presence, rate, idempotency) | `middleware/` complete | Phase 1 | P0 | Medium |
| 3. Controller adoption | Migrate all existing routes to `parseBody/parseQuery/parsePath` | Zod schemas per route | Phase 1-2 | P0 | Medium |
| 4. Service rules | Extract business rules into `rules/`; introduce `Result<T, DomainError>` | Workflow + quotas + ownership modules | 00e | P1 | Medium |
| 5. DB alignment | Enum drift CI check; triggers for time-dependent rules; RLS coverage audit | CI job green; audit doc | 00c, 00d | P1 | Medium |
| 6. File pipeline | Upload edge function with sniff/scan gate | `upload` function + storage policies | Phase 2 | P1 | Medium |
| 7. Response contracts | Response Zod schemas + non-prod drift check + OpenAPI generation | `responses/`, generated `openapi.yaml` | 00f | P2 | Medium |
| 8. Telemetry & alerts | PostHog counters + Sentry alerts + dashboards | Dashboards, alert rules | Phases 1-3 | P2 | Low |
| 9. Testing hardening | Negative/boundary/security matrices; benchmarks | 100% primitive coverage, benches in CI | All | P2 | Medium |
| 10. Future modules | Billing/Marketplace/Plugins/AI schemas plugged in | Per-module schema packs | Phases 1-8 | P3 | Variable |

Validation checklist per phase: schemas reused, error codes registered, tests added, docs updated, telemetry wired.

---

## 24. Future Readiness

The architecture is designed so future modules integrate without redesign:

- **Billing** | `Money`, `Currency`, `Invoice`, `Subscription` schemas extend shared primitives; webhook signatures validated via shared HMAC helper.
- **Marketplace** | Listing/Bid/Order schemas per bounded context; policy hooks for revenue-share and payout rules.
- **Plugin System** | Manifest schema + capability/scope schemas gate what a plugin can request; runtime guard validates every plugin-invoked action.
- **Workflow Automation** | Trigger/Condition/Action DTOs reuse platform schemas; new step types register into a discriminated union.
- **AI Modules** | Prompt/output guardrail schemas (length, moderation flags, no-PII refinements); token budget quotas as rules.
- **Public APIs** | API key + scope + rate limit already modeled (see 00f/09); developer-facing OpenAPI regenerated from the same schemas.
- **Enterprise Features** | Per-tenant rule overrides loadable via `rules/tenant-overrides/`; SSO/SAML claim validation reuses primitives.
- **Multi-region deployment** | Validation is stateless; regional edge deployments share the same schema bundle; no regional divergence permitted.
