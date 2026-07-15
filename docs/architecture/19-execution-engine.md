# 19 | Execution Engine

The Execution Engine is the single path every DocTools tool run flows through.
It handles validation, queuing, retries, caching, quotas, artifacts, events,
and observability for both client-side and server-side tools.

> **Client vs server tools** — see [ADR 0004](../adr/0004-client-side-tools-bypass-engine.md). Client tools keep in-browser processing and record telemetry-only executions; server tools run entirely inside the engine.

## Migration status

| Tool | Path | Engine flag |
|---|---|---|
| `ai-summarize` | server-only, engine-native | ramp: 10 → 25 → 50 → 100 |
| `pdf-merge` | client-side + engine telemetry (dual-path) | shadow (default 0%) |
| `pdf-split` | client-side + engine telemetry (dual-path) | shadow (default 0%) |
| All other client tools | legacy `useToolRun` only | not yet migrated |

Rollout is driven from the admin console at `/admin/execution` using
`execution_engine.enabled` (master) and `execution_engine.tool.<slug>` (per-tool)
feature flags.

## High-level flow

```
client SDK ─► execution-run (edge)
              │
              ├─ validate.ts (ordered gate)
              │    auth → tenant → subscription → feature flag →
              │    tool enabled → lifecycle (deprecated/maintenance) →
              │    Zod schema → files (mime + magic-byte) → duplicate →
              │    cache → quota (RPC) → rate limit → AI credits
              │
              ├─ INSERT tool_executions (trigger emits outbox event)
              └─ INSERT execution_jobs (priority lane)

pg_cron (10s) ─► execution-worker (edge)
                  │
                  ├─ claim_execution_jobs (SKIP LOCKED)
                  ├─ emitStage: validate → process → finalize
                  ├─ dispatch by tool_slug (server-only) or ack (client)
                  ├─ mark_execution_job_success/_failure
                  ├─ per-tool retry policy + full-jitter backoff
                  ├─ notification_dispatch_jobs on terminal state
                  └─ execution_cache_put (cacheable tools)

outbox-pump ─► webhook-delivery-pump ─► subscriber (HMAC-SHA256)
Realtime `execution:{id}` ─► browser subscribers
```

## Stage contract

Every job emits at least three rows into `execution_stages`, joined to the
execution via `execution_id`. Downstream UIs (`ExecutionProgress`) subscribe
to Realtime on that table and render them in order.

| Stage | Pct | Status transitions | Emitted by |
|---|---|---|---|
| `validate` | 10 | `running` → `succeeded` | Worker (checkpoint; validation happened at enqueue) |
| `process` | 60 | `running` → `succeeded` / `failed` | Worker `dispatchServerTool` (server-only tools) |
| `finalize` | 100 | `succeeded` | Worker after `mark_execution_job_success` |

Contract rules:

1. Each stage row has a unique `(execution_id, stage)` composite. `emitStage` upserts.
2. `pct` is monotonically non-decreasing per execution.
3. Terminal statuses set `ended_at`; a non-terminal `running` never does.
4. `withStage(sb, spec, fn)` wraps async work; on throw the stage flips to
   `failed` with the message and the error rethrows so the retry loop stays
   authoritative.
5. Client-side (`serverOnly: false`) tools skip the `process` stage but still
   emit `validate` and `finalize` so the timeline UI stays consistent.

## Data model

| Table | Purpose |
|---|---|
| `tool_executions` | Root aggregate; status transitions trigger outbox events |
| `execution_jobs` | Priority-lane queue; leased with `worker_id` + lease expiry |
| `execution_events` | Ordered log for the run (queued, running, succeeded, duplicate_detected, ...) |
| `execution_stages` | Per-stage progress rows (see Stage contract) |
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
| POST | `/v1/executions` | Create; supports `Idempotency-Key`, returns `X-Cache: HIT|MISS`, `X-Duplicate: HIT` |
| GET | `/v1/executions` | Cursor-paginated list, filter by status/tool |
| GET | `/v1/executions/:id` | Full record |
| GET | `/v1/executions/:id/result` | Result + artifact refs |
| GET | `/v1/executions/:id/logs` | Historical events |
| GET | `/v1/executions/:id/logs/stream` | SSE stream |
| POST | `/v1/executions/:id/cancel` | Cancel queued/running |
| POST | `/v1/executions/:id/retry` | Manual retry (linked via `parent_execution_id`) |
| GET | `execution-run/health` | Static liveness probe |
| GET | `execution-health` | Live SLO snapshot (queue depth, oldest job age, error/DLQ/cache) |

All responses carry `X-Correlation-Id`; OTel-shaped logs echo `traceparent`. Errors are RFC 7807 problem+json.

## Registry contract

Every tool lives in **both** registries (kept in sync):

- Client: `src/lib/execution/validators/registry.ts`
- Server: `supabase/functions/_shared/execution/registry.ts`

Fields: `slug`, `version`, Zod `input`, `files`, `quota` (with `monthlyLimit`),
`rateLimit`, `aiCredits`, `retry` (per-tool policy), `cache` (ttl, scope),
`priorityHint`, `serverOnly`.

## Security

- RBAC: every route requires `getUser()`; admin actions require `has_role(auth.uid(),'admin')`.
- Feature flag: non-admins pass only when master + per-tool flags are enabled AND their `rolloutBucket(user_id)` falls under `rollout_percentage`; per-tool overrides come from `tool_feature_flags` and are additive.
- Lifecycle gate: latest `tool_lifecycle_events.to_state` in `archived|deprecated|retired|maintenance` blocks execution.
- File validation: media_assets must declare a MIME type; `metadata.detected_mime` (magic-byte) must match the declared MIME.
- Sensitive params: fields listed in a tool's `sensitiveFields` are AES-256-GCM encrypted at the entrypoint using `EXECUTION_PARAM_ENC_KEY`.
- Artifacts: private bucket; only short-lived signed URLs, SHA-256 verified.
- Webhooks: HMAC-SHA256 (reuses `webhook-delivery-pump`).

## Observability

- OTel-shaped JSON logs (`_shared/logger.ts`) with `trace_id`, `span_id`, `service.name`, `deployment.environment`. Plain structured logs (`_shared/log.ts`) remain for low-level events.
- SLOs: `ops/slo/execution.yml` (availability, latency, dispatch lag, retry rate, dead-letter rate, cache hit ratio) with burn-rate alerts. Client-side mirror: `src/lib/execution/slo.ts`.
- Live health: `GET /functions/v1/execution-health` returns queue depth, oldest pending job age, error rate, DLQ rate, cache-hit ratio.
- Correlation IDs propagate from HTTP header → execution row → events → outbox → webhooks.
- Runbook: `docs/runbooks/execution-engine.md`.

## Rollout

Master flag `execution_engine.enabled` + per-tool `execution_engine.tool.<slug>`, both default off. Admins bypass. Percentage rollout is a stable FNV-1a hash of the user id — same user always in the same bucket. Client + server helpers (`rolloutBucket`) MUST return identical values for a given user id; a unit test guards this parity.
