# Phase 4 - SaaS Monetization: Execution Plan

Owner: Platform + Billing
Status: Proposed
Depends on: Phase 3 Execution Engine (waves 1-5 complete, ai-summarize at 10% ramp with auto-rollback guard)

## Goals

1. Turn DocTools into a monetized SaaS with paid plans, metered usage, and
   billing-gated tools without breaking the free experience.
2. Reuse the Execution Engine as the enforcement point for quotas, entitlements,
   and pricing rules - no new gating layer.
3. Ship pricing changes safely with the same feature-flag + auto-rollback model
   used for the engine.

## Scope

### 1. Billing foundation
- Provider: Stripe (managed via `payments--enable_stripe_payments`).
- Tables already present: `plans`, `subscriptions`, `invoices`, `coupons`,
  `coupon_redemptions`, `billing_webhook_events`, `workspace_members`.
- New edge functions:
  - `billing-checkout` - create Checkout Session, return URL.
  - `billing-portal` - create Customer Portal session.
  - `billing-webhook` - verify Stripe signature, upsert into `subscriptions` /
    `invoices` / `billing_webhook_events` (idempotent by event id).
- Client hook `useBilling` (exists) wired to real subscription row + plan
  entitlements JSONB.

### 2. Entitlements + billing-gated tools
- Extend `plans.entitlements` JSONB with:
  ```json
  {
    "tools_allowed": ["*"] | ["pdf-merge","ai-summarize"],
    "monthly_execution_quota": 1000,
    "concurrent_executions": 3,
    "max_file_mb": 50,
    "ai_credits_per_month": 100
  }
  ```
- Enforcement point: `supabase/functions/_shared/execution/validate.ts`
  gains an `entitlementsGate()` step that reads the caller's active
  subscription and rejects with `PLAN_REQUIRED` / `QUOTA_EXCEEDED` /
  `CONCURRENCY_LIMIT` before enqueue.
- Client: `QuotaChip` upgraded to show plan tier + upgrade CTA when a tool
  is not in `tools_allowed`.
- New route `/pricing` + `/billing` with plan cards, current usage, invoice
  history.

### 3. Metered AI credits
- `ai_credits` and `ai_credit_ledger` are already in schema; wire them:
  - Grant monthly credits on subscription renewal (webhook handler).
  - Deduct in `ai-run` / `execution-worker` on success only.
  - Surface remaining balance in header + `QuotaChip` for `ai-*` tools.
- Overage strategy (v1): hard cap. Overage packs deferred to v1.1.

### 4. Pricing changes with rollback
- Store plan definitions in `plans` and expose current pricing via a signed
  read from `/api/v1/plans`.
- Rollout: new plans start `is_active=false, rollout_percentage=0`, ramp using
  the same feature-flag pattern (`billing.plan.<slug>`).
- Extend `execution-rollout-guard` into a generic `rollout-guard` that also
  watches billing-related SLOs (checkout success rate, webhook error rate)
  and auto-rolls back a plan flag on breach. Rollbacks recorded in
  `execution_rollout_rollbacks` (rename to `rollout_rollbacks` in Wave 4B).

### 5. Admin + Ops
- Admin console: `/admin/billing` - live MRR, active subs, churn, failed
  invoices, coupon usage. Reuses SLO gauges component.
- Runbook: `docs/runbooks/billing.md` for failed webhooks, disputed charges,
  refund workflow, plan-flag rollback.
- ADR 0005: "Entitlements enforced at the Execution Engine gate, not at the
  UI or REST layer."

## Waves

| Wave | Deliverable | Exit criteria |
| ---- | ----------- | ------------- |
| 4.1 | Stripe integration + webhook + `subscriptions` sync | Test-mode checkout completes; webhook idempotent under replay |
| 4.2 | `plans` seeded (Free / Pro / Team); entitlements schema; `/pricing` + `/billing` pages | User can upgrade / downgrade / cancel; portal opens |
| 4.3 | `entitlementsGate()` in execution engine + `QuotaChip` upgrade CTA | Free user blocked from Pro tool with PLAN_REQUIRED; Pro user runs it; quota decrement visible |
| 4.4 | AI credits ledger wired; monthly grant on renewal | Ledger balances match Stripe invoice period; overrun blocks with QUOTA_EXCEEDED |
| 4.5 | Generic rollout-guard covers billing flags; `/admin/billing` dashboards; ADR 0005 + runbook | Guard rolls back a bad plan flag in staging drill |

## Risks + mitigations

- Webhook drift -> use `billing_webhook_events` as the source of truth,
  reconcile nightly against Stripe.
- Double-charging on retries -> `idempotency_keys` on checkout + credits
  grants.
- Entitlement bypass -> single enforcement point in `validate.ts`; unit +
  E2E test that hitting the engine directly with a mocked plan still gates.
- Pricing rollback breaks live users -> flag-gated, ramp 10% -> 50% -> 100%,
  auto-rollback on checkout error-rate SLO.

## Technical notes

- No Prisma. All schema via `supabase--migration`. All access via Supabase
  client + RLS. `service_role` limited to edge functions.
- Client-side processed tools (pdf-merge, pdf-split) stay dual-path per
  ADR 0004; billing/quota telemetry rides the same engine row.
- Reuse `outbox_events` for `subscription.updated`, `invoice.paid`,
  `credits.granted` so notification dispatch is unchanged.
