# Subscription Management Architecture

Owner: Principal Architecture | Subscription Systems | FinOps
Audience: Senior engineers, product, finance, security, SRE
Horizon: 2026 → 2030
Stack of record: React 18 + TypeScript + Tailwind (Lovable) | Supabase (Postgres 15, PostgREST, Edge Functions) | Redis (roadmap) | Event Bus (roadmap) | Queue Workers (roadmap)

> This document specifies the **Subscription Management** module. It owns the customer↔plan binding, the subscription lifecycle state machine, provisioning of entitlements, and quota reservation. It is **independent** of Payment Processing (Paddle/Stripe adapters), the Plan Catalog (module 00al), Credits (00ai), and Feature Flags (12). It is the *system of record* for "what is currently active for this customer".

---

## 1. Subscription Management Overview

### Purpose
Bind customers (users, teams, organizations) to a specific **PlanVersion**, drive its **lifecycle** (trial → active → renewed → cancelled → expired), and **provision** the resulting entitlements, quotas, and credit grants downstream.

### Business Goals
- Convert trials at high rates via reliable notifications and clean upgrade UX.
- Preserve revenue via robust dunning, grace periods, and retry policies.
- Support enterprise contracts alongside self-serve — one model, many shapes.
- Give finance a defensible source of truth for active MRR/ARR without querying the payment provider.

### Technical Goals
- **Deterministic state machine** with auditable transitions.
- **Entitlement snapshot** stored on the subscription (never re-derived from live plan tables at runtime) — decouples from plan changes.
- **At-least-once event delivery** to downstream consumers, with idempotent handlers.
- **Provider-agnostic**: Paddle today, Stripe tomorrow, contracts always — behind an adapter.
- Sub-10 ms `getActiveSubscription(entity_id)` lookup (cached).

### Module Responsibilities
- Own `subscriptions`, `subscription_items`, `subscription_history`, `trials`, `renewals`, `feature_assignments`, `quota_assignments`, `credit_allocations`, `subscription_metadata`.
- Execute lifecycle transitions and emit domain events.
- Reconcile with the billing provider on webhook + nightly sweep.
- Publish read-only projections (`v_active_subscription`, `v_entitlement_snapshot`).

### Module Boundaries — what it does NOT own
| Concern | Owner |
|---|---|
| Card charging, invoices, tax, dunning collection | Billing (07) |
| Plan catalog, pricing rows, plan versions | Plans (00al) |
| Credit ledger | Credits (00ai) |
| Runtime experiment toggles | Feature Flags (12) |
| Seat assignment inside a team | Teams (00ah) |

### Integration Strategy
Subscriptions consumes `plan.published/deprecated` events, produces `subscription.*` events, and calls Billing via a **provider-agnostic port** (`BillingAdapter`) never touching Paddle/Stripe SDKs from services directly.

---

## 2. Subscription Domain Model

```text
Subscription (1) ─── (N) SubscriptionItem  ── references PlanPricing row
      │
      ├── (N) SubscriptionVersion   (immutable snapshot per state change)
      ├── (1) Trial (optional)
      ├── (N) Renewal
      ├── (N) FeatureAssignment     (provisioned entitlements)
      ├── (N) QuotaAssignment       (provisioned limits + counters)
      ├── (N) CreditAllocation      (grants issued per period)
      ├── (1) SubscriptionMetadata
      └── (N) SubscriptionHistory   (event log)
```

| Entity | Responsibility |
|---|---|
| **Subscription** | Root aggregate. One active per owner (user/team/org). Holds plan_version_id, status, period_start/end, provider IDs. |
| **SubscriptionItem** | Line for base plan, seats, add-on, or metered feature. Enables hybrid pricing (base + seats + metered). |
| **SubscriptionVersion** | Immutable snapshot at each state change — plan_version_id, entitlements, prices — for reconstruction and disputes. |
| **SubscriptionLifecycle** | State machine driver (see §4). |
| **SubscriptionStatus** | `pending, trialing, active, past_due, grace, paused, cancelled, expired, contract_active, contract_expired`. |
| **SubscriptionPeriod** | `current_period_start`, `current_period_end`, `billing_anchor` — drives renewal jobs. |
| **SubscriptionTrial** | Trial config + eligibility fingerprint. |
| **SubscriptionRenewal** | Attempted renewals, outcomes, retry index, next attempt. |
| **SubscriptionCancellation** | `cancel_at`, `cancellation_reason`, `cancelled_by`, effective policy. |
| **SubscriptionSuspension** | Reason (fraud, admin, non-payment), suspended_at, resume policy. |
| **SubscriptionMetadata** | Contract IDs, PO numbers, custom tags, marketing attribution. |
| **SubscriptionHistory** | Append-only event log; source of truth for audit and analytics. |

**Invariants**
- Exactly one subscription per (owner_type, owner_id) in `('trialing','active','past_due','grace','paused','contract_active')` at any instant (partial unique index).
- `plan_version_id` is immutable within a version; a plan change creates a new `SubscriptionVersion`.
- `entitlement_snapshot_json` is set at bind time and refreshed only on plan change or admin override.

---

## 3. Subscription Types

Subscription type is derived from `(owner_type, plan.category, plan.tier, metadata.contract_id)` — no dedicated enum column, keeping the model open.

| Type | Owner | Signal |
|---|---|---|
| Individual | user | owner_type='user', category='self_serve' |
| Team | team | owner_type='team' |
| Organization | org | owner_type='org' |
| Enterprise | org | metadata.contract_id NOT NULL, plan.category='enterprise' |
| Agency | team/org | plan.slug='agency' |
| Developer | user | plan.category='developer' |
| Education | user/org | metadata.education_verified=true |
| Lifetime | user | plan.pricing_model='lifetime', period_end=NULL |
| Usage-Based | any | items include metered pricing, no base fee |
| Hybrid | any | items = base + seat + metered |
| AI (future) | any | plan.category='ai'; metered on ai.tokens.* |

---

## 4. Subscription Lifecycle

```text
                       ┌──── pause ────┐
                       ▼               │
pending ─▶ trialing ─▶ active ─▶ past_due ─▶ grace ─▶ cancelled ─▶ expired
                       │  ▲             │                  ▲
                       │  └── resume ───┘                  │
                       └────── contract_active ────────────┘
                                                           │
                                              restore (admin) → active
```

| Transition | Trigger | Guards | Side-effects |
|---|---|---|---|
| pending → trialing | trial available + eligible | `trial_eligibility_ok` | provision entitlements, emit `trial.started` |
| pending → active | payment method attached, no trial | payment authorized | provision, emit `subscription.activated` |
| trialing → active | trial ends, payment succeeds | `payment_ok` | emit `trial.converted`, `subscription.activated` |
| active → past_due | renewal payment fails | webhook `payment.failed` | schedule retries, emit `subscription.past_due` |
| past_due → grace | retries exhausted | policy `grace_days > 0` | soft-limit entitlements, notify |
| grace → cancelled | grace expires without payment | timer job | de-provision, emit `subscription.cancelled` |
| active/grace → paused | user or admin action | permission | freeze quotas, stop billing |
| paused → active | user resume | payment_ok | re-provision |
| any → cancelled | user cancel | policy: immediate vs end_of_period | schedule end-of-period or immediate teardown |
| cancelled → expired | period_end reached | timer | full de-provision, archive |
| expired → active | user re-subscribes | new subscription row (not restore) | — |
| cancelled/expired → active | admin restore | `subscriptions.restore` permission | audit dual-control |
| pending → contract_active | signed contract loaded | admin | provision per contract terms |

All transitions are executed inside `SubscriptionStateMachine.transition()` which writes `subscription_history` + emits an event atomically (transactional outbox).

---

## 5. Trial Management

Trial configuration lives on `plan_policies.trial_days` **plus** a per-subscription `trials` row for exceptions.

| Type | Modeling |
|---|---|
| Free trial | `trials(subscription_id, kind='time', days=14)` |
| Limited trial | `kind='feature_limited'`, `feature_overrides jsonb` restricts entitlements |
| Time-based | `kind='time'`, `days`, `ends_at` |
| Feature-limited | see above; used for "trial without card" |
| Credit-based | `kind='credit'`, `credit_amount`; ends on exhaustion |
| One-time | `trial_eligibility(owner_type, owner_id, plan_slug)` unique index prevents repeats |
| Enterprise | `kind='enterprise'`, longer duration, POC scope in metadata |

**Eligibility fingerprint** = SHA256(owner_id + payment_method_fingerprint + email_domain) blocks trial abuse across accounts. Held in `trial_eligibility_blocklist`.

**Conversion**: on `trial.ends_soon` (T-3d, T-1d) → notification. On conversion, `trials.converted_at` set + `trial.converted` event.
**Expiration**: on `trials.ends_at` without payment method → transition to `cancelled` (feature/credit trial) or `past_due` (paid-after-trial).

---

## 6. Renewal Management

`renewals(id, subscription_id, attempt, status, scheduled_at, executed_at, error, next_retry_at)`.

- **Automatic renewal**: cron worker `renewal_worker` (every 5 min) picks `subscriptions` where `current_period_end <= now() + 1h AND auto_renew=true`.
- **Manual renewal**: `POST /subscriptions/:id/renew` (for invoice-paid enterprise).
- **Cycles**: monthly, annual, lifetime (no renewal), metered (period rollover only).
- **Grace period**: `plan_policies.grace_period_days` — subscription stays `grace` with soft limits.
- **Notifications**: T-7d, T-3d, T-1d, T-0, +1d, +3d, +7d (grace expiry).
- **Failure & retry schedule** (dunning): 1h, 24h, 72h, 7d, 14d — configurable per plan.
- **Expiration**: after retries + grace, transition to `cancelled` → `expired`.

Idempotency via `renewals.idempotency_key = subscription_id + period_start` prevents double-charge.

---

## 7. Upgrade & Downgrade Engine

Change requests go through `SubscriptionChangeService.plan(change) → preview → commit`.

| Change | Semantics |
|---|---|
| Immediate upgrade | Effective now; proration credit issued; entitlements re-provisioned; event `subscription.upgraded` |
| Scheduled upgrade | Stored in `subscription_changes(scheduled_at)`, applied by worker at period end |
| Prorated upgrade | Billing computes proration from `plan_pricing` diff × time remaining |
| Immediate downgrade | Allowed only if usage fits target quotas; else scheduled |
| Scheduled downgrade | Default; applied at period end; announced in UI |
| Feature migration | Entitlement diff computed from old/new plan; `feature_assignments` upserted; downgraded features enter `data_retention_days` window |
| Quota recalculation | `quota_assignments` re-issued with new limits; usage counters preserved |
| Credit reconciliation | Unused monthly credit grant is prorated per policy (forfeit / carry / refund) |

`can_change_plan(subscription_id, target_version_id)` returns `{ ok, blockers[], preview: { proration_cents, effective_at, feature_diff, quota_diff } }`.

---

## 8. Feature Provisioning

Provisioning is a **pure function** of `PlanVersion + Overrides → EntitlementSnapshot`, then materialized into `feature_assignments` and `quota_assignments`.

```text
PlanVersion ─┐
Overrides   ─┼─▶ EntitlementResolver ─▶ Snapshot ─▶ ProvisioningPipeline
Contract     ┘                                        ├── feature_assignments
                                                      ├── quota_assignments
                                                      ├── credit_allocations
                                                      ├── api.rate_limit_bucket
                                                      └── emit provisioning.completed
```

- **Plan features** copied verbatim from `plan_features`.
- **Feature flags** (module 12) can OVERRIDE for experiments; override is time-bound and logged.
- **Quotas** written with `period_start/period_end`; reset by the Quota Reset Worker.
- **Credits** granted via `Credits.grant(owner_id, amount, source='subscription:<id>', period)`.
- **API access** publishes a rate-limit bucket keyed on `subscription_id`.
- **Storage/automation/AI** limits published for downstream enforcement.

Provisioning is **idempotent** by `(subscription_id, version_id, period_start)`.

---

## 9. Relationships

| Peer | Relationship |
|---|---|
| Plans (00al) | `subscriptions.plan_version_id → plan_versions.id`. Consumes `plan.published/deprecated`. |
| Users | `owner_type='user'`, `owner_id=auth.uid()` |
| Teams / Orgs | `owner_type='team'|'org'`, `owner_id=team/org id` |
| Credits (00ai) | Issues `credit_allocations` per period; forfeits on downgrade per policy |
| Billing (07) | Calls `BillingAdapter.createCheckout/renew/cancel/refund`; receives provider webhooks |
| Invoices / Payments | Reads via Billing; correlates via `provider_subscription_id` |
| Developer APIs | Publishes rate-limit tier + monthly quota |
| Analytics | Consumes all `subscription.*` events for MRR/ARR, churn cohort, LTV |
| Administration | CRUD + override + restore + dual-control |
| AI Platform (future) | Reads AI entitlements + token quotas from snapshot |

---

## 10. REST API Architecture

Public/user endpoints (authenticated):
- `POST /api/subscriptions` — create (`plan_slug`, `owner`, `payment_method_id?`, `coupon?`, `trial?`)
- `GET  /api/subscriptions/:id` — detail
- `GET  /api/subscriptions/current?owner=team:123` — active binding
- `POST /api/subscriptions/:id/preview-change` — dry-run upgrade/downgrade
- `POST /api/subscriptions/:id/upgrade` / `/downgrade`
- `POST /api/subscriptions/:id/pause` / `/resume`
- `POST /api/subscriptions/:id/cancel` — body `{ effective: 'immediate'|'end_of_period', reason }`
- `POST /api/subscriptions/:id/renew` — manual/enterprise
- `GET  /api/subscriptions/:id/history`
- `GET  /api/subscriptions/:id/usage` — snapshot of quota counters
- `GET  /api/subscriptions/:id/entitlements`

Admin (permission-gated):
- `POST /admin/subscriptions/:id/override` — set entitlement override (audited)
- `POST /admin/subscriptions/:id/restore`
- `POST /admin/subscriptions/:id/reconcile` — force reconcile with provider

Webhooks (server-to-server):
- `POST /webhooks/billing` — signature-verified provider events → state machine

All mutations require `Idempotency-Key`. All responses paginated (cursor). Versioned via media type `application/vnd.doctools.subscriptions.v1+json`.

---

## 11. Database Design

```sql
subscriptions(
  id uuid PK,
  owner_type text CHECK IN ('user','team','org'),
  owner_id uuid NOT NULL,
  plan_id uuid FK,
  plan_version_id uuid FK,
  status subscription_status NOT NULL,
  auto_renew bool DEFAULT true,
  billing_interval text,
  currency char(3),
  current_period_start timestamptz,
  current_period_end   timestamptz,
  trial_ends_at timestamptz NULL,
  cancel_at timestamptz NULL,
  cancelled_at timestamptz NULL,
  ended_at timestamptz NULL,
  provider text,                          -- paddle|stripe|manual
  provider_subscription_id text NULL,
  entitlement_snapshot_json jsonb NOT NULL,
  contract_id uuid NULL,
  created_at, updated_at, created_by
);
CREATE UNIQUE INDEX uniq_active_owner ON subscriptions(owner_type, owner_id)
  WHERE status IN ('trialing','active','past_due','grace','paused','contract_active');

subscription_items(
  id, subscription_id FK, kind text,       -- base|seat|addon|metered
  plan_pricing_id FK, quantity int, unit_amount_cents bigint,
  metered_feature_slug text NULL,
  included_qty int NULL
);

subscription_history(
  id, subscription_id FK, event text, from_status, to_status,
  actor_id, reason text, diff jsonb, created_at
) PARTITION BY RANGE (created_at);

trials(subscription_id PK FK, kind, days, ends_at, converted_at, source);
trial_eligibility_blocklist(fingerprint text PK, blocked_at, reason);

renewals(id, subscription_id FK, attempt int, status text,
         scheduled_at, executed_at, next_retry_at, error text,
         idempotency_key text UNIQUE);

feature_assignments(subscription_id FK, feature_slug, value_json,
                    source text,                    -- plan|override|flag
                    effective_from, effective_to,
                    PRIMARY KEY(subscription_id, feature_slug));

quota_assignments(subscription_id FK, limit_slug, value_int,
                  is_unlimited bool, unit, reset_period,
                  period_start, period_end,
                  used_int bigint DEFAULT 0,
                  PRIMARY KEY(subscription_id, limit_slug, period_start));

credit_allocations(id, subscription_id FK, amount, granted_at,
                   period_start, period_end,
                   ledger_entry_id uuid);          -- link into Credits ledger

subscription_metadata(subscription_id PK FK, tags text[], po_number text,
                      attribution jsonb, notes text);

subscription_changes(id, subscription_id FK, kind text,
                     target_plan_version_id FK, effective_at, executed_at,
                     preview jsonb, status text);

subscriptions_archive(...)  -- expired > 400 days
subscription_audit_logs(...) -- hash-chained, service_role only
```

**Indexes**: `subscriptions(owner_type, owner_id)`, `subscriptions(status, current_period_end)`, `subscriptions(plan_version_id)`, `renewals(scheduled_at) WHERE status='pending'`, `subscription_history(subscription_id, created_at DESC)`.
**RLS**: owners read their own; workspace admins read team subs; service_role writes lifecycle; `subscription_audit_logs` service_role only. All public tables receive explicit `GRANT` in the same migration.

---

## 12. Folder Structure

```text
modules/
  subscriptions/
    controllers/     # HTTP + webhook handlers
    services/        # SubscriptionService, ChangeService, RenewalService, TrialService, ProvisioningService
    repositories/    # only layer touching Supabase
    entities/        # Subscription, Item, Trial, Renewal, EntitlementSnapshot
    dto/             # request/response contracts
    validators/      # Zod: create, change, cancel, override
    middleware/      # ownership guard, permission guard, idempotency, rate limit
    policies/        # canUpgrade, canDowngrade, canCancel, trialEligibility
    provisioning/    # EntitlementResolver, ProvisioningPipeline, downstream adapters
    events/          # event contracts, outbox writer, consumer stubs
    jobs/            # renewal_worker, dunning_worker, trial_expiry, quota_reset, reconciler
    routes/          # HTTP + webhook routes
    config/          # status enum, retry schedules, notification cadences
    tests/           # unit/, integration/, contract/, load/
  shared/
    billing/         # BillingAdapter port + Paddle/Stripe implementations
    events/  audit/  cache/  errors/  auth/
```

Purpose: strict layering (controllers → services → repositories); `provisioning/` isolates the pure resolver from side-effect adapters; `jobs/` is stateless workers scaled independently.

---

## 13. Validation Rules

| Field | Rule |
|---|---|
| status transition | Only edges in state machine; rejected 409 otherwise. |
| plan compatibility | `owner_type` compatible with `plan.category` (e.g., no `team` on individual-only plan). |
| upgrade rules | Target must be in `plan_policies.allowed_targets`; usage must fit new quotas or block. |
| trial eligibility | Owner + fingerprint not in blocklist; plan allows trial. |
| renewal dates | `current_period_end > current_period_start`; interval matches plan. |
| quota limits | `used_int <= value_int` before downgrade commits. |
| billing cycles | matches plan pricing interval; cannot mix monthly item with annual base. |
| metadata | tag length ≤ 40; PO number `[A-Z0-9-]{3,40}`. |

Zod at edge + Postgres CHECK/trigger for defense-in-depth.

---

## 14. Security

- **Ownership**: RLS ensures a user only reads/writes subscriptions they own or admin. All controllers re-verify.
- **Upgrade auth**: requires `subscriptions.change` permission on owning entity (self, or team admin).
- **Cancellation rules**: end-user cannot cancel enterprise/contract subs (contract-only path via admin).
- **Enterprise contracts**: `contract_id` locks the subscription; only `super_admin + finance_admin` dual-control can modify.
- **Feature integrity**: `feature_assignments.source` records provenance; admin overrides always audited with reason.
- **Audit**: every state change writes `subscription_history` + `subscription_audit_logs` (hash-chained).
- **Provider webhooks**: HMAC signature verified, replay-protected by `event_id` dedupe table.
- **OWASP**: idempotency keys, input validation, RLS, rate limits (10 mutations/min/user on subscription endpoints), secrets in Lovable Cloud secrets.

---

## 15. Performance

- **Cache**: `getActiveSubscription(owner)` cached L1 60s / L2 Redis 5 min; invalidated on `subscription.*` events.
- **Quota cache**: `quota_assignments` row cached per subscription; decrement in Redis with periodic flush to Postgres.
- **Feature resolution**: `entitlement_snapshot_json` on the subscription row → single query.
- **Provisioning**: pipeline runs in an outbox worker so user-facing calls return < 200 ms.
- **Background**: renewal, dunning, trial-expiry, quota-reset, reconciler — all stateless, horizontally scaled.
- **Indexing**: see §11.
- **Query optimization**: partial unique on active subs; hash join on `plan_version_id`; MV `mv_active_subscriptions_by_plan` for admin dashboards.

---

## 16. Monitoring

Metrics (Prometheus/OTel):
- `subscriptions.active.count{plan,owner_type}` (gauge, from MV)
- `subscriptions.renewals.attempted/succeeded/failed{plan}`
- `subscriptions.trial.started/converted/expired{plan}`
- `subscriptions.upgrade/downgrade/cancel.count{from,to,reason}`
- `subscriptions.provisioning.latency_ms`, `.failure_rate`
- `subscriptions.api.request_duration_seconds{route,method,status}`
- `subscriptions.reconciler.drift{provider}` — count of subs where our state != provider

Alerts:
- provisioning failure rate > 1 % in 5 min
- renewal failure rate > 10 % in 15 min
- reconciler drift > 50
- webhook signature failure > 0 in 5 min

---

## 17. Logging & Auditing

| Log | Content | Retention |
|---|---|---|
| Subscription logs | lifecycle transitions, actor, reason | 400 d hot |
| Renewal logs | attempt, outcome, provider response id | 7 y |
| Upgrade/Downgrade logs | source/target versions, proration | 7 y |
| Provisioning logs | entitlement diffs, adapter responses | 90 d hot / 2 y archive |
| Security logs | permission denials, signature failures, dual-control breaks | 400 d |
| Audit logs | append-only hash-chained | append-only |
| Compliance logs | SOX/GDPR-relevant | 7 y, immutable, exported weekly |

All logs structured JSON with `trace_id`, `subscription_id`, `owner_id`, `plan_version_id`.

---

## 18. Event-Driven Architecture

Emitted via transactional outbox → event bus:

| Event | Payload | Consumers |
|---|---|---|
| `subscription.created` | id, owner, plan_version_id | Analytics, CRM, Onboarding |
| `subscription.activated` | id, entitlement_snapshot | Provisioning, Credits (grant), Feature Flags (defaults), Notifications (welcome) |
| `subscription.renewed` | id, period_start/end | Credits (regrant), Billing (invoice link), Analytics (MRR) |
| `subscription.upgraded` | id, from_version, to_version, diff | Provisioning, Notifications, Analytics (expansion MRR) |
| `subscription.downgraded` | id, from, to, effective_at | Provisioning (schedule), Analytics (contraction) |
| `subscription.paused` / `.resumed` | id | Billing, Analytics |
| `subscription.past_due` | id, attempt | Notifications, Feature Flags (soft-limit) |
| `subscription.cancelled` | id, reason, effective_at | Retention flow, Analytics (churn), Notifications |
| `subscription.expired` | id | De-provisioning, Data retention worker |
| `trial.started` | id, ends_at | Onboarding, Analytics |
| `trial.converted` | id | Analytics (conv rate), Marketing |
| `trial.expired` | id | De-provisioning, Notifications |
| `subscription.provisioning.completed` | id, snapshot | Cache invalidation, API gateway (rate-limit bucket) |

Delivery: at-least-once; consumers idempotent on `event_id`.

---

## 19. Integration Strategy

- **Plans**: on `plan.published`, cache new version; on `plan.deprecated`, mark existing subs `migration_recommended`.
- **Credits**: `credit_allocations` created on activation/renewal; forfeiture on downgrade per plan policy.
- **Billing**: `BillingAdapter` port; provider adapters translate to Paddle/Stripe. Webhooks fan into state machine.
- **Payments / Invoices**: correlated by `provider_subscription_id`; never modeled here.
- **Users / Teams / Orgs**: ownership resolution via `owner_type/id`; team seat gating uses `feature_assignments.seats.max`.
- **Analytics**: subscribes to all `subscription.*` and `trial.*` events for MRR/ARR/churn/LTV.
- **Developer APIs**: on activation, publishes rate-limit + monthly quota bucket keyed on subscription.
- **Administration**: full admin surface with override + restore + reconcile.
- **AI Platform (future)**: AI entitlements + token quotas provisioned identically; usage debits against `credit_allocations`.

---

## 20. Testing Strategy

- **Unit**: state machine transitions, policy predicates, entitlement resolver, proration math.
- **Integration**: repo ↔ Postgres with RLS on; provisioning pipeline end-to-end; webhook signature verification.
- **Provisioning tests**: golden snapshots for (plan_version × overrides) — diff-gated in CI.
- **Renewal tests**: simulated clocks (via `pg_clock_mock`) covering success, retry, grace, expiry.
- **Upgrade tests**: matrix of (from_plan × to_plan × usage_state × timing).
- **Performance**: k6 — `getActiveSubscription` p95 < 10 ms @ 5k rps; provisioning p95 < 500 ms.
- **Security**: RBAC matrix, RLS negative tests, webhook replay/tamper tests.
- **Regression**: nightly reconciler run against sandbox providers.

---

## 21. Scalability

- **Millions of subscriptions**: partial-active index keeps hot path O(log n); history table partitioned monthly.
- **Global regions**: subscription writes routed to region-local Postgres primary; reads from replicas.
- **Multi-tenancy**: `tenant_id` (nullable) on subscriptions; RLS scopes automatically.
- **Horizontal scaling**: controllers stateless behind LB; workers scaled per queue depth.
- **Microservices migration**: `BillingAdapter` + event contracts already isolate the domain; module lifts into its own service without consumer changes.

---

## 22. Common Anti-Patterns

| Anti-pattern | Consequence | Avoidance |
|---|---|---|
| Hardcoded subscription logic (`if plan==='pro'`) | Ships require deploys; drift with catalog | Data-driven via `entitlement_snapshot_json` |
| No lifecycle state machine | Illegal state combos; support nightmares | Explicit FSM with guarded transitions |
| Weak upgrade rules | Enterprise negotiations impossible | `allowed_targets` + `can_change_plan` preview |
| Improper feature provisioning | Divergence between UI, API, and billing | Single `ProvisioningPipeline` with idempotency |
| Poor quota sync | Users blocked or over-consuming | `quota_assignments` per period + Redis counters + nightly reconcile |
| No audit trail | Failed audits; disputes unwinnable | Hash-chained `subscription_audit_logs` + `subscription_history` |
| No event processing | Consumers poll or drift | Transactional outbox + at-least-once bus |
| Improper state management (status set in multiple places) | Race conditions | Only the state machine writes `status`; guarded by row lock |

---

## 23. Enterprise Best Practices

- **Architecture**: aggregate root pattern, transactional outbox, provider-agnostic port.
- **Provisioning**: pure resolver + idempotent pipeline; snapshot on the subscription.
- **Security**: RLS everywhere, dual-control on enterprise/contract mutations, hash-chained audit, webhook signature enforcement.
- **Performance**: cache active subscription; snapshot entitlements; Redis-backed quota counters.
- **Scalability**: partition history, partial indexes, region routing, stateless workers.
- **Maintainability**: state machine as first-class code, generated types from Zod, contract tests on webhook & event schemas.
- **DX**: local seed for plans + fake billing adapter; scripted subscription lifecycle simulator.
- **OpEx**: runbooks for renewal storm, provider outage, reconciler drift, mass migration; canary rollout for state-machine changes.

---

## 24. Implementation Roadmap

### Phase 1 — Foundation (P0, M)
Objectives: schema, RLS, state machine, self-serve create/cancel.
Deliverables: `subscriptions`, `subscription_items`, `subscription_history`, `feature_assignments`, `quota_assignments`; `POST/GET /subscriptions`, cancel.
Dependencies: Plans (00al), Audit (11).
Validation: unique-active constraint holds; create → active emits event; audit rows present.

### Phase 2 — Provisioning & Entitlement Resolver (P0, M)
Deliverables: `EntitlementResolver`, `ProvisioningPipeline`, snapshot on subscription, Redis cache.
Validation: `getActiveSubscription` p95 < 10 ms; snapshot equals resolver output.

### Phase 3 — Trials (P0, S)
Deliverables: `trials`, eligibility blocklist, trial notifications, conversion flow.
Validation: repeat-trial abuse blocked; T-3d/T-1d/T-0 emails sent in test clock.

### Phase 4 — Renewal & Dunning (P0, L)
Deliverables: `renewals`, retry schedule, grace, `renewal_worker`, `dunning_worker`, notifications.
Dependencies: Billing (07).
Validation: simulated failures follow retry ladder; grace → cancel transition on time.

### Phase 5 — Upgrade/Downgrade Engine (P1, L)
Deliverables: `subscription_changes`, preview endpoint, immediate/scheduled paths, proration integration, feature/quota migration.
Validation: usage-blocked downgrade rejected; scheduled upgrades apply at period end exactly once.

### Phase 6 — Credits Integration (P1, M)
Deliverables: `credit_allocations` per period, grant on activate/renew, forfeit on downgrade per policy.
Dependencies: Credits (00ai).

### Phase 7 — Enterprise Contracts (P1, L)
Deliverables: contract binding, `contract_active` status, admin override + dual-control, custom entitlements.

### Phase 8 — Reconciler + Observability (P1, M)
Deliverables: nightly reconciler vs provider, drift alerts, metrics, dashboards, runbooks.

### Phase 9 — Multi-region / White-label / AI (P2, L)
Deliverables: `tenant_id` scoping, regional routing, AI subscription templates, marketplace revenue-share subs.

Each phase closes with: migrations linted, RLS negative tests green, load test recorded, event contract snapshot committed, runbook updated.

---

## 25. Future Readiness

- **Usage-Based Billing**: metered `subscription_items` + `quota_assignments` with `used_int` counters already in schema; only meter reporter differs per feature.
- **AI Service Subscriptions**: same aggregate; entitlements carry model allowlist; token debits via Credits ledger.
- **Marketplace Subscriptions**: revenue-share plans provisioned identically; payout module reads from subscription events.
- **Seat-Based Licensing**: `SubscriptionItem(kind='seat')` + Teams module consumes `seats.max` entitlement.
- **Enterprise Contracts**: `contract_id` + `contract_active` status already first-class.
- **Multi-Currency**: `currency` on subscription; Billing handles conversion; catalog delivers per-currency pricing.
- **Regional policies**: `region_code` on subscription drives compliant renewal/cancellation rules.
- **White-Label**: `tenant_id` scoping via RLS; per-tenant plans transparently supported.
- **Dynamic Pricing**: pricing lives in Plans; subscription references `plan_version_id`, so experiments become new versions with no schema change.
- **Future SaaS Products**: adding a product = new plan categories + entitlement slugs; the subscription aggregate is unchanged.

The module is deliberately built so that **2030's subscription shape is a new snapshot, not a new database**.
