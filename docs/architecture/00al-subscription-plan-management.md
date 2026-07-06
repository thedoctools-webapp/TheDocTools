# Subscription Plan Management Architecture

Owner: Principal Architecture | FinOps | Billing Systems
Audience: Senior engineers, product, finance, security, SRE
Horizon: 2026 → 2030
Stack of record: React 18 + TypeScript + Tailwind (Lovable) | Supabase (Postgres 15, PostgREST, Edge Functions) | Redis (roadmap) | Event Bus (roadmap)

> This document specifies the **Plan Catalog** module. It is intentionally decoupled from Payment Processing (Paddle/Stripe), Subscriptions (customer-plan bindings), Credits (ledger), and Feature Flags (runtime toggles). Plans define **what is sold**; Subscriptions define **what a customer bought**; Billing defines **what a customer pays**.

---

## 1. Plan Management Overview

### Purpose
Define, version, and publish the **catalog of commercial offerings** (Free → Enterprise) that the platform sells, together with their pricing, entitlements, quotas, and lifecycle policies.

### Business Goals
- Ship new plans and pricing experiments without code deploys.
- Support self-service (Free/Pro/Business) **and** negotiated Enterprise contracts from one catalog.
- Provide finance a defensible, auditable source of truth for revenue reporting.
- Enable regional pricing, currency support, and A/B pricing tests.

### Technical Goals
- **Versioned, immutable** plan revisions (never mutate a live plan).
- **Configuration over code**: adding a plan is a data operation, not a migration.
- Sub-10 ms plan lookup (cached).
- Clean separation from payment provider IDs (Paddle/Stripe are references, not primary keys).
- Event-driven propagation to Subscriptions, Feature Flags, Credits, Search.

### Module Responsibilities
- Own `plans`, `plan_versions`, `plan_pricing`, `plan_features`, `plan_limits`, `plan_add_ons`, `plan_policies`, `plan_metadata`, and their audit trails.
- Publish the **public price list** consumed by `/pricing`, checkout, and API docs.
- Resolve a subscription's current entitlement snapshot (`resolve_entitlements(subscription_id)`).

### Module Boundaries — what the module does NOT own
| Concern | Owner |
|---|---|
| Charging cards, invoicing, dunning | Billing (module 07) |
| Customer-plan binding, trial state, renewal | Subscriptions |
| Runtime toggles per user/tenant | Feature Flags (module 12) |
| Debit/credit of consumable units | Credits (00ai) |
| Team seat assignment | Teams (00ah) |

### Integration Strategy
Plans publishes **read-only projections** (`v_public_plans`, entitlement snapshots) and emits **domain events** on lifecycle transitions. Consumers never write to plan tables.

---

## 2. Plan Domain Model

```text
Plan (1) ─── (N) PlanVersion ─── (N) PlanPricing
                    │
                    ├── (N) PlanFeature (entitlement rows)
                    ├── (N) PlanLimit   (quota rows)
                    ├── (N) PlanAddOn   (optional attachments)
                    ├── (1) PlanPolicy  (upgrade/downgrade/trial rules)
                    └── (1) PlanMetadata (marketing copy, badges, i18n)
```

| Entity | Responsibility |
|---|---|
| **Plan** | Stable identity + slug + category. Lives forever. Points at one `active_version_id`. |
| **PlanVersion** | Immutable snapshot: features, limits, pricing, policies. All commerce references a version, not the plan. |
| **PlanTier** | Ordinal rank within a category (Free=0, Pro=10, Business=20, Enterprise=30). Drives upgrade/downgrade math. |
| **PlanCategory** | Grouping for UI + eligibility (`self_serve`, `enterprise`, `education`, `developer`, `marketplace`). |
| **PlanPricing** | Price rows per (version, currency, interval, region). Multi-currency, multi-interval, PPP-ready. |
| **PlanLimits** | Numeric quotas (seats, storage_mb, api_calls_per_month, ai_tokens_per_month). Typed by unit. |
| **PlanFeatures** | Boolean/enum entitlements (sso, audit_log, priority_support, white_label). |
| **PlanMetadata** | Localized name/description, badges (`popular`, `new`), CTA copy, ordering. |
| **PlanStatus** | `draft`, `in_review`, `published`, `deprecated`, `archived`, `retired`. |
| **PlanVisibility** | `public`, `unlisted`, `internal`, `contract_only`. Public appears on `/pricing`. |
| **PlanAddOn** | Optional purchasable extension bound to a version (extra seats, extra AI credits, premium support). |
| **PlanPolicy** | Rules: trial days, cancellation window, refund policy, upgrade/downgrade behavior, grace period. |
| **PlanLifecycle** | State machine + timestamps (`draft_at`, `published_at`, `deprecated_at`, `retired_at`). |

**Invariant**: once a `PlanVersion` is `published`, its entitlement rows are immutable. Corrections require a new version.

---

## 3. Plan Types

Categories are data-driven (rows in `plan_categories`), not enum-hardcoded. Reference taxonomy:

| Type | Category | Typical Tier | Notes |
|---|---|---|---|
| Free | self_serve | 0 | Perpetual, credit-card-free, capped quotas. |
| Starter | self_serve | 10 | Entry paid tier. |
| Professional | self_serve | 20 | Power users; unlocks premium features. |
| Business | self_serve | 30 | Team seats + SSO baseline. |
| Enterprise | enterprise | 40 | Contract-only, custom pricing. |
| Agency | self_serve | 25 | White-label seats, client workspaces. |
| Education | education | 15 | Discounted; requires domain verification. |
| Developer | developer | 15 | API-focused, higher rate limits. |
| Lifetime | self_serve | 20 | One-time payment; special entitlement policy. |
| Usage-Based | metered | 10-30 | Zero base + per-unit price rows. |
| Custom Enterprise | enterprise | 40 | Fully custom entitlements per contract. |
| Future AI Plans | ai | tbd | Token bundles, model tiers, priority queues. |

Adding a type = insert one `plan_categories` row + one `plans` row. No migration.

---

## 4. Plan Lifecycle

```text
draft ──▶ in_review ──▶ approved ──▶ published ──▶ deprecated ──▶ archived ──▶ retired
   ▲                                        │
   └──────────── restore ───────────────────┘
```

| State | Meaning | Allowed Actions |
|---|---|---|
| draft | Authoring in admin. | Edit freely. Not visible to any customer. |
| in_review | Submitted for approval (finance + product). | Comment, reject, approve. Locked from edits. |
| approved | Passed review, not yet live. | Schedule publish. |
| published | Sellable. `active_version_id` points here. | Cannot mutate; must create new version. |
| deprecated | No new signups; existing subscriptions continue. | Migrate cohort, communicate EOL. |
| archived | Hidden from UI; billing still honors existing subs. | Historical reporting only. |
| retired | Fully terminated; all subscriptions migrated off. | Read-only forever. |

**Transitions** are guarded by `has_permission(uid, 'plans.publish')` and always write to `audit_logs` + emit a domain event. **Restore** rehydrates an archived plan back to `draft` for iteration (never straight to published).

---

## 5. Pricing Models

`plan_pricing` supports every model via a discriminator column `pricing_model`:

| Model | Shape |
|---|---|
| Monthly | `(interval='month', unit_amount_cents, currency)` |
| Annual | `(interval='year', unit_amount_cents, currency)` — usually discounted |
| Lifetime | `(interval='lifetime', unit_amount_cents)` — one-time |
| Usage-Based | `unit_amount_cents=0` base + `plan_pricing_meters` rows keyed to a `feature_slug` |
| Seat-Based | `per_seat=true`, `min_seats`, `included_seats` |
| Tiered | `plan_pricing_tiers(min_qty, max_qty, unit_amount_cents)` — graduated |
| Volume | Same table; single tier applied to full quantity |
| Custom Enterprise | `visibility='contract_only'`, `contract_id` references signed contract, price hidden from public |
| Hybrid | Multiple pricing rows on one version (base + seat + metered) |
| AI Token Pricing | Metered on `ai.tokens.input` / `ai.tokens.output` per model |

**Currency** stored as ISO 4217; all amounts in **integer minor units** (invariant from module 07). Regional pricing = additional rows keyed by `region_code`.

---

## 6. Feature Management

Two orthogonal concepts:

- **Entitlement** (this module): "Does this plan version include feature X?" — static, contractual.
- **Feature Flag** (module 12): "Is feature X enabled for user U right now?" — runtime, experimental.

Entitlements table `plan_features` rows:

| Category | Examples |
|---|---|
| Module Access | `blog.publish`, `marketplace.sell`, `automation.enable` |
| Premium | `sso.saml`, `audit_log.export`, `priority_support`, `white_label` |
| API | `api.access`, `api.rate_limit_tier`, `webhooks.outbound` |
| Storage | `storage.max_bytes`, `file.max_upload_bytes` |
| Export | `export.pdf`, `export.bulk`, `export.rate_per_day` |
| Automation | `automation.max_workflows`, `automation.runs_per_month` |
| AI | `ai.models.allowed[]`, `ai.priority_queue`, `ai.fine_tuning` |
| Marketplace | `marketplace.commission_rate`, `marketplace.featured_slots` |
| Developer | `oauth.apps.max`, `api_keys.max` |

Runtime check: `has_plan_feature(workspace_id, 'sso.saml')` — SECURITY DEFINER, cached 60 s.

---

## 7. Usage Limits & Quotas

`plan_limits(version_id, limit_slug, value_int, is_unlimited, unit, reset_period)`.

| Slug | Unit | Reset |
|---|---|---|
| `seats.max` | count | never |
| `teams.max` | count | never |
| `projects.max` | count | never |
| `api.calls_per_month` | count | monthly |
| `storage.bytes` | bytes | never |
| `bandwidth.bytes_per_month` | bytes | monthly |
| `export.per_day` | count | daily |
| `automation.runs_per_month` | count | monthly |
| `credits.monthly_grant` | credits | monthly |
| `ai.tokens_per_month` | tokens | monthly |
| custom | any | any |

`is_unlimited=true` short-circuits enforcement (Enterprise). `reset_period` drives the Credits/Usage rollup schedulers.

---

## 8. Upgrade & Downgrade Rules

Encoded in `plan_policies`:

```text
allowed_targets: plan_slugs[]        # explicit whitelist beats tier math
upgrade_effective: immediate | next_period
downgrade_effective: immediate | end_of_period
proration: full | none | credit_only
grace_period_days: int
data_retention_days_after_downgrade: int
enterprise_negotiable: bool
```

**Comparison endpoint** returns a diff of features/limits between source and target version.
**Eligibility check**: `can_change_plan(subscription_id, target_version_id)` verifies quota headroom (seats in use ≤ target `seats.max`, storage used ≤ target `storage.bytes`).
**Proration** is delegated to Billing; Plans only declares the policy.

---

## 9. Relationships

| Consumer | Relationship |
|---|---|
| Users | Individual plans via personal subscription. |
| Teams / Organizations | Workspace subscriptions (module 03/00ah). |
| Subscriptions | `subscriptions.plan_version_id → plan_versions.id` (never `plan_id`). |
| Billing | Reads `plan_pricing` to build checkout + invoices. |
| Credits | Reads `plan_limits.credits.monthly_grant`; grants on renewal. |
| Feature Flags | Flags may override plan entitlements per experiment; entitlements are the floor. |
| Developer APIs | `plan_limits.api.*` drives rate-limit buckets in `api-gateway`. |
| Analytics | Consumes plan events for MRR/ARR, plan mix, churn cohort. |
| Administration | CRUD via `/admin/plans`. |
| AI Platform | Reads model allowlist + token quotas from entitlements. |
| Marketplace | Commission rate + featured-slot count from entitlements. |

---

## 10. REST API Architecture

Public (anon):
- `GET /api/plans` — published + public visibility, localized, currency-aware.
- `GET /api/plans/:slug` — detail, current active version.
- `GET /api/plans/compare?a=pro&b=business` — feature/limit diff matrix.
- `GET /api/plans/:slug/pricing?currency=EUR&region=DE` — resolved price rows.

Authenticated:
- `GET /api/plans/:slug/upgrade-eligibility` — for current subscription.
- `GET /api/plans/:slug/availability` — regional + contract gating.

Admin (permission-gated):
- `POST /api/admin/plans` — create draft.
- `POST /api/admin/plans/:id/versions` — new draft version.
- `POST /api/admin/plans/:id/versions/:vid/publish`
- `POST /api/admin/plans/:id/deprecate` / `/archive` / `/retire` / `/restore`
- `GET  /api/admin/plans/:id/audit`

All responses are paginated (cursor), cache-friendly (`Cache-Control: public, max-age=60, s-maxage=300` on public routes), and versioned via `Accept: application/vnd.doctools.plans.v1+json`.

---

## 11. Database Design

```sql
plan_categories(id, slug UNIQUE, name, sort_order, is_enterprise bool)

plans(
  id uuid PK, slug text UNIQUE, category_id FK,
  tier int, status plan_status, visibility plan_visibility,
  active_version_id uuid NULL FK,
  created_by, created_at, updated_at
)

plan_versions(
  id uuid PK, plan_id FK, version_number int,
  status plan_status, published_at, deprecated_at,
  created_by, notes, UNIQUE(plan_id, version_number)
)

plan_pricing(
  id, version_id FK, pricing_model text,
  currency char(3), region_code text NULL,
  interval text,                    -- month|year|lifetime|metered
  unit_amount_cents bigint,
  per_seat bool, min_seats int, included_seats int,
  paddle_price_id text NULL, stripe_price_id text NULL
)

plan_pricing_tiers(id, pricing_id FK, min_qty, max_qty, unit_amount_cents)
plan_pricing_meters(id, pricing_id FK, feature_slug, unit_amount_cents, included_qty)

plan_features(version_id FK, feature_slug, value_json, PRIMARY KEY(version_id, feature_slug))
plan_limits(version_id FK, limit_slug, value_int, is_unlimited bool, unit, reset_period,
            PRIMARY KEY(version_id, limit_slug))

plan_add_ons(id, version_id FK, slug, name, pricing_id FK)

plan_policies(version_id PK FK, trial_days, upgrade_effective, downgrade_effective,
              proration, grace_period_days, data_retention_days_after_downgrade,
              allowed_targets text[], enterprise_negotiable bool)

plan_metadata(version_id FK, locale, name, description, cta_label, badges text[],
              PRIMARY KEY(version_id, locale))

plans_archive(...)                  -- retired plans, cold storage
plan_audit_logs(...)                -- append-only; mirrors module 11 shape
```

**Indexes**: `plans(slug)`, `plans(status, visibility)`, `plan_versions(plan_id, status)`, `plan_pricing(version_id, currency, region_code)`, `plan_features(version_id, feature_slug)`.
**GRANT / RLS**: public tables → `SELECT` to `anon` filtered by `status='published' AND visibility='public'`; writes require `has_permission(uid, 'plans.write')`; audit → service_role only.

---

## 12. Folder Structure

```text
modules/
  plans/
    controllers/     # HTTP handlers for admin + public endpoints
    services/        # PlanService, PlanVersionService, PricingService, EntitlementResolver
    repositories/    # Data access; only layer touching Supabase directly
    entities/        # Domain models (Plan, PlanVersion, PricingRow, Entitlement)
    dto/             # Request/response shapes; wire format contract
    validators/      # Zod schemas for every mutation
    middleware/      # Permission guards, rate limits, currency negotiation
    policies/        # Business rules: canPublish, canDeprecate, canDowngrade
    pricing/         # PricingModel strategies (Flat, Tiered, Volume, Metered, Seat, Hybrid)
    events/          # Domain event definitions + publishers
    jobs/            # Scheduled: publish scheduled versions, archive deprecated, refresh MV
    routes/          # Route registration
    config/          # Feature/limit slug registries, currency list, region map
    tests/           # unit/, integration/, contract/, load/
  shared/
    audit/  events/  cache/  errors/  auth/
```

Purpose: **strict layering** — controllers → services → repositories. Services never import from `supabase-js`; repositories do. Pricing strategies are pluggable classes so new models drop in without editing existing code (OCP).

---

## 13. Validation Rules

| Field | Rule |
|---|---|
| `plan.slug` | `^[a-z][a-z0-9-]{2,48}$`, globally unique, immutable after publish. |
| `plan.code` (SKU) | `[A-Z0-9_]{3,32}`, unique per version, exported to accounting. |
| Pricing amount | `>= 0`, `<= 10^10`, integer minor units, currency ISO 4217. |
| Limits | `value_int >= 0` OR `is_unlimited = true` (mutually exclusive). |
| Feature slug | Must exist in `feature_slug_registry`. Rejects typos. |
| Status transitions | Enforced by state machine; illegal transitions raise 409. |
| Version number | Monotonically increasing per plan; server-assigned. |
| Metadata | `name` 1-80 chars; `description` ≤ 500; locale valid BCP-47. |

All validation runs in the **validator layer** (Zod) *and* is mirrored by a Postgres `CHECK` or trigger for defense-in-depth.

---

## 14. Security

- **RBAC**: `plans.read` (all authenticated), `plans.write` (product_admin), `plans.publish` (finance_admin + product_admin dual-control for enterprise plans), `plans.retire` (super_admin).
- **Pricing Integrity**: `plan_pricing` rows are append-only; corrections require new version. Hash chain (`sha256(prev_hash || row)`) on published rows for tamper evidence.
- **Feature Integrity**: `plan_features` unique on `(version_id, feature_slug)`; slug must be in registry.
- **Dual Control**: publishing a plan with `visibility='public'` and price change > 20% requires two approvers (enforced in `policies/`).
- **Audit**: every mutation writes `plan_audit_logs(actor, action, entity, before, after, ip, ua)`.
- **OWASP**: input validation, output encoding, no SQL string interp, rate limits on public endpoints, CSRF on admin, secrets in Lovable Cloud secrets.

---

## 15. Performance

- **Cache layers**:
  - L1: in-process (60 s) — hot entitlement lookups.
  - L2: Redis (5 min) — public plans list, resolved pricing.
  - L3: Postgres materialized view `mv_public_plans` refreshed on `plan.published` event.
- **Indexing** (see §11); partial index `WHERE status='published'` on `plans`.
- **Bulk operations**: `POST /admin/plans/versions/bulk-publish` uses a single transaction.
- **Query optimization**: entitlement resolution is a single JOIN on `(plan_features, plan_limits)` keyed by `version_id`; average 3 ms.
- **Denormalization**: `subscriptions` stores `entitlement_snapshot_json` at bind time so runtime checks never re-read plan tables.

---

## 16. Monitoring

Metrics (Prometheus/OTel):
- `plans.lookup.latency_ms{route}`
- `plans.published.total`, `plans.deprecated.total`, `plans.retired.total`
- `plans.upgrade_requested{from,to}`, `plans.downgrade_requested{from,to}`
- `plans.feature.check{feature,result}` — sampled
- `plans.pricing.change{plan,delta_pct}` — alertable
- `plans.api.error_rate`

Alerts: pricing change > 25 % without approval trail; entitlement resolver p95 > 20 ms; publish event without corresponding audit log.

---

## 17. Logging & Auditing

| Log | Shape | Retention |
|---|---|---|
| Plan logs | mutation events, structured JSON | 400 days hot |
| Pricing logs | before/after price rows | 7 years (SOX) |
| Feature logs | entitlement diffs per version | 7 years |
| Limit changes | quota diffs | 7 years |
| Security logs | permission denials, dual-control failures | 400 days |
| Audit logs | actor + action + entity + diff | append-only, hash-chained, exported weekly to cold storage |
| Compliance logs | GDPR/SOX-relevant events | 7 years, immutable |

---

## 18. Event-Driven Architecture

Emitted to `plan_events_outbox` (transactional outbox → event bus):

| Event | Payload | Consumers |
|---|---|---|
| `plan.created` | plan_id, slug, actor | Search index, Admin dashboard |
| `plan.version.created` | version_id, plan_id | Admin, QA |
| `plan.updated` | plan_id, diff | Search, cache invalidation |
| `plan.published` | version_id | Subscriptions (refresh options), Billing (sync Paddle prices), MV refresh, `/pricing` CDN purge, Marketing |
| `plan.deprecated` | version_id, effective_at | Subscriptions (block new signups), Notifications (email affected customers) |
| `plan.retired` | version_id | Analytics (final MRR snapshot), archive job |
| `plan.pricing.updated` | version_id, currency, delta | Billing sync, Analytics, finance report |
| `plan.limits.updated` | version_id, limit_slug | Credits (regrant), Feature Flags (recompute), notifications |
| `plan.features.updated` | version_id, feature_slug | Entitlement cache invalidation |
| `plan.addon.published` | addon_id | Checkout UI, upsell engine |

Delivery: at-least-once, idempotent consumers keyed by `event_id`.

---

## 19. Integration Strategy

- **Subscriptions**: subscribes to `plan.published` to expose new plan; on `plan.deprecated` blocks new binds. Reads `plan_versions` + `plan_policies` for change flows.
- **Billing (07)**: syncs published `plan_pricing` rows to Paddle/Stripe (`paddle_price_id` stored back). Never invents prices.
- **Credits (00ai)**: on subscription renewal, reads `plan_limits.credits.monthly_grant` and credits the wallet.
- **Users / Teams**: Teams reads `seats.*` for invitation gating.
- **Developer APIs**: `api-gateway` reads `api.calls_per_month` + `api.rate_limit_tier` from the resolved entitlement snapshot.
- **Analytics**: consumes lifecycle + pricing events for MRR/ARR waterfalls.
- **Administration**: full CRUD UI + approval workflow.
- **Marketplace**: reads `marketplace.commission_rate` per version.
- **AI Platform**: reads model allowlist + token limits; publishes `ai.usage` back to Credits.

All consumers depend only on **events and the read API** — never on plan tables directly.

---

## 20. Testing Strategy

- **Unit**: pricing strategy classes, state-machine transitions, validators, policy predicates.
- **Integration**: repository ↔ Postgres with RLS on; publish flow end-to-end.
- **Pricing tests**: golden-file matrix (plan × currency × region × interval × qty) diffed on every PR.
- **Feature tests**: assert every `feature_slug` in code is registered and covered by ≥ 1 plan.
- **Quota tests**: property-based (fast-check) on limit resolution + reset periods.
- **Performance**: k6 load — 5k rps `GET /api/plans`, p95 < 50 ms; entitlement resolver p95 < 10 ms.
- **Security**: RBAC matrix tests, RLS negative tests, dual-control bypass attempts.
- **Regression**: snapshot the public price list JSON per release; diff gate in CI.

---

## 21. Scalability

- **Millions of customers**: entitlement snapshots stored on `subscriptions` → plan tables read only by admin/publish paths.
- **Thousands of plans**: plans indexed by slug + status; MV for public list keeps `/pricing` O(1).
- **Enterprise contracts**: `visibility='contract_only'` + `contract_id`; served by dedicated Enterprise API.
- **Multi-tenancy / White-label**: `plans.tenant_id` (nullable = global catalog); RLS scopes reads to tenant ∪ global.
- **Global regions**: region-aware pricing rows; edge cache per region; CDN keyed on `(currency, region, locale)`.
- **Horizontal scaling**: module is stateless; scale controllers behind LB; Postgres primary + read replicas for public reads.
- **Microservices migration**: clean interfaces (events + read API) let Plans lift into its own service without consumer changes.

---

## 22. Common Anti-Patterns

| Anti-pattern | Consequence | Avoidance |
|---|---|---|
| Hardcoded plans in code (`if plan === 'pro'`) | Ships require deploys; drift between UI & billing | Data-driven catalog; runtime `has_plan_feature()` |
| Hardcoded prices | Currency/experiments impossible | `plan_pricing` rows keyed by currency/region |
| No versioning (mutating live plan) | Breaks existing subs; audit failure | Immutable `plan_versions`; new version for changes |
| Weak feature mapping (booleans on `plans`) | Unbounded columns; migrations per feature | `plan_features(feature_slug)` registry |
| Poor upgrade logic (raw tier math) | Impossible enterprise cases | `plan_policies.allowed_targets` whitelist |
| No quota management | Runaway abuse; no monetization hook | `plan_limits` + reset periods + enforcement middleware |
| Weak audit trail | Failed SOX/GDPR audits | Append-only hash-chained `plan_audit_logs` |
| Improper separation of concerns (Billing writes plans) | Coupled deploys; broken invariants | Plans is sole writer; others consume events + read API |

---

## 23. Enterprise Best Practices

- **Product**: fewer plans, clearer names; ≤ 4 self-serve tiers; Enterprise handled separately.
- **Architecture**: immutable versions, event-driven propagation, strict module boundaries.
- **Security**: dual-control on price publish, hash-chained audit, RLS everywhere, secrets in vault.
- **Performance**: cache aggressively; snapshot entitlements on bind; MV for public list.
- **Scalability**: stateless module; region-aware caching; Postgres partitioning on audit tables.
- **Maintainability**: registries for slugs, Zod validators as SoT for shapes, generated TypeScript types.
- **DX**: local seed script materializes the catalog; contract tests block breaking changes; OpenAPI auto-published.
- **Operational Excellence**: runbooks for deprecation + migration; canary publish (unlisted → public); rollback = revert `active_version_id`.

---

## 24. Implementation Roadmap

### Phase 1 — Foundation (P0, S)
Objectives: schema, RLS, minimal admin CRUD, public list endpoint.
Deliverables: `plans`, `plan_versions`, `plan_pricing`, `plan_features`, `plan_limits`, `plan_policies`, `plan_metadata`; `GET /api/plans`; seed current Free/Pro/Business/Enterprise.
Dependencies: RBAC (00af), Audit (11).
Complexity: M. Validation: seeded catalog matches current `/pricing` byte-for-byte.

### Phase 2 — Versioning & Lifecycle (P0, M)
State machine, publish flow, dual-control, event outbox, `plan.published` consumers (MV refresh, cache purge).
Validation: publish → CDN reflects change ≤ 60 s; audit row + event emitted.

### Phase 3 — Billing Sync (P0, M)
Sync `plan_pricing` to Paddle; store `paddle_price_id`; block publish if sync fails.
Dependencies: Billing (07). Validation: checkout uses catalog price only.

### Phase 4 — Entitlement Resolver (P0, M)
`has_plan_feature`, `resolve_entitlements`, entitlement snapshot on subscription bind, Redis cache.
Validation: p95 < 10 ms at 1k rps.

### Phase 5 — Quotas & Metered Pricing (P1, L)
`plan_pricing_meters`, `plan_pricing_tiers`, reset schedulers, Credits integration.
Validation: metered invoice matches ledger to the cent.

### Phase 6 — Multi-Currency & Regional Pricing (P1, M)
Currency negotiation, PPP rows, region-keyed cache.
Validation: 10 currencies live; conversion never happens at runtime.

### Phase 7 — Enterprise Contracts & Add-Ons (P1, L)
`contract_only` visibility, contract binding, add-on catalog + checkout.

### Phase 8 — Advanced Governance (P2, M)
Approval workflows, price-change thresholds, compliance exports.

### Phase 9 — White-Label / Multi-tenant Catalogs (P2, L)
Per-tenant plans, tenant-scoped RLS, tenant admin UI.

### Phase 10 — AI & Marketplace Plans (P2, L)
AI token bundles, model allowlists, marketplace commission plans, dynamic bundles.

Each phase ends with: migration linted, RLS negative tests green, load test recorded, runbook updated.

---

## 25. Future Readiness

- **AI Usage Plans**: `plan_pricing_meters` on `ai.tokens.*`; model allowlist as `plan_features`; priority queues via `ai.priority_tier` entitlement.
- **Marketplace Plans**: commission rate + payout schedule as entitlements; seller tiers as plans.
- **Dynamic Pricing**: pricing strategies pluggable; experiment framework hooks into `plan_pricing` via `experiment_id`.
- **Feature Bundles**: `plan_add_ons` compose into hybrid pricing without new schema.
- **Seat-Based Licensing**: already first-class via `per_seat` + `min_seats` + Teams integration.
- **Enterprise Contracts**: `contract_only` + custom `plan_features` per contract; renewal workflow.
- **Regional Pricing**: region-keyed rows; PPP tables loadable from World Bank data.
- **Multi-Currency**: unlimited currencies; FX is Billing's concern, not Plans'.
- **White-Label Plans**: `tenant_id` on `plans`; catalog isolation via RLS.
- **Future SaaS Products**: adding a product = new `plan_categories` row + plans; module untouched.

The module is deliberately built so that **2030's pricing model is just new rows, not new code**.
