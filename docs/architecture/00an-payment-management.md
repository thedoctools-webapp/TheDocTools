# Payment Management Architecture

Owner: Principal Architecture | Payment Systems | FinOps | Security
Audience: Senior engineers, finance, compliance, security, SRE
Horizon: 2026 → 2030
Stack of record: React 18 + TypeScript + Tailwind (Lovable) | Supabase (Postgres 15, Edge Functions) | Redis (roadmap) | Event Bus (roadmap) | Queue Workers (roadmap)

> This document specifies the **Payment Management** module. It owns payment intents, gateway orchestration, transaction records, refunds, chargebacks, and settlement reconciliation. It is **independent** of Subscriptions (00am), Plans (00al), Credits (00ai), and Invoices/Billing (07). Its sole role is: *given an authorized request to move money, do it safely, exactly once, and record what happened*.

---

## 1. Payment Management Overview

### Purpose
Provide a **provider-agnostic** money-movement engine that other modules invoke to charge, capture, refund, or reconcile funds through Stripe, Paddle, and future gateways — with full auditability, PCI DSS SAQ-A scope, and exactly-once semantics.

### Business Goals
- Never lose a successful payment; never double-charge a customer.
- Enable geographic expansion by adding new gateways without touching business modules.
- Give finance clean, reconciled settlement data (down to fee + FX + tax lines).
- Minimize PCI scope; keep all card data outside our infrastructure.

### Technical Goals
- **Adapter pattern** so a new gateway is a single class + config, not a refactor.
- **Idempotent** intents keyed by client `Idempotency-Key`; retries never duplicate charges.
- **Event-sourced** payment lifecycle; all mutations flow through a state machine + outbox.
- **PCI DSS SAQ-A**: no PAN, CVV, or full magnetic-stripe data ever touches our servers, logs, database, or backups.
- < 300 ms p95 for intent creation; webhooks processed p95 < 500 ms.

### Module Responsibilities
- Own `payments`, `payment_intents`, `payment_methods`, `payment_transactions`, `payment_providers`, `refunds`, `chargebacks`, `settlements`, `webhook_events`, and their audit trails.
- Orchestrate calls to provider SDKs via adapters.
- Reconcile against provider settlement reports nightly.
- Publish `payment.*` events consumed by Subscriptions, Invoices, Credits, Analytics.

### Module Boundaries — what it does NOT own
| Concern | Owner |
|---|---|
| Who owns which subscription and its lifecycle | Subscriptions (00am) |
| Plan catalog + pricing rows | Plans (00al) |
| Invoice generation, tax lines, dunning strategy | Billing / Invoices (07) |
| Credit ledger balances | Credits (00ai) |
| Card data storage, PAN vault | Provider (Stripe/Paddle) |

### Integration Strategy
Payments exposes a **narrow port** (`PaymentPort.createIntent / capture / refund / cancel`) called by Billing (for invoices) and Subscriptions (via Billing). It emits `payment.*` events; nobody writes into payment tables except this module and its webhook workers.

---

## 2. Payment Domain Model

```text
Payment (aggregate root)
   ├── PaymentIntent   (client-facing handle; pre-authorization state)
   ├── PaymentMethod   (tokenized reference to a saved instrument)
   ├── PaymentProvider (gateway config + capabilities)
   ├── PaymentTransaction[] (append-only ledger of gateway ops)
   ├── PaymentAuthorization (funds reserved)
   ├── PaymentCapture       (funds pulled)
   ├── PaymentSettlement    (funds landed in our account, net of fees/FX)
   ├── PaymentRefund[]      (partial/full)
   ├── PaymentAdjustment[]  (fee corrections, promotional credits)
   ├── PaymentFailure[]     (declines, network errors, timeouts)
   ├── PaymentMetadata      (client_ref, invoice_id, tags)
   └── PaymentHistory       (state-change log)
```

| Entity | Responsibility |
|---|---|
| **Payment** | Aggregate root. Immutable identifiers, currency, amount_authorized, amount_captured, amount_refunded, status. |
| **PaymentIntent** | Ephemeral handle used by client to complete SCA/3DS; carries `client_secret` (provider-issued, never our secret). |
| **PaymentMethod** | Tokenized reference (`provider_pm_id`, brand, last4, exp_month/year). NEVER stores PAN/CVV. |
| **PaymentProvider** | Config row: adapter class, credentials secret name, supported currencies, capabilities. |
| **PaymentTransaction** | Every provider RPC (`authorize`, `capture`, `refund`, `void`) recorded append-only with request/response fingerprint. |
| **PaymentAuthorization** | Reserved funds — `hold_expires_at`. |
| **PaymentCapture** | Executed capture — `captured_at`, `amount_cents`. |
| **PaymentSettlement** | Post-clearing record — `net_amount_cents`, `fee_cents`, `fx_rate`, `settled_at`. |
| **PaymentRefund** | Refund attempt with reason, amount, status. Multiple allowed until sum = captured. |
| **PaymentAdjustment** | Non-refund monetary corrections (e.g., fee reversal, goodwill credit). |
| **PaymentFailure** | Structured decline code + issuer message + retriable flag. |
| **PaymentMetadata** | Free-form key/value scoped per payment; no PII beyond IDs. |
| **PaymentHistory** | Ordered state transitions — the audit spine. |

**Invariants**
- `amount_captured ≤ amount_authorized`; `sum(refunds.amount) ≤ amount_captured`.
- `payments.status` mutated ONLY by the state machine holding a row lock.
- Every state transition MUST have a matching `payment_history` row and outbox event in the SAME transaction.

---

## 3. Payment Types

Type is **derived** from `(context, cadence, source_entity)` — no enum bloat.

| Type | Signal |
|---|---|
| One-Time | `context='order'`, `cadence='single'` |
| Subscription | `context='subscription'`, `cadence='recurring'`, `subscription_id` set |
| Manual | `context='manual'`, actor is admin |
| Invoice | `context='invoice'`, `invoice_id` set |
| Credit Purchase | `context='credit_topup'`, downstream ledger entry |
| Seat-Based | `context='subscription'`, `subscription_item.kind='seat'` |
| Usage-Based | `context='metered'`, `meter_readings[]` |
| Marketplace | `context='marketplace'`, split via provider Connect/split-payouts |
| Enterprise | `context='invoice'`, `payment_method.kind='wire'|'ach'` |
| AI (future) | `context='ai_usage'`, metered tokens billed via same path |

---

## 4. Payment Lifecycle

```text
requires_payment_method
        │
        ▼
requires_confirmation ─▶ processing ─▶ requires_action (3DS/SCA)
                                            │
                                            ▼
                                       processing
                                            │
                        ┌───────────────────┴───────────────────┐
                        ▼                                       ▼
                   authorized ─────capture─────▶ captured ─▶ settled
                        │                             │
                     cancel                        refund(partial|full)
                        ▼                             ▼
                    cancelled                    refunded / partially_refunded
                                                      │
                                                 chargeback opened
                                                      ▼
                                                  disputed ─▶ won | lost
                                                                     │
                                                                     ▼
                                                                 charged_back
                                                                     │
                                                                     ▼
                                                                  archived
```

Terminal: `succeeded`, `cancelled`, `refunded`, `partially_refunded`, `charged_back`, `failed`.
`archived` is a cold-storage move after retention window.

Every transition is executed by `PaymentStateMachine.transition(payment_id, event, ctx)` inside a serializable transaction that (1) locks the payment row, (2) writes `payment_transactions` + `payment_history`, (3) enqueues the outbox event.

---

## 5. Payment Gateway Architecture

**Port**:
```text
interface PaymentGateway {
  id: string;
  capabilities: { currencies, methods, refunds, disputes, sca, connect };
  createIntent(cmd): Promise<GatewayIntent>;
  confirm(intent_id, cmd): Promise<GatewayIntent>;
  capture(intent_id, amount?): Promise<GatewayTx>;
  refund(charge_id, amount?, reason?): Promise<GatewayTx>;
  cancel(intent_id): Promise<void>;
  parseWebhook(headers, rawBody): Promise<GatewayEvent>;
}
```

**Adapters** (one class per provider): `StripeAdapter`, `PaddleAdapter`, `LemonSqueezyAdapter`, `PayPalAdapter`, `RazorpayAdapter`, `AdyenAdapter`, `BraintreeAdapter`, `CustomAdapter`. Each translates gateway concepts to our canonical shape.

**Registry** (`payment_providers` table): rows describe active providers with `adapter_slug`, `region_scope`, `currency_scope`, `priority`, `enabled`. A `RoutingPolicy` picks the provider per intent from (currency, region, method, amount, subscription context, health score).

**Isolation** — provider SDKs live behind adapters ONLY. No service imports Stripe/Paddle directly. Provider secrets are per-adapter and namespaced (`STRIPE_SECRET_KEY`, `PADDLE_API_KEY`, etc.). A gateway outage flips its `enabled=false` via a circuit breaker and traffic re-routes.

**Failover** — for identical capability sets, the router falls back to the next-priority provider on repeated failures; charges are never retried against a *different* provider without an explicit business rule (avoids duplicate holds).

---

## 6. Payment Methods

Never store PAN/CVV/track data. Only tokens.

| Method | Model |
|---|---|
| Credit / Debit Card | `kind='card'`, `provider_pm_id`, `brand`, `last4`, `exp_month`, `exp_year`, `country`, `funding` |
| Bank Transfer / SEPA / ACH | `kind='bank'`, `last4`, `bank_name`, `mandate_id`, `mandate_status` |
| Digital Wallet (generic) | `kind='wallet'`, `wallet_type` |
| Apple Pay | `kind='wallet'`, `wallet_type='apple_pay'`, device-token from provider |
| Google Pay | `kind='wallet'`, `wallet_type='google_pay'` |
| PayPal | `kind='paypal'`, `payer_id` |
| Wire Transfer | `kind='wire'`, `reference_code`; reconciled from bank feed |
| Manual (admin marks paid) | `kind='manual'`, actor + note; requires `payments.mark_paid` permission (dual-control > $10k) |
| Future (BNPL, crypto, RTP) | `kind='<slug>'`, adapter capability-gated |

Storage: `payment_methods` per owner, one flagged `is_default`. Deletion → provider `detach` + local soft-delete (`deleted_at`) so historical payments still resolve.

---

## 7. Currency & Tax Management

- **All amounts** stored as `bigint` **minor units** with ISO 4217 `currency`. No floats. Ever.
- **Multi-currency**: payments preserve `presentment_currency` (what customer saw) and `settlement_currency` (what we receive). FX rate + spread recorded on settlement.
- **Exchange rates**: sourced from provider settlement reports (authoritative); daily reference rates cached from ECB/OXR for previews.
- **Regional pricing**: pricing catalog is Plans' concern; Payments only records what was charged.
- **Tax** (VAT / GST / Sales Tax): computed by Billing (Stripe Tax, Paddle handles as MOR). Payments stores `tax_amount_cents`, `tax_provider_reference`.
- **Tax exemptions**: Billing passes `tax_exempt=true` + certificate ref; Payments records for audit.
- **Enterprise contracts**: `payment.method='wire'`, `tax_handled_offline=true`; reconciliation via `settlements` from bank feed.

---

## 8. Refund & Chargeback Management

**Refunds** (`refunds` table): `payment_id`, `amount`, `reason` (customer|fraud|duplicate|error|goodwill), `initiated_by`, `provider_refund_id`, `status`.

- **Full**: `amount = amount_captured - sum(prior refunds)`.
- **Partial**: multiple rows; sum invariant enforced by CHECK + trigger.
- **Automatic**: policy-driven (e.g., subscription cancel within grace → auto refund partial pro-rata).
- **Manual**: admin action, requires `refunds.create` permission; > $5k requires dual-control.
- Idempotent via `refund_idempotency_key = payment_id + client_ref`.

**Chargebacks** (`chargebacks` table): opened from webhook `charge.dispute.created`. Lifecycle: `needs_response → under_review → won | lost`. Evidence uploads stored in `dispute_evidence` bucket (private). On `lost` → `payment.status='charged_back'`, Credits/Subscriptions notified.

**Reconciliation** — nightly job compares our `payments`+`refunds` totals against provider settlement report; discrepancies open a `reconciliation_ticket`. **Audit trail** on every mutation via `payment_history` + hash-chained `payment_audit_logs`.

---

## 9. Relationships

| Peer | Contract |
|---|---|
| Users / Teams / Orgs | `payments.owner_type/id` — who is paying |
| Plans | Not directly; via Billing which quotes from Plans |
| Subscriptions | `subscription_id` FK; Subscriptions triggers renewal payments via Billing |
| Invoices | `invoice_id` FK; a payment satisfies one or many invoices |
| Credits | On `payment.succeeded` (topup context) → grant credits via Credits ledger |
| Billing | Primary caller — creates intents, receives events |
| Developer APIs | API keys pay for overage via metered payments |
| Analytics | Consumes `payment.*` events for revenue, fee, dispute metrics |
| Administration | Admin surface for refunds, disputes, manual mark-paid |
| AI Platform (future) | Metered usage → invoice → payment (no new pathway) |

---

## 10. REST API Architecture

Internal (called by Billing / server modules only):
- `POST /api/payments/intents` — body `{ amount, currency, method_types[], owner, context, metadata }`, header `Idempotency-Key` REQUIRED. Returns intent + `client_secret`.
- `POST /api/payments/intents/:id/confirm` — server-side confirm for saved methods.
- `POST /api/payments/:id/capture` — `{ amount? }`
- `POST /api/payments/:id/cancel`
- `POST /api/payments/:id/refunds` — `{ amount?, reason }`
- `GET  /api/payments/:id`
- `GET  /api/payments?owner=…&status=…` (cursor pagination)

Customer-facing (authenticated, ownership-scoped):
- `GET  /api/me/payment-methods` / `POST` / `DELETE :id` / `POST :id/default`
- `GET  /api/me/payments`
- `GET  /api/me/payments/:id/receipt`

Admin:
- `POST /admin/payments/:id/mark-paid` (manual)
- `POST /admin/payments/:id/refund`
- `POST /admin/payments/:id/reconcile`
- `POST /admin/providers/:id/enable|disable`

Webhooks:
- `POST /webhooks/payments/:provider` — signature-verified, dedup by `event_id`, always returns 2xx after outbox write.

All mutations require `Idempotency-Key`; keys retained 24h. All responses versioned `application/vnd.doctools.payments.v1+json`.

---

## 11. Database Design

```sql
payment_providers(
  id uuid PK, slug text UNIQUE, adapter_slug text,
  enabled bool, priority int,
  currency_scope text[], region_scope text[], method_scope text[],
  secret_ref text,                 -- name of secret in vault; never the value
  webhook_secret_ref text,
  health_score int DEFAULT 100
)

payment_methods(
  id uuid PK, owner_type text, owner_id uuid,
  kind text, provider_id FK, provider_pm_id text,
  brand, last4, exp_month, exp_year, country, funding,
  is_default bool, mandate_id text NULL, mandate_status text NULL,
  fingerprint_hash text,           -- for duplicate detection, not reversible
  created_at, deleted_at NULL
);
CREATE UNIQUE INDEX one_default_pm ON payment_methods(owner_type, owner_id)
  WHERE is_default AND deleted_at IS NULL;

payment_intents(
  id uuid PK, payment_id FK NULL, provider_id FK,
  provider_intent_id text UNIQUE,
  amount_cents bigint, currency char(3),
  status text, client_secret_ref text NULL,
  idempotency_key text UNIQUE, expires_at, created_at
);

payments(
  id uuid PK, owner_type text, owner_id uuid,
  provider_id FK, provider_charge_id text UNIQUE,
  intent_id FK,
  amount_authorized_cents bigint, amount_captured_cents bigint,
  amount_refunded_cents bigint DEFAULT 0,
  currency char(3), presentment_currency char(3),
  status payment_status, context text,
  subscription_id uuid NULL, invoice_id uuid NULL,
  payment_method_id FK NULL,
  risk_score int NULL, three_ds_status text NULL,
  created_at, updated_at
);

payment_transactions(         -- append-only per RPC
  id uuid PK, payment_id FK, kind text,
  provider_request_hash text, provider_response_hash text,
  provider_status text, error_code text, error_message text,
  amount_cents bigint, occurred_at
);

refunds(
  id uuid PK, payment_id FK, provider_refund_id text UNIQUE,
  amount_cents bigint, reason text, status text,
  initiated_by uuid, idempotency_key text UNIQUE,
  created_at
);

chargebacks(
  id uuid PK, payment_id FK, provider_dispute_id text UNIQUE,
  amount_cents bigint, reason_code text, status text,
  evidence_due_by, opened_at, resolved_at, outcome text
);

settlements(
  id uuid PK, provider_id FK, payment_id FK,
  gross_cents bigint, fee_cents bigint, net_cents bigint,
  fx_rate numeric, settlement_currency char(3),
  settled_at, provider_batch_id
);

payment_history(
  id, payment_id FK, from_status, to_status,
  event text, actor_id NULL, diff jsonb, created_at
) PARTITION BY RANGE (created_at);

webhook_events(
  id uuid PK, provider_id FK, provider_event_id text UNIQUE,
  received_at, verified bool, processed_at, raw_headers jsonb, raw_body_hash text
);

payment_audit_logs(...)     -- hash-chained, service_role only
payments_archive(...)
```

**Indexes**: `payments(owner_type, owner_id, created_at DESC)`, `payments(status)`, `payments(provider_charge_id)`, `payments(subscription_id)`, `payment_intents(idempotency_key)`, `refunds(payment_id)`, `webhook_events(provider_id, provider_event_id)`, `settlements(settled_at)`.
**RLS**: owner can `SELECT` their own; writes only via service_role (edge functions). `payment_audit_logs` service_role only. All public tables receive explicit `GRANT` in the same migration.

---

## 12. Folder Structure

```text
modules/
  payments/
    controllers/      # HTTP + webhook handlers
    services/         # PaymentService, RefundService, DisputeService, ReconciliationService, RoutingService
    repositories/     # only layer touching Supabase
    entities/         # Payment, Intent, Method, Refund, Settlement (domain models)
    dto/              # request/response contracts
    validators/       # Zod: amounts, currency, method, refund
    middleware/       # idempotency, ownership, permission, rate limit
    providers/        # adapters/  stripe.ts  paddle.ts  paypal.ts  adyen.ts ...
                      # capabilities.ts  routing.ts  circuit-breaker.ts
    webhooks/         # per-provider signature verifiers + event mappers
    events/           # outbox writer, event contracts, consumer stubs
    jobs/             # reconciler, settlement importer, dispute-evidence-uploader,
                      # capture-timeout, refund-status-poller
    routes/           # HTTP + webhook route registration
    config/           # status enums, retry ladders, risk thresholds, secret names
    tests/            # unit/, integration/, contract/, load/, fixtures/
  shared/
    money/            # amount + currency value objects, safe arithmetic
    fx/               # rate providers, cache
    events/  audit/  errors/  auth/
```

Purpose: **provider isolation** in `providers/`; **finance-critical logic** (amounts, FX) in `shared/money` for reuse; jobs are stateless workers.

---

## 13. Validation Rules

| Field | Rule |
|---|---|
| `amount_cents` | integer, `>= 50` (provider min), `<= 10^10`, matches provider currency minor-unit rules (JPY has no minor units). |
| `currency` | ISO 4217, must be in selected provider's `currency_scope`. |
| `method` | must be in provider's `method_scope` and enabled for owner region. |
| Gateway response | schema-validated per adapter; unknown fields ignored, unknown status = 500 + alert. |
| Refund | `amount ≤ amount_captured - refunded_total`; status must be `captured|partially_refunded`. |
| Chargeback | only from verified webhook; amount = provider amount; not user-writable. |
| State transitions | only edges in machine; guarded by row lock. |
| Metadata | `Object<string,string>` ≤ 20 keys, values ≤ 500 chars, no PII allowlist keys. |

Zod at edge + Postgres CHECK/trigger for financial invariants.

---

## 14. Security

**PCI DSS SAQ-A scope** (minimal):
- All card capture via provider-hosted elements (Stripe Elements, Paddle Checkout). PAN/CVV NEVER touch our servers, logs, DB, or backups.
- We store only provider tokens + brand/last4/exp.
- No CHD in logs — log redaction middleware strips `card`, `cvv`, `number` keys before persistence.
- TLS 1.2+ enforced; HSTS on public origins.

**Data protection**
- All secrets in Lovable Cloud vault; adapters reference by `secret_ref`.
- Fingerprints (card, IP, email) hashed with peppered SHA-256; never reversible.
- Backups encrypted at rest (Supabase default) + logical export encryption for finance dumps.

**Webhook verification**
- Every provider requires signature verification (`Stripe-Signature`, `Paddle-Signature`, etc.); failure = 401 + alert; body persisted to `webhook_events` for forensic replay only after verification.
- Replay protection: unique index on `(provider_id, provider_event_id)`.

**Fraud detection**
- Risk score per intent from provider (Stripe Radar) + our rules: velocity (payments/hour/owner), amount z-score, disposable-email domain, mismatched IP/BIN country.
- `high_risk` intents require step-up (3DS/SCA); `blocked` intents rejected pre-provider.

**RBAC**
- `payments.read.self`, `payments.methods.write`, `payments.refund.create`, `payments.mark_paid`, `payments.dispute.respond`, `providers.manage`. Dual-control for refunds > $5k and mark-paid > $10k.

**Audit**
- Every action → `payment_audit_logs` (append-only, hash-chained with `sha256(prev || row)`).

**OWASP** — idempotency keys, input validation, RLS, per-owner rate limits, secrets in vault, output encoding on receipts.

---

## 15. Performance

- **Queueing**: intent creation is synchronous (user-blocking); capture/refund/webhook processing runs on workers via outbox.
- **Async processing**: reconciler, settlement importer, dispute reminder — all cron-scheduled workers.
- **Indexing**: see §11; partial indexes on active statuses.
- **Caching**: `payment_providers` cached in-process 60 s; `payment_methods` per owner cached in Redis 5 min, invalidated on write.
- **Retry**: exponential backoff (1s, 5s, 30s, 5m, 30m, 2h, 12h) with jitter; distinct ladder for network errors vs provider 5xx vs decline (declines don't retry).
- **Webhook processing**: verify → write `webhook_events` → 200 (< 100 ms); processing happens off the request path.
- **Query optimization**: history + audit partitioned monthly; hot list queries hit denormalized `payments` only.

---

## 16. Monitoring

Metrics (Prometheus/OTel):
- `payments.intent.created/succeeded/failed{provider,currency}`
- `payments.captured.total_cents{currency}` (business KPI)
- `payments.refund.count{reason}`, `refund.amount_cents`
- `payments.chargeback.count{reason}`, dispute win-rate
- `payments.provider.availability{provider}` (from adapter health probe)
- `payments.webhook.received/verified/failed{provider,event}`
- `payments.settlement.delay_hours{provider}`
- `payments.api.latency_ms{route}`

Alerts:
- Failed rate > 5 % over 10 min per provider
- Webhook signature failure > 0 in 5 min
- Provider availability < 99 % over 15 min → circuit breaker + reroute
- Chargeback rate > 0.9 % (Visa threshold approach)
- Reconciler discrepancy > $100 or > 5 rows

---

## 17. Logging & Auditing

| Log | Content | Retention |
|---|---|---|
| Payment logs | lifecycle transitions | 400 d hot |
| Refund logs | initiator, amount, reason, provider ref | 7 y |
| Gateway logs | request/response HASHES (never body), status, latency | 90 d |
| Webhook logs | `webhook_events` rows + processing outcome | 400 d |
| Fraud logs | risk score inputs, decision, override actor | 7 y |
| Security logs | auth failures, signature failures, dual-control breaks | 400 d |
| Audit logs | hash-chained per row | append-only |
| Compliance logs | PCI-relevant events (method add/remove, refund, chargeback) | 7 y, immutable |

Structured JSON with `trace_id`, `payment_id`, `provider`, `owner_id`; PII/CHD redaction middleware mandatory.

---

## 18. Event-Driven Architecture

Emitted via transactional outbox → event bus:

| Event | Payload | Consumers |
|---|---|---|
| `payment.intent.created` | intent_id, amount, currency | Analytics |
| `payment.authorized` | payment_id, amount | Subscriptions (mark trial payment ok), Analytics |
| `payment.captured` | payment_id, amount, currency | Billing (mark invoice paid), Credits (grant if topup), Notifications (receipt) |
| `payment.settled` | payment_id, net, fee, fx | Finance ETL, Analytics (net revenue) |
| `payment.failed` | payment_id, error_code, retriable | Subscriptions (dunning), Notifications, Analytics |
| `payment.refund.created` | refund_id, amount | Credits (debit if from topup), Analytics, Notifications |
| `payment.chargeback.opened` | chargeback_id, evidence_due_by | Ops queue, Notifications, Subscriptions (suspend) |
| `payment.chargeback.resolved` | outcome | Analytics, Subscriptions (reinstate / churn) |
| `payment.webhook.received` | provider, event_type | Observability only |
| `payment.completed` | payment_id (terminal succeeded) | Fulfillment hooks, marketing attribution |

Delivery: at-least-once, idempotent by `event_id`.

---

## 19. Integration Strategy

- **Plans**: not called directly; pricing flows Plans → Billing → Payments.
- **Subscriptions**: on `subscription.renewal_due`, Billing creates an invoice → Payments intent; on `payment.captured`, Subscriptions advances period.
- **Invoices**: many-to-one link; a payment can satisfy multiple invoices (rare — enterprise remittance).
- **Credits**: topup payments credit the ledger on `payment.captured`; refunds debit.
- **Billing**: sole in-app caller of `PaymentPort`.
- **Users/Teams/Orgs**: ownership + method scoping; team admins manage team methods.
- **Developer APIs**: overage billed via metered payments through the same path.
- **Analytics**: MRR/net-revenue/refund-rate/dispute-rate dashboards.
- **Administration**: admin panel for manual mark-paid, refunds, disputes, provider config.
- **AI Platform (future)**: metered usage → Billing invoice → Payments; **no new code path**.

---

## 20. Testing Strategy

- **Unit**: state machine, money value object, routing policy, risk rules.
- **Integration**: repo ↔ Postgres with RLS on; webhook end-to-end with fixture events.
- **Adapter contract tests**: per provider, replay fixture responses + provider sandbox; run in CI nightly against live sandboxes.
- **Webhook tests**: signature valid/invalid/replay/tamper; out-of-order delivery; duplicate event_id.
- **Refund tests**: full/partial/multi-refund, over-refund rejection, race-condition on double-click.
- **Security tests**: PAN-in-logs scanner (regex + Luhn), RLS negative tests, RBAC matrix, dual-control bypass attempts.
- **Performance**: k6 — intent p95 < 300 ms @ 500 rps; webhook processing < 500 ms @ 200 rps.
- **Regression**: nightly reconciliation vs provider sandbox with seeded traffic.

---

## 21. Scalability

- **Millions of transactions**: `payments` clustered by `created_at` monthly partition (roadmap); history + audit partitioned from day one.
- **Global regions**: provider routing prefers regional acquirers (e.g., Razorpay for INR, Adyen for EU) to cut FX + boost auth rates.
- **Enterprise**: batch invoice payments via wire; ingested via bank feed adapter.
- **Multi-currency**: no runtime FX in hot path; settlement report authoritative.
- **Horizontal scaling**: controllers + workers stateless; Postgres primary + read replicas for owner history.
- **Microservices migration**: `PaymentPort` + event contracts already isolate the domain; the module lifts into its own service without consumer changes.

---

## 22. Common Anti-Patterns

| Anti-pattern | Consequence | Avoidance |
|---|---|---|
| Storing card data | PCI breach, massive fines | Provider-hosted elements only; SAQ-A scope; log redaction |
| Tight gateway coupling (Stripe SDK imported across services) | Vendor lock-in, hard to add providers | `PaymentGateway` port + adapters |
| No idempotency | Double charges, angry customers | Required `Idempotency-Key` header + unique index |
| Weak webhook validation | Fraudulent state transitions | Signature verification, unique event_id, verified-before-persist |
| Poor refund handling (no sum invariant) | Over-refund, financial loss | CHECK constraint + trigger; single write path |
| Weak audit trail | Failed audits, unwinnable disputes | Hash-chained `payment_audit_logs` + `payment_history` |
| No retry strategy or naive retry | Data loss OR duplicate charges | Distinct ladders per error class; idempotency keys on retries |
| Improper state management (status set from multiple places) | Race conditions, illegal states | Only state machine writes `status`, guarded by row lock |

---

## 23. Enterprise Best Practices

- **Architecture**: adapter pattern, aggregate root, transactional outbox, event-driven downstream.
- **Security / PCI**: SAQ-A scope, provider-hosted elements, log redaction, secret vault, dual-control on high-risk mutations.
- **Performance**: async everything after intent; worker fleets scaled to queue depth; Redis-backed rate limits.
- **Scalability**: partitioning, regional routing, provider circuit breakers, health scores.
- **Maintainability**: capabilities matrix as data, generated types from Zod, contract tests per provider.
- **DX**: local fake gateway (`AdapterMock`), scripted webhook replay CLI, seeded reconciler fixtures.
- **OpEx**: runbooks for provider outage, webhook flood, mass refund, dispute surge, reconciliation drift.
- **Financial Compliance**: 7-year retention on financial records, immutable audit, quarterly SOX reconciliation exports, PCI DSS annual attestation.

---

## 24. Implementation Roadmap

### Phase 1 — Foundation (P0, M)
Objectives: schema, RLS, state machine, one adapter (Stripe or Paddle).
Deliverables: `payments`, `payment_intents`, `payment_methods`, `payment_transactions`, `payment_history`, `webhook_events`; adapter port + first implementation; `POST /intents`, capture, webhook.
Validation: sandbox charge → captured; webhook idempotent under replay; unique-active constraints hold.

### Phase 2 — Refunds & Disputes (P0, M)
Deliverables: `refunds`, `chargebacks`, admin refund flow, dispute-evidence bucket, notifications.
Validation: sum invariants enforced; sandbox dispute lifecycle end-to-end.

### Phase 3 — Multi-Provider & Routing (P0, L)
Deliverables: second adapter (Paddle if started with Stripe, vice versa), `RoutingPolicy`, circuit breaker, health scoring.
Validation: forced provider outage reroutes; no duplicate charges under failover.

### Phase 4 — Settlement & Reconciliation (P0, M)
Deliverables: `settlements`, nightly importer, reconciler, drift alerts, finance CSV export.
Validation: sandbox settlement report imports; discrepancies raise tickets.

### Phase 5 — Fraud & Risk (P1, M)
Deliverables: risk score capture, velocity rules, block/step-up decisions, admin allow/block lists.
Validation: rule matrix tests; production canary.

### Phase 6 — Multi-currency & Regional (P1, L)
Deliverables: presentment vs settlement currency, regional adapters (Razorpay, Adyen), FX cache.
Validation: end-to-end INR/EUR flows; settlement math matches provider to the cent.

### Phase 7 — Enterprise & Manual Payments (P1, M)
Deliverables: wire payment kind, bank feed adapter, admin mark-paid dual-control, invoice reconciliation.

### Phase 8 — Marketplace & Splits (P2, L)
Deliverables: Stripe Connect (or Paddle equivalent) adapter, split payouts, seller onboarding hooks (via Marketplace module).

### Phase 9 — Observability & Scale (P2, M)
Deliverables: dashboards, alerts, SLOs, partitioning, load tests, incident runbooks, PCI attestation package.

Each phase closes with: migrations linted, RLS negative tests green, adapter contract tests green, load test recorded, runbook updated.

---

## 25. Future Readiness

- **AI Service Payments**: same intent path; meter → invoice → payment. No new module needed.
- **Usage-Based Billing**: metered items on invoice; Payments untouched.
- **Marketplace Transactions**: adapter capability `connect=true`; splits recorded in `payment_transactions` with `kind='split'`.
- **Revenue Sharing**: settlement importer breaks out per-recipient net; feeds Payouts module.
- **Subscription Bundles**: many subscription_ids on one payment via metadata + `invoice_id` linkage.
- **Regional Payment Providers**: new adapter + `payment_providers` row; router picks automatically.
- **Multi-Currency Settlement**: providers with multi-currency accounts recorded per settlement row; FX-free flow where possible.
- **White-Label Billing**: `tenant_id` on `payments`; RLS + provider secret per tenant.
- **Enterprise Procurement**: PO number + net-30 terms; manual payments + reconciler close loop.
- **Future SaaS Products**: any new product plugs into Billing; Payments code untouched.

The module is deliberately built so that **2030's payment surface is a new adapter, not a new architecture**.
