# 9. Public REST API & API Keys

## 1. Purpose & scope
Single authenticated gateway (`api-gateway` edge function) exposing versioned public endpoints, keyed by scoped API tokens with per-key rate limits and observability. Developer portal documents and monitors usage.

## 2. Non-goals
- Direct exposure of PostgREST to the public (never).
- GraphQL (deferred).

## 3. Domain model
```
api_keys(id, user_id, workspace_id, name, prefix, hashed_secret, scopes text[], last_used_at, expires_at, revoked_at)
api_scopes(slug, description, category)
api_request_logs(id, api_key_id, endpoint, method, status, duration_ms, ip_hash, ua, created_at)
openapi_specs(id, version, spec jsonb, published_at)
```
Invariants:
- Secret shown to user exactly once at creation; only `hashed_secret` (argon2id) stored.
- Prefix (`dtk_live_ABCD...`) enables quick identification without exposing secret.
- Every request writes exactly one `api_request_logs` row (best-effort async).

## 4. Data model
Indexes: `api_keys(prefix)` (login lookup), partial `api_keys(user_id) WHERE revoked_at IS NULL`, `api_request_logs(api_key_id, created_at desc)`.

## 5. RLS & authorization
- `api_keys`: SELECT/DELETE self (workspace admin for workspace-scoped keys); `hashed_secret` never selectable via view.
- `api_scopes`: SELECT anon.
- `api_request_logs`: SELECT self via `api_key_id` join; admin sees all.

## 6. API surface
Edge function `api-gateway`:
- Extracts `Authorization: Bearer dtk_live_...`.
- Looks up by prefix, verifies argon2id.
- Checks `revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())`.
- Enforces scope for the requested route.
- Applies rate limit via `check_rate_limit('apikey:'||id, plan_limit, 60)`.
- Dispatches to internal handler (Postgres/RPC/other edge fn).
- Records `api_request_logs`.

Endpoints (v1):
- `GET /v1/ping` — health.
- `GET /v1/me` — key metadata.
- `GET /v1/tools`, `GET /v1/tools/:slug`.
- `POST /v1/tools/:slug/run` (metered, requires `tools.run` scope).

Errors: RFC 7807 problem+json. Versioned via URL path (`/v1/`); breaking changes → `/v2/`.

## 7. State & caching
Server: no session state; per-key rate counter in `request_rate_limits`. CDN edge cache on `GET` responses with `Cache-Control: private, max-age=30` when safe.

## 8. UX surfaces
- `/developers` — docs, API keys manager, usage graph (14-day).
- `/developers/keys/new` — scope picker + expiry.
- Swagger UI at `/developers/reference` reading latest `openapi_specs`.

## 9. Background jobs
- Nightly `api_key_expiry_notifier`: warn 7/1 day before expiry.
- Hourly `api_request_logs_rollup` into `api_request_logs_daily`.
- Weekly `unused_key_reminder`: keys not used in 90 days.

## 10. Observability
- `api.request{route,status,key_prefix}` counter.
- `api.latency_ms` histogram.
- `api.rate_limited{route}` counter.
- Alert: 5xx > 1% for 10 min; single key > 10× baseline traffic.

## 11. Security & privacy
- Argon2id (memory 64MB, ops 3) for secret hashing.
- Constant-time comparison.
- Prefix design allows revocation without lookup on secret.
- HTTPS only; HSTS on gateway.
- CORS: allow-list per key (optional field `allowed_origins`).
- Never log secrets, only prefix + hash suffix.

## 12. Performance & scale targets
- p95 gateway overhead < 40 ms (auth+rate+log).
- 500 req/s per instance; horizontal scale via Deno isolate replicas.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| DB unavailable for auth lookup | fail closed (401), don't cache secrets |
| Rate limit table hot row | switch to Redis (Upstash) when > 1k QPS per bucket |
| Log write backpressure | drop logs (sample) rather than block requests, alert |

## 14. Testing
- Contract tests per endpoint against a real Deno test.
- k6 load: 500 QPS, p95 assertion.
- Security tests: replay expired token, wrong scope, rotated key.

## 15. Rollout & migration
v1 GA. New endpoints additive. Breaking changes trigger `/v2/` and 12-month deprecation window with `Sunset` header.

## 16. Cost model
Edge function invocations (Supabase pricing). Logs storage rolled up daily; keep raw 30 days.

## 17. Open questions
- OAuth 2.1 client credentials for machine-to-machine (beyond static keys)? Planned in module 16 for enterprise.
- Webhook signing shared design with module 13.
