# Volume 8 | Billing + Notifications

Owner: Growth Platform | Horizon: 2026-2030
Depends on: Volume 3 (bounded contexts), Volume 4 (authz), Volume 6 (API),
Volume 7 (Admin Console)

## 1. Purpose

Two closely related revenue + retention surfaces:

- **Billing** - plans, subscriptions, invoices, usage-based credits, coupon
  redemption, provider webhooks (Stripe + Paddle). Money is authoritative
  in the provider; DB is a projection kept eventually consistent via
  webhook + reconciliation job.
- **Notifications** - per-user preferences, template registry, transactional
  + digest dispatch, unsubscribe token flow, delivery telemetry.

## 2. Non-Goals

- Custom in-app checkout UI (Stripe / Paddle Checkout only).
- Marketing email campaigns (out of scope; belongs in a CRM).
- Cross-tenant credit transfers.

## 3. Domain Model

Billing:
```
plans 1:N plan_features
subscriptions N:1 plans, N:1 workspaces (or users)
invoices N:1 subscriptions (immutable once issued)
usage_records N:1 subscriptions
coupons 1:N coupon_redemptions
ai_credits + ai_credit_ledger (see Volume 3.06)
billing_webhook_events (raw provider payloads, dedup by external_id)
```

Notifications:
```
notification_preferences (per user, per channel, per topic)
email_templates (versioned, published flag)
notification_dispatch_jobs (queued sends, status machine)
notification_digests (rolled-up periodic sends)
notification_unsubscribe_tokens (opaque, one-shot)
notifications (in-app inbox rows, RLS scoped to owner)
email_logs (send-side receipts + provider ids)
```

Invariants:
- `invoices` immutable once `status IN ('issued','paid','void')` -
  enforced by `enforce_invoice_immutability` trigger.
- `billing_webhook_events.external_id` unique -> replays no-op.
- `notification_dispatch_jobs` state machine: `queued -> sending ->
  sent | failed`. Retries capped, exponential backoff via outbox pattern.
- Every notification write must respect the user's
  `notification_preferences` for that channel + topic.

## 4. Provider Integration

Two adapters, one contract:

| Concern | Stripe | Paddle |
|---|---|---|
| Checkout | Stripe Checkout Session | Paddle Overlay |
| Webhook fn | `stripe-webhook` | `paddle-webhook` |
| Signature | `Stripe-Signature` HMAC | `Paddle-Signature` HMAC |
| Idempotency | Stripe event id | Paddle event id |
| Refunds | `charge.refunded` -> `invoices.status='void'` | `transaction.updated` -> same |

Both webhooks:
1. Verify signature; on failure return 401 without touching DB.
2. Persist raw payload to `billing_webhook_events` (dedup on `external_id`).
3. Translate to canonical domain events and `emit_service_event` +
   `enqueue_outbox` for downstream consumers.
4. Update projections in one transaction; never call the provider from
   inside the webhook handler.

Reconciliation job (nightly): pulls last 24h of provider events, replays
any missing `external_id`s. Guarantees eventual consistency if a webhook
was ever dropped.

## 5. Authorization

| Action | Rule |
|---|---|
| view invoice | `billing_subscription:view` (org owner) |
| download invoice PDF | same, via signed URL from edge fn |
| change plan / cancel | `billing_subscription:edit` (org owner) |
| apply coupon | authenticated user, one redemption per user (unique index) |
| view credit ledger | `credits_ledger:view` (org owner) |
| grant credits (admin) | `admin.access` + audit-logged |
| notification prefs | owner only, RLS `auth.uid()=user_id` |
| template edit | `notification_template:edit` (moderator+) |

## 6. Notification Dispatch Path

```
event (e.g. ai_run.succeeded)
    -> outbox_events (topic = notification.request)
        -> dispatcher edge fn
            -> resolve template + user prefs
                -> notification_dispatch_jobs (queued)
                    -> send-email fn
                        -> email_logs (result)
                        -> notifications (in-app row) if channel=inapp
```

Digest path: hourly cron flushes matching rows into
`notification_digests`, then one email per digest. Users always see the
raw in-app rows regardless of email digest preference.

## 7. Unsubscribe

Every marketing / digest email carries a one-shot token from
`notification_unsubscribe_tokens`. Token endpoint (`/functions/v1/notify-unsub`)
sets the appropriate `notification_preferences.enabled=false` and
records the choice in audit log. Transactional emails (invoices, security)
are not suppressible.

## 8. Observability + SLOs

- `billing.webhook.received{provider,event}` counter.
- `billing.webhook.replay` (dedup hits) - anomaly signal.
- `notification.dispatch.latency_ms` histogram (queued -> sent).
- SLOs: webhook p95 < 300ms, notification dispatch p95 < 60s,
  webhook signature failure rate < 0.1% weekly.
- Alerts: dispatch backlog > 5k, webhook 5xx > 1% over 15m,
  reconciliation job finds > 10 missed events.

## 9. Security + Privacy

- Provider secret keys stored via `add_secret` (never client-visible).
- Webhook signature verification is non-negotiable; unsigned or mismatched
  requests are dropped before any DB read.
- PII in `email_logs.payload` truncated to headers + template key; body
  never logged.
- Invoice PDFs signed URLs expire in 15 min.
- `notification_unsubscribe_tokens.used_at` enforces one-shot use.

## 10. Failure Modes

| Failure | Mitigation |
|---|---|
| Duplicate webhook | Unique `external_id` -> insert conflict -> 200 |
| Provider outage | Retry via outbox; user sees "pending" plan state |
| Template render error | Job -> `failed`; alert; do not retry same version |
| User inbox flood | Digest bucket + per-topic rate cap |
| Refund race with usage | Ledger append-only; corrections via compensating entry, never mutation |

## 11. Loop Gate 8 Checklist

- [x] Domain model + invariants documented
- [x] Provider adapter contract locked (Stripe + Paddle)
- [x] Dispatch path + digest path documented
- [x] Unsubscribe contract locked
- [ ] Reconciliation job scheduled + alerted
- [ ] Notification preference matrix seeded per environment
