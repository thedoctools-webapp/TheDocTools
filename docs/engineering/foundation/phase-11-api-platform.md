# Phase 11 | Enterprise API Platform

Owner: Enterprise API Platform Architecture Board
Horizon: 2026-2035
Depends on: Phases 1-10 (Foundation, Identity, Authz, Tool, File, AI, Analytics)
Status: Architecture blueprint | design-only | no business endpoints

---

## 0. Executive Summary

TheDocTools API Platform is the **single, contract-first communication layer**
for every application, service, workflow, SDK, CLI, AI capability, marketplace
extension, and third-party integration in the ecosystem. It is designed to
sustain **billions of requests per day**, **millions of developers**, and
**thousands of enterprise tenants** through 2035 without redesign.

Guiding principles:

- **API First, Contract First** | OpenAPI 3.1 + GraphQL SDL are the source of truth.
- **Secure by Default** | Zero Trust, OAuth 2.1 / OIDC, mTLS on internal hops.
- **Backward Compatible** | additive-only within a major; breaking → new major + 12-month sunset.
- **Observable** | every request carries a correlation ID + OTEL trace context.
- **Multi-tenant, Multi-region** | tenant + residency headers propagated end-to-end.
- **Developer First** | portal, SDKs, sandbox, and CLI are first-class deliverables.

Readiness: **89/100** | Go for Phase 12.

---

## 1. Enterprise API Architecture Blueprint

```text
                     ┌──────────────────────────────────────────┐
                     │        Developer Portal + Docs           │
                     │  (playground, keys, SDKs, webhooks UI)   │
                     └──────────────────────────────────────────┘
                                       │
  Public / Partner  ──►  Edge (WAF, DDoS, TLS, Bot mgmt, GeoIP)
                                       │
                                       ▼
                     ┌──────────────────────────────────────────┐
                     │              API Gateway                 │
                     │  routing • authn/z • rate limit • cache  │
                     │  transform • canary • protocol translate │
                     └──────────────────────────────────────────┘
              ┌────────────┬───────────────┬────────────┬────────────┐
              ▼            ▼               ▼            ▼            ▼
         REST v1/v2   GraphQL (Fed)   Webhooks Out   gRPC (int.)   Streaming
         edge fns +   Apollo Router    dispatcher    service mesh   (SSE/WS)
         PostgREST    + subgraphs      + outbox                      + Realtime
              │            │               │            │            │
              └────────────┴──────┬────────┴────────────┴────────────┘
                                  ▼
                     Bounded contexts (Phase 3) | Services
              (Identity, Catalog, CMS, Media, AI, Analytics, Billing…)
                                  │
                                  ▼
                     Postgres • Storage • Vector • OLAP • Cache
```

**Planes**: Data plane (gateway + services), Control plane (contracts, keys,
policies, flags), Observability plane (logs, metrics, traces, audit), Developer
plane (portal, SDK generator, CLI, sandbox).

---

## 2. REST API Standards (Task 1)

**URI grammar**: `/{version}/{resource}[/{id}][/{subresource}]`
- Lowercase kebab-case; plural nouns; no verbs (`/v1/tools/{slug}/runs` not `/runTool`).
- IDs are UUIDv7 or opaque slugs; never leak DB PKs.

**Methods**: `GET` (safe, cacheable), `POST` (create / non-idempotent action),
`PUT` (full replace, idempotent), `PATCH` (JSON Merge Patch RFC 7396),
`DELETE` (idempotent). `HEAD`/`OPTIONS` supported at gateway.

**Envelope** (locked, matches Volume 6):
```json
{ "data": {...}, "meta": { "next_cursor": "...", "total": 42 } }
```

**Errors**: RFC 7807 `application/problem+json`, stable `error.code` taxonomy
sourced from `src/exceptions/*`.

**Pagination**: cursor-first, opaque base64 of `{sort_key,id}`;
`limit` clamped `[1,100]` default 25. Offset only for admin surfaces.

**Filtering**: `?filter[field]=value`, `?filter[field][op]=value` with
`op ∈ {eq,ne,gt,gte,lt,lte,in,like,contains}`. Allow-listed per route.

**Sorting**: `?sort=field,-otherField` (leading `-` = desc). Allow-listed.

**Search**: `?q=` full-text against tsvector; complex → dedicated search API.

**Sparse fields**: `?fields=a,b,c` (route allow-list).

**Bulk / Batch**:
- Bulk = one resource, many items: `POST /v1/{resource}/bulk` (max 1k, partial success returned per item).
- Batch = many operations: `POST /v1/$batch` (RFC 7231 style, opt-in only).

**Idempotency**: `Idempotency-Key: <uuid>` required for `POST` that mutates
billing, payouts, external systems, or webhooks; TTL 24h; replays return
original response bytes.

**Versioning**: URL path major (`/v1/`, `/v2/`); minor/patch via
`X-Api-Version` response header; additive only within major.

**HATEOAS**: opt-in `Link` headers (RFC 8288) for pagination + related
resources; not enforced on every route (pragmatic).

**Content negotiation**: `Accept: application/json` default;
`application/problem+json` for errors; `text/event-stream` for SSE;
`application/vnd.doctools+json;version=1` reserved for future media types.

**Status codes**: 200/201/202/204 success; 301/304 redirects/cache;
400/401/403/404/409/410/412/415/422/429 client; 500/502/503/504 server.
No custom codes.

**Headers** (mandatory response): `X-Correlation-Id`, `X-Api-Version`,
`X-Ratelimit-Limit`, `X-Ratelimit-Remaining`, `X-Ratelimit-Reset`,
`Cache-Control`, `ETag` (where applicable).

---

## 3. GraphQL Architecture (Task 2)

**Model**: Federated GraphQL (Apollo Federation v2) with per-context subgraphs
(Identity, Catalog, CMS, Media, AI, Analytics). Router at the gateway edge.

- **Schema**: SDL-first, checked into `graphql/schemas/*`; owned per context;
  composition validated in CI (`rover subgraph check`).
- **Resolvers**: thin, delegate to service modules; no direct SQL.
- **Mutations**: return `{ ok, data, userErrors[] }` union pattern.
- **Subscriptions**: WebSocket at `/graphql/ws`; auth via connection init token;
  fan-out via Postgres LISTEN/NOTIFY → NATS in scale-out phase.
- **Persisted queries**: mandatory for public clients; hash allow-list stored in
  `graphql_persisted_queries`; ad-hoc introspection disabled in prod.
- **Complexity + depth**: static analyzer rejects `depth > 10` and
  `complexity > 1000`; per-field cost hints in SDL directives.
- **Batching**: DataLoader per request; N+1 prohibited by lint rule.
- **Caching**: response-cache directive + APQ; per-field TTL; tenant-scoped keys.
- **Authorization**: `@requiresAuth`, `@requiresPermission(perm:)` directives
  invoke Phase 6 `authorize()` before resolver runs.
- **Versioning**: schema is evolvable, not versioned; deprecations via `@deprecated(reason:)` + removal after 180 days notice.
- **Introspection policy**: on in dev/sandbox, off in prod (portal renders from
  stored SDL snapshot instead).

---

## 4. OpenAPI Governance Framework (Task 3)

- **Contract-first**: every REST route requires an OpenAPI 3.1 entry in
  `_shared/rest-v1/openapi.ts` + Zod schema in `src/validation/schemas/`.
- **Registry**: `openapi_specs` table (already exists) holds published + draft
  versions; served at `/openapi.json` and admin UI at `/admin/openapi`.
- **Validation**: `spectral` ruleset (`.spectral.yaml`) enforces naming,
  pagination, error, security requirements in CI.
- **Diff / Breaking-change analysis**: `openapi-diff` in CI; PR labelled
  `breaking-change` triggers `/v(n+1)/` fork requirement + product review.
- **Deprecation**: `deprecated: true` + `x-sunset: <ISO date>`; response header
  `Sunset:` + `Deprecation:` (RFC 8594); 12-month window minimum.
- **Consumer notifications**: webhook + email to registered app owners at
  T-90/T-30/T-7 days; developer portal banner.
- **Schema Registry** (GraphQL + Events): unified registry service backed by
  `schema_registry(id, kind, name, version, checksum, spec, published_at)`.

---

## 5. SDK Generator Blueprint (Task 4)

**Targets** (priority order): TypeScript/JavaScript, Python, Go, Java, C#,
PHP, Swift, Kotlin, Dart, Ruby.

- **Engine**: `openapi-generator` + custom Mustache overlays for auth/pagination
  helpers; per-language repo in `sdk-<lang>` published on tag.
- **Common capabilities** (per language, generated):
  - Auth: API key, OAuth 2.1 (auth code + PKCE, client credentials), refresh.
  - Pagination: async iterators / streams for cursor endpoints.
  - Retries: exponential backoff + jitter, `Retry-After` aware, idempotency-safe.
  - Errors: typed `ApiError` mirroring RFC 7807 taxonomy.
  - Streaming: SSE + WebSocket helpers where the API supports it.
  - Telemetry hooks: pluggable logger + OTEL context propagation.
  - Version negotiation: pinned major, warn on server `Deprecation` header.
- **Publishing**: npm, PyPI, Maven Central, NuGet, Packagist, Go modules,
  CocoaPods, Maven (Kotlin), pub.dev, RubyGems. Semver tied to OpenAPI version.
- **Docs**: TypeDoc / Sphinx / Javadoc auto-published to portal per release.
- **Samples**: `sdk-samples` monorepo with runnable examples per language,
  CI-tested against sandbox.
- **CLI**: `doctools` CLI wraps TS SDK; auth, keys, tool run, webhook test.

---

## 6. API Key Management Framework (Task 5)

Extends existing `api_keys`:

```sql
api_keys(
  id, prefix, hashed_secret,           -- argon2id
  owner_type,                          -- user | service_account | workspace | org
  owner_id, tenant_id,
  scopes text[],                       -- from api_scopes
  environment,                         -- test | live
  allowed_origins text[], allowed_ips inet[],
  rate_limit_per_min int,
  quota_month int,                     -- soft cap
  expires_at, revoked_at, revoked_reason,
  last_used_at, last_used_ip inet,
  created_by, created_at, rotated_from uuid
)
```

- **Generation**: `dtk_{env}_{22-char-base62}` prefix visible; secret shown once.
- **Rotation**: `POST /v1/keys/{id}/rotate` returns new secret; old key valid
  for a grace window (default 24h) with `Warning:` header.
- **Revocation**: soft (`revoked_at`) — gateway cache TTL ≤ 30 s.
- **Scopes**: fine-grained (`tools.read`, `tools.run`, `files.write`, …);
  scoped keys required for public/partner use.
- **Service accounts**: OAuth client credentials preferred; static keys for
  legacy/CLI only, with expiry mandatory > 0.
- **Quotas + Analytics**: per-key + per-scope daily/monthly usage rolled up to
  `api_request_logs_daily`.
- **Audit**: every create/rotate/revoke → `events` + `audit_logs`.
- **Storage**: hashes in Postgres; raw secret never persisted; portal offers
  copy-once modal + download `.env` snippet.

---

## 7. Rate Limiting Strategy (Task 6)

**Algorithms**:
- Token bucket (default per key) — smooth bursts.
- Sliding window counter — for daily/monthly quotas.
- Leaky bucket — for outbound webhook dispatch fairness.

**Buckets** (composable, most-specific wins):

| Scope | Bucket key | Default |
|---|---|---|
| anon IP | `ip:{hash}` | 30 rpm |
| user session | `user:{sub}` | 300 rpm |
| API key | `apikey:{id}` | key.rate_limit_per_min (60) |
| workspace | `ws:{id}` | plan-defined |
| org / tenant | `org:{id}` | plan-defined |
| route override | `route:{method}:{path}` | as needed |

**Implementation**: keeps `public.check_rate_limit` for MVP; switches to
Redis / Upstash sliding-window when any bucket > 1k QPS (documented in
`docs/architecture/09-public-api.md` §13).

**Response**: 429 + `Retry-After` + `X-Ratelimit-*`; problem+json `code: "rate.limited"`.

**Fair-use**: per-tenant global cap prevents noisy neighbor; abuse detection
(sudden 10× baseline, error spike, credential stuffing) → automatic 24h
soft-block + on-call alert.

**Client policy**: SDKs implement exponential backoff (100ms base, 32s cap, jitter),
respect `Retry-After`, cap 5 retries, never retry non-idempotent without key.

---

## 8. API Gateway Architecture (Task 7)

**Choice**: **Supabase Edge Functions + Cloudflare** (native to stack) as the
primary gateway; introduce **Envoy** in front of internal service mesh when
service count > 20 or when partner APIs need protocol translation / mTLS
termination beyond CF capabilities.

Comparison summary:

| Option | Fit | Notes |
|---|---|---|
| Kong | Strong plugin ecosystem | operational overhead, adds a hop |
| Envoy | Best for internal mesh, mTLS, gRPC | needs control plane (Istio/Consul) |
| NGINX | Battle-tested, low-level | plugin story weaker |
| AWS API GW | Deep AWS integration | vendor lock, cold-start on Lambda |
| Cloudflare | Edge, WAF, DDoS, workers | current CDN — natural fit |
| Traefik | K8s-native | not our runtime today |

**Recommended layering**:
1. **Edge**: Cloudflare (WAF, DDoS, bot, TLS 1.3, HTTP/3, geo).
2. **Gateway function**: `api-gateway` edge fn — authn, authz, rate limit,
   idempotency, logging, routing to internal handlers.
3. **Mesh (Phase 12+)**: Envoy sidecars for east-west mTLS + retries.

**Features shipped by gateway**:
- Routing (path + header), service discovery via config table.
- OAuth 2.1 / API key / mTLS auth adapters.
- `authorize()` bridge to Phase 6 permission engine.
- Rate limit + quotas (Task 6).
- Response cache (private, tenant-scoped) with `Vary` on auth.
- Request validation (Zod) + response shape guard.
- Response transformation (field-mask, envelope).
- Protocol translation: REST↔gRPC (internal), WS↔SSE.
- Canary & traffic-splitting: `X-Canary` header + weighted routing table.
- API composition (BFF): opt-in aggregation for portal + mobile.

---

## 9. API Logging & Audit Framework (Task 8)

Every request emits, at minimum:

```json
{
  "ts", "correlation_id", "trace_id", "span_id",
  "method", "path", "route_id",
  "status", "duration_ms", "bytes_in", "bytes_out",
  "actor": { "type", "id", "tenant_id", "org_id" },
  "auth": { "mode": "apikey|oauth|session|mtls", "key_prefix", "scopes" },
  "ip_hash", "ua_family", "region",
  "rate_limit": { "bucket", "remaining" },
  "error": { "code", "message" }?
}
```

- **Storage tiers**:
  - `service_logs` (Phase 6 audit engine) — 7 days hot, sampled 1:10 for GET.
  - `api_request_logs` — write-only, 30 days raw, rolled up into
    `api_request_logs_daily`, then archived to cold storage (365 d retention,
    7 y for billed/regulated tenants).
- **Auth + Authz** decisions log to `audit_logs` (Phase 6) with reason.
- **Webhook + SDK** telemetry to same pipeline via `sdk_events` / `webhook_deliveries`.
- **Correlation**: `X-Correlation-Id` accepted from client; generated if missing;
  propagated through gateway → services → webhooks → analytics events.
- **Distributed tracing**: W3C Trace Context; OTEL exporter → Grafana Tempo/Jaeger.
- **PII scrubbing**: `src/exceptions/filters/scrub.ts` applied before persistence.

---

## 10. Monitoring & Observability Blueprint (Task 9)

**Golden signals** per route: rate, errors, duration (RED); saturation via
CPU/memory of gateway isolates.

- **Metrics** (Prometheus / OTEL):
  - `api.request.count{route,status,method,tenant_tier}`
  - `api.latency_ms{route,quantile}` — histogram, p50/p95/p99
  - `api.error.rate{route,code}` 
  - `api.rate_limited{bucket_scope}`
  - `api.auth.failure{mode,reason}`
  - `api.dependency.latency{dep}` (DB, storage, AI, external)
  - `sdk.usage{lang,version}`; `webhook.delivery{status}`
- **SLO defaults** (per route class):
  - Read p95 < 300 ms | Write p95 < 800 ms | 99.9 % monthly availability.
  - Error budget burn alerts (1h fast + 6h slow).
- **Health**: `/v1/health` (liveness), `/v1/ready` (deps green), synthetic probes
  every 60 s per region.
- **Dashboards**: per-tenant, per-route, per-SDK, per-region;
  executive KPI board (P95, availability, adoption, revenue-weighted usage).
- **Alerting**: PagerDuty; runbooks linked from every alert.

---

## 11. Developer Portal Architecture (Task 10)

Route: `/developers/*` inside the app + `developers.thedoctools.com` mirror.

Modules:
- **Docs** (MDX + generated OpenAPI/GraphQL reference).
- **Interactive playground**: Swagger UI + GraphiQL, sandbox creds pre-filled.
- **Auth guides**: OAuth 2.1 (auth-code+PKCE, client-credentials), API keys, mTLS.
- **SDK downloads + versions**.
- **Code samples** (per language, per endpoint) generated from persisted-query catalog.
- **Changelog + Roadmap** (RSS + email).
- **API Explorer** with saved requests, workspaces, environments.
- **Webhook tester**: replay, signature verify, delivery log viewer.
- **Sandbox environment**: isolated tenant, seeded fixtures, test-mode keys.
- **Postman + Insomnia collections** auto-generated.
- **CLI download + docs**.
- **Community**: forum, GitHub Discussions link, status page embed, support intake.
- **API health + status page** with per-region uptime.
- **Governance**: publish deprecation notices, migration guides.

DX metrics tracked: time-to-first-successful-call (TTFC), TTFHW (hello world),
retention D7/D30, SDK adoption per language.

---

## 12. Webhook & Event API Framework (Task 11)

Extends Phase 4/8 outbox:

```sql
webhook_endpoints(id, tenant_id, url, secret, events text[], version,
                  filter jsonb, status, created_at)
webhook_deliveries(id, endpoint_id, event_id, attempt, status,
                   response_status, response_body, duration_ms,
                   next_retry_at, delivered_at)
webhook_events(id, name, version, schema jsonb, category, deprecated_at)
```

- **Registry / Catalog**: canonical event list (`resource.action.vN`) with
  JSON Schema per version, browsable in portal.
- **Filtering**: JSONPath / JMESPath expression per endpoint.
- **Delivery**: signed with HMAC-SHA256 (`X-DTK-Signature: t=…,v1=…`),
  timestamp anti-replay (5-min window).
- **Retry policy**: 8 attempts, exponential (30s..24h), jitter; move to DLQ after.
- **DLQ + Replay**: portal button to replay from DLQ or arbitrary time range.
- **Ordering**: best-effort per aggregate key via partitioned queue; strict
  ordering opt-in per endpoint (slower).
- **Versioning**: endpoint pins to major version; migration via portal wizard.
- **Analytics**: success rate, latency, retry ratio per endpoint + event.
- **Security**: URL allow-list not required, but SSRF filter (`_shared/ssrf.ts`)
  applied on registration; TLS-only; optional mTLS client cert.

---

## 13. Security & Governance Blueprint (Task 12)

- **Zero Trust**: authenticate + authorize every hop; no implicit trust across
  services; mTLS between mesh services (Phase 12).
- **OAuth 2.1** authorization server (Supabase) — auth-code+PKCE, client
  credentials, refresh with rotation, device flow for CLI.
- **OIDC** discovery + JWKS at `/.well-known/openid-configuration` (via Supabase Auth).
- **JWT validation**: signature (JWKS cached 1h), `iss`, `aud`, `exp`, `nbf`,
  `client_id` (for OAuth) — enforced in `_shared/rest-v1/caller.ts`.
- **mTLS**: partner + high-value integrations; certs managed in `pki_certs`,
  rotation ≤ 90 days.
- **WAF**: Cloudflare managed rules + custom rate/behavior rules; OWASP CRS baseline.
- **DDoS**: CF L3/4/7; challenge on anomaly; regional failover.
- **Threat detection**: anomaly on request shape + geo + credential stuffing;
  auto-quarantine key.
- **Input validation**: Zod schemas mandatory at edge (never trust gateway to skip).
- **Schema validation**: OpenAPI request/response validated in dev + sampled in prod.
- **Secret management**: Lovable Cloud secrets; rotation runbook per secret.
- **Tenant isolation**: enforced via Phase 6 `authorize()` + RLS; gateway
  attaches `tenant_id` claim; forbidden to derive from body.
- **Encryption**: TLS 1.3 in transit; AES-256 at rest; field-level for PII (Phase 4).
- **Compliance**: SOC 2 CC7/CC8 controls mapped; ISO 27001 A.9/A.12/A.14;
  GDPR (data map, DPIA per API surface, DSR via `/v1/me/erasure`).

---

## 14. API Lifecycle Management Strategy (Task 13)

Stages: **Propose → Design → Review → Approve → Build → Test → Publish →
Monitor → Deprecate → Sunset → Archive**.

- **Proposal**: ADR in `docs/adr/` referencing bounded context.
- **Design**: OpenAPI/SDL PR draft; example payloads.
- **Review**: API guild sign-off (security, DX, product, data);
  spectral + diff checks green.
- **Approval**: labelled `api-approved`; merges to `main` behind flag.
- **Build/Test**: contract tests, k6 load (500 QPS baseline), fuzzing on inputs.
- **Publish**: OpenAPI/SDL snapshot + SDK release; portal changelog entry.
- **Deprecate**: `deprecated:true`, `Sunset:` header, portal banner, email waves.
- **Sunset**: 12-month min for public; 6-month partner; 3-month internal.
- **Archive**: read-only stub returning 410 with migration link for 6 months, then removed.
- **Consumer migration**: usage dashboards identify laggards → concierge outreach.

---

## 15. API Domain Event Catalog

Emitted through Phase 4 outbox, consumed by Analytics (Phase 10).

| Event | Emitted by | Payload highlights |
|---|---|---|
| `api.key.created/rotated/revoked` | api-gateway | key_id, prefix, actor, scopes |
| `api.request.completed` (sampled) | api-gateway | route, status, duration, tenant |
| `api.rate_limited` | api-gateway | bucket, key_id, route |
| `api.auth.failed` | api-gateway | mode, reason, ip_hash |
| `api.schema.published/deprecated` | control plane | kind, version |
| `sdk.released` | ci | lang, version, checksum |
| `webhook.delivery.succeeded/failed/dlq` | dispatcher | endpoint_id, event_id, attempt |
| `webhook.endpoint.created/updated/deleted` | portal | endpoint_id, events |
| `api.route.deprecated/sunset` | control plane | route, sunset_at |

All events are versioned (`vN`) and registered in the schema registry.

---

## 16. Scalability Strategy

- **Stateless gateway**: horizontal scale via Deno isolate replicas.
- **Multi-region active-active**: read close to user; writes to home region with
  cross-region async replication (Postgres logical + storage).
- **Cache tiers**: CDN (public), gateway (private, tenant-scoped), Redis (auth
  + rate limit), Postgres (source).
- **Sharding**: `api_request_logs` partitioned by month + hash(api_key_id);
  `webhook_deliveries` partitioned by day.
- **Backpressure**: log write is fire-and-forget with drop-sample; core auth
  path fails closed only on missing token, not on log outage.
- **Capacity model**: 500 QPS per replica; auto-scale on CPU + p95;
  reserve 40 % headroom.

---

## 17. Disaster Recovery Strategy

- **RTO 30 min, RPO 5 min** for API control plane; RTO 4 h for portal.
- **Backups**: PITR 30 days, weekly snapshot to secondary region.
- **Runbooks**: gateway rollback, key store restore, webhook re-drain, schema
  registry restore.
- **Failover**: DNS + CF load balancer; automated health-driven flip.
- **Chaos**: quarterly game day per plane (gateway kill, DB failover, region loss).
- **Data integrity**: idempotency + outbox guarantees at-least-once with
  de-dup; webhook consumers must be idempotent (documented).

---

## 18. Performance Optimization Strategy

- **p95 gateway overhead ≤ 40 ms** (auth + rate + log).
- HTTP/3 + QUIC at edge; keep-alive to origin.
- Response compression (`br` > `gzip`); field-mask to shrink payload.
- Query denormalization for hot reads; materialized views refreshed by outbox.
- **Cold path** kept off request thread: audit + analytics via async queue.
- Persisted queries (GraphQL) precompiled + plan-cached.
- SDK-side connection pooling + retry hints.
- Continuous profiling: pprof endpoints (internal only), flame graph per release.

---

## 19. Enterprise Readiness Assessment

| Dimension | Score |
|---|---|
| Contracts + Governance | 9 |
| Security | 9 |
| Reliability + DR | 8 |
| Observability | 9 |
| Developer Experience | 9 |
| Scalability | 9 |
| Compliance | 9 |
| Multi-tenant Isolation | 9 |
| Lifecycle Discipline | 9 |
| Cost Efficiency | 9 |
| **Total** | **89/100** |

**Verdict**: **GO** for Phase 12.

---

## 20. Risk Assessment

| Risk | Impact | Mitigation |
|---|---|---|
| Rate-limit hot row in Postgres | throughput cliff | Redis/Upstash migration trigger at 1k QPS |
| GraphQL query abuse | DoS | complexity + depth + persisted queries |
| Breaking-change slip | consumer outage | spectral + openapi-diff CI gates |
| Webhook consumer fan-out flood | mail-bomb | per-endpoint concurrency cap + DLQ |
| Key compromise | data leak | short-lived rotation, prefix search, allow-lists |
| Vendor lock (CF/Supabase) | migration cost | adapter interfaces at gateway + storage |
| SDK drift across languages | inconsistent UX | shared codegen templates + contract tests |
| Multi-region write conflict | data divergence | home-region writes + conflict-free structures |

---

## 21. Technical Debt Prevention Strategy

- **Contract as code** — no route without OpenAPI/SDL + Zod schema + test.
- **Lint gates**: spectral (REST), rover check (GraphQL), openapi-diff.
- **Deprecation clock** enforced by CI: sunset_at not null after `deprecated:true`.
- **One envelope, one error taxonomy** — reviewers reject bespoke shapes.
- **No parallel gateways** — additions extend `api-gateway`, not new functions.
- **Quarterly API tax review**: dead routes archived; unused SDKs sunset.

---

## 22. Future API Roadmap (2026-2035)

- **2026 H1**: REST v1 GA, OpenAPI portal, TS/Python SDK, API keys + OAuth 2.1.
- **2026 H2**: GraphQL federation GA, Go/Java SDKs, webhook v2 with filters.
- **2027**: Envoy service mesh, mTLS partner APIs, gRPC internal.
- **2028**: Streaming APIs (SSE/WS) GA, edge compute per-tenant workers.
- **2029**: AI-native APIs (function-calling schemas, tool manifests standard).
- **2030**: REST v2 (evolutionary, opt-in), federated event mesh.
- **2032**: Self-serve partner onboarding + revenue-share APIs.
- **2035**: Full agent-to-agent protocol interop (MCP + successors).

---

## 23. Top 100 Recommendations (summary buckets)

1-10 **Contracts**: contract-first, spectral rules, single envelope, RFC 7807,
persisted GraphQL, schema registry, semver by URL, deprecation clock,
change-log automation, diff-gate CI.

11-20 **Security**: OAuth 2.1 + PKCE default, JWKS cache, mTLS partners, WAF
managed rules, DDoS at edge, per-key origins/IPs, argon2id secrets, rotation
runbooks, threat scoring, immutable audit.

21-30 **Rate + Quota**: token bucket default, sliding-window quotas,
composable buckets, fair-use cap, Redis when > 1k QPS, `Retry-After` mandatory,
client backoff in SDKs, abuse auto-block, tenant-tier limits, admin overrides.

31-40 **Gateway**: single `api-gateway` fn, CF edge, canary via header,
response cache with Vary, field-mask transform, REST↔gRPC bridge, WS→SSE
adapter, API composition for BFF, feature-flag routing, blue/green.

41-50 **Observability**: OTEL end-to-end, W3C trace context, correlation IDs,
p95 SLOs per route class, error budget alerts, per-tenant dashboards, PII
scrub, sampled read logs, cold archive 7y, synthetic probes.

51-60 **DX**: portal with playground, TTFC metric, SDK per lang, code samples
per endpoint, Postman collection, sandbox tenant, CLI, webhook tester,
changelog RSS, status page.

61-70 **Webhooks**: signed HMAC, timestamp anti-replay, retry+backoff, DLQ,
replay UI, per-event schema, versioned catalog, filter expressions, ordering
opt-in, delivery analytics.

71-80 **Lifecycle**: ADR-gated proposals, API guild review, spectral+diff,
contract tests, k6 baseline, fuzzing, portal announcements, 12-month sunset,
410 archive stubs, consumer concierge.

81-90 **Scale/DR**: stateless gateway, multi-region active-active, sharded
logs, PITR 30d, cross-region snapshots, chaos drills, idempotency
requirement, at-least-once semantics, drop-sample on log backpressure,
capacity 40% headroom.

91-100 **Governance**: schema registry, event catalog, quarterly API tax
review, dead route reaper, SDK version support matrix, deprecation SLAs,
data map per surface, DPIA per public API, tenant residency policy,
executive KPI board.

---

## 24. Go / No-Go Assessment for Phase 12

- Contracts, gateway, security, DX, observability all meet or exceed target.
- Known follow-ups (mesh mTLS, Redis rate-limit, GraphQL federation router)
  are scheduled, not blockers.
- **Decision: GO** for **Phase 12 | Enterprise Integration & Marketplace Platform**.

---

## 25. Compatibility with Phases 1-10

- **1 Foundation**: reuses correlation, logging, exceptions, outbox.
- **2 Bounded Contexts**: each context owns its API subgraph + REST slice.
- **3 Identity**: OAuth 2.1 server + OIDC discovery.
- **4 Organization**: tenant/org claims propagated on every request.
- **5 User**: `/v1/me`, session, preferences, notifications endpoints.
- **6 Authorization**: `authorize()` bridge in gateway; scopes ↔ permissions map.
- **7 Tool Platform**: `/v1/tools/*` + tool-run contract respected.
- **8 File Platform**: signed URL issuance via API; storage adapter unchanged.
- **9 AI Platform**: AI gateway sits behind API gateway; same authz + limits.
- **10 Analytics**: every API event flows into the unified event pipeline.

No duplication. No bypasses. Every future capability ships through this platform.
