# Volume 6 | API Engine

Owner: Platform API | Horizon: 2026-2030
Depends on: Volume 3 (bounded contexts), Volume 4 (authz), Volume 5 (CMS)

## 1. Purpose

A single, versioned, contract-first HTTP surface (`/functions/v1/rest-v1/*`)
that exposes bounded-context read + write operations to first-party clients,
partner integrations, and API-key holders. All responses follow a stable
envelope, all errors follow RFC 7807, and every route is described in an
OpenAPI 3.1 document generated from the same source of truth as the runtime.

## 2. Non-Goals

- GraphQL surface (deferred; PostgREST covers ad-hoc typed reads internally).
- Public write endpoints for CMS/AI at v1 (read-mostly + `events` write).
- WebSocket / SSE streaming (planned for Volume 8, notifications).

## 3. Route Surface (v1)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET  | `/v1/health`        | public | Liveness probe. |
| GET  | `/v1/openapi.json`  | public | OpenAPI 3.1 descriptor. |
| GET  | `/v1/me`            | user \| api-key | Current caller identity. |
| GET  | `/v1/tools`         | public | List published tools (cursor paginated, `?fields=`). |
| GET  | `/v1/tools/{slug}`  | public | Fetch one published tool. |
| POST | `/v1/events`        | user \| api-key | Emit idempotent domain event. |

Future waves (documented, not yet exposed): `/v1/pages`, `/v1/media`,
`/v1/ai/runs`, `/v1/notifications`, `/v1/webhooks`.

## 4. Envelope

Success:
```json
{ "data": <payload>, "meta": { "next_cursor": "..." } }
```

Error (RFC 7807, `application/problem+json`):
```json
{ "error": { "code": "not_found", "message": "...", "details": {...} },
  "meta": { "correlation_id": "uuid" } }
```

Every response carries `X-Correlation-Id` and `X-Api-Version` headers.

## 5. Auth Model

Resolved by `_shared/rest-v1/caller.ts`:

1. `Authorization: Bearer <jwt>` -> Supabase user session.
2. `Authorization: Bearer <api_key>` matched against `api_keys` (hashed).
3. Otherwise anonymous (public routes only).

Per-caller rate limit via `public.check_rate_limit` (bucket = caller id).
Anonymous default: 30 req/min. Authenticated: 300 req/min. API keys:
per-key limit stored on `api_keys.rate_limit_per_minute`.

## 6. Pagination + Field Selection

- Cursor: opaque base64 of `{ sort_key, id }`; forward-only.
- `?limit=` clamped to `[1, 100]`, default 25.
- `?fields=a,b,c` runs through an allow-list per route to prevent overselection
  and to keep response contracts stable.

## 7. Idempotency

`POST /v1/events` requires either an `Idempotency-Key` header or a
deterministic `(actor, event_name, aggregate_id, payload_hash)` tuple.
Backed by `public.claim_idempotency_key` / `complete_idempotency_key`.
Replays return the original 200 response body.

## 8. Errors

Mapped by `ServiceException.code`:

| Code | HTTP |
|---|---|
| bad_request | 400 |
| unauthorized | 401 |
| forbidden | 403 |
| not_found | 404 |
| conflict | 409 |
| rate_limited | 429 |
| internal | 500 |

Error taxonomy is owned by `src/exceptions/*`; edge and browser paths
serialize through `_shared/problem.ts` / `src/exceptions/responses/problem.ts`.

## 9. Observability

- Every request: `log("info","rest-v1","req", {...})` with correlation id.
- `service_logs` retains request-level rows 7 days; sampled 1:10 for reads.
- `events` table receives `api.request` for writes only.
- SLOs: p95 latency < 300ms for reads, error rate < 0.5% weekly.

## 10. Contract Discipline

- OpenAPI is the contract. `_shared/rest-v1/openapi.ts` is the runtime source;
  `scripts/generate-openapi.ts` writes `public/openapi.json` for docs + SDKs.
- Every new route requires: OpenAPI entry + route handler + Zod schema in
  `src/validation/schemas/<context>/*` + at least one test.
- Breaking changes require a new major version path (`/v2/...`) and a
  deprecation window recorded in `docs/engineering/volume-6/changelog.md`.

## 11. Security

- CORS allow-list via `_shared/cors.ts` (wildcard for public reads, tightened
  for write routes at gateway layer).
- API keys are hashed (`sha256`) and never returned after creation; scopes
  enforced via `api_scopes` on every request.
- No raw SQL over the wire; all writes go through service modules that
  enforce `requireCan` + RLS.

## 12. Loop Gate 6 Checklist

- [x] Route surface documented
- [x] Envelope + error taxonomy locked
- [x] Auth resolution + rate limit shared
- [x] OpenAPI runtime + generator aligned
- [ ] SDK generator wired (Volume 6.2)
- [ ] Deprecation policy signed off
