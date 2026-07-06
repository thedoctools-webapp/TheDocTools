# API Playground Architecture

Owner: Principal API Platform / Developer Experience Architecture
Audience: Platform engineers, DevEx, security, SRE, docs
Horizon: 2026 | 2030
Stack of record: Lovable + React 18 + TS 5 + Tailwind v3 (frontend) | Supabase (Postgres 15, PostgREST, GoTrue, Edge Functions on Deno) | OpenAPI 3.1 | AsyncAPI 3.0 (future) | Vercel (edge deploy)

> Companion to `09-public-api.md`, `00ax-api-key-management.md`, and `00ba-sdk-platform.md`. The Playground is a first-class consumer of the Public REST API. It never bypasses the gateway, RLS, scopes, or rate limits defined there.

---

## 1. API Playground Overview

### 1.1 Purpose
Give developers an interactive, in-browser workbench to explore, authenticate, execute, and debug DocTools APIs without leaving the docs site or installing tooling.

### 1.2 Business goals
- Cut time-to-first-successful-call (TTFSC) to under 3 minutes from landing on `/developers`.
- Increase API activation rate and API-key-to-first-call conversion.
- Reduce support burden by exposing structured errors, request ids, and doc links inline.
- Serve as the reference implementation for the SDK Platform's DevEx bar.

### 1.3 Technical goals
- One OpenAPI 3.1 bundle drives the explorer, request builder, and code generator.
- Execute requests through a server-side proxy so browser code never handles long-lived secrets in URL bars or history.
- Everything user-authored (collections, environments, history) is per-user, RLS-isolated, exportable, and encrypted at rest for secret fields.
- Extensible transport layer: REST v1, then SSE, WebSocket, GraphQL, gRPC, AsyncAPI channels.

### 1.4 Responsibilities
- Render OpenAPI as a browsable, searchable catalog.
- Build, validate, execute, and record HTTP requests.
- Manage playground-only artifacts: collections, environments, variables, favorites, history, snippets, sessions.
- Generate copy-paste code samples in every supported SDK language plus cURL.
- Emit playground-scoped telemetry and audit events.

### 1.5 Module boundaries
Owns: playground UI, execution proxy edge function, collections/envs/history storage, snippet generator, playground search index.
Does NOT own: OpenAPI authoring (Public API module), API key issuance (API Keys), SDK packages (SDK Platform), OAuth server (Auth), billing meters (Billing). The Playground reads specs and issues requests; it never mutates the API surface.

### 1.6 Integration strategy
- **Spec-first**: Playground reloads on every OpenAPI publish; there is no bespoke endpoint metadata store.
- **Auth reuse**: Playground uses the same identity as the dashboard (Supabase session) and consumes the user's existing API keys, OAuth clients, and workspaces.
- **Server-executed**: user requests go through `playground-execute` edge function, which enforces sandbox rules, redacts secrets in logs, applies rate limits, and forwards to the gateway.
- **Progressive protocols**: capability flags per protocol (`rest`, `sse`, `ws`, `graphql`, `grpc`) so new surfaces light up without a rewrite.

---

## 2. Playground Domain Model

| Entity | Responsibility |
|---|---|
| `PlaygroundSession` | Ephemeral per-tab context: active workspace, environment, auth profile, unsaved draft request. Persisted best-effort to localStorage + server on interval. |
| `ApiRequest` | Canonical, transport-agnostic request: method, url template, path/query/header/body, auth ref, environment ref. |
| `ApiResponse` | Result of executing an `ApiRequest`: status, headers, body, timings, size, request id, redactions applied. |
| `RequestCollection` | Named group of `SavedRequest`s with folder hierarchy; owned by user or shared with workspace. |
| `Environment` | Named set of variables (e.g. `staging`, `prod`) scoped to user or workspace. |
| `EnvironmentVariable` | Key/value pair, optionally marked `secret` (encrypted at rest, masked in UI). |
| `AuthenticationProfile` | Reusable auth binding: mode (`api_key`, `bearer`, `oauth2`, `session`), reference to a key or client, refresh policy. |
| `ApiExample` | Spec-provided example (from OpenAPI `examples` or `x-code-samples`). Read-only. |
| `CodeSample` | Generated language snippet for an `ApiRequest`, cached by hash. |
| `ExecutionHistory` | Append-only log of executed requests per user with TTL; supports replay. |
| `ResponseSnapshot` | Optional pinned copy of an `ApiResponse` for sharing / bug reports. |
| `GeneratedSnippet` | Materialized `CodeSample` linked to a specific `SavedRequest` version. |
| `FavoriteRequest` | User bookmark on a spec endpoint or `SavedRequest`. |
| `SharedCollection` | Read-only or edit-scoped share link to a `RequestCollection`, RLS-guarded, expirable. |

Invariants:
- Secret variables never leave the server in plaintext; the browser sees only `{secret: true, prefix, length}`.
- `ExecutionHistory` rows are immutable; deletion is a soft delete with audit entry.
- A `SharedCollection` link cannot elevate access beyond the sharer's own scopes.

---

## 3. Playground Features

- **Interactive API Explorer**: three-pane layout | sidebar (tag tree + search) | center (endpoint doc + request builder) | right (response inspector + code samples).
- **Authentication**: switchable profiles per request; single click to inject the user's active API key or OAuth token.
- **Environment Management**: multiple envs per workspace with variable interpolation (`{{baseUrl}}`, `{{apiKey}}`).
- **Request Builder**: full HTTP surface, JSON/multipart bodies, path/query/header editors with per-field validation from the OpenAPI schema.
- **Response Viewer**: pretty JSON with syntax highlighting, header table, timings waterfall, raw view, download.
- **Request History**: last 500 requests per user (configurable), searchable, replayable.
- **Collections**: nestable folders, drag-reorder, shareable.
- **Favorites**: quick access, appears in command palette.
- **Search**: fuzzy over endpoints, tags, models, saved requests, examples.
- **Import / Export**: Postman v2.1 and OpenAPI examples on import; Postman v2.1, HAR, and native JSON on export.

---

## 4. Request Builder

- **HTTP Methods**: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`. Method availability derived from OpenAPI operation.
- **Headers**: table editor with autocomplete (`Content-Type`, `Accept`, `Idempotency-Key`, `X-Workspace-Id`); reserved headers (`Authorization`) are managed by the auth profile.
- **Query Parameters**: rows with type-aware inputs (bool toggle, enum select, datetime picker) driven by schema.
- **Path Parameters**: inline in URL template; missing values block execution.
- **Request Body**: JSON (Monaco with schema-driven IntelliSense), form-urlencoded, multipart, raw text, binary.
- **Multipart Upload**: file picker + streaming upload via the execute proxy; per-file 25 MB cap by default.
- **JSON Validation**: real-time schema validation against OpenAPI request body schema; errors underline offending fields.
- **Variables**: `{{var}}` interpolation across url/headers/body; secret vars render as `••••1234` in UI.
- **Predefined Templates**: OpenAPI `examples` are one-click loadable; each endpoint gets a "Load example" button.

---

## 5. Authentication

| Mode | Behavior |
|---|---|
| API Keys | Uses the user's own key from the API Keys module. Playground never stores plaintext; only the prefix + a server-side handle. |
| Bearer Tokens | User pastes; kept in memory + optional encrypted session storage; never in URL or history. |
| OAuth 2.1 | PKCE flow triggered from the playground; redirects back to `/developers/playground/oauth-callback`; tokens cached server-side per user. |
| JWT | User pastes; validated for `exp`/`aud` before send. |
| Session Authentication | For endpoints callable by the dashboard user; reuses the current Supabase session bearer. Never available to non-authenticated visitors. |
| Environment Variables | Secrets marked `secret=true` are stored encrypted (pgcrypto envelope) and injected server-side by the execute proxy. |
| Automatic Token Refresh | OAuth profiles refresh via single-flight; expired API keys surface a `KeyExpired` error and prompt re-selection. |
| Credential Isolation | Auth profiles are user-scoped by default and workspace-scoped when explicitly shared. RLS enforces both. |

Guarantee: no secret ever appears in `ExecutionHistory` payloads, browser network tab, or shared collections.

---

## 6. Response Inspector

- **Formatted JSON**: collapsible tree + JSON pointer breadcrumb; jump-to-field on click.
- **Raw Response**: verbatim body with charset detection.
- **Headers**: sortable table; sensitive headers (`Set-Cookie`, `Authorization`) redacted by default with a reveal button (audited).
- **Status Codes**: badge with class color; hover shows RFC text + link to error docs.
- **Timing**: waterfall (dns, connect, tls, ttfb, download) sourced from server-side timing headers where available.
- **Response Size**: bytes and gzipped size.
- **Cookies**: parsed table with attributes (`HttpOnly`, `Secure`, `SameSite`).
- **Download Response**: raw body, HAR entry, or shareable snapshot.
- **Schema Validation**: response validated against the operation's response schema; mismatches highlighted as warnings, not errors.

---

## 7. Code Generation

Snippets generated deterministically from `ApiRequest` + OpenAPI schema:

| Language | Notes |
|---|---|
| cURL | Canonical; always available. |
| JavaScript / TypeScript | Native `fetch` and the `@doctools/sdk` variant. |
| Python | `requests` and `doctools` SDK variants. |
| PHP | Guzzle + SDK. |
| Go | `net/http` + SDK. |
| Java | Java 17 `HttpClient` + SDK. |
| C# | .NET 8 `HttpClient` + SDK. |
| Ruby | `Net::HTTP` + SDK. |
| Swift | `URLSession`. |
| Kotlin | OkHttp / Ktor. |
| Future SDK Examples | Rust, Elixir, Dart via SDK Platform. |

Rules:
- Every snippet has a "using SDK" and a "raw HTTP" variant.
- Secrets are always rendered as env var references (`process.env.DOCTOOLS_API_KEY`), never inlined.
- Snippets are cached by `(operationId, requestHash, language, sdkVersion)`.

---

## 8. Documentation Integration

- **OpenAPI Import**: single bundled spec fetched at build time and hot-reloaded via a versioned CDN URL.
- **Endpoint Documentation**: description, parameters, request/response schemas, examples, security requirements, deprecation status.
- **Schemas**: browsable model catalog with cross-links; discriminated unions rendered as tabs.
- **Examples**: OpenAPI `examples` shown alongside a "Try it" button.
- **Authentication Guides**: per-scheme guide pages linked from every endpoint.
- **Error Documentation**: `problem+json` codes mapped to a searchable error catalog with recovery steps.
- **Release Notes**: pulled from the API changelog; endpoint pages show "Changed in v1.4".
- **Version Selector**: switches spec version (`v1`, `v2` when released); saved requests are pinned to a spec version.

---

## 9. Relationships

| Module | Relationship |
|---|---|
| API Platform | Sole request target via the gateway. Spec is the contract. |
| API Keys | Playground uses existing keys via the API Keys module; never creates them directly. |
| SDK Platform | Snippet generator reuses the same operationIds and method names as the SDKs. |
| Webhooks | Playground exposes a Webhook Inspector that subscribes to test-mode deliveries. |
| Integrations | Marketplace listings can deep-link into a preconfigured playground request. |
| Users / Organizations | Sessions, collections, envs are RLS-scoped by `user_id` and optionally `workspace_id`. |
| Dashboard | Playground is a subroute of `/developers`; shares layout/auth. |
| Analytics | Playground emits execution events into the analytics pipeline. |
| Administration | Admins can view aggregate playground usage; never individual secrets. |
| Future AI Platform | AI Prompt Playground reuses the shell, swapping REST for streaming. |

---

## 10. REST API Architecture

Edge functions (Deno) under `supabase/functions/playground-*`:

| Route | Verb | Purpose |
|---|---|---|
| `/playground/execute` | POST | Executes an `ApiRequest`. Injects auth server-side, applies rate limit, redacts logs, records history. |
| `/playground/collections` | GET, POST | List/create collections. |
| `/playground/collections/:id` | GET, PATCH, DELETE | CRUD collection. |
| `/playground/collections/:id/requests` | GET, POST | Saved requests in a collection. |
| `/playground/environments` | GET, POST | List/create environments. |
| `/playground/environments/:id/variables` | GET, PUT | Manage variables (secret vars write-only after set). |
| `/playground/history` | GET | Paginated execution history for user. |
| `/playground/history/:id/replay` | POST | Replay a historical request. |
| `/playground/favorites` | GET, POST, DELETE | Manage favorites. |
| `/playground/snippets` | POST | Generate a code snippet for a request. |
| `/playground/collections/:id/export` | GET | Export collection as JSON / Postman. |
| `/playground/collections/import` | POST | Import collection (OpenAPI examples, Postman v2.1). |
| `/playground/settings` | GET, PATCH | Per-user preferences (theme, history size, default env). |

All routes require an authenticated Supabase session; RLS enforces ownership.

---

## 11. Database Design

New tables under `public` (each ships with `GRANT`, `ENABLE RLS`, and RLS policies in the same migration):

| Table | Purpose |
|---|---|
| `playground_sessions` | last-known session per user/tab; used for cross-device continuity. |
| `playground_collections` | user- or workspace-scoped collections. |
| `playground_saved_requests` | requests inside collections; JSONB body + metadata + `spec_version`. |
| `playground_environments` | named environments per user/workspace. |
| `playground_environment_variables` | key/value; `is_secret bool`, `ciphertext bytea`, `nonce bytea` for secret vars. |
| `playground_history` | append-only executions; TTL via nightly cleanup; partition by month once > 100M rows. |
| `playground_favorites` | user favorites (`endpoint_key` or `saved_request_id`). |
| `playground_snippets` | cache of generated snippets keyed by `(request_hash, language, sdk_version)`. |
| `playground_settings` | per-user preferences. |
| `playground_audit` | append-only audit events (secret reveal, share create, import). Feeds central audit log. |

Indexes:
- `playground_saved_requests(collection_id)`, `(user_id, updated_at desc)`.
- `playground_history(user_id, created_at desc)`, partial index on `status_class = 5`.
- `playground_snippets(request_hash, language, sdk_version)` unique.
- `playground_environment_variables(environment_id, key)` unique.

Encryption:
- Secret variables encrypted with pgcrypto envelope: per-workspace DEK wrapped by KMS-held KEK (Supabase secret).
- Envelope decrypt happens only inside the execute edge function.

---

## 12. Folder Structure

Backend (`supabase/functions/playground/`):

```text
playground/
  routes/                # HTTP entry points, one file per resource
  controllers/           # Thin request/response glue
  services/              # Business logic (execute, generate, import)
  repositories/          # DB access, RLS-aware
  entities/              # Domain types
  dto/                   # Wire types (Zod schemas)
  validators/            # Zod validators reused across routes
  middleware/            # Auth, rate limit, redaction, telemetry
  request-builder/       # Canonicalization, interpolation, hashing
  response-viewer/       # Parsing, timing extraction, snapshotting
  authentication/        # Auth profile resolvers, secret injection
  code-generator/        # Language templates, snippet cache
  collections/           # Import/export adapters (Postman, OpenAPI)
  history/               # History write path, retention
  settings/              # Preferences
  config/                # Env, feature flags, limits
  tests/                 # Unit + integration + contract
```

Frontend (`src/pages/developer/playground/` + `src/components/playground/`):

```text
components/playground/
  Explorer/              # Sidebar, endpoint tree, search
  RequestBuilder/        # Method, url, params, headers, body editors
  ResponseInspector/     # JSON tree, headers, timings, raw
  Authentication/        # Profile picker, OAuth flow trigger
  CodeGenerator/         # Language tabs, snippet renderer
  Collections/           # Tree, folders, drag-drop
  History/               # List, filter, replay
  Settings/              # User preferences
  Shared/                # Chrome, layout, toolbars

pages/developer/playground/
  index.tsx              # Playground shell
  [endpoint].tsx         # Deep-linkable endpoint route
  collections/[id].tsx
  environments/[id].tsx
```

Shared (`src/lib/playground/`):

```text
shared/
  openapi/               # Spec loader, indexer, schema resolver
  request/               # Canonical request model + hashing
  interpolation/         # {{var}} engine
  redaction/             # Client-side redaction rules
  telemetry/             # Playground event bus
```

Purpose of each directory is standard Clean Architecture: routes/controllers are transport-only; services own business logic; repositories own persistence; validators own input contracts; middleware owns cross-cutting concerns.

---

## 13. Validation Rules

- **Requests**: method in allowed set; url matches OpenAPI template after path-param substitution; total header size < 32 KB; body size <= per-endpoint limit or 25 MB default.
- **Headers**: name matches `^[A-Za-z0-9-]+$`; disallow user-supplied `Authorization` (must go through auth profile); disallow hop-by-hop headers.
- **Parameters**: types coerced against schema; enum values validated; unknown params rejected unless `additionalProperties=true`.
- **JSON Payloads**: parse + Ajv (server) / Monaco (client) against schema; reject NaN/Infinity; max nesting depth 32.
- **Authentication**: profile exists and belongs to user; scopes cover the operation; token not expired.
- **Environment Variables**: key matches `^[A-Z][A-Z0-9_]{0,63}$`; value length capped; `is_secret` cannot be flipped from true to false (delete + recreate instead).
- **Collections**: name length 1..120; folder depth <= 8; per-collection request cap 500 (soft) / 2000 (hard).
- **Imports**: Postman v2.1 validated against JSON Schema; imported secrets are stripped and flagged for user to re-enter.

---

## 14. Security

- **Credential Protection**: secrets stored encrypted (envelope); decrypted only in the execute function; never returned to the browser.
- **Secret Masking**: UI receives `{is_secret: true, prefix, length}` for display; logs and telemetry redact on write, not read.
- **RBAC Integration**: playground operations gated by `has_permission(auth.uid(), 'playground.use')`; admin-only ops (view aggregate history) require `platform.admin`.
- **Organization Isolation**: every row carries `user_id` and optional `workspace_id`; RLS enforces both.
- **Request Sandboxing**: execute proxy disallows non-https targets outside the DocTools API domain by default; user-defined base URLs require workspace admin approval; SSRF-safe DNS resolution (block private ranges).
- **Rate Limiting**: `check_rate_limit('playground:'||user_id, 120, 60)` at the execute route; separate bucket per workspace.
- **Audit Logging**: reveal-secret, share-create, import-with-secrets, replay-with-different-auth all write to `playground_audit` and the central `audit_logs`.
- **OWASP API Security**: API1 (broken auth) mitigated by session + RLS; API2 (auth flaws) by server-side token handling; API3 (data exposure) by redaction; API4 (rate limit) by per-user bucket; API7 (SSRF) by DNS re-resolution + allowlist; API8 (misconfig) by strict CSP on the playground route; API9 (asset mgmt) by spec versioning; API10 (unsafe consumption) by response schema validation + size caps.

---

## 15. Performance

- **Caching**: OpenAPI spec via CDN + ETag; snippet cache keyed by request hash + language; endpoint tree memoized per spec version.
- **Connection Reuse**: execute function reuses HTTP/2 pool per gateway host.
- **Compression**: request/response bodies gzip/brotli end-to-end; UI streams large responses.
- **Lazy Loading**: Monaco, code-generator language packs, and Postman importer loaded on demand (`import()`).
- **Search Optimization**: pre-built Lunr/FlexSearch index shipped with spec; server search only when index size > 5 MB.
- **Request Batching**: history writes batched (debounced 500 ms); snippet generation batched per request-tab.
- **Code Generation Cache**: `playground_snippets` table + in-memory LRU in the edge function.
- **Database Indexing**: as listed in section 11; monthly `EXPLAIN` review on top 10 queries.

Targets: p95 execute overhead (excluding upstream API) < 40 ms; playground initial paint < 1.5 s on cold cache.

---

## 16. Monitoring

Metrics:
- `playground.request.total{status_class, method}`.
- `playground.request.duration_ms{operation}` histogram.
- `playground.request.error_rate{class}`.
- `playground.auth.failure{reason}`.
- `playground.snippet.generated{language, cache}` counter.
- `playground.search.latency_ms` histogram.
- `playground.session.active` gauge.
- `playground.health.spec_load_failures` counter.

Alerts:
- Request success rate < 95% for 10 min.
- Execute p95 > 500 ms for 15 min (overhead only).
- Auth failure spike > 3× baseline.

---

## 17. Logging & Auditing

- **Request Logs**: structured JSON `{ user_id, workspace_id, operation_id, status, duration_ms, request_id }`. Bodies excluded by default; sampled at 1% with redaction for debugging.
- **Execution Logs**: retained 30 days hot in `playground_history`, 180 days cold in object storage.
- **Authentication Logs**: profile switches, OAuth completions, refresh failures.
- **Code Generation Logs**: counters only, no payload content.
- **Import/Export Logs**: file size, item count, whether secrets were stripped.
- **Security Logs**: reveal-secret events, share-link creation, SSRF blocks.
- **Audit Logs**: routed through `log_audit()` so events land in the central `audit_logs` table with hash-chained tamper detection (per audit module).

---

## 18. Event-Driven Architecture

Playground publishes events to the internal bus (also mirrored to `events` table for analytics):

| Event | Payload | Consumers |
|---|---|---|
| `playground.request.executed` | `operation_id, status, duration_ms, workspace_id` | Analytics, telemetry, monitoring |
| `playground.collection.saved` | `collection_id, request_count` | Analytics |
| `playground.environment.updated` | `environment_id, changed_keys` | Audit |
| `playground.auth.changed` | `profile_id, mode` | Audit, security |
| `playground.snippet.generated` | `language, cache_hit` | Analytics |
| `playground.doc.viewed` | `operation_id` | Docs analytics, search ranking |
| `playground.favorite.added` | `endpoint_key` | Personalization |
| `playground.history.cleared` | `count` | Audit |
| `playground.import.completed` | `source, item_count, secrets_stripped` | Audit |

Delivery is fire-and-forget with best-effort persistence; consumer failure never blocks the user action.

---

## 19. Integration Strategy

- **API Platform**: subscribes to spec-publish webhooks and reloads catalog + indexes.
- **API Keys**: pulls the user's active keys via the keys API; never stores plaintext.
- **SDK Platform**: shares operationId map and code-sample templates.
- **Webhooks**: exposes a test-mode receiver at `/playground/webhooks/inbox/:id` for developers to inspect deliveries.
- **Integrations**: marketplace listings can register "Try in Playground" deep links.
- **Dashboard**: shell chrome, auth, and theming come from the dashboard shell.
- **Analytics**: events consumed for endpoint popularity, activation funnels.
- **Users / Organizations**: RLS scoping; workspace switcher inherited.
- **Administration**: admin views on usage + failure patterns, never on user request bodies.
- **Future AI Platform**: AI Prompt Playground reuses this shell; execute proxy swaps REST for SSE streaming.

---

## 20. Testing Strategy

- **Unit**: request canonicalization, interpolation, hashing, redaction, snippet generation, schema validation.
- **Integration**: execute edge function against a mock gateway using Prism generated from OpenAPI.
- **Request Builder Tests**: property-based tests for URL template resolution and header normalization.
- **Authentication Tests**: profile resolution, OAuth PKCE flow, refresh single-flight, secret redaction on failure paths.
- **Performance Tests**: k6 harness at 100 rps sustained on execute; snippet generation < 20 ms p95 with warm cache.
- **Security Tests**: SSRF matrix (localhost, RFC1918, IPv6 mapped), header injection, response size bomb, secret leak scanner across logs.
- **UI Tests**: Playwright flows | load spec | send request | inspect response | generate snippet | save to collection | share.
- **Regression**: golden request/response fixtures replayed on every release.

---

## 21. Scalability

- **Millions of Developers**: stateless edge functions; DB writes bounded by per-user rate limits; history TTL keeps hot tables small.
- **Large API Catalogs**: spec loaded from CDN; endpoint tree virtualized; search index chunked per tag.
- **Enterprise Customers**: workspace-scoped collections/environments/audit; SSO reuses the platform auth.
- **Multi-Tenant Architecture**: single-database, RLS-isolated by `user_id`/`workspace_id`; tenant themes via the multitenant module.
- **Global Regions**: edge functions deploy to Supabase regions; Vercel edge caches the shell + spec.
- **Horizontal Scaling**: no per-user server affinity; only shared state is Postgres (RLS-partitioned) and optional Redis (future).
- **Large Collections**: server-side paging on saved requests; virtual scroll in UI; hard cap at 2000 items per collection.
- **Future API Protocols**: transport layer abstracted behind an `ExecutionAdapter` interface (`rest`, `sse`, `ws`, `graphql`, `grpc`).

---

## 22. Common Anti-Patterns

| Anti-pattern | How we avoid it |
|---|---|
| Storing secrets in plain text | Envelope encryption + write-only variable API; UI never receives plaintext. |
| Weak authentication | Reuse platform Supabase session + API key module; no bespoke auth. |
| Poor request validation | Server-side Ajv against OpenAPI in the execute path; client validation is UX only. |
| No environment isolation | Envs are per-user/per-workspace with RLS; envs cannot cross workspaces. |
| No history management | Append-only history with TTL, retention setting per user, hard cap. |
| No version support | Spec version pinned on every `SavedRequest`; version selector in UI. |
| Weak error handling | Typed error catalog + inline recovery steps + request id everywhere. |
| Poor UX | Three-pane layout with keyboard shortcuts, command palette, deep-linkable routes. |

---

## 23. Enterprise Best Practices

- **Developer Experience**: TTFSC as a north-star metric; measured monthly on `/developers/playground`.
- **API Design**: playground is the reference consumer; if an endpoint is awkward here, it is awkward everywhere.
- **Documentation**: spec is source of truth; docs, playground, SDKs never disagree.
- **Performance**: measure execute overhead separately from upstream latency.
- **Security**: no secret in browser, no SSRF, no unaudited reveals.
- **Scalability**: RLS + partitioning + edge functions; no in-memory shared state.
- **Maintainability**: Clean Architecture layers, Conventional Commits, generated code isolated.
- **Operational Excellence**: SLOs on execute p95, error rate, spec load; on-call rotation.
- **Developer Productivity**: playground drives snippet cache used by docs, SDK examples, and marketplace listings.

---

## 24. Implementation Roadmap

### Phase 1 | Foundation (Q1)
- Objectives: MVP REST playground | explorer, request builder, response inspector, execute proxy, history, API key auth.
- Deliverables: `playground-execute` edge fn, base tables + RLS, three-pane UI, cURL + TS/Python snippets.
- Dependencies: Public API v1, API Keys module.
- Priority: P0. Complexity: High.
- Validation: TTFSC < 5 min; execute p95 overhead < 60 ms; RLS suite green.

### Phase 2 | Persistence & Collaboration (Q2)
- Objectives: collections, environments (with secret vars), favorites, share links, Postman import/export.
- Deliverables: `playground_collections/environments/variables/favorites` tables, encryption pipeline, share UI.
- Dependencies: Audit module, envelope encryption keys.
- Priority: P0. Complexity: High.
- Validation: secret round-trip proven never to reach browser; import fuzz corpus green.

### Phase 3 | Snippet + OAuth (Q3)
- Objectives: full multi-language snippet generator, OAuth 2.1 flow, refresh, webhook inspector.
- Deliverables: snippet cache table, OAuth callback route, `/playground/webhooks/inbox/:id`.
- Dependencies: SDK Platform Phase 2, Webhooks module.
- Priority: P1. Complexity: Medium.
- Validation: snippet parity across languages; OAuth PKCE end-to-end test.

### Phase 4 | Streaming Protocols (Q4)
- Objectives: SSE inspector, WebSocket inspector, AI Prompt Playground on shared shell.
- Deliverables: `ExecutionAdapter` abstraction, SSE + WS UIs, streaming history storage.
- Dependencies: AI Platform module, real-time infra.
- Priority: P1. Complexity: Medium.
- Validation: sustained 30-min SSE session; WS reconnect + resume.

### Phase 5 | Advanced (Year 2)
- Objectives: GraphQL Playground, gRPC Explorer, multi-step workflows, collaborative sessions, visual API flow builder, plugin ecosystem, AI-assisted testing.
- Deliverables: plugin registry, workflow runner, presence service, AI helper.
- Priority: P2. Complexity: Medium.
- Validation: third-party plugin ships; AI helper acceptance rate measured.

---

## 25. Future Readiness

- **GraphQL Playground**: GraphiQL-style pane using the same auth/history/collection layers; introspection cached like OpenAPI.
- **gRPC Explorer**: reflection-based schema discovery; execute proxy speaks gRPC-web on the browser edge.
- **WebSocket Inspector**: message log, replay, ping/pong, resumable connections.
- **AsyncAPI Explorer**: browse channels, subscribe with filters, inspect messages.
- **AI Prompt Playground**: prompt editor, model + tool selector, streaming inspector, token/cost readout; reuses execute + history.
- **Multi-Step Workflow Testing**: chain requests with variable extraction (JSONPath) between steps.
- **Collaborative Sessions**: real-time cursors + shared response inspection via Supabase Realtime.
- **Visual API Flow Builder**: node-graph UI over Multi-Step Workflows; exports to Automation Platform.
- **Plugin Ecosystem**: third-party panels (custom auth, custom inspectors) via a sandboxed iframe + capability API.
- **AI-Assisted API Testing**: LLM proposes test requests, validates responses, and generates regression collections.

Every future addition slots behind the `ExecutionAdapter` abstraction and reuses the storage, auth, audit, and snippet layers so scope grows without a rewrite.
