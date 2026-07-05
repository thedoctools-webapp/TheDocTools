# REST API Architecture Blueprint

Owner: Principal Architecture
Audience: Senior engineers, API platform team, security, SRE, DX
Horizon: 2026 → 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 (frontend) | Supabase (Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | Zod (validation) | Vercel + Supabase (deploy) | Sentry + PostHog (observability)

Companion documents:
- [README](./README.md) — module index and cross-cutting invariants
- [00 Project initialization](./00-project-initialization.md)
- [00b Environment & configuration](./00b-environment-config-management.md)
- [00c Database layer](./00c-database-layer.md)
- [00d Database model architecture](./00d-database-model-architecture.md)
- [00e Service layer](./00e-service-layer.md)
- [09 Public REST API & API Keys](./09-public-api.md)

This document defines **how HTTP traffic enters, is validated, authorized, executed, and returned**. It sits on top of the service layer (`00e`) and is transport-only: no business rules live here. Every decision is made so that adding a mobile app, a public developer API, a marketplace, or a workflow engine is a **configuration change**, not a redesign.

---

## 1. REST API Overview

### 1.1 Purpose
The REST API is the **single authoritative interface** to the platform for every non-database client: the React web app, future mobile apps, third-party integrators, webhooks, CLIs, and internal admin tools. Server-to-server AI, billing, and workflow consumers use the same surface, differentiated only by the credential they present.

### 1.2 Architectural goals
1. **Consistency** — same envelope, same error shape, same pagination on every endpoint.
2. **Backwards compatibility by default** — clients pinned to a version keep working for at least 12 months after deprecation.
3. **Security-first** — auth, authorization, and audit are non-optional and applied uniformly by middleware.
4. **Discoverability** — every endpoint is described by an OpenAPI 3.1 document generated from code.
5. **Observability** — every request emits a trace, a structured log line, and metrics with a correlation ID.
6. **Portability** — the transport layer (Edge Functions today, containers tomorrow) is swappable without touching services.

### 1.3 Responsibilities
- Parse and validate transport-level input (headers, path, query, body).
- Authenticate and identify the caller.
- Route to a single application-service use case.
- Serialize the result into a consistent envelope.
- Emit observability signals and audit-log side effects.

### 1.4 Non-responsibilities
- Business rules (owned by `00e` service layer).
- SQL / data access (owned by repositories).
- UI concerns (owned by React app).
- Persistent state (the API is stateless).

### 1.5 Supported clients
| Client | Auth mode | Notes |
|---|---|---|
| Web app (first-party) | Supabase JWT (cookie or bearer) | Uses PostgREST direct for reads, Edge Functions for writes with side effects. |
| Mobile app (future) | Supabase JWT (bearer, refresh) | Same surface as web. |
| Public developer API | API key + workspace scope | Rate-limited per key, quota-tracked. |
| Webhooks (inbound) | HMAC-signed body | Idempotent, replay-protected. |
| Server-to-server (billing, AI, workflow) | Service JWT or API key with elevated scope | Circuit-broken, timeout-bounded. |
| Admin/operator | Supabase JWT + `admin` role + MFA | Every action audit-logged. |

### 1.6 API lifecycle
`Design (RFC + OpenAPI diff) → Review (codeowners + security) → Implement (feature-flagged) → Beta (opt-in header) → GA (stable in current major) → Deprecated (Sunset header, changelog) → Removed (only in next major version)`.

### 1.7 Why REST
- Universally supported by every HTTP client, gateway, CDN, and observability tool.
- Cache-friendly at the CDN layer via `ETag`, `Cache-Control`, and `Vary`.
- Aligns naturally with resource-oriented Postgres tables and Supabase's PostgREST surface.
- Easy to layer GraphQL, tRPC, or gRPC gateways on top later without changing the underlying services (see §28).

---

## 2. API Architecture

### 2.1 Layers

```text
┌────────────┐   ┌───────────┐   ┌──────────┐   ┌──────────────┐   ┌─────────────┐   ┌────────────┐   ┌──────────┐
│  Clients   │──▶│  CDN /    │──▶│  API     │──▶│ Router +     │──▶│ Middleware  │──▶│ Controller │──▶│ Service  │
│ (web/mob/  │   │  Edge     │   │  Gateway │   │ Versioning   │   │ (auth, rl,  │   │ (thin)     │   │ Layer    │
│  3P/hooks) │   │  (Vercel) │   │ (Deno FN)│   │              │   │  cors, log) │   │            │   │ (00e)    │
└────────────┘   └───────────┘   └──────────┘   └──────────────┘   └─────────────┘   └────────────┘   └────┬─────┘
                                                                                                            │
                                                              ┌─────────────────────────────────────────────┼─────────┐
                                                              ▼                                             ▼         ▼
                                                       ┌────────────┐                              ┌────────────┐  ┌──────────┐
                                                       │ Repository │──▶ Postgres (RLS)            │ Infra svcs │  │ Outbox / │
                                                       │            │──▶ Storage                   │ (email,    │  │ Events   │
                                                       └────────────┘                              │  webhooks) │  └──────────┘
                                                                                                   └────────────┘
```

### 2.2 Layer responsibilities
- **CDN / edge** — TLS termination, WAF, geo-routing, static asset caching. No app logic.
- **API gateway** — the outer Edge Function (`api-gateway`) that owns version resolution, global rate limits, and dispatch to route handlers. In future can be replaced by a dedicated gateway (Kong, Cloudflare Workers, API Management) without changing handlers.
- **Router + versioning** — resolves `path + method + version` → handler; rejects unknown versions with `410 Gone`.
- **Middleware pipeline** — deterministic, ordered (see §13).
- **Controller** — parses request, validates with Zod, calls exactly one application-service use case, serializes response. Under 40 lines each.
- **Service layer** — `00e`. Owns business logic.
- **Repository layer** — Postgres + Storage adapters. Only place that speaks SQL.
- **Database & storage** — RLS-protected Postgres, quota-enforced Storage.
- **Authentication** — Supabase Auth (GoTrue) issues and validates JWTs; middleware trusts only JWKS-verified tokens.
- **External services** — reached via infrastructure services behind interfaces (email, payments, AI, search, webhooks).

### 2.3 Request lifecycle
1. Client sends HTTPS request with `Authorization`, `X-Request-Id` (optional), `Accept-Version` (optional), body.
2. CDN validates TLS, applies WAF, forwards to `api-gateway`.
3. Gateway assigns `request_id` (echo client's or mint UUIDv7), starts OpenTelemetry span.
4. Version middleware resolves version (URI first, header fallback); rejects unsupported.
5. Auth middleware verifies JWT via JWKS or API key via HMAC; attaches `AuthContext`.
6. Rate-limit middleware checks per-IP + per-user + per-key buckets.
7. Router dispatches to controller.
8. Controller: Zod-validate → call `useCase.execute(command)` → map `Result` to HTTP.
9. Response middleware sets `ETag`, `Cache-Control`, `X-Request-Id`, security headers.
10. Observability middleware records metrics, log line, closes span; on error, reports to Sentry with correlation ID.
11. Response returned; if the use case emitted events, the outbox dispatcher publishes them out-of-band.

---

## 3. API Folder Structure

```text
supabase/functions/
  api-gateway/                       # single entrypoint that mounts the router
    index.ts
  _shared/
    router.ts                        # method+path+version → handler
    middleware/                      # ordered pipeline
      auth.ts
      rate-limit.ts
      cors.ts
      compression.ts
      security-headers.ts
      correlation-id.ts
      logging.ts
      error-handler.ts
      version.ts
    responses/                       # envelope builders
      ok.ts
      created.ts
      no-content.ts
      error.ts
    errors/                          # HTTP-layer error classes
      ApiError.ts
      toHttpError.ts                 # maps DomainError → HTTP
    utils/
      etag.ts
      idempotency.ts
      pagination.ts
      cursor.ts

src/api/                             # transport code (colocated for typing + shared clients)
  v1/
    controllers/                     # one file per resource, one function per action
      auth.controller.ts
      users.controller.ts
      roles.controller.ts
      workspaces.controller.ts
      blog-posts.controller.ts
      categories.controller.ts
      tags.controller.ts
      media.controller.ts
      notifications.controller.ts
      settings.controller.ts
      analytics.controller.ts
      activity-logs.controller.ts
      audit-logs.controller.ts
      admin.controller.ts
      api-keys.controller.ts
    routes/                          # route table (path + method + handler + middlewares)
      auth.routes.ts
      cms.routes.ts
      ...
    validators/                      # Zod schemas per DTO (request + query + params)
      blog-posts.validators.ts
      ...
    dtos/
      requests/                      # inbound shapes (Command DTOs)
      responses/                     # outbound shapes (Response DTOs)
      internal/                      # shared shapes between controllers only
    serializers/                     # response DTO builders (strip PII, rename fields)
    transformers/                    # query params → filter/sort/paginate objects
    docs/
      openapi.ts                     # OpenAPI 3.1 spec assembled from Zod schemas
      examples/                      # canonical request/response examples
  v2/                                # future; empty scaffold until needed
```

### 3.1 Folder purposes
- **`controllers/`** — thin HTTP adapters; parse, call one use case, serialize.
- **`routes/`** — declarative route tables; each entry `{method, path, middlewares, handler, openapi}`.
- **`middlewares/`** — reusable pipeline steps; no business logic.
- **`services/`** — **not here.** Services live in `src/services/` per `00e`.
- **`repositories/`** — **not here.** Repositories live in `src/services/*/infrastructure/`.
- **`validators/`** — Zod schemas; single source of truth for request shape and OpenAPI.
- **`dtos/requests|responses|internal/`** — plain TS types matching Zod schemas.
- **`serializers/`** — build response DTOs from domain objects; strip sensitive fields.
- **`transformers/`** — normalize query strings into `{filter, sort, page}` objects.
- **`responses/`** — envelope builders (`ok`, `created`, `paginated`, `error`).
- **`requests/`** — parsed request wrappers with `AuthContext`, `TraceContext`.
- **`errors/`** — HTTP-layer error classes and `DomainError → HTTP` mapper.
- **`utils/`** — pure helpers (etag hashing, cursor encode/decode, pagination math).
- **`docs/`** — OpenAPI assembly, examples, developer-portal input.

---

## 4. API Versioning Strategy

### 4.1 Approach: URI major + header minor
- **Major version in URI**: `/api/v1/...`, `/api/v2/...`. Breaking changes only.
- **Minor/experimental features via header**: `Accept-Version: 2026-03-01` opts into a dated variant of a major (à la Stripe). Default is the current stable within that major.
- **No version in header for major** — URI wins to keep CDN caches deterministic.

### 4.2 What counts as breaking
Breaking (requires new major): removing/renaming a field, changing a field's type, changing default behavior, tightening validation, changing error codes, changing pagination shape.
Non-breaking (safe within a major): adding optional request fields, adding response fields, adding endpoints, adding enum values with a documented `unknown` fallback, relaxing validation.

### 4.3 Backwards compatibility
Every major version is supported for **≥ 12 months** after the next major goes GA. During overlap, both are served from the same codebase (separate `v1/` and `v2/` folders sharing services).

### 4.4 Deprecation
- Response header `Deprecation: true` and `Sunset: <RFC 7231 date>` on every response from a deprecated endpoint or version.
- `Link: <https://docs/.../migration>; rel="deprecation"`.
- Changelog entry, email to API-key owners, in-app banner for first-party consumers.

### 4.5 Sunset
On the sunset date, the endpoint/version returns `410 Gone` with a body pointing to the migration guide. The route stays in place (returning 410) for another 6 months to give error-based clients a clean signal.

### 4.6 Migration strategy
- Publish a diff-based migration guide per deprecation.
- Provide a **compatibility shim** in the client SDKs where feasible (e.g., transparent field rename).
- Beta features live in a dated header before promoting to the next major.

### 4.7 Naming
- URI: lowercase, plural, hyphenated (`/api/v1/blog-posts`).
- Version: integer major (`v1`), ISO date for dated variants (`2026-03-01`).

---

## 5. Resource Design

### 5.1 Core rules
- Resources are **nouns**, always **plural**: `/users`, `/blog-posts`, `/workspaces`.
- Identifiers are **UUIDs** in the path: `/blog-posts/{postId}`.
- Actions are HTTP methods, not path segments — except for **domain verbs that don't map to CRUD** (see §5.4).
- Kebab-case in paths, snake_case in JSON, PascalCase in TS types.
- Nesting depth **≤ 2**. Deeper resources become top-level with filter query params.

### 5.2 Relationships
- **Ownership** shown by nesting one level: `/workspaces/{wsId}/members`.
- **Cross-cutting relations** shown by top-level resources with filters: `/audit-logs?actor_id=...&entity=blog_post`.
- **Many-to-many** modeled as sub-resource on either side: `POST /blog-posts/{id}/tags`, `DELETE /blog-posts/{id}/tags/{tagId}`.

### 5.3 Sub-resources
Use only when the child cannot meaningfully exist without the parent (revisions of a post, members of a workspace). Otherwise, make it top-level.

### 5.4 Custom actions
When the action is a **state transition** that doesn't fit REST verbs, expose it as `POST /resource/{id}:action` (colon style, RFC-6570-friendly):
- `POST /blog-posts/{id}:publish`
- `POST /blog-posts/{id}:unpublish`
- `POST /users/{id}:impersonate`
- `POST /api-keys/{id}:rotate`
- `POST /invites/{token}:accept`

Reserve `PATCH` for partial field updates; reserve `POST /:action` for verbs that carry business meaning beyond field mutation.

### 5.5 Good vs bad
| Good | Bad | Why |
|---|---|---|
| `GET /blog-posts?status=published&tag=react` | `GET /getPublishedBlogPostsByTag/react` | RPC-style, unversionable |
| `POST /workspaces/{id}/members` | `POST /workspaces/{id}/addMember` | Verb in path |
| `POST /blog-posts/{id}:publish` | `POST /publishBlogPost` | Loses resource identity |
| `DELETE /media/{id}` | `POST /deleteMedia?id=...` | Method mismatch |
| `GET /users?email=x@y` (search) | `GET /users/by-email/x@y` | Encoding, indexing, safety |

---

## 6. Endpoint Standards

### 6.1 Method contract
| Method | Semantics | Idempotent | Cacheable | Body |
|---|---|---|---|---|
| `GET` | Read | Yes | Yes | No |
| `POST` | Create or non-idempotent action | No (unless `Idempotency-Key`) | No | Yes |
| `PUT` | Full replace | Yes | No | Yes |
| `PATCH` | Partial update (JSON Merge Patch, RFC 7396) | Should be | No | Yes |
| `DELETE` | Remove (soft by default) | Yes | No | Optional |
| `HEAD` | Read metadata only | Yes | Yes | No |
| `OPTIONS` | Discover methods + CORS | Yes | Short cache | No |

### 6.2 Bulk vs batch
- **Bulk** = same operation on many items of one resource: `POST /blog-posts:bulk-publish { ids: [...] }`. Executed in one transaction; returns per-item status.
- **Batch** = different operations across resources in one request: `POST /batch { requests: [{method, path, body}, ...] }`. Executed in order, each in its own transaction; returns array of `{status, body}`. Rate-limited by member count.

### 6.3 Search
- Simple: `GET /blog-posts?q=deno&status=published`.
- Advanced (only when query complexity exceeds URL sanity): `POST /blog-posts:search { filter, sort, page }`. Explicitly documented as non-cacheable.

### 6.4 Export / import
- **Export**: `POST /blog-posts:export { format, filter }` → `202 Accepted` with `Location: /jobs/{jobId}`. Client polls `GET /jobs/{jobId}`; result delivered as a signed Storage URL.
- **Import**: `POST /blog-posts:import` (multipart) → returns job ID; validates + dry-runs before commit.
- Never inline large exports in a synchronous response.

### 6.5 Long-running operations
Any operation expected to exceed 3s returns `202 Accepted` + `Location: /jobs/{id}`. Job resource is polled or subscribed to via server-sent events / websockets in a future increment.

---

## 7. Request Standards

### 7.1 Required headers
| Header | Purpose |
|---|---|
| `Authorization: Bearer <jwt>` or `Authorization: ApiKey <key>` | Identity |
| `Content-Type: application/json; charset=utf-8` | Body encoding (or `multipart/form-data` for uploads) |
| `Accept: application/json` | Response type |
| `X-Request-Id` | Correlation (echoed if provided, else generated) |
| `Idempotency-Key` | Required on `POST` mutating billing/webhooks/external state; optional elsewhere |
| `Accept-Version` | Optional dated variant within a major |
| `Accept-Language` | Localization (BCP-47) |
| `If-Match` / `If-None-Match` | Optimistic concurrency + conditional GET |

### 7.2 Path parameters
UUIDs only. Never expose sequential IDs or database primary keys of a different shape. Validate as UUIDv4/v7 in middleware.

### 7.3 Query parameters
Reserved names (consistent across every list endpoint):
- `page[size]` (default 25, max 100)
- `page[cursor]` (opaque base64)
- `sort` (comma list, `-` prefix for desc): `sort=-created_at,title`
- `filter[field]` or shorthand `field=value`: `status=published`, `filter[created_at][gte]=2026-01-01`
- `q` (full-text search)
- `fields` (sparse fieldsets): `fields=id,title,author`
- `include` (relationship inclusion): `include=author,tags`
- `locale` (overrides `Accept-Language` for this call)

### 7.4 Body
Always JSON (except uploads). `snake_case` field names. Unknown fields rejected in strict mode; controlled by `?strict=false` for forward-compat clients.

### 7.5 Localization
- Client sends `Accept-Language`.
- Server negotiates against supported locales; falls back to `en-US`.
- Error messages contain a stable `code` (locale-independent) plus a localized `message`.

### 7.6 Correlation
Every response echoes `X-Request-Id`. Logs, Sentry breadcrumbs, and traces carry the same value. Clients are encouraged to send their own for cross-service tracing.

---

## 8. Response Standards

### 8.1 Envelope

**Success (single resource)**
```json
{
  "data": { "id": "...", "type": "blog_post", "attributes": { ... } },
  "meta": { "request_id": "01H...", "server_time": "2026-07-05T12:00:00Z" }
}
```

**Success (list)**
```json
{
  "data": [ { "id": "...", "type": "blog_post", "attributes": { ... } } ],
  "meta": {
    "request_id": "01H...",
    "server_time": "2026-07-05T12:00:00Z",
    "page": { "size": 25, "count": 25, "has_more": true, "next_cursor": "eyJ..." }
  },
  "links": {
    "self": "/api/v1/blog-posts?page[cursor]=...",
    "next": "/api/v1/blog-posts?page[cursor]=eyJ..."
  }
}
```

**Error**
```json
{
  "error": {
    "code": "validation_failed",
    "message": "One or more fields are invalid.",
    "status": 422,
    "request_id": "01H...",
    "details": [
      { "field": "title", "code": "too_short", "message": "must be at least 10 characters" }
    ],
    "doc_url": "https://docs.example.com/errors/validation_failed"
  }
}
```

### 8.2 Rules
- **Every response** carries `meta.request_id` and `meta.server_time`.
- **Every error** carries `error.code` (stable string), `error.status` (HTTP), `error.request_id`, and optionally `error.details[]` and `error.doc_url`.
- **Warnings** (non-fatal): `meta.warnings: [{code, message}]`.
- **Links** follow HAL-lite: `self`, `next`, `prev`, plus domain-specific rels.
- **Resource identifiers** always as string UUIDs.
- **Timestamps** always ISO-8601 UTC with `Z` suffix.
- **Money** always `{amount_cents: int, currency: "USD"}`.
- **Booleans** always literal `true`/`false`, never `0`/`1` or `"true"`.
- **Never** return `null` where an empty array/object is meaningful; be explicit.
- **Consistency**: the same resource returns the same shape from every endpoint.

---

## 9. DTO Strategy

Four DTO categories, each with a single responsibility. Aligned with `00e §9`.

| DTO | Direction | Owner | Purpose |
|---|---|---|---|
| **Request DTO (Command)** | Client → API | `validators/` + `dtos/requests/` | Shape + Zod validation of inbound writes. |
| **Query DTO** | Client → API | `dtos/requests/` | Parsed and validated query params. |
| **Response DTO** | API → Client | `dtos/responses/` | Client-facing shape; PII-stripped; stable across versions. |
| **Internal DTO** | Controller ↔ Service | `dtos/internal/` | Shapes shared only within the API layer (e.g., a paginated wrapper). |

### 9.1 Rules
- **Request DTOs** are Zod-inferred TypeScript types. Zod is the single source of truth.
- **Response DTOs** never leak persistence field names. Renames happen in the serializer.
- **No domain object** is serialized directly. Serializers convert.
- **Version-owned**: DTOs live under `v1/`, `v2/`. Never share request/response DTOs across majors.
- **Mapping direction**: Request DTO → Command → Domain (service layer) → Result → Response DTO. See `00e §9`.
- **Serialization** uses a single `serialize(dto)` helper that also strips undefined and enforces ordering for stable ETags.

---

## 10. Validation

### 10.1 Layers
1. **Transport** (middleware): `Content-Type`, `Content-Length`, allowed methods, header presence.
2. **Schema** (Zod): body, params, query — strict, additional properties rejected by default.
3. **Business** (service layer): invariants, cross-field rules, DB-dependent uniqueness. See `00e §6`.
4. **Response** (dev-only): Zod validates outbound DTOs in non-production to catch drift.

### 10.2 Rules
- **Fail fast**: schema validation runs before auth-heavy work when the schema does not depend on the caller's identity (cheap DoS defense).
- **All-at-once error reporting**: return every field error in one 422 response, not one-at-a-time.
- **Codes over messages**: every field error has a machine `code` (`too_short`, `invalid_email`, `must_be_unique`) plus a localized `message`.
- **Enum values documented**; unknown values rejected unless the endpoint documents `unknown` fallback.

### 10.3 Validation error format
See §8 error envelope. `error.code = "validation_failed"`, `error.status = 422`, `error.details[]` with `{field, code, message}`.

---

## 11. Authentication

### 11.1 Primary mechanism — Supabase JWT
- Access tokens are short-lived (1h), refresh tokens long-lived (30d rotating).
- Signed by GoTrue with RS256; API verifies via JWKS with in-memory cache and 5-minute refresh.
- Claims consumed: `sub` (user id), `email`, `role`, `aud`, `exp`, plus custom `app_metadata.roles` and `app_metadata.tenant_id`.

### 11.2 Token flow
- **Web (first-party)**: token in `Authorization` header or as httpOnly cookie for SSR routes; refresh via `POST /auth/refresh`.
- **Mobile (future)**: bearer only, refresh via same endpoint; refresh tokens stored in secure enclave / keychain.
- **Server-to-server (public API)**: static API keys with hashed storage + prefix (`sk_live_...`); presented as `Authorization: ApiKey <key>`.
- **Webhook signing (inbound)**: HMAC-SHA256 over `timestamp + body`; `X-Signature`, `X-Timestamp`; 5-minute clock skew allowed.

### 11.3 Session management
- Stateless on the API side — no server session store.
- Logout on the client clears tokens; a `POST /auth/logout` also revokes the refresh token via GoTrue admin API.
- Concurrent sessions allowed; `GET /me/sessions` + `DELETE /me/sessions/{id}` for user-facing revocation.

### 11.4 API keys (see module 09)
- Generated by the API, shown once, hashed with Argon2id in storage.
- Prefixed with environment (`sk_live_`, `sk_test_`); prefix indexed for detection in leaks.
- Scoped to a workspace and a list of permission slugs.
- Rotatable via `POST /api-keys/{id}:rotate` (dual-active grace window).
- Rate-limited independently from user JWTs.

---

## 12. Authorization

Three layers, enforced in this order, aligned with `00e §10`:

1. **Route-level** — `RequirePermission('cms.publish')` in the route table. Fails fast; feeds OpenAPI security metadata.
2. **Service-level** — resource-scoped `permissionChecker.assert(actor, action, resource)` inside every use case.
3. **Database-level** — RLS policies (see modules 02, 16). Last line of defense.

### 12.1 Rules
- **No authorization decisions in controllers** beyond the coarse route guard. Ownership and tenant scoping live in the service layer.
- **RBAC**: roles on `user_roles`; permission slugs on `role_permissions`; checked via `has_permission` SECURITY DEFINER.
- **Ownership**: `owner_id = auth.uid()` mirrored in RLS and asserted in service.
- **Role hierarchy**: `super_admin > admin > moderator > user`; delegated grant enforced by `RolePolicy` (see `00e §4`).
- **Administrative access**: requires `admin` or `super_admin` role, MFA enrollment, and audit log for every write.
- **Least privilege**: new endpoints ship gated behind `super_admin` only; opened to lower roles by explicit grant in a follow-up migration.

---

## 13. Middleware Strategy

### 13.1 Pipeline (in strict order)
1. **`request-id`** — mint or echo `X-Request-Id` (UUIDv7).
2. **`tracing`** — start OpenTelemetry span; attach to context.
3. **`security-headers`** — HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, CSP-ish for API.
4. **`cors`** — allow-listed origins per environment; preflight cache 24h.
5. **`compression`** — Brotli then gzip; skip for < 1 KB responses.
6. **`version`** — resolve version; reject unknown with 410.
7. **`rate-limit-ip`** — coarse per-IP token bucket (WAF-adjacent).
8. **`auth`** — parse and verify JWT or API key; attach `AuthContext`; unauthenticated allowed only on documented public routes.
9. **`rate-limit-identity`** — per-user / per-key bucket; separate write vs read pools.
10. **`idempotency`** — check `Idempotency-Key`; short-circuit with stored response on replay.
11. **`localization`** — negotiate locale.
12. **`router`** — dispatch to controller.
13. **`error-handler`** (wrap all above) — map `DomainError` and `ApiError` to envelope; report unknown to Sentry.
14. **`logging`** — structured log line: `{request_id, user_id, route, method, status, duration_ms, bytes_out}`; no PII in logs.
15. **`observability-emit`** — metrics counters and histograms; PostHog event for user-visible actions.

### 13.2 Rules
- Middlewares are **pure** (given the same input, same effect); no cross-request state.
- Middlewares are **composable**: any route can opt out of a middleware by name (e.g., public health check skips auth).
- No middleware calls the service layer.
- Rate limiters use **atomic Postgres upserts** or Redis (when available) — never in-memory maps (Edge Functions are ephemeral).

---

## 14. Error Handling

### 14.1 HTTP status codes (allow-list)
| Code | When |
|---|---|
| 200 | Success (`GET`, `PATCH`, `PUT`) |
| 201 | Resource created (`POST`) with `Location` header |
| 202 | Long-running accepted |
| 204 | Success, no body (`DELETE`) |
| 301/302 | Deprecated endpoint permanent/temporary redirect (rare) |
| 304 | Conditional GET matched `If-None-Match` |
| 400 | Malformed request (bad JSON, wrong content-type) |
| 401 | Missing or invalid credentials |
| 403 | Authenticated but not authorized |
| 404 | Resource not found (or not visible to caller — do not distinguish) |
| 409 | Conflict (uniqueness, version mismatch) |
| 410 | Gone (sunset endpoint or version) |
| 412 | Precondition failed (`If-Match` mismatch) |
| 413 | Payload too large |
| 415 | Unsupported media type |
| 422 | Validation failed (semantic) |
| 429 | Rate limit exceeded; include `Retry-After` |
| 500 | Unexpected error (bug); always logged, correlation ID returned |
| 502 | Downstream failure (payments, AI, email) |
| 503 | Maintenance / overload; include `Retry-After` |
| 504 | Downstream timeout |

### 14.2 DomainError → HTTP mapping
Deterministic table in `_shared/errors/toHttpError.ts`:
`ValidationError → 422`, `AuthorizationError → 403`, `NotFoundError → 404`, `ConflictError → 409`, `ConcurrencyError → 409`, `RateLimitError → 429`, `ExternalServiceError → 502`, `InfrastructureError → 500`.

### 14.3 Rules
- 401 vs 403: 401 means "we do not know who you are"; 403 means "we know, and no".
- 404 vs 403 on RLS-hidden rows: return 404 to avoid oracle attacks; log at 403-equivalent severity internally.
- **Never** return stack traces to clients. Sentry gets the stack; client gets a request_id.
- Response body always follows the error envelope from §8.
- `Retry-After` is required on 429 and 503.

---

## 15. Pagination Strategy

### 15.1 Cursor pagination is the default
Every list endpoint uses **keyset (cursor) pagination**:
- `page[size]` (default 25, max 100)
- `page[cursor]` (opaque base64 of `{sort_field_value, id, direction, sort}`)
- Response meta: `page.has_more`, `page.next_cursor`, `page.prev_cursor` (nullable), and HATEOAS `links.next` / `links.prev`.

Rationale: constant-time on any page, stable under inserts, safe on partitioned tables (see `00c §12`).

### 15.2 Offset pagination
Allowed only on **admin/report screens over small bounded sets** (< 10k rows). When used, `page[offset]` + `page[limit]`; `meta.page.total` returned only if computable in under 50 ms.

### 15.3 Rules
- `size > 100` rejected with 422.
- Cursors are opaque; clients never construct them.
- Cursor is signed (HMAC) to prevent tampering into arbitrary offsets.
- Sort order must be provided or defaulted; cursors are only valid for the sort they were minted with.
- All list endpoints, without exception, are paginated. Unpaginated collections are a bug.

---

## 16. Filtering & Searching

### 16.1 Filter grammar
- Simple equality: `?status=published&author_id=...`
- Comparison: `?filter[created_at][gte]=2026-01-01&filter[created_at][lt]=2026-02-01`
- Set membership: `?filter[status][in]=published,scheduled`
- Boolean: `?filter[is_featured]=true`
- Text: `?filter[title][contains]=deno` (Postgres `ILIKE` with prefix index)

Operators allowed per field are declared in the route metadata; unknown operators return 422.

### 16.2 Sorting
`?sort=-published_at,title` — comma list, `-` prefix for descending. Only whitelisted sort fields per endpoint; unknown fields return 422.

### 16.3 Full-text search
`?q=...` uses Postgres `tsvector` columns (or a search-service adapter later). Combined with filters (`?q=...&status=published`). Results ranked; `meta.search.query` echoed for clarity.

### 16.4 Field selection (sparse)
`?fields=id,title,author.name` — dot-notation for included relations. Reduces payload and DB work.

### 16.5 Relationship inclusion
`?include=author,tags` — whitelisted per endpoint. Included resources appear under `included: [...]` (JSON:API-lite) to avoid duplication.

### 16.6 Advanced queries
Complex predicates that exceed URL length or clarity use `POST /resource:search` with a JSON DSL (subset of `filter` above). Explicitly non-cacheable and rate-limited harder than `GET`.

---

## 17. File Upload APIs

### 17.1 Small files (< 10 MB)
`POST /media` with `multipart/form-data`. Server validates MIME, size, and virus-scan hook, uploads to Supabase Storage, returns `{id, url, checksum}`.

### 17.2 Large files (≥ 10 MB) — direct-to-storage with signed URLs
1. `POST /media:signed-upload { filename, mime, size }` → returns `{upload_url, upload_fields, media_id}`.
2. Client PUTs directly to Storage using the signed URL.
3. Client calls `POST /media/{id}:complete` → server verifies checksum, marks record `ready`, triggers AV scan.

This avoids double-hop through Edge Functions and respects the 6 MB Edge body cap.

### 17.3 Chunked / resumable (future)
Adopt TUS (`tus.io`) via a `POST /media:resumable-upload` initiator; server issues per-chunk signed URLs; client uploads in parallel with resume support.

### 17.4 Validation & security
- MIME allow-list per endpoint.
- Size limits per plan (`00c §7`, billing entitlements).
- Filename sanitized; original stored as metadata, storage key is UUID.
- Virus scan hook (`clamav` service or Cloud provider AV) called async; media stays `pending` until clean.
- Signed URLs are short-lived (5 min for uploads, 1 hr for downloads); revocable.
- EXIF strip on images by default; opt-in to preserve.

### 17.5 Progress tracking
Client tracks progress against direct-to-storage upload (XHR / fetch upload events). Server exposes `GET /media/{id}` for status polling. Future: SSE stream on `/media/{id}/events`.

---

## 18. Performance

### 18.1 Caching
- `Cache-Control: private, max-age=60, stale-while-revalidate=300` on user-scoped reads.
- `Cache-Control: public, max-age=300, s-maxage=3600` on tenant-neutral catalogs (docs, categories).
- `Vary: Authorization, Accept-Version, Accept-Language` on cacheable responses.
- Never cache mutations or admin endpoints.

### 18.2 Compression
Brotli preferred, gzip fallback. Applied by middleware for responses > 1 KB. `Accept-Encoding` respected.

### 18.3 ETags & conditional requests
- Strong ETag = SHA-256 of serialized DTO, base64 (truncated).
- `If-None-Match` on `GET` → 304 with empty body.
- `If-Match` on `PATCH`/`PUT`/`DELETE` for optimistic concurrency; mismatch → 412.

### 18.4 Connection reuse
HTTP/2 at the CDN and gateway; HTTP/3 where supported. Keep-alive on all upstream calls.

### 18.5 Query optimization
Repositories expose projections (§9); N+1 forbidden. Explain plans checked in CI for the top-20 hot endpoints (`00c §8`).

### 18.6 Batch requests
`POST /batch` (see §6.2) reduces round-trips for bootstrap flows and mobile.

### 18.7 Rate limiting
Token bucket per identity + per IP + per endpoint category (read/write/admin). Headers on every response:
`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.

---

## 19. Security

### 19.1 OWASP API Security Top 10 mapping
| Risk | Mitigation |
|---|---|
| API1 Broken Object Level Auth | Service-layer ownership check + RLS |
| API2 Broken Authentication | Supabase Auth, JWKS verification, MFA for admin, HIBP on signup |
| API3 Broken Object Property Level Auth | Response serializers strip; sparse fieldsets whitelisted |
| API4 Unrestricted Resource Consumption | Rate limits, size limits, pagination caps, query timeout, quotas |
| API5 Broken Function Level Auth | Route guards + service assertions + RLS |
| API6 Unrestricted Access to Sensitive Business Flows | Anti-automation on invites, password reset, purchase; captchas on suspicious IPs |
| API7 SSRF | Outbound URL allow-list for webhooks; DNS rebinding protection |
| API8 Security Misconfiguration | Config validated at boot (`00b`); security headers middleware; secrets in Vault |
| API9 Improper Inventory Management | OpenAPI as inventory; deprecation headers; version dashboard |
| API10 Unsafe Consumption of APIs | Zod on outbound responses too; strict timeouts; circuit breakers |

### 19.2 Rules
- **HTTPS only**; HSTS with 1-year max-age + preload.
- **Input validation** at every boundary.
- **Output sanitization** on any user-generated markdown/HTML (server-side, not client-side).
- **Rate limits** per user, per key, per IP, per endpoint category.
- **IP allow-list** available for enterprise API keys.
- **Secrets** in Supabase Vault / Cloud secrets; never in code, logs, or responses.
- **Security headers**: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Resource-Policy: same-site`.
- **Replay protection**: `Idempotency-Key` + HMAC timestamps on webhooks.
- **Audit logging** on every write to a security-sensitive resource (auth, roles, keys, billing, admin).

---

## 20. Documentation Strategy

### 20.1 OpenAPI 3.1 as the source of truth
- Zod schemas generate OpenAPI via `zod-to-openapi`.
- Routes register `{operationId, summary, tags, security, request, responses, examples}`.
- The full spec is published at `GET /api/v1/openapi.json`.
- A **CI diff** compares the generated spec against `docs/api/openapi.v1.snapshot.json`; any breaking diff fails the build.

### 20.2 Developer portal
- Rendered with Redoc or Scalar from the OpenAPI spec.
- Sections: Getting Started, Authentication, Errors, Rate Limits, Pagination, Versioning, Deprecations, Changelog, Cookbooks per module.
- Every endpoint carries at least one request + response example.
- Every error `code` documented with description + resolution.

### 20.3 Onboarding
- "Hello world" cURL in under 5 minutes.
- SDKs generated from OpenAPI (TypeScript first, others on demand).
- Postman / Insomnia collection auto-published per release.
- Sandbox environment with seeded data and disposable tokens.

---

## 21. Monitoring & Observability

### 21.1 Metrics (per request)
- `api.requests_total{route, method, status, version}` (counter)
- `api.request_duration_ms{route, method, version}` (histogram, p50/p95/p99)
- `api.request_size_bytes` / `api.response_size_bytes` (histograms)
- `api.errors_total{route, code}` (counter)
- `api.rate_limited_total{route, identity_type}` (counter)
- `api.auth_failures_total{reason}` (counter)

### 21.2 Traces
- OpenTelemetry spans: `http.server` → `middleware.*` → `controller.*` → `service.*` → `repo.*` → `db.query`.
- Trace context propagated to downstream services via `traceparent`.

### 21.3 Logs
Structured JSON, one line per request, fields: `request_id`, `trace_id`, `user_id` (nullable), `tenant_id`, `route`, `method`, `status`, `duration_ms`, `bytes_out`, `error_code` (on error). No bodies, no PII.

### 21.4 Errors
Sentry captures unexpected exceptions with request_id, route, and user context (id only). Grouped by `error.code + route`.

### 21.5 Usage & product analytics
PostHog receives `api.action` events for user-visible actions (`post.published`, `member.invited`), keyed by user + workspace + tenant.

### 21.6 SLOs
- Availability: **99.95%** monthly for read paths, **99.9%** for write paths.
- Latency: **p95 < 300 ms** for reads, **p95 < 800 ms** for writes (excluding long-running).
- Error budget policy: freeze non-critical releases when 50% of monthly budget is burned in the first two weeks.

---

## 22. Testing Strategy

| Type | Scope | Tool | Trigger |
|---|---|---|---|
| Unit | Controllers (parse + call + serialize) with mocked use cases | Vitest | Every push |
| Contract | OpenAPI diff vs snapshot | `oasdiff` in CI | Every PR |
| Schema | Zod round-trip on every DTO | Vitest | Every push |
| Integration | Full pipeline against a test Postgres (Testcontainers or Supabase branch) | Vitest + Supabase CLI | Every push |
| API (E2E) | Real HTTP against a running Edge Function | Playwright + fetch | Nightly + pre-release |
| Load | Ramp to target RPS, measure p95/p99 | k6 | Weekly + before major releases |
| Security | Auth bypass, IDOR, rate-limit bypass, injection | ZAP baseline + custom Playwright suites | Weekly + on security-tagged PRs |
| Regression | Golden request/response fixtures per endpoint | Vitest snapshot | Every push |
| Fuzz | Random inputs against Zod schemas + services | `fast-check` | Nightly |

### 22.1 Rules
- Every new endpoint ships with: 1 happy-path unit, 1 authorization negative test, 1 validation negative test, 1 golden fixture.
- Every breaking OpenAPI diff must be justified in the PR description with a migration note.

---

## 23. Scalability

- **Stateless** everywhere; horizontal scale by adding Edge Function replicas.
- **CDN caching** absorbs read traffic for public catalogs.
- **Read replicas** (Postgres) fronted by a repository read/write split; controllers unaware.
- **Bulk & batch endpoints** shrink chatty flows.
- **Cursor pagination** keeps hot paths O(1).
- **Rate limiting per plan** prevents noisy neighbors on multi-tenant.
- **Per-tenant fair-share queues** for background jobs (out of API path).
- **Sharding readiness** — tenant-scoped keys mean a future move to per-tenant shards is a repository change.
- **Regional deploy** — API is stateless; add regions by adding Edge deployments and read replicas per region; write path pinned to primary until multi-primary is warranted.
- **Client fan-out** — the same API serves web, mobile, integrations, marketplace, plugins; no client-specific endpoints (BFF pattern deferred until a client demands it).

---

## 24. API Governance

### 24.1 Standards
- **Naming**: kebab-case paths, snake_case JSON, plural resources, colon actions.
- **Endpoint consistency**: every list uses cursor pagination + `filter` + `sort` + `q`.
- **Breaking changes**: require RFC, security review, and a major version bump.
- **Review process**: every route PR requires a codeowner from the context + an API-platform reviewer + an OpenAPI diff summary.
- **Documentation updates**: OpenAPI + changelog + developer portal updated in the same PR as the code.
- **Deprecation process**: `Deprecation` + `Sunset` headers, changelog entry, email to affected key owners, 12-month minimum runway.
- **Quality control**: CI enforces lint rules (`spectral` for OpenAPI), Zod strictness, response DTO validation in staging.

### 24.2 API council
Cross-team body (platform, security, DX) meets biweekly to approve RFCs, review deprecations, and maintain the style guide (`docs/api/style-guide.md`).

---

## 25. Common API Anti-Patterns

| Anti-pattern | Symptom | Prevention |
|---|---|---|
| RPC-style | `/getUser`, `/publishPost` | Enforce resource + method; lint rule on paths. |
| Inconsistent responses | Some endpoints wrap in `data`, others don't | Envelope enforced by response helper; contract tests. |
| Leaking internal models | Postgres column names in JSON, foreign keys exposed | Mandatory response serializers; response DTO tests. |
| Over-fetching | Client downloads full post to render a title | Sparse fieldsets + `include`. |
| Under-fetching | Client makes 3 calls to render a page | `include` + `POST /batch`. |
| Poor versioning | Breaking change on `/v1` in place | URI major + snapshot diff in CI blocks it. |
| Excessive nesting | `/orgs/{a}/teams/{b}/projects/{c}/tasks/{d}` | Max depth 2; deeper via filters. |
| Chatty APIs | N calls per screen | Batch endpoints; server-composed dashboard endpoints. |
| Missing pagination | Endpoint returns "all" | List-endpoint lint: response must include `meta.page`. |
| Weak validation | Business rules only in DB | Zod at edge + service assertions + DB constraints. |
| Silent failures | 200 with `{success: false}` | Status codes match semantics; envelope error required. |
| Auth in controller | `if (user.role === 'admin')` | Route guard + service-layer checker; lint rule. |
| Non-idempotent POST without key | Double-charged, double-created | `Idempotency-Key` required on billing/external writes. |

---

## 26. Enterprise Best Practices

- **Architecture**: single gateway, versioned routes, service-backed controllers, OpenAPI-driven.
- **Performance**: cache what you can, paginate what you can't, batch what remains, background-process the rest.
- **Security**: defense in depth (route → service → RLS), least privilege, secrets in Vault, MFA for admins, audit everything sensitive.
- **Maintainability**: thin controllers, Zod-first validation, one use case per endpoint, OpenAPI diff in CI.
- **Scalability**: stateless, read replicas, tenant-scoped keys, plan-based rate limits.
- **Developer experience**: portal + SDKs + sandbox + one-line cURL + versioned changelog.
- **Lifecycle management**: RFC → beta → GA → deprecated (Sunset) → removed; minimum 12-month runway on breaking changes.

---

## 27. Implementation Roadmap

### Phase 1 — API Foundations (Critical)
- Objectives: gateway, router, middleware pipeline, envelope, error handler, OpenAPI assembly, `request_id`, `Idempotency-Key`.
- Modules: none functional yet — plumbing only.
- Dependencies: `00b`, `00e` Phase 1.
- Complexity: Medium.
- Validation: health endpoint returns envelope; unknown route returns standard 404; unauthenticated returns standard 401.

### Phase 2 — Auth & Users API (Critical)
- Objectives: `/auth/*`, `/me`, `/users`, `/workspaces`, `/workspaces/{id}/members`, invites, JWT + refresh, MFA endpoints.
- Dependencies: Phase 1, `00e` Phase 2.
- Complexity: High.
- Validation: Playwright E2E for signup, login, invite, accept; OpenAPI snapshot committed.

### Phase 3 — RBAC & Admin API (Critical)
- Objectives: `/roles`, `/permissions`, `/admin/*` with MFA gating and audit.
- Dependencies: Phase 2.
- Complexity: Medium.
- Validation: negative auth tests green; every admin write audit-logged.

### Phase 4 — CMS + Taxonomy + Media (Critical)
- Objectives: `/blog-posts`, `/categories`, `/tags`, `/media`, publish/unpublish actions, revisions, signed uploads.
- Dependencies: Phases 1–3, `00e` Phase 3.
- Complexity: High.
- Validation: golden fixtures for each endpoint; upload E2E with signed URL flow.

### Phase 5 — Notifications, Settings, Activity, Audit, Analytics (Recommended)
- Objectives: user-facing observability + preferences endpoints.
- Dependencies: Phases 1–4.
- Complexity: Medium.
- Validation: rate limits verified; pagination stable under insert.

### Phase 6 — Public API + API Keys (Recommended)
- Objectives: key issuance, rotation, scopes, `Authorization: ApiKey`, external rate limits, developer portal.
- Dependencies: Phase 3.
- Complexity: High.
- Validation: SDK generated from OpenAPI; sandbox env green.

### Phase 7 — Billing + Multi-tenancy (Future)
- Objectives: `/billing/*`, entitlement decorators, `/tenants/*`, custom domain flows.
- Dependencies: Phases 1–6.
- Complexity: High.
- Validation: idempotent webhook replays; tenant isolation E2E across two hosts.

### Phase 8 — Marketplace, Plugins, Workflow, AI (Future)
- Objectives: extension surface; async job endpoints; provider-agnostic AI routes.
- Dependencies: Phases 1–7.
- Complexity: High.
- Validation: job polling contract; plugin capability sandbox enforced.

### Phase 9 — GraphQL / gRPC Gateway (Optional)
- Objectives: layer a GraphQL gateway or gRPC service on top of the same service layer.
- Dependencies: mature Phase 2–6.
- Complexity: Medium.
- Validation: gateway resolvers thin (delegation only); no logic duplication.

---

## 28. Future Readiness

- **Billing** — routes gated by `EntitlementChecker` middleware wrapping the permission checker; new endpoints require zero platform changes.
- **Marketplace** — new resource tree `/marketplace/listings`, `/marketplace/installs`; uses existing media + billing.
- **Plugin system** — plugins register `event → callback` and `action → handler` maps; exposed via `POST /plugins/{id}:invoke` with capability-scoped tokens.
- **AI platform** — provider-agnostic routes under `/ai/*` (`/ai:summarize`, `/ai:embed`); credits and provider selection behind service adapters.
- **Workflow automation** — `/workflows`, `/workflows/{id}/runs`; long-running via job resources; triggers subscribe to domain events.
- **Event-driven architecture** — outbox already in place (`00e §12`); an eventual message-bus swap does not change HTTP shape.
- **GraphQL gateway (optional)** — a thin resolver layer over the same service layer; auth reuses JWT/API keys; introduced when a client demands it.
- **Public developer API** — the same routes, exposed under `/api/v1/` with API-key auth; no separate codebase.
- **Enterprise integrations** — SCIM, SAML, custom webhook consumers plug into existing auth and webhook infra.
- **Multi-region** — stateless API + regional read replicas + Vercel/Supabase edge deployment; write path centralized until CRDT/multi-primary story matures.

The invariant: **HTTP shape is stable, business logic is upgradeable, and every future capability lands as a new route file, a new middleware, or a new adapter — never as a rewrite.**
