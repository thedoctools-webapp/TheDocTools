# 13. Integrations & Webhooks

## 1. Purpose & scope
Two directions:
- **Inbound webhooks** — receive events from third parties (Paddle, GitHub, custom) with HMAC verification and idempotent processing.
- **Outbound webhooks** — deliver DocTools events to customer endpoints with signing, retries, and delivery logs.

## 2. Non-goals
- Full iPaaS/no-code builder (deferred).
- Message-bus integration (out of scope).

## 3. Domain model
```
webhooks(id, workspace_id, url, secret_hash, events text[], active, created_by, ...)
webhook_deliveries(id, webhook_id, event_type, payload jsonb, status, response_status, response_body, attempt, next_retry_at, delivered_at)
```
Inbound: per-provider edge function + provider-specific secret in Cloud secrets.

## 4. Data model
Indexes: `webhook_deliveries(webhook_id, created_at desc)`, `(status, next_retry_at) WHERE status='pending'`.

## 5. RLS & authorization
- `webhooks`: SELECT/INSERT/UPDATE/DELETE workspace admin.
- `webhook_deliveries`: SELECT workspace admin; INSERT/UPDATE server only.

## 6. API surface
**Inbound**:
- `POST /webhooks/paddle` — verify `Paddle-Signature`, idempotent by `event_id`.
- `POST /webhooks/github` — verify `X-Hub-Signature-256`.
- Generic pattern: `verify → parse → route to handler → write audit + response`.

**Outbound**:
- `POST /workspaces/:id/webhooks` — create.
- `POST /workspaces/:id/webhooks/:id/test` — send synthetic event.
- Server helper `dispatch(event_type, workspace_id, payload)` enumerates active webhooks for the workspace and enqueues deliveries.

**Signing**: `X-DocTools-Signature: t=<unix>,v1=<hex_hmac_sha256(secret, t + "." + body)>`. Replay window 5 min.

## 7. State & caching
No client state; admin UI lists deliveries with realtime tail.

## 8. UX surfaces
- `/settings/workspace/webhooks` — list, create, rotate secret, view deliveries, replay.

## 9. Background jobs
- `webhook_dispatcher` (every 15s): pulls `status='pending' AND next_retry_at <= now()`, POSTs, updates status.
- Retry schedule: 1m, 5m, 30m, 2h, 12h, 24h (6 attempts). After max, mark `failed` and notify.
- Nightly cleanup: hard-delete `delivered` deliveries older than 30 days; keep `failed` 90 days.

## 10. Observability
- `webhook.dispatch{status}`, `webhook.attempt`, `webhook.latency_ms`.
- Alert: dispatcher backlog > 500 or single webhook failure rate > 50% in 1h.

## 11. Security & privacy
- Signing secret shown once; only hash stored.
- Reject inbound with clock skew > 5 min or invalid HMAC.
- SSRF protection: block outbound to RFC1918/link-local/metadata IPs; DNS re-check post-resolve.
- Payload size cap 256 KB.
- Egress via allow-listed proxy if enterprise requires (per-tenant setting).

## 12. Performance & scale
- 1k deliveries/sec via horizontal dispatcher workers.
- P95 outbound RTT (excluding customer) < 200 ms.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Customer endpoint 5xx | retry schedule + eventual notify |
| Signature mismatch inbound | 401 + audit log; monitored for spikes |
| Retry storm on outage | jittered backoff; per-endpoint circuit breaker |

## 14. Testing
- Signature verify unit tests with known vectors.
- Chaos: simulate 500s, timeouts, slow endpoints.
- SSRF test suite.

## 15. Rollout & migration
Inbound Paddle GA (module 7). Outbound behind flag `webhooks.outbound.enabled` per workspace, ramp 10% → 100%.

## 16. Cost model
Edge invocations + minor egress. Circuit-broken endpoints reduce waste.

## 17. Open questions
- OAuth-connected outbound (deliver-with-token) via `standard_connectors`? Yes when destination is a known SaaS.
