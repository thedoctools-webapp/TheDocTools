# 7. Billing

## 1. Purpose & scope
Plans, subscriptions, invoices, coupons, usage records, and plan-based feature gating. Paddle is the primary merchant of record; Stripe reserved as fallback for markets Paddle doesn't cover.

## 2. Non-goals
- Marketplace payouts to third-party developers (module 14).
- Tax filing (Paddle handles).

## 3. Domain model
```
plans 1──N plan_features
plans 1──N subscriptions ──1 workspace/user
subscriptions 1──N invoices, usage_records
coupons N:M subscriptions (via discount code applied)
payment_methods N:1 user
```
Invariants:
- One active subscription per workspace at a time (`status='active'|'trialing'|'past_due'`).
- `plan_features` are the SoT for gating; code reads via `has_plan_feature(workspace_id, slug)`.
- Every state transition on `subscriptions` writes an audit log.

## 4. Data model
- `plans(id, slug, name, billing_interval, unit_amount_cents, currency, paddle_product_id, stripe_price_id, ...)`.
- `plan_features(plan_id, slug, value_json)` — e.g., `storage.max_bytes_per_workspace = 53687091200`.
- `subscriptions(id, workspace_id, plan_id, status, current_period_end, cancel_at, provider, provider_subscription_id, ...)`.
- `workspace_subscriptions` view used by RLS for join simplicity.
- `invoices(id, subscription_id, number, amount_cents, currency, status, hosted_url, pdf_url, issued_at, paid_at)`.
- `usage_records(id, subscription_id, feature_slug, quantity, occurred_at)` for metered billing.

## 5. RLS & authorization
- `plans`, `plan_features`: SELECT anon.
- `subscriptions`, `invoices`: SELECT workspace owner/admin; write only server (webhook) via service_role.
- `usage_records`: INSERT server only; SELECT scoped to workspace admin.

## 6. API surface
- Client: `useSubscription()`, `useCanUseFeature(slug)`.
- Server:
  - `POST /billing/checkout { plan_slug, workspace_id }` → creates Paddle checkout, returns URL.
  - `POST /billing/portal { workspace_id }` → Paddle customer portal URL.
  - `POST /webhooks/paddle` → verifies signature (`Paddle-Signature`), upserts subscription/invoice.
  - `POST /billing/usage { workspace_id, feature_slug, quantity, idempotency_key }` (internal, called by feature code).

## 7. State & caching
`useSubscription` React Query 60s stale, invalidated by realtime channel on `subscriptions` row change. Feature gates memoized per render.

## 8. UX surfaces
- `/pricing` (public).
- `/settings/workspace/billing` — current plan, invoices, payment method, upgrade CTA.
- `<Paywall feature="ai.premium">` component.

## 9. Background jobs
- `dunning_worker` (hourly): finds `past_due` subs > 3 days, downgrades to Free plan and notifies.
- `trial_expiry_reminder` (daily): 7, 3, 1 days before trial end.
- `usage_flush` (every 15 min): batches `usage_records` to Paddle for metered items.

## 10. Observability
- `billing.checkout.started/completed/abandoned`.
- `billing.webhook.received{event}`, `.signature_invalid`.
- `billing.mrr_snapshot` daily.
- Alert: webhook signature failure > 0 in 5 min; MRR delta anomaly > 3σ.

## 11. Security & privacy
- Never store PANs; Paddle-hosted checkout only.
- Webhook signature verification MANDATORY; reject on failure with 401.
- Idempotency: webhook events keyed by Paddle `event_id`; duplicate replays no-op.
- Coupon codes rate-limited (10 attempts/hour/user).

## 12. Performance & scale targets
- Webhook processing p95 < 300 ms.
- Feature gate lookup < 1 ms (in-memory cache TTL 60s per user).

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Paddle outage | checkout unavailable banner; existing subs unaffected |
| Webhook lost | Paddle retries; nightly reconcile via `GET /subscriptions` API |
| Plan downgrade loses feature | grace period 7 days with warning banner |

## 14. Testing
- Sandbox Paddle for E2E checkout + webhook.
- Contract tests for every webhook event type.
- Property tests on gating matrix (plan × feature).

## 15. Rollout & migration
Phase G: enable Paddle via `payments--enable_paddle_payments`, wire webhook, seed `plans`. Existing "free" users get default free-plan subscription row via backfill.

## 16. Cost model
Paddle 5% + $0.50 per transaction (merchant-of-record fee bakes in tax/compliance). No infra cost.

## 17. Open questions
- Annual/monthly toggle UX — planned.
- Regional pricing (PPP) — Paddle supports; content decision pending.
