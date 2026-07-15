# ADR 0003: Enterprise Tool Execution Engine

**Status:** Accepted (2026-07-15)
**Context:** DocTools needs a single, auditable path for every tool execution — client-side and server-side — with quotas, retries, caching, webhooks, and observability at enterprise scale (millions of runs/day).

## Decision

Build a queue-backed Execution Engine on Supabase (Postgres + Realtime + Edge Functions):

- **Single entrypoint** `execution-run` edge function exposing versioned REST under `/v1/executions`.
- **Ordered validation gate** (`validate.ts`): auth → tenant → subscription → feature flag → tool enabled → Zod schema → files → cache lookup → quota (with admin override RPC) → rate limit (token bucket) → AI credits.
- **Priority queue** (`execution_jobs` with `SKIP LOCKED` claim RPC) processed by an `execution-worker` edge function invoked every 10s via `pg_cron` + `pg_net`.
- **Per-tool retry policy** in the schema registry with full-jitter exponential backoff; dead-letter after `retry.maxAttempts`.
- **Result cache** (`execution_result_cache`) keyed on `tool@version:tenant|global:sha256(params)`; hourly cleanup cron.
- **Domain events** emitted through the existing `outbox_events` → `webhook-delivery-pump` (HMAC-SHA256) and Supabase Realtime channel `execution:{id}` for browser subscribers.
- **Signed artifact URLs** via private `execution-artifacts` bucket, TTL-scoped, SHA-256 verified.
- **Feature-flagged rollout** (`execution_engine.enabled` master + `execution_engine.tool.<slug>` per-tool) with stable per-user percentage buckets.

## Rationale

| Alternative | Rejected because |
|---|---|
| Direct client → tool calls | No quotas, no observability, no retries, breaks enterprise audit |
| External queue (SQS/Redis) | Adds infra outside the Supabase perimeter; loses transactional outbox with domain writes |
| Server-generated random cache keys | Loses request coalescing; cache must be deterministic across tenants |
| Per-execution ad-hoc webhook code | Duplicates signing/retry logic already proven in `webhook-delivery-pump` |

## Trade-offs

- **Postgres as queue:** simpler ops and consistent with our data model; ceiling ~1000 jobs/s per DB — sharding path documented in `docs/engineering/foundation/phase-23-queue-platform.md`.
- **10s cron cadence:** trades a small dispatch lag (p95 < 5s) for zero always-on worker cost. Realtime tier can drop to 1s if lag budget shrinks.
- **Encryption of sensitive params (AES-256-GCM via `EXECUTION_PARAM_ENC_KEY`)** happens at the entrypoint; DB stores ciphertext, workers decrypt on demand. Key rotation via envelope wrapping is a follow-up.

## Security

- RLS on every new table (`execution_admin_overrides`, `execution_result_cache`, `execution_rate_limits`, `execution_quota_usage`).
- All routes require auth via `getUser()`; admin routes gated by `has_role(auth.uid(), 'admin')`.
- Webhooks signed HMAC-SHA256 with per-endpoint secret; outbox retries with exponential backoff.
- Artifacts served only via short-lived signed URLs (default 5m, max 30d).

## Rollout plan

1. Deploy code + migrations with `execution_engine.enabled = false`.
2. Enable master flag for `admin` role only, run smoke suite.
3. Turn on `execution_engine.tool.ai-summarize` (heaviest server tool) at 10% → 50% → 100%.
4. Roll `pdf-merge` and `pdf-split` in parallel once ai-summarize sits at 100% for 24h with no SLO breach.
5. Deprecate legacy per-tool endpoints after 30d.

## Consequences

- Every future tool integrates by registering a `ToolSchema`, not by writing a bespoke edge function.
- Observability: burn-rate alerts, dead-letter dashboards, and cache hit metrics via `ops/slo/execution.yml`.
- Compliance: full audit chain from request (correlation ID) → execution → artifacts → webhook delivery.
