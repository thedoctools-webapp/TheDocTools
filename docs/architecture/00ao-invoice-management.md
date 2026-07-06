# Invoice Management Architecture

Owner: Principal Architecture | Billing Systems | FinOps | Accounting
Audience: Senior engineers, finance, tax, compliance, SRE
Horizon: 2026 → 2030
Stack of record: React 18 + TypeScript + Tailwind (Lovable) | Supabase (Postgres 15, Edge Functions, Storage) | Redis (roadmap) | Event Bus (roadmap) | Queue Workers (roadmap)

> This document specifies the **Invoice Management** module. It owns invoice generation, immutable financial records, tax calculation orchestration, credit/debit notes, and PDF/e-invoicing artifacts. It is **independent** of Payments (00an), Subscriptions (00am), Plans (00al), and Credits (00ai). Its sole role is: *turn billable events into legally correct, immutable documents and track their financial status*.

---

## 1. Invoice Management Overview

### Purpose
Produce **immutable, sequentially-numbered, tax-compliant** invoices for every billable event on the platform, track their payment status, and expose a clean API to accounting, tax, and analytics.

### Business Goals
- Zero missed invoices. Zero duplicate numbers. Zero silent mutations of issued documents.
- Support every revenue motion: self-serve subscriptions, one-time purchases, credit topups, usage-based, enterprise contracts, marketplace splits.
- Give finance a defensible, exportable ledger (accounting-ready) with immutable audit trail.
- Enable international sales through proper VAT/GST/sales-tax handling and e-invoicing formats.

### Technical Goals
- **Immutability** by design: once `issued`, invoices are append-only; corrections via credit/debit notes.
- **Deterministic** money math (integer minor units, no floats, banker's rounding at document level).
- **Idempotent** generation keyed by (source_type, source_id, period) — subscription renewal cannot double-invoice.
- **Provider-agnostic** tax engine + template engine.
- < 200 ms invoice create p95; PDF render p95 < 3 s async.

### Module Responsibilities
- Own `invoices`, `invoice_line_items`, `invoice_taxes`, `invoice_discounts`, `invoice_adjustments`, `credit_notes`, `debit_notes`, `invoice_templates`, `invoice_pdfs`, `invoice_numbering_sequences`, and audit trails.
- Orchestrate tax engine (Stripe Tax, Paddle-as-MOR, TaxJar, Avalara adapter).
- Emit `invoice.*` events consumed by Payments, Credits, Notifications, Analytics.
- Render PDF + e-invoice XML (Peppol/UBL/Factur-X) artifacts.

### Module Boundaries — what it does NOT own
| Concern | Owner |
|---|---|
| Card charging, refunds | Payments (00an) |
| Subscription lifecycle | Subscriptions (00am) |
| Plan catalog + pricing | Plans (00al) |
| Credit ledger balances | Credits (00ai) |
| GL posting / bookkeeping | External accounting (QBO/Xero/NetSuite) via export |

### Integration Strategy
Invoices exposes `InvoicePort.draft / issue / void / creditNote`. Billing/Subscriptions call it to materialize billable events. Payments emits `payment.captured` → Invoices marks paid. Nothing writes into invoice tables except this module and its workers.

---

## 2. Invoice Domain Model

```text
Invoice (aggregate root, immutable after issue)
   ├── InvoiceLineItem[]     (product, qty, unit_amount, subtotal)
   ├── InvoiceTax[]          (per jurisdiction, per line or invoice-level)
   ├── InvoiceDiscount[]     (coupon, contract, promo)
   ├── InvoiceAdjustment[]   (rounding, goodwill, manual)
   ├── InvoicePayment[]      (allocations from payments)
   ├── InvoiceMetadata       (PO number, cost center, contract_id)
   ├── InvoiceHistory        (status transitions)
   ├── CreditNote[]          (negative correction against this invoice)
   └── DebitNote[]           (additional charge referencing this invoice)
```

| Entity | Responsibility |
|---|---|
| **Invoice** | Root. Immutable after `issued`. Holds numbers, currency, customer snapshot, totals. |
| **InvoiceNumber** | Human-readable identifier from `invoice_numbering_sequences`. Gapless, per-scope. |
| **InvoiceLineItem** | Single billable atom: description, qty, unit_amount_cents, tax_code, source_ref (`subscription_item_id`, `credit_topup_id`, etc.). |
| **InvoiceStatus** | State machine (see §4). |
| **InvoiceType** | `standard`, `proforma`, `credit_note`, `debit_note`, `receipt`. |
| **InvoiceTemplate** | Versioned rendering config (branding, locale, layout) — separate from data. |
| **InvoiceTax** | Tax lines from tax engine, keyed by jurisdiction + rate + basis. |
| **InvoiceDiscount** | Line- or invoice-level reductions with reason + code. |
| **InvoiceAdjustment** | Non-tax, non-discount mods (rounding, goodwill, manual credit). |
| **InvoicePayment** | Allocation: `payment_id`, `amount_applied`, `applied_at`. Sum ≤ total. |
| **InvoiceMetadata** | Customer PO, cost center, contract_id, attribution — no PII beyond IDs. |
| **InvoiceHistory** | Append-only state transitions with actor + reason. |
| **CreditNote** | Negative document; reduces balance on referenced invoice. Immutable once issued. |
| **DebitNote** | Positive supplemental charge on referenced invoice (rare; used for post-hoc corrections). |

**Invariants**
- After `issued`, only `paid_at`, `status`, and allocations mutate. All monetary changes require a credit/debit note.
- `sum(line.subtotal) + sum(tax) - sum(discount) + sum(adjustment) = total_cents` — enforced by trigger.
- `sum(invoice_payments.amount_applied) ≤ total_cents` — enforced by CHECK + trigger.
- Number is assigned atomically on `issue`, never before.

---

## 3. Invoice Types

Type is a first-class column (`invoice_type`) because tax rules, templates, and numbering scopes differ.

| Type | Signal |
|---|---|
| Subscription | `source='subscription'`, `subscription_id` set, recurring period |
| One-Time | `source='order'|'credit_topup'|'manual'`, `cadence='single'` |
| Manual | `source='manual'`, created via admin UI |
| Credit Invoice / Credit Note | `invoice_type='credit_note'`, references parent invoice |
| Debit Invoice / Debit Note | `invoice_type='debit_note'`, references parent invoice |
| Proforma | `invoice_type='proforma'`, non-legal quote; converts to standard on payment |
| Recurring | Generated by scheduler from `subscription.renewal_due` events |
| Usage-Based | Line items sourced from metered readings for the period |
| Enterprise | Net-30/60 terms, PO required, wire payment expected, custom template |
| Marketplace | Split invoice — seller invoice + platform commission invoice |
| AI Usage (future) | Metered tokens per model; same recurring/usage pathway |

---

## 4. Invoice Lifecycle

```text
draft ─▶ generated ─▶ issued ─┬─▶ sent ─▶ viewed ─▶ partially_paid ─▶ paid
                              │                                          │
                              └─▶ overdue ─┐                             │
                                           ▼                             ▼
                                       cancelled / void              refunded (via credit_note)
                                                                         │
                                                                         ▼
                                                                     archived
```

| Transition | Trigger | Guards | Side-effects |
|---|---|---|---|
| draft → generated | line items finalized; tax computed | schema valid | totals computed and locked in draft |
| generated → issued | issue action | permission, number sequence available | assign number, freeze snapshot, emit `invoice.issued`, enqueue PDF |
| issued → sent | delivery job success | email/webhook accepted | emit `invoice.sent` |
| sent → viewed | recipient opens hosted page | signed token | emit `invoice.viewed` |
| any → partially_paid | `payment.captured` for amount < total | allocation | update `amount_paid`, emit |
| any → paid | allocations sum = total | invariant | set `paid_at`, emit `invoice.paid` |
| issued → overdue | timer past `due_at`, unpaid | scheduler | emit, notify, dunning |
| generated → cancelled | admin action pre-issue | permission | discard draft |
| issued → void | error correction | dual-control | issue matching credit_note, emit `invoice.voided` |
| paid → refunded | full credit note issued + refund captured | Payments coordination | link, emit |
| terminal → archived | retention policy | ≥ 7y or per jurisdiction | move to `invoices_archive` |

Draft mutations are free; **anything past `issued` is immutable**. Corrections go through `credit_notes` / `debit_notes`.

---

## 5. Invoice Numbering System

`invoice_numbering_sequences(scope_key, format, next_value, financial_year_start, timezone)` — one row per scope.

- **Sequential**: gapless per scope; obtained via `SELECT ... FOR UPDATE` inside issue transaction. Gap ≠ acceptable in most jurisdictions.
- **Scope key** examples: `default`, `tenant:<id>`, `region:EU`, `entity:acme-uk`, `type:credit_note`.
- **Format**: `{PREFIX}-{FY}-{SEQ:06}` (e.g., `INV-2026-000173`). Format string evaluated with variables `{PREFIX}, {FY}, {YYYY}, {MM}, {REGION}, {SEQ:N}`.
- **Organization prefix**: per-tenant / per-entity via scope.
- **Regional prefix**: for entities operating in multiple countries (`INV-DE-…`, `INV-US-…`).
- **Financial year prefix**: rolls over on `financial_year_start` per timezone; sequence resets if policy dictates (`reset_on_fy=true`).
- **Multi-tenant numbering**: `scope_key='tenant:{id}'` guarantees isolation and legal traceability per selling entity.
- **Duplicate prevention**: unique index on `(scope_key, number)`; assignment inside serializable transaction.
- **Credit/debit notes**: separate scope (`type:credit_note`) with own sequence, referencing parent invoice number.
- **Version control**: the sequence policy row is itself versioned (`sequence_policy_versions`) so format changes don't invalidate history.

---

## 6. Billing Line Items

`invoice_line_items(invoice_id, kind, description, qty numeric, unit_amount_cents bigint, subtotal_cents bigint, currency, tax_code, source_type, source_id, period_start, period_end, metadata jsonb)`.

| Kind | `source_type` |
|---|---|
| Plan / Subscription base | `subscription_item:base` |
| Credits (topup) | `credit_topup` |
| Usage charges | `usage_meter` (with meter_readings ref) |
| Seat charges | `subscription_item:seat` |
| Storage charges | `usage_meter:storage` |
| API charges | `usage_meter:api` |
| Taxes | Stored in `invoice_taxes`, not line items |
| Discounts | Stored in `invoice_discounts` (line- or invoice-scoped) |
| Adjustments | `invoice_adjustments` |
| AI charges (future) | `usage_meter:ai.tokens` |

Every line carries a `tax_code` (Stripe Tax product code or PCT taxonomy) so the tax engine can classify without our custom rules.

---

## 7. Tax & Compliance

**Tax Engine Port** — `TaxEngine.calculate(customerContext, lines) → TaxResult[]`. Adapters: `StripeTaxAdapter`, `PaddleMorAdapter` (delegates fully to Paddle as MOR), `TaxJarAdapter`, `AvalaraAdapter`, `ManualAdapter` (enterprise).

Supported concepts:

| Concept | Model |
|---|---|
| VAT (EU, UK, LATAM) | `invoice_taxes(jurisdiction, rate, basis_cents, amount_cents, kind='vat')` |
| GST (AU, CA, IN, SG, NZ) | `kind='gst'` |
| Sales Tax (US state + city + district) | Multiple rows, one per jurisdiction |
| Regional taxes | `kind='regional'` with jurisdiction path |
| Tax exemptions | `customer_tax_profile.exempt=true`, `exempt_certificate_ref`, expires_at |
| Reverse Charge | `reverse_charge=true`, seller reports 0 tax; legend printed on invoice |
| Tax Identification | `customer_tax_profile.tax_ids[]` (VIES-validated for EU VAT) |
| Multi-country compliance | Selling entity per region; each entity has own numbering + template + registrations |
| Enterprise Contracts | `tax_handled_offline=true` when contract stipulates; documented in metadata |

**E-Invoicing**: for markets that mandate it (IT SDI, ES FACe, FR Chorus Pro, IN GST IRN, MX CFDI, Peppol), the module emits the required XML/UBL variant to a per-country submitter adapter and stores the government reference on the invoice.

---

## 8. Credit Notes & Adjustments

**Credit Note** (`credit_notes` — mirrors invoice shape with negative amounts): full or partial, references parent invoice, reason (`customer|error|goodwill|refund|fraud`), issued via `POST /invoices/:id/credit-notes`. Immutable once issued.

**Debit Note**: same shape, positive, for post-hoc additions (rare — usually a new invoice is preferred).

**Partial credits**: multiple credit notes allowed; `sum(credit_notes.total) ≤ parent.total` (trigger-enforced).

**Invoice Adjustments** (`invoice_adjustments`): pre-issue only (draft/generated). Post-issue → credit/debit note.

**Manual adjustments**: `permission='invoices.adjust'`; > $5k requires dual-control.

**Audit trail**: every note writes `invoice_history` + hash-chained `invoice_audit_logs`.

**Financial reconciliation**: nightly job matches `sum(invoices.total - credit_notes.total)` per period against Payments settlements; drift opens a ticket.

---

## 9. Relationships

| Peer | Contract |
|---|---|
| Users / Teams / Orgs | `customer_type/id` — bill-to entity; snapshot of tax profile stored on invoice |
| Plans | Not direct; catalog data resolved by Billing before line items are drafted |
| Subscriptions | On `subscription.renewal_due` → generate invoice for period |
| Payments | Payments allocates captured amounts to invoices; on full allocation → `paid` |
| Credits | Credit topup invoice generated by Credits module; on paid → ledger credit |
| Billing | Primary caller; orchestrates plan+subscription+tax → invoice |
| Developer APIs | Overage billed via metered lines |
| Analytics | Consumes `invoice.*` for MRR/ARR reconciliation, dunning KPIs |
| Administration | Admin surface: manual invoices, adjustments, credit notes, resends |
| AI Platform (future) | Metered usage → invoice through same pathway |

---

## 10. REST API Architecture

Internal (server-only):
- `POST /api/invoices` — create draft `{ customer, currency, lines[], metadata, due_at?, template_id? }`
- `POST /api/invoices/:id/generate` — compute tax + totals, freeze in `generated`
- `POST /api/invoices/:id/issue` — assign number, emit `invoice.issued`, enqueue PDF, header `Idempotency-Key`
- `POST /api/invoices/:id/send` — email/hosted-page delivery
- `POST /api/invoices/:id/void` — dual-control; issues automatic credit note
- `POST /api/invoices/:id/credit-notes` — create partial/full credit note
- `POST /api/invoices/:id/payments` — allocate a payment (server-side, from Payments callback)

Customer-facing (authenticated, ownership-scoped):
- `GET  /api/me/invoices` (cursor pagination, filters: status, date, currency)
- `GET  /api/me/invoices/:id` — detail
- `GET  /api/me/invoices/:id/pdf` — signed URL to `invoice-pdfs` bucket
- `GET  /api/me/invoices/:id/hosted` — signed hosted-page token for view/pay
- `GET  /api/me/invoices/search?q=…`

Admin:
- `POST /admin/invoices` — manual invoice
- `POST /admin/invoices/:id/adjust` (pre-issue only)
- `POST /admin/invoices/:id/resend`
- `GET  /admin/invoices/export?period=…` — CSV/XLSX/JSON for accounting

All mutations require `Idempotency-Key`. All responses versioned `application/vnd.doctools.invoices.v1+json`. Public endpoints paginate via cursor.

---

## 11. Database Design

```sql
invoice_numbering_sequences(
  scope_key text PK, format text,
  next_value bigint, financial_year_start date, timezone text,
  reset_on_fy bool, updated_at
);

invoice_templates(
  id uuid PK, slug text, version int,
  layout text, branding jsonb, locale text, is_active bool,
  UNIQUE(slug, version)
);

customer_tax_profiles(
  customer_type text, customer_id uuid,
  country char(2), region text, postal_code text,
  tax_ids jsonb,                    -- [{type:'eu_vat', value:'DE...', validated_at}]
  exempt bool, exempt_certificate_ref text, exempt_expires_at,
  PRIMARY KEY(customer_type, customer_id)
);

invoices(
  id uuid PK,
  number text NULL,                 -- assigned at issue
  scope_key text,                   -- sequence scope used
  invoice_type text NOT NULL,       -- standard|proforma|credit_note|debit_note|receipt
  status invoice_status NOT NULL,
  source_type text, source_id uuid, -- subscription|order|manual|credit_topup
  customer_type text, customer_id uuid,
  customer_snapshot jsonb NOT NULL, -- name, address, tax_ids at issue time
  currency char(3),
  subtotal_cents bigint, discount_cents bigint, tax_cents bigint,
  adjustment_cents bigint, total_cents bigint, amount_paid_cents bigint DEFAULT 0,
  issued_at timestamptz NULL,
  due_at timestamptz NULL,
  paid_at timestamptz NULL,
  voided_at timestamptz NULL,
  parent_invoice_id uuid NULL,      -- for credit/debit notes
  template_id FK, tax_engine text, tax_engine_ref text,
  metadata jsonb,
  hash_prev text, hash_self text,   -- immutability chain
  created_at, updated_at
);
CREATE UNIQUE INDEX uniq_invoice_number ON invoices(scope_key, number)
  WHERE number IS NOT NULL;

invoice_line_items(
  id uuid PK, invoice_id FK, position int,
  kind text, description text, qty numeric, unit_amount_cents bigint,
  subtotal_cents bigint, currency char(3), tax_code text,
  source_type text, source_id uuid,
  period_start, period_end, metadata jsonb
);

invoice_taxes(
  id, invoice_id FK, line_item_id FK NULL,   -- null = invoice-level
  jurisdiction text, kind text, rate numeric,
  basis_cents bigint, amount_cents bigint,
  reverse_charge bool
);

invoice_discounts(
  id, invoice_id FK, line_item_id FK NULL,
  code text NULL, kind text,               -- percent|fixed
  value numeric, amount_cents bigint, reason text
);

invoice_adjustments(
  id, invoice_id FK, kind text,            -- rounding|goodwill|manual
  amount_cents bigint, reason text, actor_id
);

invoice_payments(
  id, invoice_id FK, payment_id FK,
  amount_applied_cents bigint, applied_at,
  UNIQUE(invoice_id, payment_id)
);

credit_notes(...)   -- mirror of invoices, negative totals, parent_invoice_id required
debit_notes(...)    -- mirror, positive

invoice_pdfs(
  invoice_id PK FK, storage_path text, format text, sha256 text,
  rendered_at, template_version int, locale text
);

invoice_deliveries(
  id, invoice_id FK, channel text,          -- email|webhook|peppol|einvoice
  recipient text, status text, provider_ref text,
  sent_at, delivered_at, viewed_at, error text
);

invoice_history(
  id, invoice_id FK, from_status, to_status,
  event text, actor_id, diff jsonb, created_at
) PARTITION BY RANGE (created_at);

invoice_audit_logs(...)   -- hash-chained, service_role only
invoices_archive(...)     -- cold storage beyond retention
```

**Indexes**: `invoices(customer_type, customer_id, issued_at DESC)`, `invoices(status, due_at) WHERE status IN ('issued','sent','viewed','partially_paid','overdue')`, `invoices(source_type, source_id)`, `invoice_line_items(invoice_id, position)`.
**RLS**: customer reads their own; service_role writes. `invoice_audit_logs` service_role only. All public tables receive explicit `GRANT` in the same migration.

---

## 12. Folder Structure

```text
modules/
  invoices/
    controllers/     # HTTP handlers
    services/        # InvoiceService, CreditNoteService, NumberingService, TaxService, DeliveryService, ReconciliationService
    repositories/    # only layer touching Supabase
    entities/        # Invoice, LineItem, Tax, Discount, Note (value objects + aggregate)
    dto/             # request/response contracts
    validators/      # Zod: draft, issue, credit note, adjustment
    middleware/      # idempotency, ownership, permission, rate limit
    templates/       # versioned template definitions + registry
    pdf/             # renderer (React-PDF/HTML→PDF via Chromium worker), signer (PAdES roadmap)
    einvoice/        # UBL/Peppol/Factur-X/CFDI/GST IRN adapters
    tax/             # TaxEngine port + adapters (StripeTax, Paddle, TaxJar, Avalara, Manual)
    events/          # outbox writer, event contracts, consumer stubs
    jobs/            # renewal_generator, overdue_marker, dunning_dispatcher,
                     # pdf_worker, delivery_worker, reconciler, archiver
    routes/          # HTTP + webhook routes
    config/          # status enums, dunning cadences, number scopes, retention policies
    tests/           # unit/, integration/, calc/, tax/, pdf/, contract/, load/
  shared/
    money/           # amount + currency, rounding rules
    fx/              # rate provider
    storage/  events/ audit/ errors/ auth/
```

Purpose: **financial correctness** isolated in `services/` + `shared/money`; **rendering** isolated in `pdf/`/`templates/` so a redesign doesn't touch business logic; **tax** isolated behind a port for jurisdictional adapters.

---

## 13. Validation Rules

| Field | Rule |
|---|---|
| `number` | matches sequence `format`; unique per `scope_key`; assigned only on issue |
| Amounts | `bigint` minor units; ≥ 0 on standard, ≤ 0 on credit notes; matches currency minor-unit rules (JPY etc.) |
| Taxes | rate ∈ [0, 1]; `basis * rate = amount ± 1 minor unit` (rounding); jurisdiction non-empty |
| Discounts | percent ∈ [0, 100]; fixed ≥ 0; not > line subtotal |
| Currency | ISO 4217; consistent across all lines of one invoice |
| Line items | qty > 0; subtotal = qty * unit_amount within rounding tolerance |
| Payment allocations | sum ≤ total; per-payment sum across invoices ≤ payment.captured |
| Status transitions | only edges in machine; guarded by row lock |
| Metadata | ≤ 20 keys; values ≤ 500 chars; no PII allowlist keys |

Zod at edge + Postgres CHECK/trigger for financial invariants.

---

## 14. Security

- **Invoice integrity**: `hash_self = sha256(hash_prev || canonical_json(row_at_issue))`; a scheduled verifier detects tampering.
- **Financial data**: RLS on all invoice tables; customer sees only their own; admins by permission.
- **RBAC**: `invoices.read.self`, `invoices.issue`, `invoices.void`, `invoices.credit_note.create`, `invoices.adjust`, `invoices.export`. Dual-control on void, credit notes > $5k, and manual invoice > $10k.
- **PDF security**: signed URLs (short TTL), Content-Disposition, no directory listing, optional PAdES digital signature (roadmap for EU e-invoice compliance).
- **Sensitive data**: customer snapshot stored inline (immutability); no card data ever; no PII in logs.
- **Audit**: append-only hash-chained `invoice_audit_logs`.
- **Compliance**: 7-year retention (US), 10-year (DE), configurable per jurisdiction; export APIs support SOX/GDPR DSAR.
- **OWASP**: input validation, idempotency, RLS, per-owner rate limits, secrets in Lovable Cloud vault.

---

## 15. Performance

- **Generation queue**: draft→generate runs sync; heavy paths (PDF, delivery, e-invoice submit) run async on outbox workers.
- **PDF queue**: dedicated Chromium worker pool; concurrency by CPU; render ≤ 3 s p95; retries on transient failures.
- **Cache**: templates + tax rates cached in Redis 5 min; sequences NOT cached (must be authoritative).
- **Indexing**: see §11.
- **Batch processing**: recurring generator runs in shards keyed by `subscription_id % N`; overdue marker scans partial index.
- **Query optimization**: history partitioned monthly; customer list queries use `(customer_id, issued_at DESC)` index.
- **Storage optimization**: PDFs stored in `invoice-pdfs` bucket with lifecycle rules (hot for 90d → infrequent for 1y → cold thereafter); dedup by `sha256`.

---

## 16. Monitoring

Metrics (Prometheus/OTel):
- `invoices.generated{type,currency}`
- `invoices.issued`, `invoices.paid`, `invoices.overdue.count`
- `invoices.void.count`, `invoices.credit_notes.count`
- `invoices.pdf.render_latency_ms`, `pdf.failure_rate`
- `invoices.delivery.success_rate{channel}` (email/webhook/peppol)
- `invoices.tax_engine.latency_ms{provider}`, `failure_rate`
- `invoices.dso_days` (days sales outstanding — business KPI)
- `invoices.api.latency_ms{route}`

Alerts:
- Generation failure rate > 1 % in 10 min
- PDF worker backlog > 500 or age > 15 min
- Overdue rate > 15 % of active invoices
- Tax engine failure > 1 % — halt generation, alert finance
- Reconciler drift > $100 or > 5 rows/day

---

## 17. Logging & Auditing

| Log | Content | Retention |
|---|---|---|
| Invoice logs | lifecycle transitions, actor | 400 d hot |
| Billing logs | line-item computation inputs | 7 y |
| Tax logs | tax engine req/resp hashes, jurisdictions | 7 y |
| Payment logs | allocations, references | 7 y |
| PDF logs | render events, template version, sha256 | 400 d |
| Security logs | permission denials, dual-control breaks | 400 d |
| Audit logs | hash-chained rows | append-only |
| Compliance logs | e-invoicing submissions, gov acknowledgments | 10 y, immutable |

Structured JSON with `trace_id`, `invoice_id`, `customer_id`, `scope_key`; PII redaction middleware mandatory.

---

## 18. Event-Driven Architecture

Emitted via transactional outbox → event bus:

| Event | Payload | Consumers |
|---|---|---|
| `invoice.generated` | invoice_id, totals | Analytics |
| `invoice.issued` | id, number, total | PDF worker, Delivery worker, Notifications, Analytics (billed MRR) |
| `invoice.sent` | id, channel, recipient | Notifications, CRM |
| `invoice.viewed` | id, viewed_at | Analytics (engagement) |
| `invoice.partially_paid` | id, amount_paid | Subscriptions (grace check), Analytics |
| `invoice.paid` | id, paid_at | Subscriptions (advance period), Credits (grant if topup), Notifications (receipt) |
| `invoice.overdue` | id, days_overdue | Dunning worker, Notifications, Subscriptions (soft-limit) |
| `invoice.voided` | id, reason | Analytics (adjustment), Notifications |
| `credit_note.issued` | id, parent_invoice_id, amount | Payments (refund coordination), Analytics, Notifications |
| `invoice.refunded` | id, refund_id | Analytics, Notifications |
| `invoice.einvoice.submitted/acked/rejected` | id, gov_ref | Compliance, Ops |

Delivery: at-least-once; consumers idempotent on `event_id`.

---

## 19. Integration Strategy

- **Plans**: pricing resolved by Billing before line items are drafted; Invoices stores materialized amounts.
- **Subscriptions**: on `subscription.renewal_due` → `InvoiceService.draft(subscription, period)` → generate → issue → attempt payment.
- **Payments**: on `payment.captured` for `context='invoice'` → allocate to invoice; drives `partially_paid`/`paid`.
- **Credits**: topup flow — Credits requests invoice with `source='credit_topup'`; on paid, credits ledger.
- **Billing**: orchestrator that composes the above; owns dunning strategy.
- **Users / Teams / Orgs**: customer snapshot pulled from Users/Orgs profile at issue time; frozen thereafter.
- **Developer APIs**: monthly overage lines assembled from usage meters.
- **Analytics**: MRR waterfall, DSO, aging report, dunning funnel, tax breakdown by jurisdiction.
- **Administration**: full admin surface with dual-control on voids/high-value adjustments.
- **AI Platform (future)**: metered usage lines through the same recurring path.

---

## 20. Testing Strategy

- **Unit**: money math, rounding rules, discount/tax/adjustment interactions, numbering allocator (concurrency), state machine.
- **Integration**: repo ↔ Postgres with RLS; sequence gapless under concurrent issue (10k parallel test).
- **Invoice calculation tests**: golden fixture matrix (currency × discount × tax × qty × rounding) diff-gated in CI.
- **Tax calculation tests**: adapter contract tests per provider + sandbox live nightly (EU VAT, US sales tax edge cases, reverse charge, exemptions).
- **PDF tests**: snapshot render per template/locale; visual regression via pixel-diff on canonical fixtures.
- **Security tests**: RBAC matrix, RLS negative, tamper-detection verifier hits altered rows, dual-control bypass attempts.
- **Performance**: k6 — issue p95 < 200 ms @ 200 rps; PDF worker throughput ≥ 20/s per node.
- **Regression**: nightly reconciler against Payments settlements in sandbox.

---

## 21. Scalability

- **Millions of invoices**: `invoices` partitioned monthly (roadmap once > 5M rows); history + audit partitioned from day one.
- **Enterprise customers**: dedicated templates, per-tenant numbering scope, wire-payment reconciliation via bank feed.
- **Global regions**: per-region selling entity + numbering + template; e-invoice adapters per country.
- **Multi-tenancy**: `tenant_id` on invoices; RLS scopes automatically; per-tenant sequences.
- **Multi-currency**: per-invoice currency; no cross-currency rollups on hot path (aggregated by Analytics in USD-normalized MV).
- **Horizontal scaling**: controllers + workers stateless; Postgres primary + read replicas for customer history.
- **Microservices migration**: `InvoicePort` + event contracts already isolate the domain; lifts into own service without consumer changes.

---

## 22. Common Anti-Patterns

| Anti-pattern | Consequence | Avoidance |
|---|---|---|
| Mutable invoices post-issue | Legal exposure, failed audits | Immutability + hash chain + credit/debit notes for corrections |
| Duplicate invoice numbers | Legal invalidity in most jurisdictions | Sequence table with `FOR UPDATE`, unique index, serializable transaction |
| Weak tax logic (custom rules per country) | Miscalculation, penalties | Delegate to certified engine via adapter port |
| No audit trail | Cannot defend disputes; SOX failures | Append-only hash-chained `invoice_audit_logs` + `invoice_history` |
| Hardcoded templates in code | Every branding change needs deploy | Versioned `invoice_templates` rows + renderer |
| Poor PDF generation (sync in-request) | Timeouts, resource blowups | Dedicated worker pool, retries, storage-backed cache |
| Improper financial records (floats, mixed currencies) | Rounding drift, wrong totals | Integer minor units, one currency per invoice, canonical rounding |
| Weak validation | Bad data enters immutable records | Zod + Postgres CHECK + triggers; validate BEFORE issue |

---

## 23. Enterprise Best Practices

- **Architecture**: immutability by design, aggregate root, transactional outbox, adapter ports for tax + e-invoice.
- **Financial integrity**: integer money, banker's rounding, gapless numbering, hash chain, nightly reconciliation.
- **Compliance**: 7–10 year retention, per-jurisdiction rules, e-invoicing where mandated, VIES validation for EU VAT.
- **Performance**: async PDFs and deliveries; cached templates and rates; sharded generators.
- **Scalability**: partitioning, per-tenant scopes, region-specific selling entities.
- **Maintainability**: templates as data, generated types from Zod, contract tests per tax adapter.
- **DX**: local seed with all invoice types, fake tax adapter, PDF snapshot review workflow, hosted-page dev preview.
- **OpEx**: runbooks for tax outage, PDF backlog, gov e-invoice rejection, dunning escalation, mass credit note.

---

## 24. Implementation Roadmap

### Phase 1 — Foundation (P0, M)
Objectives: schema, RLS, numbering sequences, state machine, draft→issue→paid path for one currency + one tax adapter.
Deliverables: `invoices`, `invoice_line_items`, `invoice_taxes`, `invoice_payments`, `invoice_history`, `invoice_numbering_sequences`; `InvoicePort`, Stripe Tax adapter.
Dependencies: Payments (00an), Subscriptions (00am).
Validation: 10k concurrent issues yield gapless numbers; sums invariant holds under all fixture cases.

### Phase 2 — PDF & Delivery (P0, M)
Deliverables: `invoice_templates`, `invoice_pdfs`, Chromium PDF worker, email + hosted-page delivery, `invoice_deliveries`.
Validation: PDF snapshot suite green; delivery success rate > 99 % in sandbox.

### Phase 3 — Credit Notes & Adjustments (P0, M)
Deliverables: `credit_notes`, `debit_notes`, `invoice_adjustments`, admin flows, dual-control.
Validation: sum invariants enforced; refund coordination with Payments end-to-end.

### Phase 4 — Recurring Generator & Dunning (P0, M)
Deliverables: `renewal_generator` cron, `overdue_marker`, `dunning_dispatcher`, notification templates.
Dependencies: Subscriptions, Notifications.
Validation: simulated period rollovers generate exactly one invoice per subscription per period.

### Phase 5 — Multi-currency & Multi-jurisdiction Tax (P1, L)
Deliverables: additional tax adapters (Paddle MOR, TaxJar/Avalara), reverse charge, exemptions, VIES validation.
Validation: matrix tests across EU/UK/US/AU/CA/IN pass; audit rows include jurisdiction path.

### Phase 6 — E-Invoicing (P1, L)
Deliverables: UBL/Peppol/Factur-X emitters; per-country submitter adapters (IT SDI, FR Chorus, ES FACe, MX CFDI, IN IRN); gov reference tracking.
Validation: sandbox submissions acked; rejections retried and logged.

### Phase 7 — Enterprise & Multi-Entity (P1, M)
Deliverables: per-tenant numbering scopes, per-entity templates, wire-payment reconciler, PO handling, net terms.

### Phase 8 — Reconciliation & Accounting Export (P1, M)
Deliverables: nightly reconciler vs Payments, GL export (CSV/IIF/JSON) for QBO/Xero/NetSuite, DSO/aging dashboards.

### Phase 9 — Scale & Compliance Hardening (P2, M)
Deliverables: partitioning, PAdES signatures, retention automation, PCI/SOX evidence packages, load tests.

Each phase closes with: migrations linted, RLS negative tests green, contract tests green, load test recorded, runbook updated.

---

## 25. Future Readiness

- **AI Usage Invoices**: metered lines from AI token meters; no new pathway.
- **Marketplace Billing**: split invoices — seller invoice + platform commission invoice — via multi-invoice generation per source event.
- **Revenue Sharing**: paired invoices reference `settlement_id`; feeds Payouts module.
- **Regional Tax Engines**: add new `TaxEngine` adapter; declarative jurisdiction registry.
- **E-Invoicing Compliance**: pluggable emitters + submitter adapters; new countries drop in.
- **White-Label Invoicing**: per-tenant templates + numbering scopes + selling entity; already first-class.
- **Multi-Entity Accounting**: `selling_entity_id` on invoice; export segmented per entity to separate GL.
- **Enterprise Procurement**: PO number, net terms, wire reconciliation, custom terms language — supported via metadata + template variables.
- **Multi-Currency Settlement**: invoice preserves `presentment_currency`; Payments records `settlement_currency`; Analytics normalizes.
- **Future SaaS Products**: any new billable event uses the same `InvoicePort` — module untouched.

The module is deliberately built so that **2030's invoice format is a new template + adapter, not a new schema**.
