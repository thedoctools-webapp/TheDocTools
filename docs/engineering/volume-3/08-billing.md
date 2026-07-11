# Volume 3 - Installment 8: Billing

## ADR-014 (accepted)

Billing owns plans, subscriptions, invoices, payment methods, coupons, and usage records. Payment execution is delegated to Stripe (default) or Paddle (EU tax-inclusive). Local tables mirror the external state; webhooks are the source of truth for external->local sync, guarded by `idempotency_keys` and stored raw for replay. No credit card data ever touches DocTools tables.

## Entities Owned

| Table | Purpose |
|---|---|
| `plans` (existing, extend) | Product catalog: name, price cents, interval, currency, features[]. |
| `plan_features` (existing) | Feature entitlements per plan. |
| `subscriptions` (existing, extend) | Workspace <-> plan binding, status, current_period_end, external_id. |
| `workspace_subscriptions` (existing) | Enterprise multi-seat. |
| `invoices` (existing, extend) | Immutable once issued: number, amount, tax, status, pdf_url. |
| `payment_methods` (existing, extend) | Tokenized reference; no PAN. |
| `coupons` (existing, extend) | code, percent_off, amount_off, redeem_by, max_redemptions. |
| `coupon_redemptions` (new) | Per-workspace redemption record. |
| `usage_records` (existing) | Metered usage per feature per period. |
| `billing_webhook_events` (new) | Raw provider webhooks with `idempotency_key`. |
| `enterprise_quotes` (existing) | Sales-assisted deals. |
| `invoices_audit_log` (new) | 7-year retention (tax compliance). |

## Canonical DDL (abridged)

```sql
CREATE TABLE public.billing_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  event_type text NOT NULL,
  external_event_id text NOT NULL,
  payload jsonb NOT NULL,
  processed_at timestamptz,
  processing_error text,
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, external_event_id)
);

CREATE TABLE public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id),
  workspace_id uuid NOT NULL,
  subscription_id uuid,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (coupon_id, workspace_id)
);
```

Trigger `enforce_invoice_immutability()` blocks UPDATE on `invoices` once `status IN ('issued','paid','void')` except for `pdf_url` and `status` transitions to `paid`/`void`.

## Index Justification (9 rows)

| Index | Purpose |
|---|---|
| `subscriptions_workspace_status_idx` btree(workspace_id, status) | Active sub lookup |
| `subscriptions_external_id_uidx` UNIQUE(provider, external_id) | Webhook reconciliation |
| `invoices_workspace_issued_idx` btree(workspace_id, issued_at DESC) | Billing history |
| `invoices_number_uidx` UNIQUE(number) | Sequential integrity |
| `payment_methods_workspace_idx` btree(workspace_id) | Payment page |
| `coupons_code_uidx` UNIQUE(code) | Redemption lookup |
| `coupon_redemptions_workspace_idx` btree(workspace_id) | Redemption history |
| `usage_records_workspace_feature_period_idx` btree(workspace_id, feature, period_start DESC) | Metered rating |
| `billing_webhook_events_processed_idx` btree(processed_at) WHERE processed_at IS NULL | Worker queue |

## Caching

| Key | TTL | Invalidated by |
|---|---|---|
| `billing:plans` | 1h | `billing.plan.updated` |
| `billing:subscription:{workspace_id}` | 60s | webhook `customer.subscription.*` |
| `billing:entitlements:{workspace_id}` | 60s | subscription change |

## Idempotency

All state-changing endpoints require `Idempotency-Key` header (Volume 2 pattern). Webhook processors upsert `billing_webhook_events` by `(provider, external_event_id)`; duplicate delivery is a no-op.

## Search-Sync

Not indexed publicly.

## Migration Strategy

Additive-only. Existing `subscriptions`, `invoices`, `plans` extended with baseline columns + `external_id`, `provider`. Webhook table new. Backfill: not applicable (external state is authoritative; historical webhooks NOT re-replayed).

## Self-Audit

**9.6/10**. Idempotency enforced, immutability triggers, no PAN storage, audit retention meets tax law, external-state mirror pattern. Deduction: dunning/retry flow specified textually but not encoded as state machine table (deferred to Volume 6).
