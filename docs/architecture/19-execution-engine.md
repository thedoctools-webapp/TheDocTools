# 19 | Execution Engine

The Execution Engine is the single path every DocTools tool run flows through.
It handles validation, queuing, retries, caching, quotas, artifacts, events,
and observability for both client-side and server-side tools.

## High-level flow

```
client SDK ─► execution-run (edge)
              │
              ├─ validate.ts (ordered gate)
              │    auth → tenant → subscription → feature flag →
              │    tool enabled → Zod schema → files → cache →
              │    quota (RPC) → rate limit → AI credits
              │
              ├─ INSERT tool_executions (trigger emits outbox event)
              └─ INSERT execution_jobs (priority lane)

pg_cron (10s) ─► execution-worker (edge)
                  │
                  ├─ claim_execution_jobs (SKIP LOCKED)
                  ├─ dispatch by tool_slug (server-only) or ack (client)
                  ├─ mark_execution_job_success/_failure
                  ├─ per-tool retry policy + full-jitter backoff
                  └─ execution_cache_put (cacheable tools)

outbox-pump ─► webhook-delivery-pump ─► subscriber (HMAC-SHA256)
Realtime `execution:{id}` ─► browser subscribers
```

## Data model

| Table | Purpose |
|---|---|
| `tool_executions` | Root aggregate; status transitions trigger outbox events |
| `execution_jobs` | Priority-lane queue; leased with `worker_id` + lease expiry |
| `execution_events` | Ordered log for the run (queued, running, succeeded, failed, ...) |
| `execution_artifacts` | Immutable outputs; signed-URL served |
| `execution_result_cache` | Deterministic result cache, TTL cleaned hourly |
| `execution_rate_limits` | Token buckets keyed by `bucket:user_id` |
| `execution_quota_usage` | Daily rollups; monthly enforcement via RPC |
| `execution_admin_overrides` | Quota bypass, rate-limit bypass, quota multiplier |
| `execution_retries` | Audit trail of retry decisions |

## API surface

Versioned under `/v1/executions` on `execution-run` edge function.

| Method | Path | Notes |
|---|---|---|
| POST | `/v1/executions` | Create; supports `Idempotency-Key`, returns `X-Cache: HIT|MISS` |
| GET | `/v1/executions` | Cursor-paginated list, filter by status/tool |
| GET | `/v1/executions/:id` | Full record |
| GET | `/v1/executions/:id/result` | Result + artifact refs |
| GET | `/v1/executions/:id/logs` | Historical events |
| GET | `/v1/executions/:id/logs/stream` | SSE stream |
| POST | `/v1/executions/:id/cancel` | Cancel queued/running |
| POST | `/v1/executions/:id/retry` | Manual retry (linked via `parent_execution_id`) |
| GET | `/health`, `/v1/health` | Public health probe |

All responses carry `X-Correlation-Id`. Errors are RFC 7807 problem+json.

## Registry contract

Every tool lives in **both** registries (kept in sync):

- Client: `src/lib/execution/validators/registry.ts`
- Server: `supabase/functions/_shared/execution/registry.ts`

Fields: `slug`, `version`, Zod `input`, `files`, `quota` (with `monthlyLimit`),
`rateLimit`, `aiCredits`, `retry` (per-tool policy), `cache` (ttl, scope),
`priorityHint`, `serverOnly`.

## Security

- RBAC: every route requires `getUser()`; admin actions require `has_role(auth.uid(),'admin')`.
- Feature flag: non-admins pass only when master + per-tool flags are enabled AND their `rolloutBucket(user_id)` falls under `rollout_percentage`.
- Sensitive params: fields listed in a tool's `sensitiveFields` are AES-256-GCM encrypted at the entrypoint using `EXECUTION_PARAM_ENC_KEY`.
- Artifacts: private bucket; only short-lived signed URLs, SHA-256 verified.
- Webhooks: HMAC-SHA256 (reuses `webhook-delivery-pump`).

## Observability

- Structured JSON logs in worker (`{level,event,service,ts,...}`).
- SLOs: `ops/slo/execution.yml` (availability, latency, dispatch lag, retry rate, dead-letter rate, cache hit ratio) with burn-rate alerts.
- Correlation IDs propagate from HTTP header → execution row → events → outbox → webhooks.
- Runbook: `docs/runbooks/execution-engine.md`.

## Rollout

Master flag `execution_engine.enabled` + per-tool `execution_engine.tool.<slug>`, both default off. Admins bypass. Percentage rollout is a stable FNV-1a hash of the user id — same user always in the same bucket.
