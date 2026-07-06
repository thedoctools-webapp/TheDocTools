# 00ai. Credit Management Architecture

Owner: Principal Architecture | FinOps Platform
Audience: Backend, platform, billing, security, and SRE leads
Horizon: 2026 → 2030
Stack of record: Lovable (React 18 + Vite 5 + TS 5 + Tailwind) | Supabase (Postgres 15, PostgREST, GoTrue, Edge Functions) | Redis (planned) | Event Bus (planned) | K8s (planned)

Related modules: `00ae-user-management`, `00ah-team-management`, `00ad-cost-tracking`, `07-billing`, `09-public-api`, `11-audit`, `15-ai`.

---

## 1. Credit Management Overview

### 1.1 Purpose
Credits are the platform's internal unit of account for metered consumption: premium features, API calls, AI tokens, exports, storage, automation runs, marketplace purchases. The Credit Management module owns issuance, custody, consumption, expiration, and reconciliation of every credit unit — with a **double-entry immutable ledger** as the source of truth.

### 1.2 Business Goals
- Enable prepaid, subscription-recurring, promotional, and enterprise-contract credit models on one primitive.
- Support usage-based billing without coupling to a specific payment processor.
- Give finance auditable, reconcilable records to close books monthly.
- Give customers transparent, real-time visibility into balance and burn.

### 1.3 Technical Goals
- **Never mutate a balance.** Balance is always `SUM(ledger)` per account, cached for read.
- **Atomic consumption** with row-level locking and idempotency keys — zero double-spend.
- **Immutable ledger** with append-only entries; corrections use reversing entries.
- **Independent from Billing.** Billing grants credits; Credits meters them. Either can evolve alone.
- **O(1) balance read** via denormalized `credit_balances` maintained by trigger + Redis cache.
- Scale to billions of ledger rows via time-based partitioning.

### 1.4 Module Responsibilities
| In scope | Out of scope |
|---|---|
| Credit accounts, wallets, ledger, transactions | Fiat payment capture (`07-billing`) |
| Grants, consumption, refunds, adjustments, expiry | Invoice generation (`07-billing`) |
| Policies (expiry, carry-forward, priority, caps) | Metering business rules per feature (feature owns rate; credits owns debit) |
| Reservation / hold / commit | AI-specific token accounting (`00ad`, `15-ai` — call into credits) |
| Reconciliation, audit, event outbox | Tax computation |

### 1.5 Module Boundaries
- **Upstream:** Users, Teams, Organizations, Billing (grant triggers), Roles/Permissions.
- **Downstream:** AI, API Gateway, Exports, Marketplace, Automation, Analytics, Admin.
- **Contract:** SECURITY DEFINER functions (`credits_grant`, `credits_reserve`, `credits_commit`, `credits_refund`), REST endpoints under `/credits`, outbox events `credits.*`.

### 1.6 Integration Strategy
- **Inbound events consumed:** `billing.subscription.activated` → recurring grant; `billing.subscription.canceled` → stop future grants; `user.hard_deleted` → freeze + reconcile; `team.deleted` → transfer or forfeit per policy.
- **Outbound events emitted:** `credits.granted`, `credits.reserved`, `credits.consumed`, `credits.refunded`, `credits.expired`, `credits.balance.updated`, `credits.adjustment.created`, `credits.policy.changed`.
- **Sync interfaces:** PostgREST-friendly views (`v_my_balance`, `v_my_ledger`); Edge Functions for consume/refund (need atomic locking, idempotency, and cross-service audit).

---

## 2. Credit Domain Model

```
Owner (User | Team | Organization | Service)
   │
   └── CreditAccount ──1:N── CreditWallet ──1:N── CreditLedgerEntry (immutable)
             │                     │
             │                     ├── CreditBalance (denormalized cache)
             │                     └── CreditReservation (holds)
             │
             ├── CreditGrant (issuance record)
             ├── CreditConsumption (debit reference)
             ├── CreditRefund (compensating grant)
             ├── CreditAdjustment (manual +/-)
             ├── CreditExpiration (job-driven zeroing entries)
             ├── CreditPolicy (per-account or per-wallet rules)
             └── CreditMetadata (JSONB tags: source, contract_id, cost_center)
```

| Entity | Responsibility |
|---|---|
| **CreditAccount** | Aggregate root per owner (user/team/org). Holds default policy, currency-of-record, status. |
| **CreditWallet** | Sub-partition inside an account by `credit_type` and (optionally) `expires_at` cohort. Enables per-type balance and prioritized consumption. |
| **CreditBalance** | Denormalized `available`, `reserved`, `lifetime_granted`, `lifetime_consumed` per wallet. Rebuilt from ledger; cached in Redis. |
| **CreditTransaction** | Logical grouping (grant / consumption / refund / adjustment / transfer) of one or more ledger entries. Carries idempotency key, actor, reason, external refs. |
| **CreditLedgerEntry** | Immutable double-entry line: `(wallet_id, direction ∈ {debit,credit}, amount, transaction_id, ref, running_balance, created_at)`. |
| **CreditAllocation** | Reservation with expiry; converts to debit on commit or releases on cancel. |
| **CreditGrant** | Issuance record: source (subscription/purchase/promo/adjustment), amount, wallet target, policy overrides. |
| **CreditConsumption** | Debit record with feature key, cost breakdown, request id. |
| **CreditRefund** | Compensating credit tied to an original consumption via `original_transaction_id`. |
| **CreditExpiration** | System-issued debit when a wallet's `expires_at` passes; balance zeroed with audit reason. |
| **CreditPolicy** | Rules: expiry days, carry-forward cap, max balance, negative allowance (grace), consumption priority, reservation TTL. |
| **CreditAdjustment** | Support/finance override with mandatory reason + approver. |
| **CreditMetadata** | JSONB per transaction and per wallet for extensibility without schema churn. |

Invariants:
- `SUM(direction*amount) per wallet == credit_balances.available + credit_balances.reserved`.
- No row in `credit_ledger` is ever updated or deleted after commit.
- Every consumption references an `idempotency_key` unique within `(account_id, feature_key, idempotency_key)`.

---

## 3. Credit Types

Encoded as enum `credit_type` + wallet-per-type. Consumption engine walks wallets in **policy-defined priority** order.

| Type | Source | Default expiry | Refundable | Notes |
|---|---|---|---|---|
| `free` | Signup / daily allowance | 30 days rolling | No | Consumed first |
| `trial` | Trial activation | Trial end date | No | Forfeited on plan downgrade |
| `subscription` | Recurring billing | End of billing period | No | Reset each cycle unless carry-forward |
| `purchased` | One-time top-up | 12 months | Yes (within window) | Consumed last (survives longest) |
| `bonus` | Retention / referral | Configurable | No | |
| `promotional` | Marketing campaign | Campaign end | No | Trackable via `campaign_id` metadata |
| `organization` | Enterprise contract | Contract term | Contractual | Pool shared by workspaces/teams |
| `team` | Team budget carve-out | Inherits from org | Contractual | Sub-pool with cap |
| `api` | API-only quota | Per-plan | No | Cannot fund AI unless policy allows |
| `ai` (future) | AI-only quota | Per-plan | No | Feeds `00ad`/`15-ai` |
| `storage` | Storage quota | Per-plan | No | Metered by bytes*day |
| `marketplace` | Vendor payouts, buyer wallets | Configurable | Yes | Requires KYC for cash-out |
| `custom` | Tenant-defined | Tenant policy | Tenant policy | Extensible without schema change |

Priority default: `free → trial → promotional → bonus → subscription → team → organization → purchased`. Overridable per policy.

---

## 4. Credit Lifecycle

```
                ┌──────────┐
grant──────────▶│ granted  │──activate──▶┌─────────┐  reserve  ┌──────────┐
                └────┬─────┘             │ active  │──────────▶│ reserved │
                     │                    └────┬────┘           └────┬─────┘
                     │ expire (never used)      │ consume            │ commit
                     ▼                          ▼                    ▼
                 ┌────────┐                 ┌──────────┐         (debit ledger)
                 │expired │◀────expire──────│ consumed │◀─────────┘
                 └────────┘                 └────┬─────┘
                                                 │ refund
                                                 ▼
                                            ┌──────────┐
                                            │ refunded │──▶ archived
                                            └──────────┘
                     ▲
                     │ adjust (+/-)
                     ▼
                 ┌──────────┐
                 │ adjusted │
                 └──────────┘
```

State transitions:
| From → To | Trigger | Guard |
|---|---|---|
| ∅ → granted | Billing/promo/admin | Actor has `credits.grant`; amount > 0; policy honored |
| granted → active | Immediate on commit | Wallet not expired |
| active → reserved | `credits_reserve()` | Available ≥ amount; reservation TTL set |
| reserved → consumed | `credits_commit()` | Reservation still valid; idempotent |
| reserved → active | `credits_release()` or TTL expiry | Reservation not committed |
| active → expired | Cron @ `expires_at` | Balance > 0; policy != `carry_forward` |
| consumed → refunded | Support/API refund | Within refund window; original tx found |
| any → adjusted | Admin adjustment | `credits.adjust`; reason + approver mandatory |
| any → archived | Retention (7 years) | Age; ledger moved to cold storage, hash chain preserved |

---

## 5. Credit Ledger (Double-Entry, Immutable)

**Every state change is an append.** Balance is *derived*, never *stored authoritatively* in mutable form.

### 5.1 Entry shape
```
credit_ledger(
  id                bigserial PK,
  transaction_id    uuid NOT NULL,
  wallet_id         uuid NOT NULL,
  account_id        uuid NOT NULL,
  direction         ledger_direction NOT NULL,        -- 'credit' (+) | 'debit' (-)
  amount            numeric(20,6) NOT NULL CHECK (amount > 0),
  running_balance   numeric(20,6) NOT NULL,           -- post-entry, per wallet
  entry_type        ledger_entry_type NOT NULL,       -- grant|consume|reserve|release|refund|expire|adjust|transfer_in|transfer_out|correction
  ref_type          text,                             -- 'feature'|'invoice'|'api_request'|'ai_run'|...
  ref_id            text,
  idempotency_key   text,
  actor_id          uuid,
  reason            text,
  metadata          jsonb,
  hash_prev         bytea,                            -- optional Merkle chain for tamper evidence
  hash_self         bytea,
  created_at        timestamptz NOT NULL DEFAULT now()
);
```
No `UPDATE`/`DELETE` grants on `credit_ledger` — only `INSERT` via SECURITY DEFINER functions.

### 5.2 Double-entry rules
- **Grant:** credit(wallet) + debit(issuer control account).
- **Consumption:** debit(wallet) + credit(revenue-recognition account per feature).
- **Refund:** reverse-pair of the original consumption entries.
- **Transfer:** debit(source wallet) + credit(destination wallet).
- **Expiration:** debit(wallet) + credit(expiration account).

Every logical operation writes ≥ 2 rows in the same DB transaction sharing `transaction_id`. Sum across all accounts of a tenant = 0 (accounting equation).

### 5.3 Running balance & correctness
- `running_balance` computed in the same transaction under `SELECT ... FOR UPDATE` on the wallet row → serializes concurrent writers, prevents race conditions.
- Nightly `ledger_reconciler` job recomputes `SUM(direction*amount)` per wallet, compares to `credit_balances.available` and last `running_balance`. Discrepancy > 0 → PagerDuty.

### 5.4 Corrections
Never edit. Insert `entry_type='correction'` referencing offending transaction with `hash_prev` chain preserved. Every correction requires two-person approval and audit note.

### 5.5 Why derive balances
- Guarantees auditability (a balance you can't reconstruct is untrustworthy).
- Enables point-in-time balance queries (`SUM WHERE created_at <= t`).
- Enables partition/shard migration without rewriting balances.
- Aligns with GAAP/SOX audit expectations.

---

## 6. Credit Policies

`credit_policies` per account or per wallet-type, versioned:

| Policy | Options |
|---|---|
| Recurrence | `monthly` / `annual` / `lifetime` / `daily` |
| Expiration | `never` / `end_of_period` / `n_days` / `n_months` |
| Carry-forward | `none` / `cap_n` / `unlimited` |
| Max balance cap | integer or null |
| Negative balance | `forbidden` (default) / `grace_n_units` / `grace_n_days` |
| Grace behavior | fail-closed vs allow-with-alert |
| Priority | ordered list of `credit_type` |
| Reservation TTL | seconds (default 300) |
| Refund window | days (default 30) |
| Rounding | integer / 6-decimal |
| Fair-use daily cap | integer or null |

Policies attach at three levels with **narrowest wins**: platform default → plan default → tenant/org override → account override.

---

## 7. Credit Consumption Engine

### 7.1 Two-phase consumption (reserve/commit)
Long-running or externally-billable operations (AI runs, exports, marketplace purchase) use:
1. `credits_reserve(account, amount, feature_key, idempotency_key)` → picks wallets per priority, writes reservation rows; returns `reservation_id`.
2. Perform work.
3. `credits_commit(reservation_id, actual_amount)` — settles at actual cost (≤ reserved). Excess is released.
4. `credits_release(reservation_id)` on failure.
Reservations auto-expire per policy TTL → nightly sweeper releases.

Fast-path (`credits_consume` = reserve+commit atomically) for cheap synchronous operations.

### 7.2 Consumption surfaces
| Surface | Feature key | Cost source |
|---|---|---|
| Feature usage | `feature.<slug>` | Static from `feature_prices` table |
| API usage | `api.<endpoint>` | Per-request or per-payload-byte |
| Exports | `export.<format>` | Per row + fixed overhead |
| File storage | `storage.bytes` | Rollup daily → single debit per account per day |
| Background jobs | `job.<type>` | Per job duration slot |
| Automation | `automation.run` | Per node executed |
| Premium features | `premium.<slug>` | Flat |
| Marketplace | `marketplace.purchase.<listing>` | Listing price |
| AI (future) | `ai.<model>` | Tokens × unit price; delegates to `00ad`/`15-ai` |
| Workflow | `workflow.step.<type>` | Per step |

Feature owners register price via `feature_prices(feature_key, unit, price_credits, effective_from)`. Repricing versioned, never mutates historic ledger.

### 7.3 Idempotency
Every consume/reserve requires `idempotency_key`. Repeated calls return original result. Enforced by unique index on `(account_id, feature_key, idempotency_key)`.

### 7.4 Batching
Storage and per-request API costs coalesce hourly/daily via a rollup job to keep ledger volume tractable.

---

## 8. Relationships

| Related | Cardinality | Mechanism |
|---|---|---|
| Users | 1:1 personal account | Auto-created on signup |
| Teams | 1:1 team account | Auto-created on team create; optional |
| Organizations | 1:1 org pool | Enterprise only |
| Subscriptions | 1:N grants | `billing.subscription.activated` → recurring grant job |
| Billing | Loose coupling via events | Billing never reads/writes credit tables directly |
| API Keys | Consumer | API gateway calls `credits_consume` per request |
| Modules | Consumer | Feature registry → `feature_prices` |
| Analytics | Read | Daily rollups from `credit_ledger` partitions |
| Audit Logs | 1:N | Every mutation writes `audit_logs` entry |
| Developer APIs | Consumer + reader | REST endpoints in section 9 |
| AI Platform (future) | Consumer | Uses reserve/commit for token-based cost |

---

## 9. REST API Architecture

Base: `/api/v1/credits`. Bearer auth; tenant-scoped. Idempotency-Key mandatory on all mutating calls.

| Method | Path | Purpose | Permission |
|---|---|---|---|
| GET | `/accounts/me/balance` | Current balance across wallets | authenticated |
| GET | `/accounts/:id/balance` | Aggregate + per-wallet | member of account owner OR `credits.read.any` |
| GET | `/accounts/:id/ledger?cursor=&from=&to=&type=` | History (cursor-paginated) | account owner or admin |
| GET | `/accounts/:id/reservations` | Active holds | account owner |
| POST | `/accounts/:id/grants` | Issue credits | `credits.grant` |
| POST | `/accounts/:id/reserve` | Two-phase reserve | `credits.consume` |
| POST | `/reservations/:id/commit` | Commit reservation | issuer or system |
| POST | `/reservations/:id/release` | Release | issuer or system |
| POST | `/accounts/:id/consume` | One-shot debit | `credits.consume` |
| POST | `/transactions/:id/refund` | Refund | `credits.refund` |
| POST | `/accounts/:id/adjust` | Manual +/- | `credits.adjust` (with reason) |
| POST | `/accounts/:from/transfer` | Transfer to another account | `credits.transfer` |
| GET | `/policies` / `PUT /policies/:id` | Manage policies | `credits.policy.manage` |
| GET | `/usage-summary?group_by=feature|day|user` | Aggregates | `credits.read` |

Errors follow RFC 7807. `INSUFFICIENT_CREDITS`, `RESERVATION_EXPIRED`, `POLICY_VIOLATION`, `IDEMPOTENCY_MISMATCH`, `REFUND_WINDOW_EXPIRED` are first-class codes.

---

## 10. Database Design

```
credit_accounts(
  id uuid PK, owner_type owner_type NOT NULL, owner_id uuid NOT NULL,
  tenant_id uuid NOT NULL, status account_status NOT NULL DEFAULT 'active',
  currency_code text NOT NULL DEFAULT 'CREDIT',
  default_policy_id uuid, created_at, updated_at,
  UNIQUE (owner_type, owner_id)
);

credit_wallets(
  id uuid PK, account_id uuid NOT NULL REFERENCES credit_accounts,
  credit_type credit_type NOT NULL, priority smallint NOT NULL,
  expires_at timestamptz, cohort_key text,  -- e.g. billing period, campaign_id
  policy_id uuid, status wallet_status NOT NULL DEFAULT 'active',
  metadata jsonb, created_at, updated_at,
  UNIQUE (account_id, credit_type, cohort_key)
);

credit_balances(   -- denormalized cache, one row per wallet
  wallet_id uuid PK REFERENCES credit_wallets,
  available numeric(20,6) NOT NULL DEFAULT 0,
  reserved  numeric(20,6) NOT NULL DEFAULT 0,
  lifetime_granted numeric(20,6) NOT NULL DEFAULT 0,
  lifetime_consumed numeric(20,6) NOT NULL DEFAULT 0,
  last_entry_id bigint,
  updated_at timestamptz DEFAULT now()
);

credit_transactions(
  id uuid PK, account_id uuid, transaction_type tx_type NOT NULL,
  idempotency_key text, actor_id uuid, reason text, ref_type text, ref_id text,
  external_id text, metadata jsonb, created_at,
  UNIQUE (account_id, transaction_type, idempotency_key)
);

credit_ledger(   -- see §5.1; PARTITION BY RANGE (created_at) monthly
  ...
);

credit_reservations(
  id uuid PK, account_id, wallet_id, amount numeric,
  feature_key text, idempotency_key text, transaction_id uuid,
  status reservation_status, expires_at timestamptz,
  created_at, committed_at, released_at
);

credit_grants(id uuid PK, transaction_id, source grant_source, amount, wallet_id, effective_at, expires_at, external_ref);

credit_refunds(id uuid PK, original_transaction_id, refund_transaction_id, amount, reason, approver_id, created_at);

credit_adjustments(id uuid PK, transaction_id, delta numeric, reason text NOT NULL, approver_id NOT NULL, created_at);

credit_policies(id uuid PK, scope policy_scope, scope_id uuid, rules jsonb NOT NULL, version int, effective_from, effective_to);

credit_expirations(id uuid PK, wallet_id, amount, transaction_id, expired_at);

credit_events_outbox(id bigserial, event_type, payload jsonb, created_at, processed_at);

feature_prices(feature_key text PK, unit text, price_credits numeric(20,6), effective_from timestamptz, effective_to timestamptz);

credit_audit_records(...)  -- links to global audit_logs via ref
```

Indexes:
- `credit_ledger(wallet_id, created_at DESC)`, `(transaction_id)`, `(idempotency_key)`.
- Partial `credit_reservations(status) WHERE status='active'`.
- BRIN on `credit_ledger.created_at` for partition pruning.
- GIN on `metadata` where filterable.

Constraints:
- `CHECK (amount > 0)` on ledger; sign carried by `direction`.
- Trigger `no_update_no_delete_on_ledger` → RAISE.
- Trigger `maintain_balance_cache` → updates `credit_balances` in same tx.
- Trigger `enforce_non_negative_or_grace` → checks policy.

RLS (representative):
```
-- Owners read their account and derived views
CREATE POLICY acct_read ON credit_accounts FOR SELECT USING (
  (owner_type='user' AND owner_id = auth.uid())
  OR (owner_type='team' AND is_team_member(owner_id, auth.uid()))
  OR (owner_type='organization' AND is_org_member(owner_id, auth.uid()))
  OR has_role(auth.uid(),'admin')
);
-- Ledger read-only; writes only via SECURITY DEFINER functions.
REVOKE INSERT, UPDATE, DELETE ON credit_ledger FROM authenticated;
GRANT SELECT ON credit_ledger TO authenticated;
GRANT ALL ON credit_ledger TO service_role;
```

All new `public` tables ship with explicit `GRANT` + `ENABLE RLS` + policies in the same migration.

---

## 11. Folder Structure

```
supabase/
  migrations/
    2026xx_credits_core.sql
    2026xx_credits_rls.sql
    2026xx_credits_functions.sql     -- credits_grant/reserve/commit/release/refund/adjust
    2026xx_credits_partitions.sql
  functions/
    credits-consume/                  -- edge: idempotent, low-latency
    credits-reserve/
    credits-commit/
    credits-refund/
    credits-grant/                    -- privileged, admin/billing only
    credits-reconciler/               -- scheduled
    credits-expirer/                  -- scheduled

src/
  modules/
    credits/
      controllers/                    -- HTTP adapters, translate DTO↔domain
      services/                       -- WalletService, LedgerService, ConsumptionService, RefundService, PolicyService, ReservationService, ReconciliationService
      repositories/                   -- one repo per aggregate; only SQL layer
      entities/                       -- Account, Wallet, Ledger, Transaction, Reservation, Policy
      dto/                            -- API request/response contracts (Zod)
      validators/                     -- amount, idempotency, policy schemas
      middleware/                     -- tenant resolver, idempotency guard, rate limit
      policies/                       -- authorization predicates (has_permission composition)
      ledger/                         -- pure double-entry engine, no I/O
      events/                         -- outbox publishers + inbound consumers
      jobs/                           -- expirer, reconciler, rollup, reservation-sweeper, monthly-close
      routes/                         -- REST registration
      config/                         -- constants, priority defaults, policy defaults
      tests/                          -- unit + integration + property tests
      hooks/                          -- React: useBalance, useLedger, useReservation
      components/                     -- BalanceWidget, LedgerTable, GrantDialog (UI shells)
  shared/
    idempotency/  money/  errors/  telemetry/  events/
```

Directory purpose:
- `ledger/` — pure functional double-entry math, unit-tested with no DB.
- `services/` — orchestrate ledger + repositories + events; own invariants.
- `repositories/` — sole SQL surface; keeps schema swappable.
- `policies/` — reusable authz predicates for API + UI.
- `jobs/` — re-entrant scheduled workers with `last_run_at` + `last_error`.

---

## 12. Validation Rules

| Field | Rule |
|---|---|
| Amount | `numeric(20,6)`, > 0, ≤ per-tenant `max_single_tx`; rounding per policy |
| Currency | Fixed `CREDIT` today; ISO-like when multi-currency ships |
| Idempotency key | 8–128 chars, `[A-Za-z0-9._-]`; unique per `(account,feature)` |
| Expiration date | Future; not more than 10 years out |
| Policy JSON | Validated against JSON Schema `credit_policy.schema.json` |
| Transfer | Source ≠ destination; same tenant unless `cross_tenant_transfer` feature flag; both accounts `active` |
| Refund | Original tx exists, not already fully refunded, within refund window, refund ≤ original amount |
| Adjustment | Requires `reason` (min 10 chars) + `approver_id`; delta bounded per role |
| Duplicate detection | Reject if `(account,type,idempotency_key)` exists with different payload hash |

Defense in depth: Zod on client, Zod on edge, CHECK/triggers in Postgres.

---

## 13. Security

- **Fraud prevention:** velocity checks (grants/day per admin), anomaly scoring on consumption bursts, geo-diff on API keys, per-tenant max-grant caps, mandatory two-person approval on adjustments > threshold.
- **Double-spend prevention:** `SELECT ... FOR UPDATE` on wallet row + unique idempotency index + serializable-safe reservation state machine.
- **Atomic transactions:** every logical op is one DB transaction containing all ledger entries + balance cache update + outbox insert.
- **Concurrency control:** row-level locks on wallet; advisory locks for cross-wallet transfers; retries on serialization failure with exponential backoff.
- **RBAC:** `credits.read`, `credits.grant`, `credits.consume`, `credits.refund`, `credits.adjust`, `credits.transfer`, `credits.policy.manage`, `credits.read.any` — composed via `has_permission`.
- **Audit logging:** every mutation → `audit_logs` with actor, before/after balance snapshot, reason.
- **Financial integrity:** hash chain (`hash_prev`, `hash_self`) enables Merkle-style tamper detection; nightly hash verification.
- **OWASP:** IDOR blocked by RLS + owner check; injection prevented by parameterized SQL and typed DTOs; rate limits per principal + per feature; secrets in Supabase Vault.
- **Segregation of duties:** grant/adjust require different roles than consume; refunds gated behind finance role.

---

## 14. Performance

- **Balance cache:** `credit_balances` table (denormalized) + Redis `bal:{account}` TTL 30s, invalidated by outbox on any credit event.
- **Ledger optimization:** monthly range partitions on `credit_ledger(created_at)`; hot partition indexed, cold pruned. BRIN indexes on cold partitions.
- **Indexing:** covering index `(wallet_id, created_at DESC)` for history queries; unique index for idempotency.
- **Batch processing:** hourly rollups collapse per-request API/AI/storage into fewer ledger entries.
- **Background reconciliation:** nightly recompute per wallet; weekly full-tenant recompute; monthly close.
- **Query optimization:** history endpoints cursor-paginated on `(created_at, id)`; per-feature summaries served from `credit_usage_daily` materialized view.
- **Materialized views:** `mv_wallet_balance`, `mv_credit_usage_daily{feature,day}` refreshed by trigger/schedule.
- **Sharding path:** partition by `tenant_id` when a single tenant crosses ~1B rows; abstraction lives in repository layer.

Targets: `credits_consume` p95 < 20 ms; balance read p95 < 5 ms (Redis); reconciler nightly window < 30 min per 100M entries.

---

## 15. Monitoring

Prometheus namespace `credits_*`:
- `credits_granted_total{source,type,tenant}`
- `credits_consumed_total{feature,type,tenant}`
- `credits_refunded_total{reason}`
- `credits_expired_total{type}`
- `credits_reservation_pending_gauge`
- `credits_reservation_leaked_total` (TTL expiries without commit/release)
- `credits_ledger_write_latency_seconds` histogram
- `credits_balance_cache_hit_ratio`
- `credits_reconciler_delta_total{tenant}` (must be 0)
- `credits_fraud_flagged_total{rule}`

Alerts:
- Reconciler delta > 0 → P1.
- Consumption error rate > 1% (5m) → P2.
- Grant spike > 10× baseline for a single actor → security review.
- Reservation leak rate > threshold → engineering review.

Dashboards: burn rate per tenant, top features by consumption, refund ratio, expired-credit forecast, monthly close status.

---

## 16. Logging & Auditing

- **Credit logs:** structured `{tenant, account, wallet, transaction_id, entry_type, amount, actor, request_id}`.
- **Ledger logs:** every insert emitted at DEBUG for replay; INFO for high-value txs.
- **Adjustment logs:** must include reason, approver, before/after; alertable if reason missing.
- **Refund logs:** original tx id, refund tx id, amount, requester.
- **Security logs:** RLS denials, idempotency mismatches, fraud rule matches — 100% sampled.
- **Audit logs:** written via `log_audit('credits.<action>', 'credit_account', account_id, diff)`.
- **Compliance logs:** monthly close reports archived; SOX-friendly artifacts (before/after balance per account) exported to cold storage.
- Retention: hot 90 days, warm 2 years, cold 7 years (parquet in object storage). Ledger itself never deleted within legal retention.

---

## 17. Event-Driven Architecture

Outbox table `credit_events_outbox` populated in the same tx as ledger writes → publisher drains to bus. At-least-once, consumer-side idempotency by `event.id`.

| Event | Payload | Consumers |
|---|---|---|
| `credits.granted` | account, wallet, amount, source | Notifications, Analytics, Billing (deferred rev recognition) |
| `credits.reserved` | reservation, amount | AI/API meters (progress bars), Fraud |
| `credits.consumed` | account, feature, amount, ref | Analytics, Billing (usage-based invoices), Cost tracking (`00ad`) |
| `credits.refunded` | original tx, refund tx | Notifications, Analytics, Finance |
| `credits.expired` | wallet, amount | Notifications (pre-expiry warnings), Analytics |
| `credits.balance.updated` | account, available, reserved | UI push, Admin dashboards |
| `credits.policy.changed` | policy id, diff | Cache invalidation, Audit |
| `credits.adjustment.created` | account, delta, reason, approver | Finance, Audit, Notifications |
| `credits.reconciliation.discrepancy` | account, delta | PagerDuty, Finance |
| `credits.low_balance.warning` | account, threshold | Notifications, Billing (upsell) |

Pre-expiry warnings fire at T-14d, T-7d, T-1d.

---

## 18. Integration Strategy

| Module | Integration |
|---|---|
| **Users** | Account created on signup; hard delete → freeze account, finalize ledger, redact PII in metadata. |
| **Teams** | Optional team account; policy governs whether team consumption falls back to org pool. |
| **Organizations** | Enterprise pool; carves budgets to teams via transfer or virtual sub-wallets. |
| **Billing** | Billing emits `subscription.activated/renewed/canceled/refunded`; credits consumes to grant/expire/refund. Credits emits `credits.consumed` for usage-based invoice generation. |
| **Subscriptions** | Recurring grant job seeded from `subscriptions.current_period_start`; idempotent per `(subscription_id, period)`. |
| **Developer APIs** | API gateway `credits_consume` per request with feature key; 429 on insufficient. |
| **Analytics** | Reads rollups; never writes ledger. |
| **Administration** | Admin console grants/adjusts/refunds with approval workflow. |
| **Marketplace** | Buyer debits, vendor credits; revenue-share via internal transfers. |
| **Automation** | Per-run debit; supports reserve for long workflows. |
| **Future AI Platform** | `00ad`/`15-ai` computes token cost, calls reserve/commit; supports mid-run repricing via commit-with-delta. |

---

## 19. Testing Strategy

- **Unit** — pure `ledger/` engine: property tests (Hypothesis-style) that ∑debit == ∑credit, non-negative unless grace.
- **Integration** — pgTAP: RLS matrix, trigger enforcement, idempotency uniqueness, reservation lifecycle.
- **Ledger integrity tests** — invariants: balance == SUM(ledger); hash chain valid; no orphan reservations.
- **Concurrency tests** — parallel `credits_consume` on same wallet (100 workers, 1000 ops) → exactly one succeeds when balance suffices; no double-spend; no lost writes.
- **Financial accuracy tests** — random grant/consume/refund/adjust sequences of 10k ops; reconciler delta must equal 0.
- **Performance tests** — k6: 1k consumes/s per tenant; ledger write p99 < 50 ms.
- **Security tests** — attempt direct UPDATE on ledger (blocked), replay of idempotency key with different amount (rejected), unauthorized grant (403), cross-account transfer (blocked).
- **Regression tests** — snapshot API contracts, migration dry-runs in CI.

Coverage: ledger engine 100%, services ≥ 95%, policies 100%.

---

## 20. Scalability

- **Volume:** ledger partitioned monthly; auto-detach at 24 months to cold storage.
- **Sharding:** by `tenant_id` when needed; repository interface hides.
- **Multi-tenancy:** RLS + `app.tenant_id` GUC; per-tenant Redis namespace.
- **Global regions:** primary write region per tenant; async replicas for read/history in other regions; consume must hit primary (strong consistency).
- **Horizontal scaling:** edge functions stateless; jobs on queue workers (BullMQ → NATS JetStream).
- **Microservices migration:** module already Clean; extract as `credits-service` with gRPC; ledger tables move with it. Contract already event-driven.
- **Backpressure:** rate-limit consume per tenant; overflow queued for non-realtime features.

Design headroom: 10B ledger rows / 100k tps peak.

---

## 21. Common Anti-Patterns

| Anti-pattern | Impact | Avoidance |
|---|---|---|
| Mutable balances (UPDATE `balance -= X`) | Race conditions, lost writes, no audit | Append-only ledger; balance derived + cached |
| No ledger | Unauditable, disputes irresolvable | Double-entry ledger from day one |
| Unlimited negative balances | Silent revenue leak | Policy-gated grace with hard caps and alerts |
| Double spending | Direct revenue loss | `FOR UPDATE` + idempotency unique index + serializable reservation |
| Weak transaction integrity (multi-statement without tx) | Partial writes, corrupt state | One DB transaction per logical op; outbox in same tx |
| No audit trail | Compliance failure | `log_audit` on every mutation + hash chain |
| Hardcoded policies | Cannot vary by plan/tenant | `credit_policies` versioned + scoped |
| Poor concurrency control | Overspend, deadlocks | Consistent lock order (account→wallet→ledger); retry with jitter |
| Storing prices in code | Repricing = deploy | `feature_prices` table with effective dates |
| Deleting/updating ledger rows | Destroys auditability | Grants revoked; only INSERT via SECURITY DEFINER |
| Grants without idempotency (retried webhooks double-grant) | Silent over-issuance | Idempotency key required; unique index enforces |

---

## 22. Enterprise Best Practices

- **Financial integrity:** double-entry, immutable ledger, hash chain, nightly reconciler, monthly close, SOX-ready reports.
- **Architecture:** Clean layers; pure ledger engine; policy-driven behavior; loose coupling to Billing via events.
- **Security:** segregation of duties, two-person approval on high-impact adjustments, RLS + SECURITY DEFINER for all writes, fraud rules pluggable.
- **Performance:** derive+cache balances, partition ledger, coalesce high-frequency debits, avoid cross-tenant scans.
- **Scalability:** partitioning ready, event bus adapters, tenant sharding via repository seam.
- **Maintainability:** enums + JSONB extension, no hardcoded rules, migration-safe additive changes.
- **Developer experience:** OpenAPI-first, generated SDKs, seeded local fixtures with reproducible tenants.
- **Operational excellence:** SLOs, runbooks per alert, monthly close checklist, disaster-recovery drills including ledger integrity restore.
- **Compliance:** GAAP-friendly accounts, 7-year retention, GDPR erasure with metadata redaction while preserving accounting rows, exportable statements per customer.

---

## 23. Implementation Roadmap

### Phase 1 — Foundation (Weeks 1-3)
- Objectives: accounts, wallets, immutable ledger, balance cache, single-shot consume/grant.
- Deliverables: schema + partitions + RLS + `credits_grant/consume` functions; REST endpoints for balance and history; React balance widget.
- Dependencies: Users, Teams.
- Priority: P0. Complexity: L.
- Validation: pgTAP + property tests; reconciler delta = 0 over 10k random ops.

### Phase 2 — Reservations + Idempotency (Weeks 4-5)
- Objectives: two-phase reserve/commit/release; idempotency guarantees.
- Deliverables: `credits_reserve/commit/release`, reservation sweeper, unique idempotency index.
- Priority: P0. Complexity: M.
- Validation: concurrency stress test with zero double-spend.

### Phase 3 — Policies + Expiration + Refunds (Weeks 6-7)
- Objectives: policy engine, expiration job, refund workflow with window.
- Deliverables: `credit_policies`, expirer job, `credits_refund` function, API.
- Priority: P0. Complexity: M.
- Validation: policy scope precedence tests; refund cannot exceed original.

### Phase 4 — Event Outbox + Notifications (Week 8)
- Objectives: outbox publisher, low-balance warnings, pre-expiry notices.
- Priority: P1. Complexity: S.
- Validation: at-least-once delivery + consumer idempotency.

### Phase 5 — Feature Pricing + Rollups (Weeks 9-10)
- Objectives: `feature_prices` catalog, per-request → hourly/daily rollups for API/storage.
- Priority: P1. Complexity: M.
- Validation: rollup accuracy vs raw within 0.01%.

### Phase 6 — Reconciliation + Monthly Close (Weeks 11-12)
- Objectives: nightly reconciler, hash-chain verifier, monthly close report exporter.
- Priority: P1. Complexity: M.
- Validation: injected corruption detected; close report matches ledger.

### Phase 7 — Admin Console + Adjustments (Week 13)
- Objectives: adjustment workflow with two-person approval; grants/refunds UI.
- Priority: P1. Complexity: M.
- Validation: role separation enforced; audit entries complete.

### Phase 8 — Enterprise Pools + Transfers (Weeks 14-15)
- Objectives: org account, team sub-budgets, cross-account transfers.
- Priority: P2. Complexity: L.
- Validation: transfer atomicity; sub-budget caps.

### Phase 9 — Fraud + Anomaly Detection (Week 16)
- Objectives: pluggable fraud rules, velocity + anomaly scoring.
- Priority: P2. Complexity: M.
- Validation: red-team scenarios flagged.

### Phase 10 — Scale + Multi-Region (Weeks 17-19)
- Objectives: tenant sharding seam, cross-region read replicas, cold-partition archival.
- Priority: P2. Complexity: L.
- Validation: k6 100k tps sustained; failover drill.

### Phase 11 — AI Cost Integration (Weeks 20+)
- Objectives: token→credit conversion, mid-run commit-with-delta, AI-specific wallet policies.
- Priority: P3. Complexity: L.
- Validation: parity with `00ad` cost tracking within 0.1%.

---

## 24. Future Readiness

- **Usage-Based Billing** — Billing consumes `credits.consumed` daily rollups to generate metered invoices; overage handled via automatic top-up policies.
- **AI Token Credits** — dedicated `ai` wallet with per-model unit prices in `feature_prices`; supports fractional cost via `numeric(20,6)`.
- **Marketplace Credits** — buyer/vendor accounts with revenue-share transfers; escrow via reservation until fulfillment.
- **Organization Credit Pools** — org account funds team sub-wallets via virtual allocations; per-team caps enforced by policy.
- **Department Budgets** — cost center metadata on wallets; per-department reporting from `mv_credit_usage_daily`.
- **Multi-Currency Credits** — `currency_code` already on account; enable multiple wallets per account with FX rate table for reporting only (never mixed in one wallet).
- **Dynamic Credit Pricing** — `feature_prices` versioned with `effective_from`; supports surge/discount without ledger rewrites.
- **Revenue Sharing** — vendor payouts as internal transfers; external cash-out delegated to Billing/payments module.
- **Enterprise Contracts** — contract-scoped policies, custom expiration, negotiated max balance, dedicated approver roles.
- **Future SaaS features** — additive: new `credit_type`, new `entry_type`, new events; ledger contract stays stable.

The Credit Management module ships as an auditable, event-driven primitive: every future SaaS monetization pattern plugs in without touching the ledger contract designed here.
