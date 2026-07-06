# Coupon & Promotion Management Architecture

**Document ID:** 00AP
**Status:** Implementation-Ready Specification
**Owners:** Principal Architect, Billing Architect, Security Architect
**Consumers:** Plans, Subscriptions, Invoices, Payments, Credits, Analytics, Marketing, Admin
**Related Modules:** 00AK (Session), 00AL (Plans), 00AM (Subscriptions), 00AN (Payments), 00AO (Invoices)

---

## 1. Coupon Management Overview

### 1.1 Purpose
The Coupon & Promotion Management module is the **single source of truth for all price-modifying rules** applied across the platform. It transforms marketing intent (a campaign, a partner deal, a referral reward, an enterprise negotiation) into deterministic, auditable, and fraud-resistant discount instructions that downstream billing modules can apply without ambiguity.

It is **not** a pricing engine (that is Plans, 00AL), **not** a money-movement engine (that is Payments, 00AN), and **not** a ledger (that is Invoices, 00AO). It is a **rule-authoring, validation, and redemption tracking system** that produces `DiscountInstruction` value objects consumed by Subscriptions, Invoices, and Checkout.

### 1.2 Business Goals
- Enable marketing to launch campaigns without engineering intervention.
- Support the full range of B2C and B2B discount motions: seasonal sales, referral rewards, partner MDF, employee perks, enterprise negotiated pricing, and future AI credit grants.
- Measure promotional ROI with attributable revenue impact per campaign, code, cohort, and channel.
- Protect margin by enforcing eligibility, stacking rules, caps, and abuse controls at every application point.

### 1.3 Technical Goals
- **Deterministic evaluation:** the same coupon applied to the same cart at the same instant produces the same result on every node.
- **Provider agnostic:** discounts are computed internally; provider-side coupons (Stripe/Paddle) are only mirrored for reconciliation, never authoritative.
- **Sub-50ms validation** at checkout, sub-200ms application to a cart with stacking.
- **Immutable redemption records** and hash-chained audit for finance and legal.
- **Zero double-spend** under concurrent redemption, guaranteed by row-level locking and unique constraints.

### 1.4 Module Responsibilities
1. Author and version coupons, campaigns, and discount rules.
2. Generate and manage coupon codes (single, bulk, pattern, unique-per-user).
3. Validate eligibility against user, org, plan, region, currency, time, and usage counters.
4. Compute discount amounts (percentage, flat, tiered, prorated, credit, bundle, tax-aware).
5. Record redemptions as immutable events tied to invoices/subscriptions.
6. Detect and block abuse (velocity, duplicates, self-referral, code enumeration).
7. Emit domain events for analytics, notifications, and downstream automations.

### 1.5 Module Boundaries
| In-scope | Out-of-scope |
|---|---|
| Discount definition and rule evaluation | Charging money or issuing refunds |
| Redemption tracking and quotas | Invoice generation or numbering |
| Fraud heuristics on coupon usage | Chargeback dispute handling |
| Campaign scheduling and lifecycle | Email/SMS delivery (delegated to Notifications) |
| Referral **reward definition** | Referral **attribution graph** (delegated to Referral module) |

### 1.6 Integration Strategy
The module exposes:
- **Query port:** `PromotionQueryService.evaluate(cart, context) -> DiscountInstruction[]`
- **Command port:** `RedemptionService.reserve/commit/release(instruction, invoice_ref)`
- **Event stream:** `coupon.*`, `campaign.*`, `redemption.*` on the platform outbox.

Subscriptions and Invoices call the query port during pricing, then call `reserve` before charging and `commit` on payment success (two-phase to prevent double redemption on payment retries).

---

## 2. Coupon Domain Model

All entities are aggregate roots or value objects following DDD. Money is `bigint` minor units (cents). All ids are `uuid`.

### 2.1 Aggregate: `Coupon`
The authoring artifact. Contains name, description, type, rule references, versioning, lifecycle state, and metadata. A `Coupon` is a **template**; users never redeem a `Coupon` directly, they redeem a `CouponCode`.

### 2.2 Aggregate: `PromotionCampaign`
A time-bounded marketing container that groups one or more coupons, defines the campaign budget cap, attribution channel, target audience segment, and reporting dimensions. Campaigns own scheduling; individual coupons inherit but may override eligibility windows.

### 2.3 Entity: `DiscountRule`
A composable specification: `{ kind, value, currency?, cap?, applies_to, tiers?[] }`. A coupon references one or more rules. Rules are the unit that the calculation engine consumes.

### 2.4 Entity: `CouponCode`
The redeemable token. Belongs to exactly one `Coupon`. Three code strategies:
- **Shared** (one code, many users, quota-bounded)
- **Unique** (one code per user, generated in bulk)
- **Pattern** (deterministic derivation, e.g. referral code from user id)

Codes are stored hashed for high-value programs and plaintext-lower-cased for shared marketing codes, discriminated by `code_visibility`.

### 2.5 Value Object: `CouponType`
Enum discriminator that selects the evaluator strategy (see Section 3).

### 2.6 Value Object: `CouponStatus`
Lifecycle state (see Section 4). State transitions live on the aggregate; illegal transitions raise domain errors.

### 2.7 Entity: `CouponUsage`
An aggregated counter row per `(code_id, scope)` giving the current redeemed count, reserved count, and last-redemption timestamp. Updated inside the redemption transaction.

### 2.8 Entity: `CouponRedemption`
An **immutable, append-only** record: `{ id, code_id, coupon_version_id, user_id, org_id, invoice_id, subscription_id, discount_amount_cents, currency, applied_at, context_json, hash_chain }`. This is the legal record used by finance.

### 2.9 Entity: `CouponEligibility`
A set of predicates attached to a coupon: user segments, plan whitelists, region rules, first-purchase-only, minimum cart, currency filter. Evaluated by the Eligibility Service (Section 6).

### 2.10 Value Object: `CouponMetadata`
Non-pricing fields: display name, internal notes, marketing tags, external tracking ids (UTM, partner id, Salesforce opportunity), free-form `jsonb`.

### 2.11 Entity: `CouponVersion`
An **immutable snapshot** of the coupon's rules, eligibility, and metadata at the moment it was published. Every redemption pins to a `coupon_version_id` so later edits never mutate historical financial reality.

### 2.12 Entity: `CouponHistory`
Append-only change log of who edited what and when, per coupon and per campaign. Backed by the shared audit_logs infrastructure with a `coupon:` entity_type prefix.

---

## 3. Coupon Types

Each type is a strategy behind the `CouponType` discriminator. The evaluator dispatches on type and returns a `DiscountInstruction`.

| Type | Semantics | Applies To |
|---|---|---|
| **PERCENTAGE_DISCOUNT** | N% off, optional per-line cap, optional absolute cap | Invoice line items or invoice total |
| **FIXED_AMOUNT_DISCOUNT** | Currency-scoped flat amount, cannot exceed line total | Invoice line items or invoice total |
| **FREE_TRIAL** | Extends or grants a trial period (days), routes to Subscriptions | New or upgrading subscriptions |
| **FREE_CREDITS** | Grants N credits to `ai_credits`, routes to Credits module | User or org credit wallets |
| **SUBSCRIPTION_DISCOUNT** | Recurring discount for N billing cycles or `forever` | Subscription items |
| **LIFETIME_DISCOUNT** | Permanent price adjustment locked into subscription version | Subscription base + seats |
| **REFERRAL_REWARD** | Two-sided: referrer credit + referee discount, requires attribution proof | Referrer wallet + referee first invoice |
| **PARTNER_COUPON** | Attribution to a partner id, MDF budget deducted | Any qualified purchase |
| **EMPLOYEE_COUPON** | Restricted to `@company` domain or role; tax-treatment flag | All plans |
| **ENTERPRISE_COUPON** | Bound to a specific `contract_id` in Subscriptions | One org, negotiated |
| **MARKETPLACE_COUPON** | Applies to marketplace listing sku, not core SaaS | Future marketplace |
| **AI_CREDITS_COUPON** | Grants inference credits with per-model overrides | Future AI Platform |

Adding a new type requires: (a) a new evaluator class, (b) a migration adding the enum value, (c) a validator, (d) a rule test suite. No existing types change.

---

## 4. Coupon Lifecycle

```text
     draft -> pending_approval -> approved -> published -> active
                     |                            |          |
                     v                            v          v
                  rejected                    suspended   expired
                                                  |          |
                                                  +----> archived -> deleted (soft)
```

### 4.1 States
- **draft:** editable, not visible to any downstream system.
- **pending_approval:** submitted for review; edits blocked except by approvers.
- **approved:** signed off, not yet visible; awaiting `starts_at`.
- **published:** visible in admin listings and marketing surfaces.
- **active:** currently within the redemption window; evaluator accepts it.
- **applied:** transient per-cart state (in the redemption reservation table, not the coupon itself).
- **redeemed:** transient per-user state, tracked in `coupon_redemptions`.
- **expired:** past `ends_at` or `max_redemptions` reached; evaluator rejects.
- **suspended:** manually halted (fraud, PR incident); reversible to `active`.
- **archived:** hidden from admin lists but retained for audit.
- **deleted:** soft-deleted; historical redemptions preserved.

### 4.2 Transition Rules
- Only `admin` and `promo_manager` can approve.
- Publishing requires: non-empty rules, valid schedule, non-conflicting stacking policy, at least one eligibility predicate.
- `active -> suspended` is always allowed and clears all pending reservations.
- `expired` is set by a scheduled job and by the redemption service when counters hit their cap.

### 4.3 Enforcement
Transitions are guarded in the aggregate constructor plus a database trigger `enforce_coupon_status_transition()` that rejects illegal moves and writes an audit row.

---

## 5. Promotion Engine

The engine is a rule-evaluation pipeline. Input: `Cart` + `EvaluationContext`. Output: ordered `DiscountInstruction[]` with a final `applied_total_cents`.

### 5.1 Modes
- **Single Coupon:** user provides one code; engine validates and applies.
- **Multiple Coupons:** engine accepts an array; applied respecting stacking rules.
- **Stackable:** coupons marked `stackable=true` with a `stack_group` combine; percentage stacks are always **multiplicative**, never additive, to protect margin.
- **Exclusive:** `stackable=false` blocks all others in the same evaluation.
- **Automatic Promotions:** no code required; engine scans active `PromotionCampaign` set matching the context (segment, geography, first-time flag).
- **Scheduled Campaigns:** activated by `starts_at`/`ends_at` and a scheduler job.
- **Seasonal Promotions:** campaign metadata `season` tag + recurring cron for annual events.
- **Referral Promotions:** requires `referral_token` in context; verified against Referral module before applying.
- **Custom Promotions:** rule authored via a small DSL (`when { plan.tier=='pro' and cart.currency=='USD' } then percent(20) cap(cents=5000)`).
- **AI Promotions (future):** ML-scored user segments returned from a `PromotionRecommender` port; the engine treats scored offers as candidate auto-promos.

### 5.2 Evaluation Order
1. Load all candidate coupons (explicit codes + active auto-promos).
2. Filter by lifecycle (`status='active'`, within window).
3. Evaluate eligibility predicates.
4. Resolve stacking: partition into exclusive vs. stackable, drop conflicts by priority.
5. Compute discount per line via the calculation engine.
6. Apply platform-wide caps (per-invoice discount ceiling, campaign budget remaining).
7. Return ordered instructions.

### 5.3 Determinism
The engine is a pure function of `(coupon_version[], cart, context, wall_clock)`. All I/O (counter reads, budget checks) happens in the reservation step, not the evaluation step, so evaluation can be cached and replayed.

---

## 6. Eligibility Rules

Predicates are composed with AND semantics by default; OR groups are expressed as separate rule sets on the same coupon.

| Predicate | Data source |
|---|---|
| **User Eligibility** | `user_id` in whitelist / segment membership from Analytics |
| **Plan Eligibility** | `plan_id` or `plan_tier` matches |
| **Subscription Eligibility** | Existing sub state (`trialing`, `active`), tenure > N days |
| **Organization Eligibility** | `org_id` whitelist, org size band |
| **Team Eligibility** | Team role, team size |
| **Region Restrictions** | Billing country in ISO-3166 allow/deny list |
| **Currency Restrictions** | Cart currency in supported set (fixed-amount coupons) |
| **Usage Limits** | `max_redemptions_total`, `max_per_user`, `max_per_org`, `max_per_day` |
| **First-Time Customer** | `count(invoices where user=X) == 0` |
| **Enterprise Contract** | `contract_id` present and status `active` |

Predicates are stored as structured `jsonb` and evaluated by typed evaluators, never `eval()`. Unknown predicate keys cause the coupon to fail closed.

---

## 7. Discount Calculation Engine

All math in minor units, banker's rounding, currency-aware.

### 7.1 Strategies
- **Percentage:** `round_half_even(line_cents * pct / 10000)` with `pct` stored as basis points.
- **Flat:** `min(fixed_cents, line_cents)`; multi-currency flats stored as `{ currency -> amount_cents }`.
- **Tiered:** `[{ min_qty, discount_pct_bp }...]`; applied per line based on quantity.
- **Prorated:** for mid-cycle subscription changes; leverages Subscriptions' proration service to compute the discountable base.
- **Usage-Based:** applies to metered line items using the reported usage window.
- **Credit Discounts:** converts to a `CreditGrant` command rather than reducing invoice total (routes to Credits module).
- **Bundle:** requires all `bundle_sku` items in cart; applies to the bundle subtotal.
- **Tax-Aware:** two modes: `pre_tax` (default, reduces taxable base) and `post_tax` (reduces total, tax already computed); flagged per jurisdiction to match local law.
- **Maximum Discount Limits:** per-coupon `max_discount_cents`, per-invoice `max_invoice_discount_pct_bp`, per-campaign `campaign_budget_cents` (hard-stop when depleted).

### 7.2 Ordering With Tax and Credits
Canonical order: **quantity -> line discount -> line-cap -> subtotal -> invoice-level discount -> invoice-cap -> tax -> credits applied -> total**. Documented and enforced by a single `PricingPipeline` used by both Invoice generation and preview.

---

## 8. Fraud Prevention

Defense in depth. Every layer fails closed.

### 8.1 Structural
- **Single Use:** unique `(code_id, user_id)` constraint on `coupon_redemptions` when `max_per_user=1`.
- **Per-User / Per-Org / Per-Team limits:** enforced via row-locked counter increments in the reservation transaction.
- **Expiration:** timezone-normalized comparison in UTC; scheduler job flips state independently as a safety net.
- **Duplicate Redemption:** two-phase reserve/commit with a `reservation_id` unique index prevents accidental double charges on payment retries.

### 8.2 Behavioral
- **Velocity checks:** `redemptions_per_ip_per_hour`, `redemptions_per_device_per_day` via `check_rate_limit`.
- **Enumeration protection:** validate endpoint returns generic errors and enforces per-ip rate limits; invalid attempts logged.
- **Self-referral detection:** referrer and referee cannot share `user_id`, primary email domain, device fingerprint, or payment method fingerprint.
- **Suspicious activity:** ML risk score from Analytics; scores above threshold force `reservation -> manual_review`.
- **Chargeback blowback:** if a redemption is on an invoice that later charges back, redemption is auto-`revoked` and user is flagged.

### 8.3 Governance
- High-value coupons (`>$500` or `>50% off`) require dual-control approval before publish.
- Fraud events emit `coupon.fraud_detected` for the SecurityOps queue.

---

## 9. Relationships

| Module | Direction | Contract |
|---|---|---|
| **Users** | in | user_id, segment, first-purchase flag |
| **Organizations** | in | org_id, tier, contract references |
| **Teams** | in | team_id for team-scoped codes |
| **Plans (00AL)** | in | plan_id, tier, currency support |
| **Subscriptions (00AM)** | bidirectional | consumes `DiscountInstruction`, reports applied amount back for entitlement snapshot |
| **Payments (00AN)** | out | never called directly; Payments is unaware of coupons |
| **Invoices (00AO)** | bidirectional | Invoice pipeline calls evaluator; commits redemption on `issued` |
| **Credits** | out | `FREE_CREDITS` and referrer rewards call `increment_ai_credits` |
| **Billing** | out | emits events consumed for MRR/ARR adjustment |
| **Analytics** | out | streams every event for cohort and campaign dashboards |
| **Developer APIs** | out | scoped read/validate endpoints for partner integrations |
| **AI Platform (future)** | bidirectional | consumes `AI_CREDITS_COUPON`, emits automatic personalized offers |

---

## 10. REST API Architecture

Base: `/api/v1/promotions`. All endpoints require Supabase JWT; admin endpoints require `promo_manager` or `admin` role via `has_role()`. All mutations are idempotent via `Idempotency-Key` header.

| Method | Path | Purpose | Auth |
|---|---|---|---|
| POST | `/coupons` | Create coupon (draft) | admin |
| PATCH | `/coupons/:id` | Update draft coupon | admin |
| POST | `/coupons/:id/publish` | Move to published/active | admin dual-control for high-value |
| POST | `/coupons/:id/suspend` | Suspend active coupon | admin |
| GET | `/coupons/:id` | Coupon detail with current version | admin/analyst |
| GET | `/coupons` | List with filters | admin/analyst |
| GET | `/coupons/:id/usage` | Aggregated usage counters | admin/analyst |
| POST | `/codes/generate` | Bulk-generate unique codes | admin |
| POST | `/validate` | Validate code for current user + cart (no side effect) | user |
| POST | `/apply` | Reserve discount for cart (2PC phase 1) | user |
| POST | `/redeem` | Commit reservation on invoice issue (internal service call) | service role |
| DELETE | `/reservations/:id` | Release reservation | user/service |
| POST | `/campaigns` | Create campaign | admin |
| GET | `/campaigns/:id/analytics` | Campaign performance | admin/analyst |
| POST | `/eligibility/check` | Preview eligibility for a target user | admin |

### 10.1 Contract Guarantees
- Validate is safe and cacheable per `(user_id, cart_hash, code)` for 30s.
- Apply returns a `reservation_id` and TTL (default 15 minutes) matching the checkout window.
- Redeem is guaranteed idempotent per `reservation_id`.

---

## 11. Database Design

All tables in `public`. RLS enabled. GRANTs included with each table per project standard. All money in `bigint` cents. All timestamps `timestamptz`.

### 11.1 Tables
- **coupons** — id, code_slug, name, type, status, campaign_id (nullable), stack_group, priority, current_version_id, created_by, timestamps.
- **coupon_versions** — id, coupon_id, version_no, rules_json, eligibility_json, metadata_json, published_at, published_by, hash.
- **campaigns** — id, name, channel, budget_cents, budget_spent_cents, starts_at, ends_at, status, owner_id.
- **coupon_codes** — id, coupon_id, code_hash, code_plaintext (nullable), visibility, assigned_user_id (nullable), created_at, revoked_at.
- **eligibility_rules** — id, coupon_version_id, predicate_key, predicate_value_json (allows querying by segment).
- **discount_rules** — id, coupon_version_id, kind, value_bp_or_cents, currency, cap_cents, applies_to_json, tiers_json.
- **coupon_reservations** — id, code_id, user_id, cart_hash, expected_discount_cents, expires_at, status.
- **coupon_redemptions** — id, code_id, coupon_version_id, user_id, org_id, invoice_id, subscription_id, discount_amount_cents, currency, applied_at, context_json, prev_hash, hash.
- **coupon_usage_counters** — code_id (PK), redeemed_count, reserved_count, last_redeemed_at.
- **coupon_user_usage** — (code_id, user_id) PK, count, last_at.
- **coupon_org_usage** — (code_id, org_id) PK, count, last_at.
- **coupon_metadata** — coupon_id, key, value (indexed jsonb).
- **coupon_history** — feeds shared audit_logs with entity_type `coupon:*`.
- **fraud_events** — id, code_id (nullable), user_id, kind, score, evidence_json, resolved_at.

### 11.2 Indexes
- `coupon_codes (lower(code_plaintext))` unique partial where `visibility='shared'`.
- `coupon_codes (code_hash)` unique partial where `visibility='unique'`.
- `coupon_redemptions (user_id, code_id)` for per-user counters.
- `coupon_redemptions (invoice_id)` for reconciliation.
- `coupons (status, campaign_id)` for auto-promo scanning.
- BRIN on `coupon_redemptions.applied_at` for analytics range scans.

### 11.3 Concurrency
Redemption commit path: `BEGIN; SELECT ... FOR UPDATE on coupon_usage_counters WHERE code_id=$1; verify caps; INSERT coupon_redemptions; UPDATE counters; COMMIT;`. All checks inside a single transaction; unique constraints act as the last-line defense.

### 11.4 RLS Summary
- `coupons`, `campaigns`: read for `promo_manager` / `admin`; no user access.
- `coupon_redemptions`: user can read their own rows; admins read all.
- `coupon_codes` (unique per user): user can read their own assigned code.
- All mutations restricted to `service_role` (via edge functions) plus admin roles for authoring.

---

## 12. Folder Structure

```text
src/modules/coupons/
  controllers/            HTTP handlers (thin, translate DTO <-> use case)
  services/               Application services orchestrating use cases
    PromotionQueryService.ts
    ReservationService.ts
    RedemptionService.ts
    CampaignService.ts
    FraudDetectionService.ts
  repositories/           Data access; one repo per aggregate
  entities/               Domain aggregates and value objects
  dto/                    Request/response schemas (zod)
  validators/             Input + business validators
  middleware/             AuthN, RBAC, rate-limit, idempotency
  rules/                  Rule engine
    evaluators/           One evaluator per CouponType
    predicates/           Eligibility predicate implementations
    pipeline/             PricingPipeline, stacking resolver
  campaigns/              Campaign lifecycle, scheduler adapters
  events/                 Outbox event definitions and publishers
  jobs/                   Cron workers (expire, budget-cap, rollup)
  routes/                 Route registration and OpenAPI
  config/                 Feature flags, limits, defaults
  tests/                  unit/, integration/, rule/, fraud/, perf/
src/modules/shared/       Cross-module value objects (Money, Currency)
```

Each folder maps directly to a Clean Architecture layer; controllers and repositories are the only layers permitted to import framework primitives.

---

## 13. Validation Rules

- **Coupon Codes:** length 4-40, `[A-Z0-9-]`, uppercased on input, reserved word blocklist, uniqueness per visibility scope, no confusable chars in generated codes.
- **Discount Values:** percentage 1-10000 basis points; fixed amount >0 and <plan max; currency required for fixed amounts and must match plan currency set.
- **Campaign Dates:** `starts_at < ends_at`, `ends_at > now()` at publish, max campaign length 5 years.
- **Eligibility Rules:** must reference known predicate keys; unknown => reject at publish, not at runtime.
- **Usage Limits:** integers >=0; `max_per_user <= max_redemptions_total` when both set.
- **Stacking Rules:** at most one exclusive coupon per cart; stackable coupons must declare non-conflicting `stack_group`.
- **Expiration:** disallow publishing already-expired coupons; auto-mark expired via nightly job.
- **Metadata:** `jsonb` size <=16KB per coupon; reserved keys namespaced under `_platform.*`.

All validators are zod schemas duplicated as Postgres CHECK constraints where mathematically safe (immutable expressions only, per project rule); time-dependent rules are enforced via triggers.

---

## 14. Security

- **Abuse Prevention:** rate limits on `/validate` and `/apply` per user + per IP; captcha challenge on repeated failures.
- **Fraud Detection:** see Section 8; risk scores stored, not code paths.
- **RBAC Integration:** `promo_viewer`, `promo_manager`, `promo_approver` roles wired to `has_permission`; admin overrides logged.
- **Discount Integrity:** every redemption row is hash-chained (`hash = sha256(prev_hash || canonical_json(row))`), enabling tamper detection.
- **Audit Logging:** every mutation via `log_audit` with before/after diff.
- **Administrative Operations:** dual-control on high-value publish, suspend, budget change.
- **OWASP:** input validation, output encoding, parameterized queries (Supabase client), authz on every route, secrets in env, no PII in coupon metadata.

---

## 15. Performance

- **Validation Cache:** Redis `promo:validate:{user}:{cart_hash}:{code}` TTL 30s; invalidated on any coupon publish/suspend event.
- **Eligibility Cache:** user-segment membership cached 5 minutes per user.
- **Promotion Engine:** compiled predicate trees per `coupon_version_id`, cached in-process LRU (max 10k versions).
- **DB Indexing:** see Section 11.2; verify with `EXPLAIN ANALYZE` in perf test suite.
- **Bulk Processing:** bulk code generation uses `COPY` into a staging table then swap.
- **Query Optimization:** analytics queries hit `coupon_redemptions_daily` rollup, not the base table.
- **Background Jobs:** expiration, budget rollups, and fraud rescoring run every 5 minutes; long-tail work uses queue workers.

Performance targets: p95 validate <50ms, p95 apply <200ms, p99 redeem-commit <150ms.

---

## 16. Monitoring

Metrics (Prometheus-style) exposed per coupon and per campaign:
- `coupon_validations_total{result}`
- `coupon_applications_total{result}`
- `coupon_redemptions_total{coupon_id, campaign_id}`
- `coupon_discount_cents_total{currency}`
- `coupon_fraud_events_total{kind, severity}`
- `coupon_expired_total`
- `coupon_api_latency_seconds{endpoint,quantile}`
- `campaign_budget_utilization{campaign_id}` (gauge)

Dashboards: Campaign ROI, Fraud Heatmap, Redemption Funnel, Discount Leakage. Alerts on: budget >90%, fraud rate >2 sigma baseline, validate error rate >2%.

---

## 17. Logging & Auditing

Structured JSON logs, correlation id per request, user id redacted per policy.

- **Coupon Logs:** create/update/publish with actor and diff.
- **Promotion Logs:** engine decisions with reason codes (`ELIGIBLE`, `EXPIRED`, `LIMIT_REACHED`, `STACK_CONFLICT`).
- **Discount Logs:** per-line computed amounts for auditability.
- **Fraud Logs:** every triggered rule with evidence pointer.
- **Security Logs:** authn/authz failures on admin endpoints.
- **Audit Logs:** append-only, hash-chained, 90-day hot / 7-year archived (aligns with 00AO invoice retention).
- **Compliance Logs:** GDPR erasure records anonymize `user_id` in redemptions to `NULL` while keeping financial totals.

---

## 18. Event-Driven Architecture

Published on the platform outbox; consumers subscribe via idempotent handlers.

| Event | Payload highlights | Primary consumers |
|---|---|---|
| `coupon.created` | coupon_id, actor | Analytics, Audit |
| `coupon.updated` | coupon_id, diff | Analytics, Cache invalidation |
| `coupon.published` | coupon_id, version_id | Cache warmers, Marketing |
| `coupon.suspended` | coupon_id, reason | Cache invalidation, Notifications |
| `coupon.applied` | reservation_id, cart, user | Analytics (funnel) |
| `coupon.redeemed` | redemption_id, invoice_id, amount | Billing (MRR adj), Analytics, Notifications |
| `campaign.started` | campaign_id | Marketing surfaces |
| `campaign.ended` | campaign_id, final metrics | Analytics rollup |
| `coupon.expired` | coupon_id | Marketing cleanup |
| `coupon.fraud_detected` | user_id, code_id, score, evidence | SecurityOps, Risk |

All events versioned (`v1` suffix in topic) and schema-registered; breaking changes require a new topic version.

---

## 19. Integration Strategy

- **Plans:** consulted for currency and tier at eligibility evaluation.
- **Subscriptions:** calls `PromotionQueryService` during plan change; stores applied `DiscountInstruction` inside the entitlement snapshot for immutability.
- **Payments:** unaware of coupons; sees only reduced invoice totals.
- **Invoices:** invokes evaluator during draft, calls `RedemptionService.commit` at issue.
- **Credits:** receives `FREE_CREDITS` and referral grants via `increment_ai_credits`.
- **Billing:** subscribes to `coupon.redeemed` to adjust MRR/ARR reporting.
- **Users / Orgs / Teams:** identity and segmentation source.
- **Analytics:** primary consumer of all events; owns campaign dashboards.
- **Developer APIs:** exposes read-only validate/apply for partner integrations, scoped by API key.
- **Administration:** authoring, approval, suspension UIs.
- **Future AI Platform:** consumes `AI_CREDITS_COUPON`; produces personalized offer recommendations back through a Recommender port.

---

## 20. Testing Strategy

- **Unit:** each evaluator, predicate, and calculation strategy; property-based tests for rounding and stacking.
- **Integration:** end-to-end validate/apply/redeem against a real Postgres, including RLS and triggers.
- **Promotion Rule Tests:** table-driven scenarios: percent+flat+cap, exclusive vs stackable, tax-aware, referral two-sided.
- **Discount Calculation Tests:** golden files for canonical carts across currencies; snapshot regression.
- **Fraud Detection Tests:** synthetic velocity, self-referral, enumeration.
- **Performance Tests:** k6 load hitting `/validate` and `/apply` at 10x expected peak.
- **Security Tests:** RBAC bypass, IDOR on `/coupons/:id`, replay of reservations.
- **Regression Tests:** every reported bug becomes a permanent test; CI fails on any drop in mutation-test score below 80%.

---

## 21. Scalability

- **Millions of coupons:** partition `coupon_redemptions` by month; archive to cold storage after 24 months.
- **Millions of redemptions:** counter tables kept narrow; bulk analytics via daily rollups.
- **Enterprise customers:** contract-scoped coupons short-circuit auto-promo scans.
- **Global regions:** read replicas per region; write to primary; eventual consistency <200ms.
- **Multi-tenancy:** RLS scopes by `org_id` where applicable; system-wide coupons visible cross-tenant via explicit flag.
- **Horizontal scaling:** stateless services behind a load balancer; Redis for coordination.
- **Microservices migration:** module boundary already matches a future `promotions-service`; only the query and command ports become network calls.

---

## 22. Common Anti-Patterns

| Anti-pattern | Consequence | Mitigation |
|---|---|---|
| **Hardcoded discounts** in checkout | Every promo requires a deploy | All discounts flow through the engine; no `if code=='SUMMER'` in app code |
| **Weak validation** | Negative amounts, XSS in metadata | zod + CHECK constraints + output encoding |
| **Unlimited redemptions** | Margin blowout | All coupons require explicit caps; validator rejects null max_redemptions on shared codes |
| **Poor fraud detection** | Coupon farming | Velocity limits, device fingerprint, self-referral checks |
| **No campaign versioning** | Historical invoices change if coupon is edited | `coupon_versions` immutable snapshots pinned to redemptions |
| **Weak audit trail** | Finance cannot explain reduced revenue | Hash-chained `coupon_redemptions` + audit_logs |
| **Improper rule evaluation** | Non-deterministic results across nodes | Pure evaluator, side-effect-free, tested with property tests |
| **Poor separation of concerns** | Payments imports coupon logic | Ports and adapters; Payments has zero coupon awareness |

---

## 23. Enterprise Best Practices

- **Promotion Engine Design:** small, composable predicates and strategies; new features add classes, never modify existing ones (OCP).
- **Security:** default-deny RBAC, hash-chained records, dual-control for high-risk operations.
- **Performance:** cache aggressively but invalidate on the exact event boundaries.
- **Scalability:** design for the p99 case (Black Friday), not the median.
- **Maintainability:** every coupon type documented with a golden-file test; deprecation policy of 2 minor versions before removal.
- **Developer Experience:** typed SDK generated from OpenAPI; local dev seeds a realistic catalog of campaigns.
- **Operational Excellence:** runbooks for suspend/rollback/refund-on-fraud; feature flags for every new evaluator.
- **Revenue Optimization:** built-in A/B framework at the campaign level; per-cohort ROI reports feed pricing decisions.

---

## 24. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-3)
- **Objectives:** authoring, storage, RBAC, basic validate.
- **Deliverables:** `coupons`, `coupon_versions`, `coupon_codes`, `coupon_redemptions`, `coupon_usage_counters` tables; admin CRUD; `PERCENTAGE_DISCOUNT` and `FIXED_AMOUNT_DISCOUNT` evaluators.
- **Dependencies:** Users, RBAC.
- **Priority:** P0. **Complexity:** M.
- **Checklist:** RLS verified, migrations reversible, admin can publish a shared code.

### Phase 2 - Redemption Engine (Weeks 4-5)
- **Deliverables:** two-phase reserve/commit, unique constraints, counters, `/validate` `/apply` `/redeem` endpoints, redemption hash chain.
- **Dependencies:** Phase 1, Invoices module (for `invoice_id` FK).
- **Priority:** P0. **Complexity:** M.
- **Checklist:** concurrency test with 500 parallel redeems passes; no double-spend.

### Phase 3 - Campaigns & Scheduling (Weeks 6-7)
- **Deliverables:** `campaigns` table, scheduler job, budget caps, automatic promotions.
- **Dependencies:** Phases 1-2.
- **Priority:** P1. **Complexity:** M.

### Phase 4 - Eligibility & Stacking (Weeks 8-9)
- **Deliverables:** full predicate library, stacking resolver, canonical PricingPipeline shared with Invoices.
- **Priority:** P1. **Complexity:** L.
- **Checklist:** golden-file suite green across currencies and stacking cases.

### Phase 5 - Fraud & Security Hardening (Weeks 10-11)
- **Deliverables:** velocity limits, self-referral detection, risk scoring hook, dual-control approval, captcha on validate.
- **Priority:** P1. **Complexity:** M.

### Phase 6 - Subscription & Credit Coupons (Weeks 12-13)
- **Deliverables:** `SUBSCRIPTION_DISCOUNT`, `LIFETIME_DISCOUNT`, `FREE_TRIAL`, `FREE_CREDITS` evaluators; Subscriptions integration; Credits wiring.
- **Dependencies:** 00AM Subscriptions, Credits module.
- **Priority:** P1. **Complexity:** L.

### Phase 7 - Enterprise & Partner (Weeks 14-15)
- **Deliverables:** `ENTERPRISE_COUPON`, `PARTNER_COUPON`, `EMPLOYEE_COUPON`; contract binding; MDF budget accounting.
- **Priority:** P2. **Complexity:** M.

### Phase 8 - Analytics & Optimization (Weeks 16-17)
- **Deliverables:** rollups (`coupon_redemptions_daily`, `campaign_metrics_daily`), dashboards, A/B framework.
- **Priority:** P2. **Complexity:** M.

### Phase 9 - Future-Ready Extensions (Weeks 18+)
- **Deliverables:** Referral integration (`REFERRAL_REWARD`), Marketplace (`MARKETPLACE_COUPON`), AI recommender port, multi-region cache topology, microservice extraction plan.
- **Priority:** P3. **Complexity:** L.

---

## 25. Future Readiness

The architecture anticipates:

- **Referral Programs:** `REFERRAL_REWARD` type + Referral module attribution graph; two-sided rewards flow through the same redemption path.
- **Affiliate Rewards:** `PARTNER_COUPON` type with commission ledger integration.
- **Loyalty Programs:** points-to-coupon converter emitting time-limited unique codes.
- **Marketplace Promotions:** `MARKETPLACE_COUPON` scoped to seller/sku with commission-aware discount math.
- **Dynamic Pricing:** engine consumes pricing signals from a `PricingSignals` port; discounts adapt to demand and inventory.
- **AI Usage Discounts:** `AI_CREDITS_COUPON` grants inference credits with per-model overrides.
- **Regional Campaigns:** region predicate + regional caches; campaigns can be launched per-country independently.
- **Personalized Offers:** `PromotionRecommender` port returns per-user candidate offers scored by ML.
- **Enterprise Agreements:** `ENTERPRISE_COUPON` bound to contract lifecycle in Subscriptions.
- **Future SaaS Products:** new products register their line-item kinds; the engine treats them uniformly via the `applies_to` rule field.

Every future capability is an additive change: a new type enum, a new predicate, a new port implementation. The core pipeline, redemption record, and event contract remain stable, protecting the module's investment through 2030.

---

**End of Document 00AP.**
