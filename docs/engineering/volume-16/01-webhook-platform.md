# Webhook Platform | Architecture, Operations & Integration Guide

Phase 7. The single outbound event delivery infrastructure for TheDocTools. Business
modules publish domain events; they never know who consumes them or how.

## 1. Architecture

```text
domain module
  -> publishWebhookEvent()            (supabase/functions/_shared/webhooks/publish.ts)
  -> wh_publish_event()               event registry check + immutable event row
  -> subscription matching + filters  (wh_event_matches, pre-fan-out)
  -> wh_deliveries                    durable queue rows (high/standard/low/retry/replay)
  -> webhook-worker                   claim (SKIP LOCKED) -> sign -> safeFetch -> record
  -> wh_record_attempt()              retry / dead-letter decision + health rollup
  -> wh_endpoint_health               rolling 1h stats, auto-suspend
```

Decoupling rationale: fan-out inside business code couples reliability of a tool run to a
customer's endpoint. Publishing is a single insert plus a set-based delivery insert, and
publish failures are swallowed by design so webhooks can never fail a business transaction.

## 2. Data model

| Table | Purpose |
|---|---|
| `wh_event_defs` | event registry: category, version, JSON schema, retention, status |
| `wh_events` | immutable published events, `dedup_key` unique, GIN on `data` |
| `wh_subscriptions` | endpoint config: URL, event types, filters, retry policy, timeout, priority, limits, environment, verification, soft delete |
| `wh_subscription_secrets` | signing keys, versioned, service-role only (no client grant) |
| `wh_deliveries` | one row per matched subscription; `idempotency_key` unique |
| `wh_delivery_attempts` | per-attempt log: status, latency, error class, response snippet |
| `wh_endpoint_health` | success/failure/timeout/retry counts, p95, health score, state |
| `wh_replay_requests` | replay audit: mode, scope, created count |
| `wh_audit_logs` | every subscription lifecycle change |

Multi-tenancy: `org_id` on every row, RLS scoped to org membership; writes limited to org
owners/admins and platform admins. Secrets have no `anon`/`authenticated` grant at all.

## 3. Payload specification

```json
{
  "id": "uuid",              "type": "file.uploaded",
  "version": 1,              "api_version": "2026-08-01",
  "payload_version": 1,      "created_at": "2026-08-02T22:00:00Z",
  "tenant_id": "uuid|null",  "organization_id": "uuid|null",
  "resource_id": "string|null",
  "request_id": "string|null","trace_id": "string|null",
  "delivery": { "id": "uuid", "attempt": 2, "queue": "retry" },
  "data": {}, "metadata": {}
}
```

Headers: `X-DocTools-Event-Id`, `X-DocTools-Event-Type`, `X-DocTools-Delivery-Id`,
`X-DocTools-Attempt`, `X-DocTools-Timestamp`, `X-DocTools-Signature`,
`X-DocTools-Api-Version`.

## 4. Signature verification

`X-DocTools-Signature: t=<unix>,v1=<hex>[,v1=<hex>]` where each `v1` is
`HMAC-SHA256(secret, "<t>.<rawBody>")`. Verify against the RAW body, reject if
`|now - t| > 300s`, compare in constant time, and accept any listed `v1` (two are present
during the 24h rotation overlap). Reference implementation: `src/lib/webhooks/verify.ts`.

## 5. Retry engine

Retryable: network / DNS / TLS / timeout (no status), 408, 425, 429, 5xx. Never retried:
other 4xx. Backoff `base * 2^(attempt-1)` capped at 6h, jitter +/-25%, `Retry-After`
honoured up to 1h, `max_attempts` per subscription (default 8), then `status='dead'`
(dead-letter queue) with a failure notification event.

## 6. Replay

Modes: `event`, `delivery`, `failed`, `subscription`, `event_type`, `time_range`. Replays
insert NEW deliveries on the `replay` queue with `replay_of` set; original events and
attempts are never mutated. Idempotency key includes the replay request id, so re-running
the same replay request creates no duplicates.

## 7. Idempotency & delivery semantics

At-least-once. Deliveries are unique per `(event, subscription, replay group)`; consumers
must de-duplicate on `event.id` and treat `delivery.id` + `attempt` as attempt identity.
Exactly-once is not offered and must not be claimed.

## 8. Queues, fairness and rate limiting

Priority integer drives ordering (high=10, standard=100, replay=200, low=500). Claiming
enforces per-subscription `concurrency_limit` (in-flight `delivering` rows) and
`rate_limit_per_minute` (attempts in the last minute), so one slow customer endpoint can
never absorb the worker pool. Backpressure surfaces as growing `queue_depth`.

## 9. Endpoint health & suspension

Rolling 1h window: success rate, timeout share, p95 latency, retries, consecutive failures.
State: healthy (>=95%), degraded (>=75%), unhealthy (<75%). 25 consecutive failures
auto-suspends the subscription, writes `WebhookEndpointSuspended` to the audit log and
publishes `webhook.endpoint.unhealthy`. Resume clears the streak.

## 10. Security

HMAC-SHA256 signing with versioned rotation, timestamp replay window, secrets isolated in a
service-role-only table and revealed once, SSRF-safe fetch (`_shared/ssrf.ts`: blocks
loopback, RFC1918, link-local, metadata IPs, non-http(s) schemes and redirects), mandatory
endpoint verification before activation (`trusted_admin` bypass restricted to platform
admins), RLS tenant isolation, org-role ABAC on writes, full audit logging, and no payload
bodies or secrets in logs (responses truncated to 500 chars).

## 11. Background jobs

| Job | Function | Cadence |
|---|---|---|
| Delivery + retry pump | `webhook-worker` | every 10s |
| Health, suspension, retention, lock recovery | `webhook-maintenance` | every 5m |

`wh_cleanup()` releases `delivering` rows locked over 5 minutes (worker crash / graceful
shutdown recovery), deletes attempts >30d, succeeded deliveries >30d, orphan events >90d.

## 12. API surface

`POST /functions/v1/webhook-platform?action=...` with actions `subscriptions.list|create|
update|delete|pause|resume|rotate_secret|verify|test`, `deliveries.list|get`, `replay`,
`health`, `metrics`, `events.publish`. Every action: JWT auth, org authorization, zod
validation, IP rate limit, RFC 7807 problem responses. Dashboard: `/webhooks`.

## 13. Monitoring

Per-org metrics via `wh_dashboard_metrics`: delivery rate, success rate, failures,
dead-letter size, retries, queue depth, p95 latency. Worker logs are OTel-shaped JSON
(`webhook.delivery.attempt`). Alert on: global success rate < 95% for 15m, queue depth
> 5000, dead-letter growth > 100/h, maintenance tick missing > 15m.

## 14. Testing

`src/test/webhooks.test.ts` covers signing, tampering, wrong secret, replay window,
rotation overlap, malformed headers, constant-time compare, retry classification and
backoff/jitter. SSRF blocking is covered by the `_shared/ssrf.ts` guards used on every
outbound call and on subscription create/update.

## 15. ADRs

- **ADR-W1 | Postgres-backed queue instead of a broker.** `FOR UPDATE SKIP LOCKED` gives
  durability, transactional fan-out and replay from one store. Trade-off: throughput ceiling
  vs Kafka/SQS; mitigated by batch claiming and horizontal workers. Revisit above ~1k
  deliveries/sec sustained.
- **ADR-W2 | Filtering before job creation.** Avoids writing millions of rows that would be
  dropped at delivery time. Trade-off: filter logic lives in SQL (`wh_event_matches`).
- **ADR-W3 | Secrets in a separate service-role-only table.** No client grant makes secret
  leakage through RLS mistakes impossible; supports multi-key rotation windows.
- **ADR-W4 | At-least-once only.** Exactly-once cannot be guaranteed across arbitrary
  customer endpoints; consumers de-duplicate on `event.id`.
- **ADR-W5 | Mandatory endpoint verification.** Prevents using DocTools as an amplifier
  against third parties; combined with SSRF guards on every URL.

## 16. Risk assessment

| Risk | Impact | Mitigation |
|---|---|---|
| Queue backlog from a slow endpoint | delayed deliveries | per-subscription concurrency + rate limits, priority queues |
| Endpoint outage storm | wasted attempts | exponential backoff, auto-suspend, dead-letter |
| Secret leakage | forged events | one-time reveal, service-role-only storage, rotation with overlap |
| SSRF via customer URL | internal access | `assertPublicUrl` on create/update and every fetch, no redirects |
| Log growth | cost | 30/90d retention in `wh_cleanup` |
| Poison event | repeated failures | max attempts then dead-letter, replay after fix |

## 17. Production readiness

Ready: schema + RLS + grants, publish path, matching/filtering, signing, worker, retry,
dead-letter, replay, verification, rate limits, health, audit, dashboard, docs, unit tests.
Follow-ups: partition `wh_events`/`wh_delivery_attempts` by month when volume warrants,
per-tenant global concurrency ceiling, k6 load profile, and migrating remaining legacy
`webhooks`/`webhook_deliveries` consumers onto this platform.
