# SDK Platform Architecture

Owner: Principal SDK / Developer Experience Architecture
Audience: Platform engineers, DevEx, security, SRE, release engineering
Horizon: 2026 | 2030
Stack of record: Lovable + Supabase (Postgres 15, PostgREST, GoTrue, Edge Functions on Deno) | OpenAPI 3.1 | AsyncAPI 3.0 | GitHub Actions | Semantic Versioning 2.0

> Companion to `09-public-api.md` and `00ax-api-key-management.md`. The SDK Platform is the developer-facing skin over the Public REST API and, in later phases, GraphQL/gRPC/WebSocket surfaces. Nothing here bypasses the gateway, RLS, or scopes defined in those modules.

---

## 1. SDK Platform Overview

### 1.1 Purpose
Provide official, idiomatic client libraries for every supported language so that developers integrate with DocTools APIs in minutes, not days, without hand-writing HTTP calls, auth flows, retry loops, or pagination logic.

### 1.2 Business goals
- Reduce time-to-first-successful-call (TTFSC) to under 10 minutes for any supported language.
- Increase API adoption and retention (SDK users have >3x lifetime API call volume vs raw HTTP users industry-wide).
- Unlock enterprise procurement (typed SDKs + signed packages are a compliance checkbox).
- Enable the marketplace: third-party listings depend on stable, versioned SDKs.

### 1.3 Technical goals
- One source of truth (OpenAPI 3.1 + AsyncAPI 3.0) drives generated code for all languages.
- Consistent surface across languages: same method names, same error taxonomy, same pagination semantics.
- Zero-config secure defaults: TLS 1.2+, credential redaction, retry with jitter, timeouts, idempotency keys on mutations.
- SemVer discipline with automated backwards-compatibility gates in CI.

### 1.4 Responsibilities
- Generate, hand-tune, and publish SDK packages.
- Distribute typed models, error classes, and auth helpers.
- Expose SDK telemetry (opt-in) so we know which versions/methods are used.
- Manage deprecation, sunset headers, and migration tooling.

### 1.5 Module boundaries
Owns: SDK source code, generators, publishing pipelines, docs site for SDK reference, telemetry ingestion for SDK usage.
Does NOT own: server-side API routes (Public API module), API key issuance (API Key module), webhook dispatch (Webhook module), OAuth server (Auth module). SDKs are strict consumers of those contracts.

### 1.6 Integration strategy
- **API spec | first**: OpenAPI is written before the endpoint ships. SDK generation runs in the same PR that changes the API.
- **Layered**: A hand-written "core" (transport, auth, retry, pagination, errors) per language + a generated "resources" layer for endpoint methods and models.
- **Progressive protocol support**: REST first, then SSE/streaming, then WebSocket, then gRPC, then GraphQL, each behind capability flags per SDK.

---

## 2. SDK Domain Model

| Entity | Responsibility |
|---|---|
| `SdkPackage` | A published artifact for one language (e.g. `@doctools/sdk` on npm). Owns package name, registry, license, homepage. |
| `SdkVersion` | Immutable semver release of a package. Tracks changelog, spec hash, generator version, checksums, signatures, deprecation state. |
| `SdkClient` | Top-level entry point developers instantiate (`new DocTools({apiKey})`). Wires config, auth, transport, resources. |
| `ApiClient` | Internal transport client shared by all resources. Owns HTTP session, base URL, middleware chain. |
| `AuthenticationProvider` | Strategy that produces `Authorization` headers or signs requests. One per auth mode (ApiKey, Bearer, OAuth2, ServiceAccount). |
| `Configuration` | Immutable, validated object: base URL, timeouts, retry policy, user agent, telemetry opt-in, proxy, TLS settings. |
| `RequestBuilder` | Assembles a canonical `HttpRequest` from method + path template + params + body, applies serialization. |
| `ResponseWrapper` | Typed envelope with parsed body, headers, status, request id, raw response for escape hatch. |
| `ErrorModel` | Hierarchy of typed exceptions mapped from HTTP status + `problem+json` code. |
| `PaginationModel` | Cursor and offset iterators that produce lazy sequences / async iterables. |
| `RetryPolicy` | Pure policy object: max attempts, backoff, jitter, retryable status/error set, budget. |
| `RateLimitHandler` | Reads `RateLimit-*` and `Retry-After` headers, schedules backoff, exposes hooks. |
| `StreamingClient` | SSE / chunked / WebSocket consumer producing typed event streams. |
| `WebhookHelper` | Verifies signatures, parses payloads into typed events, handles replay-protection. |
| `SdkMetadata` | Runtime introspection: version, language, runtime, generator hash, feature flags. Sent as `User-Agent` and `X-SDK-*` headers. |

Invariants:
- Every `SdkVersion` is bound to exactly one `spec_hash` (SHA-256 of the OpenAPI+AsyncAPI bundle it was generated from).
- `SdkClient` is safe to share across threads/tasks; per-request state lives on `RequestBuilder`.
- `AuthenticationProvider` never logs or serializes secrets.

---

## 3. Supported SDK Languages

| Tier | Languages | Rationale |
|---|---|---|
| Tier 1 (day one) | TypeScript/JavaScript, Python | Match highest-usage segments (web, data/AI). Idiomatic hand-tuned core, generated resources. |
| Tier 2 (phase 2) | PHP, Go, Ruby | Cover mid-market SaaS and cloud-native backends. |
| Tier 3 (phase 3) | Java, C#, Kotlin, Swift | Enterprise + mobile parity. JVM/CLR share a code-gen template family; Kotlin/Swift add mobile-only helpers (background upload, keychain). |
| Tier 4 (phase 4+) | Rust, Elixir, Dart | Selected by usage telemetry and enterprise requests. |
| Future | AI-agent SDKs (LangChain/LlamaIndex tool packs), CLI, Terraform provider | Built on top of TS/Python cores. |

Language selection principles:
- Never ship a language we cannot staff a maintainer + on-call rotation for.
- Every tier-1/2 language MUST support: async I/O, connection pooling, native JSON, and a package registry with signed publishing.

---

## 4. SDK Architecture

Layered, per-language, but identical shape:

```text
+---------------------------------------------------+
|  Resource Services (generated)                    |
|    users, workspaces, tools, billing, ai, ...     |
+---------------------------------------------------+
|  Core: RequestBuilder | ResponseWrapper | Errors  |
|        Pagination | Streaming | Webhooks          |
+---------------------------------------------------+
|  Middleware pipeline (auth | retry | rate-limit   |
|  | idempotency | telemetry | logging | user hooks)|
+---------------------------------------------------+
|  HTTP Layer (language-native client, pooled)      |
+---------------------------------------------------+
|  Configuration + DI container                     |
+---------------------------------------------------+
```

- **Core SDK**: hand-written, versioned in a monorepo per language, unit tested independently of the API spec.
- **HTTP layer**: `fetch`/`undici` (TS), `httpx` (Py), Guzzle (PHP), `net/http` + `x/net` (Go), OkHttp (Java/Kotlin), `HttpClient` (C#), `URLSession` (Swift), `reqwest` (Rust). Reuse pooled connections, HTTP/2 where available.
- **Auth layer**: pluggable `AuthenticationProvider`. Default provider is chosen by config. Multiple providers can be chained (e.g. API key + workspace impersonation header).
- **Serialization**: JSON only in v1; content-negotiated for future protobuf/msgpack. Discriminated unions map to sealed classes / tagged enums where the language supports them.
- **Middleware/Interceptors**: ordered chain, each middleware may short-circuit, retry, or annotate the request. Signature is identical across languages so cross-team engineers can port fixes.
- **Plugin system**: users register plugins (e.g. OpenTelemetry, custom auth). Plugins are versioned against the core SDK's public API surface.
- **Configuration**: builder pattern; immutable after `build()`. Overridable per-request via a lightweight `RequestOptions`.
- **Dependency Injection**: constructor injection for the core, no service-locator or global singleton; makes testing and multi-tenant use straightforward.

---

## 5. Authentication

| Mode | When to use | SDK behavior |
|---|---|---|
| API Keys | Server-to-server, personal automation | Reads from `DOCTOOLS_API_KEY` env var or explicit config; sent as `Authorization: Bearer dtk_live_...`. Never logged. |
| Bearer Tokens | End-user session on server | Caller supplies token; SDK does not persist. |
| OAuth 2.1 | Third-party apps / marketplace | Built-in PKCE flow helper, refresh token rotation, token cache with pluggable storage (memory default, keychain for mobile). |
| JWT | Signed service tokens | Verifies `iss`, `aud`, `exp` before use; refuses `alg=none`. |
| Session Authentication | Browser-side SDK only | Uses the existing Supabase auth cookie/localStorage session; never available in server SDKs. |
| Service Accounts | Machine identities inside customer infra | API key backed by scoped role; SDK supports mTLS + JWT-bound tokens (phase 3). |
| Environment Variables | Default resolution order | `DOCTOOLS_API_KEY`, `DOCTOOLS_BASE_URL`, `DOCTOOLS_ENVIRONMENT`. Zero-config for CI. |
| Credential Rotation | All modes | `AuthenticationProvider` exposes `refresh()` and an `onRotate` hook so long-lived clients pick up new secrets without restart. |

Rules:
- Secrets never appear in `toString()`, logs, telemetry, or error messages (redacted to prefix + `***`).
- OAuth flows use PKCE mandatorily; implicit flow is not implemented.
- All auth providers surface a stable `identity()` for observability without leaking the secret.

---

## 6. Request & Response Engine

- **Request Builder**: type-safe method signatures generated from OpenAPI operations. Path params, query params, headers, and bodies are validated at compile time in typed languages and at construction time in dynamic languages.
- **Automatic Headers**: `User-Agent: doctools-sdk-<lang>/<ver> (<runtime>; +<repo-url>)`, `X-SDK-Language`, `X-SDK-Version`, `X-Request-Id` (client-generated ULID), `Accept: application/json`, `Content-Type` per body.
- **Query Parameters**: normalized (arrays as repeated keys unless spec says otherwise), booleans as `true`/`false`, timestamps as RFC 3339 UTC.
- **Request Validation**: schema-level required-field enforcement client-side; server remains source of truth.
- **Response Parsing**: strict typing with an escape hatch (`response.raw`). Unknown fields are preserved (forward-compat).
- **Retry Logic**: exponential backoff base 250 ms, factor 2, cap 8 s, full jitter, default 3 attempts. Idempotent methods (`GET`, `PUT`, `DELETE`, plus any mutation carrying `Idempotency-Key`) retry on network errors, `408`, `409` (opt-in), `425`, `429`, `5xx` except `501`.
- **Timeout Handling**: separate connect / read / total timeouts (default 10s / 60s / 90s). Overridable per request.
- **Idempotency**: SDK auto-generates `Idempotency-Key` (ULID) for `POST` operations flagged idempotent in the spec (`x-idempotent: true`). Users may override.
- **Rate Limit Handling**: respects `Retry-After` (seconds or HTTP-date). Emits a `RateLimitApproaching` event when `RateLimit-Remaining/RateLimit-Limit < 10%`.

---

## 7. Error Handling

Hierarchy (identical shape per language, adapted to idioms):

```text
DocToolsError
 ├── ConfigurationError
 ├── NetworkError            (connect, DNS, TLS)
 ├── TimeoutError
 ├── ApiError                (base for 4xx/5xx)
 │    ├── ValidationError    (400 + problem code)
 │    ├── AuthenticationError(401)
 │    ├── PermissionError    (403)
 │    ├── NotFoundError      (404)
 │    ├── ConflictError      (409)
 │    ├── RateLimitError     (429; carries retry_after)
 │    └── ServerError        (5xx; carries request_id)
 └── StreamingError
```

Every `ApiError` carries: `status`, `code`, `message`, `request_id`, `docs_url`, `retryable: bool`, and the parsed `problem+json` body. Retryable errors are marked so user middleware can decide policy.

---

## 8. Developer Experience

- **Fluent APIs**: `client.tools.list({ limit: 50 }).autoPaginate()` reads naturally in every language.
- **Auto Completion**: generated `.d.ts` / `.pyi` / stubs shipped in every package.
- **Typed Models**: discriminated unions for polymorphic payloads; enums for closed sets; `unknown`/`Any` for open extension fields.
- **Configuration Wizard**: `npx @doctools/init` (phase 2) scaffolds env vars, sample call, and links to docs.
- **CLI Support** (phase 3): `doctools` CLI wraps the TS SDK; ships as a single binary via `pkg`/`bun compile`/`pyoxidizer`.
- **Code Samples**: every endpoint in every SDK gets a runnable sample generated from OpenAPI `x-code-samples`.
- **Documentation Generation**: TypeDoc, pdoc, phpDocumentor, godoc, javadoc, DocC, KDoc, rustdoc; unified into the docs site under `/developers/sdk/<lang>`.
- **IDE Integration**: JSON schema for config files, VS Code snippet pack, JetBrains live templates.

---

## 9. Relationships

| Module | Relationship |
|---|---|
| API Platform / Public REST API | Sole consumer; SDK contract == OpenAPI contract. |
| API Keys | Default auth provider; SDK never sees plaintext secret beyond process memory. |
| Webhooks | `WebhookHelper` verifies signatures and dispatches typed events. |
| Integrations | Third-party integrations built on this platform use the SDK. |
| Analytics | SDK sends opt-in telemetry into the analytics pipeline. |
| Billing | SDK exposes metered endpoints; adds `X-Idempotency-Key` for billable mutations. |
| Users / Organizations | SDK exposes workspace switch header `X-Workspace-Id`. |
| Dashboard | Dashboard uses the JS SDK internally to avoid duplicating logic. |
| Administration | Admin-scoped operations require role check server-side; SDK does not gate. |
| Future AI Platform | Streaming + tool-call helpers; shares transport with core SDK. |

---

## 10. REST API Integration

Every current and future API surface is exposed via a namespaced resource on the client, generated 1:1 from OpenAPI tags:

```text
client.auth        client.users       client.organizations
client.billing     client.analytics   client.storage
client.media       client.webhooks    client.integrations
client.tools       client.ai (future)
```

Rules:
- One namespace per OpenAPI tag.
- Method name === `operationId` in camelCase / snake_case per language.
- Nested resources (e.g. `client.organizations.members`) mirror URL hierarchy.
- Streaming endpoints get an extra `stream()` variant returning an async iterable.
- Deprecated endpoints emit a runtime warning once per process and are marked with language-native deprecation attributes.

---

## 11. SDK Package Structure

Canonical layout (adapted to each language's conventions):

```text
sdk-<lang>/
  src/
    client/          # SdkClient entry point + factories
    authentication/  # Providers (ApiKey, OAuth, ServiceAccount, ...)
    configuration/   # Config builder + validation
    models/          # Generated typed models (DTOs, enums, unions)
    services/        # Generated resource classes (users, billing, ...)
    requests/        # RequestBuilder + serialization
    responses/       # ResponseWrapper + deserialization
    pagination/      # Cursor + offset iterators
    streaming/       # SSE / chunked / WebSocket consumers
    middleware/      # Auth, retry, rate-limit, telemetry, logging
    errors/          # Exception hierarchy + mappers
    utilities/       # ULID, backoff, redaction, clock, base64
  tests/
    unit/            # Pure-logic tests, no network
    integration/     # Hits a mock server generated from OpenAPI
    contract/        # Pact-style contract tests vs live sandbox
    fixtures/
  examples/          # Runnable snippets per resource
  documentation/     # Language-specific docs, migration notes
  package manifest   # package.json / pyproject.toml / go.mod / etc.
  CHANGELOG.md
  LICENSE (MIT)
  SECURITY.md
```

Purpose of each directory:
- `client/`: single public entry point; keeps the surface area small.
- `authentication/`: isolates credential handling for audit.
- `configuration/`: validated, immutable config; the only place env vars are read.
- `models/`: generated, never hand-edited; forward-compatible.
- `services/`: generated method-per-endpoint classes.
- `requests/` + `responses/`: transport-agnostic representation, enabling protocol swap (REST -> gRPC).
- `pagination/` + `streaming/`: shared abstractions so users learn once.
- `middleware/`: extension point; user plugins live here.
- `errors/`: single import for exception handling.
- `utilities/`: internal helpers, not part of the public API.
- `tests/`, `examples/`, `documentation/`: DevEx and CI.

---

## 12. Validation Rules

- **Configuration**: base URL must be https except localhost; timeouts > 0; retry `max_attempts` in `[1, 10]`; user-agent suffix is a printable ASCII short string.
- **Authentication**: API keys match `^dtk_(live|test)_[A-Za-z0-9]{16,}$`; OAuth scopes are validated against a generated enum; tokens with expired `exp` are refused pre-flight.
- **Requests**: required fields present; enum values in range; string length caps; UUID/ULID format; date-time is RFC 3339.
- **Responses**: status code is one declared in the spec; content type matches; unknown enum members become a typed `Unknown` variant rather than throwing.
- **Pagination**: `limit` clamped to server maximum; cursor is opaque and never inspected.
- **Streaming**: heartbeat interval bounds; reconnect on transport error with capped backoff.
- **Retry Policies**: budget cannot exceed total timeout; retryable set must be a subset of the allowed list.
- **Metadata**: `X-SDK-*` headers are ASCII-only and length-bounded.

---

## 13. Security

- **Credential Storage**: SDK holds credentials in process memory only. Mobile SDKs use Keychain (iOS) / Keystore (Android). No filesystem writes by default.
- **Sensitive Data**: request/response bodies passed through a redactor that masks any field named `password`, `secret`, `token`, `authorization`, `set-cookie`, plus user-registered patterns before logging.
- **Token Rotation**: `AuthenticationProvider.refresh()` is idempotent and coalesces concurrent refreshes (single-flight).
- **RBAC Integration**: SDK never enforces RBAC; it forwards `X-Workspace-Id` and lets `has_role`/`has_permission` decide server-side. Errors are surfaced as `PermissionError`.
- **Secure Defaults**: TLS 1.2+, verify hostnames, no plaintext HTTP outside localhost, retries only on idempotent methods, timeouts always set.
- **Request Signing** (phase 3): HMAC-SHA256 signing for webhook-outbound and enterprise API modes; canonical string form matches the webhooks module.
- **Certificate Validation**: system trust store; pluggable CA bundle for enterprise proxy; certificate pinning available opt-in for mobile.
- **OWASP API Security**: covers API1 (auth), API2 (auth flaws), API3 (data exposure via redaction), API4 (rate limiting via handler), API7 (SSRF, disallow non-https base URLs), API8 (SSRF/redirect controls: no cross-origin redirects across schemes), API9 (asset mgmt via version headers), API10 (unsafe consumption via TLS + response schema validation).

---

## 14. Performance

- **Connection Pooling**: pooled HTTP client per `SdkClient` instance; sensible defaults (e.g. 20 idle, 100 max).
- **HTTP Keep-Alive**: enabled; HTTP/2 preferred when server supports.
- **Caching**: opt-in ETag / `If-None-Match` support with pluggable cache (in-memory LRU default).
- **Compression**: `Accept-Encoding: gzip, br`; request bodies gzip-compressed above 4KB when server advertises support.
- **Streaming**: SSE for AI + long-polling replacement; async iterables backpressure-aware.
- **Lazy Loading**: resource namespaces instantiated on first access to keep startup cheap.
- **Batch Requests**: `client.batch([...])` for endpoints that expose bulk operations; falls back to parallel calls capped by a semaphore otherwise.
- **Parallel Processing**: pagination iterators expose `parallel(n)` for concurrent page fetch when order is not required.

Targets: SDK overhead (excluding network) < 2 ms p95 per call; SDK cold-start < 50 ms in TS/Python.

---

## 15. Monitoring

Opt-in telemetry (default off in server SDKs, prompted in CLI). When enabled the SDK reports:

- `sdk.usage{lang, version, method, workspace_hash}` counter.
- `sdk.api_calls{status_class}` counter.
- `sdk.error_rate{class}` counter.
- `sdk.retry_rate{reason}` counter.
- `sdk.auth_failures{reason}` counter.
- `sdk.latency_ms{method}` histogram (client-observed).
- `sdk.version_active{lang, version}` gauge (daily heartbeat).

Telemetry uses the platform's own analytics endpoint (`/v1/telemetry/sdk`) with sampled writes. Payload is aggregated and PII-free (workspace_hash = SHA-256(workspace_id, per-day salt)).

---

## 16. Logging & Diagnostics

- **SDK Logs**: pluggable logger interface; default is no-op in prod, structured (JSON) in debug mode.
- **Request/Response Logs**: enabled only in debug mode; bodies redacted per rules in section 13.
- **Authentication Logs**: log identity only (`api_key_prefix`, `oauth_client_id`), never secrets.
- **Retry Logs**: attempt number, reason, delay, next attempt time.
- **Debug Mode**: `DOCTOOLS_DEBUG=1` or `client.setDebug(true)`; emits to stderr with request id for correlation with server logs.
- **Telemetry**: see section 15.
- **Audit Logs**: server-side only; SDK forwards `X-Request-Id` so audit trails can be joined.

---

## 17. Event-Driven Architecture

The SDK emits typed lifecycle events on an internal event bus (consumable via `client.on(event, handler)`):

| Event | Payload | Typical consumers |
|---|---|---|
| `sdk.initialized` | `{version, lang, config_hash}` | Telemetry, logging |
| `auth.completed` | `{provider, identity}` | Diagnostics |
| `request.sent` | `{method, path, request_id}` | Tracing (OpenTelemetry span start) |
| `response.received` | `{status, duration_ms, request_id}` | Tracing (span end), metrics |
| `retry.triggered` | `{attempt, reason, delay_ms}` | Alerting on chronic retries |
| `ratelimit.reached` | `{retry_after_ms, endpoint}` | Backpressure, UI feedback |
| `webhook.received` | `{event_type, id}` | User business logic |
| `stream.started` / `stream.stopped` | `{id, endpoint, reason?}` | Reconnect logic, UI |

Consumers may be built-in (OpenTelemetry plugin, telemetry uploader) or user-registered. Delivery is synchronous within the SDK process, best-effort, and never blocks the request path on user handler failure.

---

## 18. Documentation Strategy

- **API Reference**: generated from OpenAPI, published at `/developers/reference`.
- **SDK Reference**: per-language, generated via native doc tools, published at `/developers/sdk/<lang>`.
- **Code Samples**: every endpoint × every SDK, generated and CI-tested against a mock server.
- **Quick Start Guides**: one page per language, target TTFSC under 10 minutes.
- **Migration Guides**: authored for every major version bump; changelogs cross-linked.
- **Release Notes**: generated from Conventional Commits and hand-curated highlights.
- **Changelog**: `CHANGELOG.md` in each package, Keep-a-Changelog format.
- **Interactive Playground**: Stackblitz/CodeSandbox templates per language, plus a hosted REPL for TS/Python (phase 3).

---

## 19. Release & Versioning

- **Semantic Versioning 2.0**: MAJOR (breaking), MINOR (additive), PATCH (fix). Applies to the SDK, not to the underlying API version (`/v1/`).
- **Release Channels**: `latest` (stable), `next` (release candidates), `canary` (per-commit prereleases from `main`).
- **Backward Compatibility**: enforced by a CI job that diffs the previous published `.d.ts`/`.pyi`/`api.json` against the new one; breaking diffs require a MAJOR bump label on the PR.
- **Deprecation Policy**: minimum 6 months from deprecation warning to removal; runtime warnings + docs + `Sunset` header awareness.
- **Automated Releases**: Changesets (JS), semantic-release adapters (Py/Go/PHP), Gradle/Maven Central + Sonatype publishing (JVM), NuGet, RubyGems, crates.io. Triggered by tag on GitHub Actions.
- **Package Signing**: npm provenance + Sigstore, PyPI attestations, Maven GPG signatures, `cosign` for container-based artifacts. Verifiable via `SECURITY.md`.
- **Dependency Management**: zero runtime deps preferred; if unavoidable, pinned upper bounds and monthly Renovate PRs; SBOM (CycloneDX) published per release.
- **CI/CD Integration**: GitHub Actions matrix (language × runtime version × OS); mandatory jobs: lint, unit, contract, compat-diff, security-scan, sign, publish.

---

## 20. Testing Strategy

- **Unit Tests**: pure logic (retry, pagination, redaction, URL builder). No network. Coverage target 90%+ for core.
- **Integration Tests**: run against a mock server auto-generated from the OpenAPI (`prism` or equivalent) so every SDK sees identical fixtures.
- **Contract Tests**: Pact-style, published contracts consumed by API team CI to prevent server-side regressions.
- **Compatibility Tests**: matrix over Node LTS versions, Python 3.10+, PHP 8.2+, Go 1.22+, Java 17/21, .NET 8, Ruby 3.2+, iOS 15+, Android 8+.
- **Performance Tests**: k6/Locust harness measuring SDK-side overhead; regression alerts on >10% p95 change.
- **Security Tests**: dependency scanning (OSV, Snyk), secret scanning, TLS/redaction unit tests, fuzzing on parser paths.
- **Regression Tests**: replay recorded interactions from prior releases against new SDK builds.
- **Cross-Language Tests**: a shared "conformance suite" (JSON scenarios) executed by every SDK's test runner to prove behavioral parity.

---

## 21. Scalability

- **Millions of Developers**: SDK is stateless client-side; no server round-trips outside API calls; telemetry sampled.
- **Multiple Languages**: shared conformance suite + shared OpenAPI keeps N languages linear cost rather than N².
- **Enterprise Customers**: private registries (Artifactory, Nexus, GitHub Packages) supported; offline install docs; SBOMs + signatures.
- **Large API Surface**: lazy resource instantiation; tree-shakable ESM builds; per-namespace subpackages for JVM (`sdk-billing.jar`) once surface exceeds 1000 methods.
- **Global Distribution**: package registries are already CDN-backed; docs on Vercel edge; regional base URLs supported via config.
- **Automated Code Generation**: single generator repo (`sdk-gen`) produces resource layer for all languages; hand-tuned core stays small.
- **Microservices Evolution**: SDK targets logical namespaces, not services, so backend can split/merge services transparently behind the gateway.
- **Long-Term API Compatibility**: `/v1/` frozen for 5 years minimum after `/v2/` GA; SDK majors follow API majors.

---

## 22. Common Anti-Patterns

| Anti-pattern | Why it hurts | How we avoid it |
|---|---|---|
| Manual HTTP calls in samples | Users copy them and skip the SDK. | Every doc snippet uses the SDK; raw HTTP shown only in the reference. |
| Inconsistent APIs across languages | Increases support burden and confuses polyglot teams. | Conformance suite + shared operationIds. |
| Weak error handling (throwing strings) | Users can't branch on error types. | Typed exception hierarchy in every language. |
| No retry strategy | Users reinvent it badly. | Retry middleware on by default with safe policy. |
| Poor versioning (0.x forever, or breaking patches) | Breaks enterprise procurement. | SemVer + compat-diff CI gate. |
| Breaking changes without deprecation | Erodes trust. | 6-month deprecation policy; `Sunset` support. |
| No documentation | Adoption collapses. | Docs generated in CI; PR blocked without changelog + samples. |
| No typed models | Loses IDE benefit. | Generated types are mandatory in typed languages. |

---

## 23. Enterprise Best Practices

- **Developer Experience**: TTFSC as a north-star metric; measured monthly.
- **SDK Design**: minimize public surface; prefer composition; hide transport details.
- **API Design**: additive-only within a major; new fields optional; enums extensible.
- **Performance**: measure client-side overhead separately from network; publish results.
- **Security**: signed packages, SBOMs, dependency provenance, zero-secret logs.
- **Scalability**: generator > hand-writing; conformance > per-language ad-hoc.
- **Maintainability**: monorepo per language with shared tooling; Conventional Commits.
- **Operational Excellence**: on-call rotation per tier-1 SDK, SLOs on release lead-time.
- **Semantic Versioning**: enforced by CI, not culture.

---

## 24. Implementation Roadmap

### Phase 1 | Foundation (Q1)
- Objectives: TS + Python SDKs shipping v1.0, API-key auth, retry, pagination, error taxonomy.
- Deliverables: `sdk-gen` repo, OpenAPI 3.1 bundle in CI, published packages, quick-start docs.
- Dependencies: Public REST API v1 stable, API Keys module GA.
- Priority: P0. Complexity: High.
- Validation: TTFSC < 10 min in TS/Py; contract tests green; SemVer gate active.

### Phase 2 | Breadth (Q2)
- Objectives: PHP, Go, Ruby SDKs; OAuth 2.1 helper; streaming (SSE); webhook helper.
- Deliverables: three new packages, `WebhookHelper` in all five SDKs, docs site refresh.
- Dependencies: OAuth server module, Webhooks module.
- Priority: P0. Complexity: High.
- Validation: cross-language conformance suite passes; signed publishing enabled.

### Phase 3 | Enterprise (Q3)
- Objectives: Java, C#, Kotlin, Swift SDKs; CLI toolkit; certificate pinning; private registry docs.
- Deliverables: JVM + CLR + mobile packages, `doctools` CLI, SBOMs + signatures for all.
- Dependencies: Service accounts, enterprise auth.
- Priority: P1. Complexity: High.
- Validation: enterprise customer pilot; mobile background flows verified.

### Phase 4 | Advanced Protocols (Q4)
- Objectives: WebSocket SDK, gRPC SDK, AI streaming primitives (tool calls).
- Deliverables: AsyncAPI 3.0 spec, generator support, protocol capability flags.
- Dependencies: AI Platform module, real-time services.
- Priority: P1. Complexity: Medium.
- Validation: latency + throughput targets met; sample AI agent app.

### Phase 5 | Ecosystem (Year 2)
- Objectives: GraphQL SDK, Rust/Elixir/Dart, plugin marketplace, low-code SDK generator, AI-assisted code gen.
- Deliverables: plugin registry, generator UI, LLM-based sample generator.
- Priority: P2. Complexity: Medium.
- Validation: third-party plugins published; generator produces working sample apps.

---

## 25. Future Readiness

- **AI SDK**: streaming tool-calls, function schemas from OpenAPI, cost + token accounting.
- **GraphQL SDK**: generated from a persisted-query manifest; shares auth + transport.
- **gRPC SDK**: shares `RequestBuilder` abstraction; protobuf models under `models/`.
- **WebSocket SDK**: reconnection, resume tokens, backpressure via async iterables.
- **AsyncAPI Support**: unifies webhook + streaming + WebSocket definitions.
- **OpenAPI Code Generation**: `sdk-gen` is the single generator; template-per-language, spec-per-service.
- **Plugin Marketplace**: signed plugins with a manifest declaring the core version range they target.
- **CLI Toolkit**: `doctools` CLI as a first-class SDK consumer; distributed via Homebrew, Scoop, apt, npx.
- **Low-Code SDK Generator**: UI to pick endpoints/scopes/language and get a scoped mini-SDK for internal use.
- **AI-Assisted Code Generation**: LLM produces language-native samples from OpenAPI + user intent, validated against the mock server before publish.

Every future protocol reuses the core (config, auth, middleware, errors, telemetry) so scope grows without doubling maintenance cost.
