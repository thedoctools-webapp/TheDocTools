# Phase 12 | Enterprise Billing & Revenue Platform

Owner: Enterprise Billing & Revenue Architecture Board
Horizon: 2026-2035
Depends on: Phases 1-11 (Foundation, Identity, Authz, Org, User, Tool, File, AI, Analytics, API)
Status: Architecture blueprint | design-only | no gateway SDK code

---

## 0. Executive Summary

TheDocTools Billing Platform is the **single financial system of record** for
every subscription, invoice, payment, AI credit purchase, marketplace
transaction, refund, and tax event. It is gateway-agnostic, multi-currency,
multi-region, and audit-grade, designed to scale to **millions of
subscriptions** and **billions in ARR** through 2035.

Guiding principles:

- **Revenue First** | never lose a transaction; at-least-once + idempotent.
- **Financial Accuracy** | integer minor units, immutable ledger, double-entry semantics.
- **Provider Agnostic** | `PaymentProviderAdapter` interface; no SDK bleed into services.
- **Compliance by Default** | PCI SAQ-A posture (never touch PANs), SOC 2, GDPR, GAAP/IFRS-ready.
- **Auditable** | every state change emits an event and writes an audit row.
- **Automation First** | dunning, tax, invoicing, revenue recognition all automated.

Readiness: **88/100** | **GO** for Phase 13.

---

## 1. Enterprise Billing Architecture Blueprint

```text
   Checkout UI  ── Cloud Fn: checkout ─┐
   Portal UI  ─── Cloud Fn: portal ────┤
   AI credits ─── Cloud Fn: credits ───┤
   Marketplace ── Cloud Fn: payouts ───┤
                                       ▼
                    ┌─────────────────────────────────┐
                    │       Billing Core Services     │
                    │  Subscriptions • Pricing        │
                    │  Invoices • Usage Metering      │
                    │  Coupons • Tax • Refunds        │
                    │  Revenue Recognition • Ledger   │
                    └─────────────────────────────────┘
                     │        │        │        │
     ┌───────────────┘        │        │        └────────────────┐
     ▼                        ▼        ▼                         ▼
 PaymentProviderAdapter   TaxAdapter  DocGen (PDF)          Outbox → Analytics
 (Stripe|Paddle|Adyen|    (Stripe    (invoices,             (Phase 10)
  PayPal|Razorpay|...)     Tax|      credit notes)
                           Anrok|
                           Avalara)
     │
     ▼
 Provider webhooks ── Cloud Fn: *-webhook ── Idempotency → Ledger
```

Runtime: Supabase Postgres + Edge Functions; heavy computation on scheduled
workers; outbox → Analytics (Phase 10). No PAN data ever transits
TheDocTools; only tokens.

---

## 2. Subscription Engine (Task 1)

**Data model** (extends existing `plans`, `subscriptions`,
`workspace_subscriptions`):

```sql
subscription(
  id, tenant_id, org_id, workspace_id, customer_id,
  plan_id, price_book_id, currency,
  status,             -- trialing|active|past_due|paused|canceled|expired
  quantity, seats_included, seats_billable,
  trial_end_at, current_period_start, current_period_end,
  cancel_at_period_end, canceled_at, cancel_reason,
  provider, provider_subscription_id,
  metadata jsonb, created_at, updated_at
)
subscription_items(subscription_id, price_id, quantity, usage_type)
subscription_events(subscription_id, kind, from_state, to_state, actor, at, payload)
seat_assignments(subscription_id, user_id, assigned_at, revoked_at)
```

**Lifecycle** (state machine, enforced in service layer):

```
draft → trialing → active ⇄ past_due → canceled → expired
                       └→ paused → active
                       └→ scheduled_change → active(new plan)
```

- **Trials**: length per plan; card-required flag; auto-convert; expiry warns T-7/T-3/T-1.
- **Upgrades**: immediate proration (credit unused + charge new prorated).
- **Downgrades**: schedule at period end (default) or immediate with credit note.
- **Seats**: add/remove billed via proration; enterprise contracts pre-purchase seat pools.
- **Renewal**: automated at `current_period_end`; retry ladder on failure (dunning).
- **Grace period**: `past_due` for 14 d default; feature entitlement demoted after grace.
- **Cancellation**: `cancel_at_period_end=true` preserves access until term end.
- **Reactivation**: within 30 d retains subscription id + history.
- **Enterprise contracts**: multi-year, offline paid, custom terms — modeled as subscriptions with `billing_mode='invoice'` and manual renewal workflow.

---

## 3. Plans & Pricing Engine (Task 2)

```sql
plan(id, code, name, kind, is_public, min_seats, max_seats, ...)
plan_version(plan_id, version, effective_at, retired_at)  -- immutable
price_book(id, currency, region, effective_at)            -- geo pricing
price(id, plan_version_id, price_book_id,
      cadence,          -- month|year|lifetime|one_time
      model,            -- flat|per_seat|tiered|volume|graduated|package|usage
      unit_amount_cents, tiers jsonb, meter_id)
addon(id, code, ...)  -- billed via subscription_items
entitlement(id, code, unit)                     -- e.g. ai_credits, seats, storage_gb
plan_entitlement(plan_version_id, entitlement_id, limit, reset)
```

- **Immutable plan versions**: existing subs stay on their version; new signups on latest. Migration is explicit (`schedule_change`).
- **Regional pricing**: `price_book` per currency/region; PPP overrides allowed.
- **Feature entitlements**: authorization consults `plan_entitlement` cache (5 min TTL); enforced in Phase 6 `authorize()`.
- **Comparison matrix**: generated from `plan_entitlement` join; drives marketing pages.
- **Experimentation**: A/B via feature flags routing to alternate `price_book`.
- **Compat**: existing `plans` + `plan_features` remain the read models; `plan_version` adds versioning without breaking them.

---

## 4. Coupon & Promotion Engine (Task 3)

Extends `coupons`, `coupon_redemptions`.

```sql
coupon(id, code, kind, value_cents, percent, currency,
       applies_to jsonb,      -- plan/addon/entitlement filter
       min_amount_cents, max_redemptions, redemptions_count,
       valid_from, valid_until, per_customer_limit,
       stackable_group text, active)
promotion_campaign(id, name, coupon_ids[], utm_source, budget_cents)
referral_program(id, reward_kind, reward_value_cents, expires_days)
```

- **Kinds**: percent, amount, free_trial_extension, credit_grant, seat_grant, override_price.
- **Validation** at checkout: eligibility (plan, region, first-time, seat count), stacking rules (one per group), min basket, expiry, cap.
- **Referral / affiliate**: reward on qualifying event (paid conversion, retained 30 d).
- **Enterprise discounts**: negotiated line items on quote → invoice.
- **Analytics**: redemption funnel, revenue impact, incremental lift, abuse detection.
- **Audit**: every apply/void logged.

---

## 5. Global Tax Engine (Task 4)

Vendor-agnostic `TaxAdapter` (Stripe Tax | Anrok | Avalara | TaxJar):

```ts
interface TaxAdapter {
  calculate(invoiceDraft): Promise<TaxLines>;
  commit(invoiceId): Promise<void>;
  refund(invoiceId, amountCents): Promise<void>;
  validateTaxId(country, id): Promise<{valid, name?}>;
}
```

- **Supported regimes**: US sales tax (economic nexus tracking), EU/UK VAT (OSS/IOSS), Canadian GST/HST/PST, AU/NZ GST, Japan JCT, India GST, LatAm digital services taxes.
- **Reverse charge**: EU B2B with valid VAT ID → 0% + `RC` note.
- **Exemptions**: certificate upload workflow, per-jurisdiction.
- **Nexus tracking**: monitor thresholds per state/country; alert finance at 80%.
- **Tax invoices**: locale + language + regulatory fields (e.g. India GSTIN, Brazil NF-e).
- **Reporting**: monthly per-jurisdiction rollups; export to filing partner or in-house.
- **Multi-currency**: tax always in transaction currency; converted for reports at ECB daily rate.

---

## 6. Invoice Platform (Task 5)

```sql
invoice(id, tenant_id, customer_id, subscription_id, number,
        status,           -- draft|open|paid|void|uncollectible|refunded
        currency, subtotal_cents, discount_cents, tax_cents, total_cents,
        amount_paid_cents, amount_due_cents,
        issued_at, due_at, paid_at, voided_at,
        billing_address jsonb, tax_lines jsonb, metadata jsonb)
invoice_line(invoice_id, kind, description, quantity, unit_amount_cents,
             amount_cents, price_id, period_start, period_end, tax_lines jsonb)
credit_note(id, invoice_id, amount_cents, reason, ...)
invoice_number_sequence(scope, year, next)   -- per-tenant/legal-entity
```

- **Numbering**: per legal entity, per year, no gaps (rollback safe); format `DTK-{entity}-{yyyy}-{seq}`.
- **Templates**: HTML → PDF via headless renderer edge fn; branded per tenant (white-label from Phase 4).
- **Recurring**: emitted on `renewal_scheduled` job at period start.
- **Manual invoices**: enterprise / marketplace payouts; approval workflow.
- **Credit notes**: for refunds and disputes; immutable link to source invoice.
- **Statuses & transitions** are event-emitting; PDFs regenerated on any change and versioned in File Platform.
- **APIs**: list/get/download/void/refund; portal + admin console UIs.
- **Retention**: 10 years (tax law); archived to cold storage after 2 years.

---

## 7. Usage-Based Billing Framework (Task 6)

```sql
meter(id, code, unit, aggregation)    -- sum|max|last|unique
usage_record(id, tenant_id, customer_id, meter_id,
             ts, quantity, dedup_key, metadata jsonb)
usage_rollup(meter_id, customer_id, period, quantity)
```

- **Meters** cover: AI tokens (in/out), API requests, tool runs, storage GB-h, file processing units, workflow executions, compute seconds, egress bytes.
- **Ingestion**: services emit `usage.recorded` events via Phase 4 outbox; the metering worker upserts `usage_record` with `dedup_key` (idempotent).
- **Real-time counters**: Redis (or Postgres advisory) for quota enforcement in the request path; source of truth is `usage_record`.
- **Rating**: cron rolls up per billing period; pricing model (tiered/volume/graduated) applied via price engine.
- **Overages**: billed on next invoice; optional pre-pay credit pool (AI credits from Phase 9).
- **Alerts**: thresholds at 50/80/100% of quota; email + in-app + webhook.
- **Cost allocation**: attribute cost to org/workspace/user; drives showback dashboards.
- **Forecasting**: Phase 10 gold marts feed monthly projection into portal.
- **AI credit integration**: `ai_credits` + `ai_credit_ledger` already exist — this framework absorbs them under a unified metering model without breaking read paths.

---

## 8. Payment Gateway Abstraction Layer (Task 7)

```ts
interface PaymentProviderAdapter {
  createCustomer(input): Promise<ProviderCustomer>;
  attachPaymentMethod(customerId, token): Promise<PaymentMethod>;
  createCheckoutSession(input): Promise<CheckoutSession>;
  createSubscription(input): Promise<ProviderSubscription>;
  updateSubscription(id, patch): Promise<ProviderSubscription>;
  cancelSubscription(id, opts): Promise<void>;
  chargeOneOff(input): Promise<Charge>;
  refund(chargeId, amount?): Promise<Refund>;
  verifyWebhook(req): Promise<Event>;
  listPaymentMethods(customerId): Promise<PaymentMethod[]>;
}
```

- **Registry**: `payment_provider(id, code, capabilities[], regions[], currencies[], active)`.
- **Routing**: per-transaction adapter picked from `(region, currency, product_type, tenant_pref)`.
- **Failover**: on `provider_unavailable` or 5xx > threshold, route to secondary provider; sticky per customer for 24 h.
- **Saved methods**: tokens stored provider-side; local `payment_methods(id, customer_id, provider, token, brand, last4, exp, is_default)`.
- **Webhooks**: `{provider}-webhook` edge fn per provider; signature verified via provider SDK; body idempotency via `billing_webhook_events(dedup_key)`.
- **Retry**: dunning ladder for card failures (day 1, 3, 5, 7, 14) with smart retry (avoid same weekday).
- **Reconciliation**: nightly job cross-checks provider transactions vs local ledger; discrepancies raise SEV-2.
- **Fraud**: provider signals + Phase 6 risk score; high-risk → 3DS challenge or manual review.
- **Supported providers**: Stripe (default), Paddle (MoR), PayPal, Adyen (enterprise), Razorpay (IN), Paystack (Africa), Verifone/2CO (legacy), Apple/Google Pay via provider, bank transfer (SEPA/ACH), manual.

**Compliance posture**: PCI SAQ-A — payment fields hosted by provider, no PAN in our infra.

---

## 9. Refund & Dispute Management (Task 8)

```sql
refund(id, invoice_id, charge_id, amount_cents, reason, kind,
       initiated_by, status, provider_refund_id, credit_note_id,
       created_at, resolved_at)
dispute(id, charge_id, provider, reason_code, amount_cents,
        status,          -- needs_response|under_review|won|lost
        evidence jsonb, due_by, resolved_at)
```

- **Kinds**: full, partial, credit (issue AI credits instead of cash), goodwill.
- **Policy**: 14-day self-serve full refund; beyond that manual approval; enterprise per-contract.
- **Automation rules**: auto-approve if under $X and account in good standing; else queue.
- **Chargebacks**: fetch evidence pack (invoice PDF, receipt, IP log, product usage); submit via provider API.
- **Fraud reviews**: risk score + manual queue for finance team.
- **Notifications**: customer email + admin console alert.
- **Ledger impact**: refund posts negative revenue entry + tax reversal; credit note issued.
- **Audit**: every action logged in `audit_logs`.

---

## 10. Financial Reporting Architecture (Task 9)

- **Metrics**: MRR, ARR, new/expansion/contraction/churned MRR, NRR, GRR, CAC, LTV, ARPA, cash collections, deferred revenue, AR aging, refund rate, dispute rate, gross margin.
- **Segmentation**: plan, tier, region, currency, tenant, cohort.
- **Pipeline**: Phase 10 event pipeline → billing gold marts (`fct_invoice`, `fct_subscription_event`, `fct_usage`, `dim_customer`, `dim_plan`).
- **Executive dashboards**: board-level scorecard, cash-flow, forecast vs actual, cohort retention.
- **Ad-hoc**: semantic layer (Phase 10) exposes metrics to BI (Metabase/Looker/Cube).
- **Exports**: monthly close packet (CSV + PDF) to finance drive; NetSuite/QuickBooks/Xero connectors.
- **SOX-lite controls**: dual approval on report re-publish; immutable snapshots.

---

## 11. Revenue Recognition Framework (Task 10)

- **Standard**: ASC 606 / IFRS 15.
- **Model**: performance obligation per subscription line; ratable recognition over service period; usage recognized as consumed; one-time recognized on delivery.
- **Ledger**: `gl_journal(id, period, entry_lines[])` with debits/credits balancing; posts to `revenue`, `deferred_revenue`, `ar`, `cash`, `tax_liability`, `refunds`.
- **Deferred revenue schedule** generated per invoice line at issuance; nightly job posts recognition.
- **Fiscal calendars**: configurable per legal entity (calendar/4-4-5).
- **Financial periods**: open/close workflow; close locks journals.
- **Exports**: chart-of-accounts mapping to NetSuite / QuickBooks / Xero / Sage; SFTP + API.
- **Controls**: segregation of duties, journal approval, close checklist, external audit trail.
- **Immutability**: journal entries append-only; corrections via reversing entries.

---

## 12. Billing API Standards (Task 11)

All under `/v1/billing/*` on Phase 11 API platform.

- Subscriptions: `POST /v1/billing/subscriptions`, `PATCH /v1/billing/subscriptions/{id}`, `POST .../cancel`, `POST .../resume`, `POST .../seats`.
- Pricing: `GET /v1/billing/plans`, `GET /v1/billing/prices`.
- Coupons: `POST /v1/billing/coupons/validate`, `POST .../redeem`.
- Invoices: `GET/POST /v1/billing/invoices`, `POST .../void`, `GET .../pdf`.
- Payments: `POST /v1/billing/checkout-sessions`, `POST /v1/billing/portal-sessions` (Stripe-style).
- Refunds: `POST /v1/billing/refunds`.
- Usage: `POST /v1/billing/usage` (bulk, idempotent), `GET .../usage/summary`.
- Reporting: `GET /v1/billing/reports/{name}` (async, returns job id).

Standards inherited from Phase 11: RFC 7807 errors, cursor pagination,
`Idempotency-Key` required on all POSTs, OpenAPI 3.1 + SDK codegen,
webhook signing per Phase 11 §12.

---

## 13. Billing Domain Event Catalog (Task 14)

All versioned (`vN`) and registered in the Phase 11 schema registry; emitted
via Phase 4 outbox, consumed by Analytics + Notifications.

| Event | Payload highlights |
|---|---|
| `billing.customer.created/updated` | customer_id, tenant, provider_ids |
| `billing.subscription.created/updated/canceled/paused/resumed` | sub_id, plan, status |
| `billing.subscription.trial_will_end` | sub_id, ends_at |
| `billing.invoice.created/finalized/paid/voided/uncollectible` | invoice_id, total, currency |
| `billing.payment.succeeded/failed/refunded` | charge_id, amount, method |
| `billing.payment_method.attached/detached` | pm_id, brand, last4 |
| `billing.dunning.attempt/exhausted` | sub_id, attempt, next_retry_at |
| `billing.coupon.redeemed` | code, customer_id, discount_cents |
| `billing.credit.granted/consumed/expired` | ledger_id, amount, meter |
| `billing.usage.recorded/rated` | meter, quantity, cost_cents |
| `billing.tax.calculated/committed/refunded` | invoice_id, jurisdiction, amount |
| `billing.dispute.opened/won/lost` | dispute_id, reason, amount |
| `billing.revenue.recognized` | journal_id, period, amount |
| `billing.plan.version.published/retired` | plan_id, version |

---

## 14. Monitoring & Observability (Task 12)

- **RED per adapter**: `billing.provider.request{provider,op}`, latency histogram, error rate.
- **Business KPIs streamed**: MRR/ARR delta, churn events, payment success rate, involuntary churn.
- **Alerts**:
  - Payment success rate drop > 3 pp (5 min) → SEV-2.
  - Provider webhook lag > 5 min → SEV-2.
  - Reconciliation drift > 0.1% or > $500 → SEV-2 finance.
  - Invoice generation failure rate > 0.5% → SEV-3.
  - Ledger imbalance (dr ≠ cr) → SEV-1 finance + eng.
- **Health**: `/v1/billing/health` covers DB, providers, tax adapter, doc generator.
- **Tracing**: OTEL end-to-end (checkout → provider → webhook → ledger).
- **Dashboards**: revenue, subscriptions, dunning, refunds, provider health, tax nexus, close status.
- **SLOs**: checkout p95 < 800 ms; webhook processing p95 < 2 s; invoice PDF < 5 s.

---

## 15. Security, Compliance & Governance (Task 13)

- **PCI DSS**: SAQ-A only (payment fields hosted by provider); annual attestation.
- **Encryption**: TLS 1.3 in transit, AES-256 at rest, field-level for tax IDs / bank details (envelope encryption via KMS).
- **Tokenization**: card + bank tokens live provider-side; only opaque references in our DB.
- **Secrets**: Lovable Cloud secrets; per-provider keys per environment; quarterly rotation.
- **Tenant isolation**: RLS on every billing table; scoped via `tenant_id`; enterprise data segregated by legal entity.
- **RBAC** (Phase 6): billing.viewer, billing.operator, billing.admin, finance.controller, finance.auditor (read-only, all-tenant with audit).
- **Segregation of duties**: refunds > $X require dual approval; journal close requires controller sign-off.
- **Audit**: every mutation → `audit_logs` (immutable, 7 y retention).
- **Fraud/AML**: velocity checks, geo mismatch, high-risk BIN list; sanctions screening (OFAC / EU / UK) on customer creation.
- **Compliance frameworks**: SOC 2 CC + PI + AC controls, ISO 27001 A.12/A.14/A.18, GDPR (financial data DSR extended retention), regional data residency (Phase 16).
- **Reporting**: quarterly compliance packet auto-generated.

---

## 16. Cost Optimization Strategy

- Route to lowest-fee provider per region/currency (respecting tenant pref).
- Push customers to ACH/SEPA where available (lower fees than card).
- Annual discount to reduce card fees + churn.
- Batch webhook processing and PDF generation; async where possible.
- Cold-storage invoice PDFs after 2 y; regenerate on demand.
- Tax adapter cost tiering: local calc for common jurisdictions, adapter fallback for exotic ones.
- FinOps dashboard tracking provider fees as % of GMV.

---

## 17. Scalability Strategy

- Stateless services; horizontal scale via Deno isolates.
- Postgres partitioning: `usage_record` by (month, hash(customer_id));
  `invoice` by year; `billing_webhook_events` by day.
- Read replicas for reporting queries; primary for writes.
- Multi-region: home-region writes per customer, cross-region async replication.
- Queue-based decoupling for dunning, PDF gen, tax calc, revenue recognition.
- Reservation pattern for AI credits and quotas to avoid hot rows.
- Target: 10k checkouts/min steady, 100k webhook events/min burst.

---

## 18. Disaster Recovery Strategy

- **RTO 15 min, RPO 1 min** for payment + subscription state.
- PITR 30 d; cross-region snapshots hourly; encrypted offsite copy daily.
- Runbooks: provider outage failover, webhook replay from cold log, ledger rebuild from events.
- Idempotency + outbox guarantees at-least-once end-to-end.
- Quarterly DR drill including full ledger rebuild from event stream to prove auditability.
- Escrow of provider credentials with secure recovery process.

---

## 19. Enterprise Readiness Assessment

| Dimension | Score |
|---|---|
| Financial accuracy | 9 |
| Compliance posture | 9 |
| Provider agnosticism | 9 |
| Observability | 9 |
| Multi-tenant isolation | 9 |
| Multi-currency + tax | 8 |
| Scalability | 9 |
| Enterprise contracts | 8 |
| Revenue recognition | 9 |
| Developer experience | 9 |
| **Total** | **88/100** |

**Verdict**: **GO** for Phase 13.

---

## 20. Performance Assessment

- Checkout session creation: target p95 < 800 ms (provider call dominates).
- Invoice generation: p95 < 3 s (PDF), p99 < 8 s.
- Usage ingest: 50k events/s per replica, dedup via unique index on `dedup_key`.
- Rating job: 1M lines / min per worker.
- Ledger post: p95 < 200 ms per journal.
- Webhook end-to-end: p95 < 2 s from provider send to state committed.

---

## 21. Risk Assessment

| Risk | Impact | Mitigation |
|---|---|---|
| Provider outage | revenue loss | multi-provider adapter + failover |
| Webhook signature drift | fraud/duplicate | strict verify + idempotency + replay window |
| Tax miscalculation | fines | vendor tax adapter + monthly nexus audits |
| Ledger imbalance | audit failure | double-entry constraint, nightly reconciliation |
| PCI scope creep | compliance | forbid PAN storage in code review + WAF rule |
| Currency FX drift | revenue distortion | daily ECB snapshot, freeze at invoice issue |
| Dunning too aggressive | involuntary churn | smart retry + customer-preferred timing |
| Enterprise custom terms | manual errors | quote-to-cash workflow with approvals |

---

## 22. Technical Debt Prevention Strategy

- **One adapter interface** per external category (payment, tax, doc-gen, accounting export). No SDKs in service code.
- **All amounts in integer minor units + ISO 4217 currency**; enforced by lint + DB check.
- **All time in UTC `timestamptz`**; format at edge.
- **Immutable plan versions + immutable journal entries** — corrections via new records only.
- **Contracts on every event** in Phase 11 schema registry.
- **Quarterly billing tax review**: dead prices retired, legacy adapters sunset, unused coupons purged.
- **No cross-service billing writes** — everything through billing service API.

---

## 23. Future Billing Roadmap (2026-2035)

- **2026 H1**: Stripe + Paddle live; subscriptions, invoices, coupons, AI credits.
- **2026 H2**: Usage-based billing GA; tax adapter (Stripe Tax); dunning ladder.
- **2027**: Enterprise quote-to-cash, multi-year contracts, NetSuite export.
- **2028**: Adyen + Razorpay for regional expansion; local payment methods.
- **2029**: Marketplace payouts GA (Phase 14), revenue-share automation.
- **2030**: AI-driven pricing experiments, LTV-optimized discounting.
- **2032**: Real-time revenue recognition; on-demand board packet.
- **2035**: Autonomous FinOps — self-tuning pricing, tax, and dunning.

---

## 24. Top 100 Recommendations (summary buckets)

1-10 **Data hygiene**: minor units + ISO currency, UTC everywhere, uuid v7 ids,
immutable plan versions, immutable ledger, event-sourced state changes,
idempotency on all writes, per-tenant/legal-entity numbering, canonical
customer id per tenant, dedup keys on usage.

11-20 **Provider**: adapter interface, per-tx routing, sticky failover,
webhook signature + replay window, tokenization only, provider-hosted card
fields (SAQ-A), reconciliation nightly, fee analytics, ACH/SEPA nudge, 3DS
auto for high risk.

21-30 **Subscriptions**: strict state machine, proration engine, dunning
ladder, cancel-at-period-end default, seat pool for enterprise, trial
conversion analytics, scheduled changes queue, pause/resume, reactivation
window, cohort tracking.

31-40 **Pricing**: immutable versions, price books per region, tiered/volume
engines, entitlement cache, feature-flag experiments, PPP overrides, addon
catalog, custom quotes as first-class, deprecation SLAs, comparison matrix
auto-render.

41-50 **Coupons**: stacking groups, per-customer cap, campaign attribution,
referral rewards on retained conversion, expiry alerts, redemption analytics,
fraud detection, enterprise custom line items, override_price kind, audit
every action.

51-60 **Tax**: vendor adapter, nexus tracker, reverse charge, exemption
certificates, per-jurisdiction reports, ECB FX snapshot, locale-aware
invoices, filing partner API, monthly reconciliation, tax ID validation
at signup.

61-70 **Invoicing**: per-entity number sequence, PDF versioning, credit notes
immutable link, branded templates, 10-year retention, cold archive at 2y,
async generation, retry on doc-gen failure, download API, statement rollup.

71-80 **Usage**: unified meters (AI + API + tools), dedup via key, real-time
counters for quota, batch rating, cost allocation, forecasting, overage
alerts, showback dashboards, per-workspace ledger, reservation pattern.

81-90 **Rev-rec + reporting**: ASC 606, deferred schedule, fiscal calendars,
period close workflow, journal approval, GAAP/IFRS toggle, NetSuite/QB
export, cohort MRR, board scorecard, snapshot immutability.

91-100 **Governance**: RBAC + SoD, dual approval refunds/close, immutable
audit, PCI SAQ-A guardrails, OFAC screening, quarterly compliance packet,
ledger imbalance SEV-1, provider fee KPI, DR drill quarterly, adapter
sunset policy.

---

## 25. Go / No-Go Assessment for Phase 13

- Subscription, pricing, invoice, usage, tax, refund, ledger, reporting, and
  governance surfaces all designed against real workload assumptions.
- Provider agnosticism preserved via adapter pattern.
- Compliance posture (PCI SAQ-A, SOC 2, GDPR, GAAP/IFRS) explicit.
- Known follow-ups (Adyen/Razorpay adapters, marketplace payouts, autonomous
  pricing) are scheduled, not blockers.
- **Decision: GO** for **Phase 13 | Enterprise Notifications & Communication Platform**.

---

## 26. Compatibility with Phases 1-11

- **1 Foundation**: outbox, correlation IDs, logging, exception taxonomy reused.
- **2 Bounded Contexts**: Billing is its own context; publishes events, never reads other domains' tables directly.
- **3 Identity**: customers linked to `auth.users` via `profiles`.
- **4 Organization**: subscription scope = tenant/org/workspace; white-label branding on invoices.
- **5 User**: seat assignments and billing contacts derive from users.
- **6 Authorization**: entitlements feed `authorize()`; SoD via roles.
- **7 Tool Platform**: per-run usage events flow into meters.
- **8 File Platform**: invoice PDFs stored under immutable tier with retention policies.
- **9 AI Platform**: `ai_credits` unified under metering; AI runs emit `usage.recorded`.
- **10 Analytics**: billing events feed gold marts; MRR/ARR computed in semantic layer.
- **11 API Platform**: `/v1/billing/*` on the shared gateway with all standard middleware.

No duplication. No bypass. All revenue flows through this platform.
