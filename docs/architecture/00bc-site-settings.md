# Site Settings Platform Architecture

Owner: Principal Platform Architecture
Audience: Senior engineers, platform, SRE, security, DevOps
Horizon: 2026 → 2030
Stack: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | Future: Redis, Kubernetes, dedicated Configuration Service

Companion modules: [02-rbac.md](./02-rbac.md), [10-admin.md](./10-admin.md), [11-audit.md](./11-audit.md), [12-settings-flags.md](./12-settings-flags.md), [16-multitenant.md](./16-multitenant.md), [00ay-webhook-management.md](./00ay-webhook-management.md), [00az-integrations-platform.md](./00az-integrations-platform.md).

---

## 1. Site Settings Overview

### 1.1 Purpose
The Site Settings platform is the single, authoritative source of truth for every configurable knob in the SaaS product | branding, localization, security posture, feature availability, integration behavior, operational toggles, and per-tenant overrides. It converts scattered constants and environment variables into an audited, versioned, policy-governed, hot-reloadable configuration surface.

### 1.2 Business goals
- Ship product changes (copy, pricing tiers, rollout of features) without a redeploy.
- Give enterprise tenants branded, localized, policy-compliant experiences on a shared codebase.
- Provide auditors verifiable evidence of every configuration change (SOC 2 CC7/CC8, ISO 27001 A.12.1, A.8.32).
- Reduce mean time to remediation (MTTR): kill-switches and emergency overrides in seconds, not deploys.

### 1.3 Technical goals
- Configuration as Code: every setting has a typed schema, default, validator, and category.
- Deterministic precedence: system default → environment → global → tenant → team → user → runtime override.
- Sub-millisecond reads at the edge via cache with correctness guarantees (versioned invalidation).
- Zero secrets in setting rows | credentials live in the vault (module 00az) and are referenced by handle.
- Fully audited (append-only, hash-chained) and versioned (point-in-time restore).

### 1.4 Responsibilities
- Own the setting registry (schema, defaults, metadata) and value store (typed jsonb).
- Own feature-flag evaluation (delegating deep experimentation to module 12).
- Provide read/write APIs, admin UI, import/export, rollback, and approval workflow.
- Emit CloudEvents on every mutation for downstream consumers (webhooks, analytics, cache invalidators).

### 1.5 Module boundaries (non-goals)
- Not a secrets manager | integrates with the Credential Vault instead.
- Not an experimentation stats engine | provides flag evaluation; analytics module computes lift.
- Not a tenant/user store | consumes them from modules 03 and 16.
- Not a CMS | content lives in module 04. Settings hold pointers, not marketing copy.

### 1.6 Integration strategy
- Publishes CloudEvents 1.0 (`com.doctools.settings.*`) on every mutation.
- Exposes a React hook (`useSetting(key)`) and SECURITY DEFINER SQL function (`get_setting(key, ctx)`).
- Registers itself as a first-class RBAC surface: every category maps to permission slugs (`settings.<category>.read|write|approve`).

---

## 2. Domain Model

```
setting_categories 1──N setting_groups 1──N settings
settings 1──N setting_values (scoped by environment × tenant × team × user)
settings 1──N setting_versions (immutable history)
feature_flags 1──N feature_flag_overrides
branding_configurations, localization_configurations, security_configurations,
email_configurations, storage_configurations, api_configurations,
integration_configurations  ── all are typed views over settings
configuration_change_requests 1──N approvals ── produces configuration_versions
audit_records (hash-chained)  ── produced by every mutation
```

### 2.1 Entities

| Entity | Responsibility |
|---|---|
| `Setting` | Registry row: key, type, default, schema, category, visibility, sensitivity, mutability |
| `SettingCategory` | Top-level grouping (security, branding, billing, ...); maps to a permission slug prefix |
| `SettingGroup` | Sub-grouping inside a category, drives UI form composition |
| `SettingValue` | Effective value at a scope tuple `(setting_id, env, tenant_id, team_id, user_id)` |
| `Environment` | `production`, `staging`, `preview`, `development`; controls precedence layer 2 |
| `OrganizationOverride` | Alias for a tenant-scoped `SettingValue` |
| `FeatureFlag` | Boolean/multi-variant flag with rollout metadata; separate table for hot-path caching |
| `BrandingConfiguration` | Typed projection: primary color, logo, favicon, fonts; validated against tenant plan |
| `LocalizationConfiguration` | Default locale, supported locales, date/number format, RTL flag |
| `SecurityConfiguration` | Password policy, MFA enforcement, session TTL, IP allow-list |
| `EmailConfiguration` | From address, reply-to, default templates, provider handle |
| `StorageConfiguration` | Default bucket, quota, retention, region hints |
| `APIConfiguration` | Rate limits per plan, allowed origins, deprecation dates |
| `IntegrationConfiguration` | Per-tenant enable/disable per capability (module 00az) |
| `AuditRecord` | Append-only, hash-chained mutation log; who/what/when/before/after/reason |
| `ConfigurationVersion` | Named snapshot of a group of settings; enables rollback and comparison |

Invariants:
- Setting keys are stable dot-namespaced strings (`security.password.min_length`), never renamed, only deprecated.
- Values are always typed `jsonb` with a matching JSON Schema stored on `settings.schema`.
- No setting value may contain a raw secret; only vault handles (`vault:cred_...`).

---

## 3. Configuration Hierarchy

Deterministic precedence, highest wins:

```
8. Emergency override      (break-glass, TTL, super_admin, audit-heavy)
7. Runtime override        (SRE toggle, TTL, admin)
6. User preference         (self-serve, whitelisted keys only)
5. Team setting            (workspace scope, future)
4. Organization override   (tenant admin)
3. Global setting          (product owner)
2. Environment setting     (SRE, prod vs staging)
1. System default          (code-declared, immutable in DB)
```

### 3.1 Precedence rules
- Resolution is pure: `resolve(key, ctx)` walks layers 8→1 and returns the first present value.
- A setting declares `overridable_at: ['env','tenant','team','user']`; layers not listed are ignored for that key (e.g., `billing.tax_rate` is not user-overridable).
- Emergency overrides always require `reason_text`, expire automatically, and fire a critical audit event.
- Percentage rollouts and targeting rules resolve after precedence: precedence returns "which flag config applies", then evaluation determines on/off for the caller.

### 3.2 Inheritance
- Tenant settings inherit from Global unless overridden.
- Team settings inherit from Tenant.
- Nullifying an override (setting `value = NULL`) re-inherits the parent | it is not the same as "off".

---

## 4. Configuration Categories

| Category | Slug prefix | Notes |
|---|---|---|
| General | `general.*` | Product name, support email, business hours |
| Branding | `branding.*` | Logo, colors, favicon; validated per plan |
| Themes | `theme.*` | Light/dark mapping, CSS variable overrides |
| Localization | `i18n.*` | Locales, RTL, fallback locale |
| Languages | `i18n.languages.*` | Available and enabled locales |
| Time zones | `i18n.timezones.*` | Default and per-tenant TZ |
| Email | `email.*` | From/reply-to, provider handle, template defaults |
| Authentication | `auth.*` | Providers, session TTL, MFA enforcement |
| Security | `security.*` | Password policy, IP allow/deny, CSP overrides |
| API | `api.*` | Rate limits, deprecation windows, CORS origins |
| Storage | `storage.*` | Bucket defaults, quotas, retention |
| Billing | `billing.*` | Currency defaults, tax handling, invoice branding |
| Payments | `payments.*` | Provider preference, retry policy |
| Analytics | `analytics.*` | Sampling rates, PII redaction toggles |
| Notifications | `notifications.*` | Digest cadence, opt-in defaults |
| Media | `media.*` | Max upload size, allowed MIME, image pipeline |
| Logging | `logging.*` | Log level, sample rate, PII redaction |
| Maintenance | `ops.maintenance.*` | Read-only mode, banner text, allow-list |
| Developer | `dev.*` | Debug endpoints, verbose errors |
| Experimental | `experimental.*` | Unstable features gated by explicit opt-in |

Category permission mapping (see module 02):
- `settings.<category>.read` (default: any admin)
- `settings.<category>.write` (default: super_admin; delegated per policy)
- `settings.<category>.approve` (required when category is high-risk: `security`, `billing`, `auth`)

---

## 5. Feature Flag Management

### 5.1 Flag shape
```
feature_flag {
  key: string (dot-namespaced)
  type: 'bool' | 'string' | 'number' | 'json'    // multi-variant
  variants: [ { key, value, weight } ]           // for string/number/json
  enabled: bool                                   // master switch (kill-switch)
  rollout_percentage: 0..100                      // stable hash on user_id
  targeting: jsonb                                // rules: role, plan, tenant, region, email domain
  schedule: { activate_at, deactivate_at }        // scheduled activation
  environments: [ prod, staging, preview, dev ]   // env allow-list
}
```

### 5.2 Rollout mechanics
- **Global flags**: `targeting = null`, evaluated with percentage.
- **Organization flags**: targeting includes `tenant_id in [...]`.
- **Percentage rollout**: `hash(user_id + key) mod 100 < rollout_percentage`. Hash is stable across sessions.
- **Canary**: rollout begins at 1%, doubles on healthy metrics (automated job in module 17).
- **Beta**: targeting on `role = 'beta_tester'` or explicit user override.
- **A/B testing**: multi-variant with weighted assignment recorded to analytics for lift computation (module 06 owns stats).
- **Kill switch**: `enabled = false` short-circuits before any evaluation; propagates in ≤ 5 s via realtime channel.
- **Scheduled activation**: `activate_at` and `deactivate_at` enforced server-side by evaluator, not client clock.

### 5.3 Precedence for flags
Override > Targeting > Percentage > Master `enabled`. Overrides may be per-user, per-workspace, or per-tenant, with UNIQUE `(flag_id, subject_type, subject_id)`.

---

## 6. Runtime Configuration

### 6.1 Hot reload
- Every write publishes on Postgres realtime channel `settings:{tenant_id}` and `flags:*`.
- Clients subscribe on session hydrate; server components consult Redis (future) or Postgres.
- Reload latency SLO: p95 ≤ 5 s globally; p99 ≤ 30 s.

### 6.2 Cache
- L1: in-process LRU (edge function / SSR) keyed by `(setting_key, ctx_hash, version)`.
- L2: Redis (future) with pub/sub invalidation on the CloudEvent `settings.updated`.
- L3: Postgres materialized view `v_effective_settings` (per tenant), refreshed incrementally.
- Cache correctness: every read includes the current `settings_epoch` (bumped on any mutation); mismatched epoch triggers refresh.

### 6.3 Validation
- Ajv-style JSON Schema validation server-side using the `schema` column.
- Cross-field validators run as SECURITY DEFINER functions (`fn_validate_<category>`).
- Type coercion is explicit; never inferred.

### 6.4 Rollback
- Every write produces a new `configuration_version` (immutable snapshot at group granularity).
- Rollback = create a new version whose values equal a prior version's; original history preserved.
- Point-in-time restore up to 90 days; longer via `configuration_version_archives`.

### 6.5 Version comparison and diff
- API returns a structured diff `{ added, removed, changed: [{key, before, after}] }`.
- UI shows side-by-side with reason and actor.

### 6.6 Change approval
- Sensitive categories require an approval workflow: draft → propose → review → apply.
- Minimum 1 approver for `security`/`billing`; 2 for `auth.providers` and emergency overrides.
- Approvers cannot approve their own proposals.

### 6.7 Safe deployment
- Proposals may target a subset first (`dry_run: staging`, `dry_run: 5% canary tenants`).
- Progressive rollout with automated rollback if error-rate or latency SLOs regress (integrates with module 17).

---

## 7. Relationships

- **Users** (03): actor on every mutation; user preferences layer.
- **Organizations** (03, 16): tenant override layer; branding/localization/security scoped per tenant.
- **Roles/Permissions** (02): every category maps to `settings.<category>.{read,write,approve}` slugs.
- **Dashboard** (10): admin panel routes for `/admin/settings/*`.
- **Billing** (07): reads `billing.*` and `payments.*`; writes tax/invoice branding.
- **Analytics** (06): reads sampling and privacy toggles; consumes flag-evaluation events.
- **API Platform** (09, 00ax, 00bb): reads `api.*` for rate limits and CORS.
- **Integrations** (00az): stores per-tenant capability toggles; credentials live in vault, referenced by handle.
- **Future AI Platform** (15): reads model routing, safety thresholds, cost caps.

---

## 8. REST API Architecture

Base: `/api/v1/settings`. All routes require JWT and pass through the RBAC middleware.

| Method | Path | Purpose | Permission |
|---|---|---|---|
| GET | `/` | List effective settings for the caller's context | `settings.<cat>.read` per row |
| GET | `/:key` | Resolve one key for context | `settings.<cat>.read` |
| GET | `/:key/raw` | Show layer-by-layer values (debug) | `settings.debug.read` |
| PATCH | `/:key` | Update at a scope (`env`, `tenant`, `team`, `user`) | `settings.<cat>.write` |
| DELETE | `/:key` | Remove an override (re-inherit) | `settings.<cat>.write` |
| POST | `/:key/reset` | Reset to system default at scope | `settings.<cat>.write` |
| GET | `/flags` | List flags with evaluated results | authenticated |
| PATCH | `/flags/:key` | Update flag (enabled, rollout, targeting) | `flags.write` |
| POST | `/flags/:key/overrides` | Add per-subject override | `flags.write` |
| GET | `/versions` | List configuration versions | `settings.audit.read` |
| GET | `/versions/:id` | Fetch a version | `settings.audit.read` |
| GET | `/versions/diff?from=&to=` | Structured diff | `settings.audit.read` |
| POST | `/versions/:id/rollback` | Apply a prior version | `settings.<cat>.approve` |
| POST | `/change-requests` | Create proposal | `settings.<cat>.write` |
| POST | `/change-requests/:id/approve` | Approve/reject | `settings.<cat>.approve` |
| GET | `/export?format=json|yaml` | Signed, timestamped export | `settings.export` |
| POST | `/import` | Import file with dry-run first | `settings.import` |
| POST | `/validate` | Validate a payload without applying | `settings.<cat>.write` |

Idempotency: mutating endpoints accept `Idempotency-Key`. Change-requests are strongly idempotent by `client_request_id`.

---

## 9. Database Design

All in `public` schema. Every `CREATE TABLE` ships with GRANT + RLS + POLICY (module cross-cut invariant).

```sql
setting_categories (id, slug UNIQUE, name, description, permission_prefix, created_at)
setting_groups     (id, category_id FK, slug, name, ui_order, UNIQUE(category_id, slug))
settings           (id, key UNIQUE, group_id FK, type, default_value jsonb, schema jsonb,
                    overridable_at text[], sensitivity ENUM(public,internal,restricted,secret_handle),
                    mutability ENUM(runtime,deploy,immutable), deprecated_at, description)
setting_values     (id, setting_id FK, environment, tenant_id, team_id, user_id, value jsonb,
                    updated_by, updated_at, UNIQUE(setting_id, environment, tenant_id, team_id, user_id))
feature_flags      (id, key UNIQUE, type, variants jsonb, enabled bool, rollout_percentage int,
                    targeting jsonb, schedule jsonb, environments text[], updated_by, updated_at)
feature_flag_overrides (id, flag_id FK, subject_type ENUM(user,workspace,tenant), subject_id,
                    variant_key text, is_enabled bool,
                    UNIQUE(flag_id, subject_type, subject_id))
configuration_versions (id, scope ENUM(global,env,tenant,team,user), scope_id, snapshot jsonb,
                    reason text, created_by, created_at, parent_version_id)
configuration_change_requests (id, category_slug, proposed_by, status ENUM(draft,proposed,approved,rejected,applied,rolled_back),
                    payload jsonb, dry_run_report jsonb, created_at, decided_at)
change_request_approvals (id, request_id FK, approver_id, decision, note, decided_at)
setting_audit_logs (id, actor_id, action, setting_key, scope, before jsonb, after jsonb,
                    reason text, ip, ua, prev_hash, hash, created_at)
setting_import_history (id, actor_id, source, filename, dry_run bool, result jsonb, created_at)
setting_export_history (id, actor_id, format, filter jsonb, signature text, created_at)
```

Indexes:
- `setting_values (setting_id, environment, tenant_id)`, plus GIN on `value` for query keys used in targeting.
- `feature_flag_overrides (flag_id, subject_type, subject_id)` UNIQUE.
- `setting_audit_logs (setting_key, created_at DESC)`; hash chain enforced by trigger.
- `configuration_versions (scope, scope_id, created_at DESC)`.

Partitioning: `setting_audit_logs` monthly by `created_at` once > 50 M rows.

Grants (illustrative, tenant-scoped):
```sql
GRANT SELECT ON public.settings, public.setting_categories, public.setting_groups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.setting_values TO authenticated;
GRANT ALL ON public.settings, public.setting_values, public.feature_flags,
             public.feature_flag_overrides, public.configuration_versions,
             public.configuration_change_requests, public.change_request_approvals,
             public.setting_audit_logs, public.setting_import_history,
             public.setting_export_history TO service_role;
```

RLS: `setting_values`, `feature_flag_overrides`, `configuration_*` all filter by `tenant_id = current_setting('app.tenant_id', true)::uuid` and by permission slug via `has_permission(auth.uid(), 'settings.<cat>.read')`.

---

## 10. Folder Structure

```
modules/
  site-settings/
    controllers/          HTTP handlers, thin, delegate to services
      settings.controller.ts
      flags.controller.ts
      versions.controller.ts
      change-requests.controller.ts
      import-export.controller.ts
    services/             Business logic, orchestration, transactions
      resolver.service.ts        (precedence walker + cache)
      writer.service.ts          (validation, version creation, event emit)
      flag-evaluator.service.ts
      approval.service.ts
      rollback.service.ts
      import-export.service.ts
    repositories/         Postgres access; no business logic
      settings.repo.ts
      values.repo.ts
      flags.repo.ts
      versions.repo.ts
      audit.repo.ts
    entities/             Domain models (pure, framework-free)
      setting.ts
      setting-value.ts
      feature-flag.ts
      configuration-version.ts
    dto/                  Wire schemas (zod), request/response types
      update-setting.dto.ts
      create-change-request.dto.ts
    validators/           JSON Schema and cross-field validators
      registry.ts
      security.validator.ts
      branding.validator.ts
    middleware/           RBAC, tenant context, rate limits
      require-permission.ts
      require-approval.ts
    feature-flags/        Flag-specific subdomain
      evaluator.ts
      targeting.ts
      canary.scheduler.ts
    branding/             Typed projection over settings
      branding.service.ts
      asset-uploader.ts
    configuration/        Snapshot, diff, rollback
      snapshot.ts
      diff.ts
      rollback.ts
    localization/         Locale registry, format handling
      locale.service.ts
      timezone.service.ts
    security/             Security-category typed projection and policy checks
      policy.ts
    events/               CloudEvent producers/consumers
      publish.ts
      handlers/
    routes/               HTTP route registration
      index.ts
    config/               Module-level constants, defaults, seeds
      defaults.ts
      seeds/
    tests/
      unit/
      integration/
      contract/
      load/
shared/                    Cross-module utilities (logger, cache, cloudevents)
```

Each directory has a single reason to change (Clean Architecture layer separation): controllers own transport, services own use-cases, repositories own persistence, entities own invariants, events own integration.

---

## 11. Validation Rules

- **Setting values**: JSON Schema on `settings.schema` + type check on `settings.type`. Reject on unknown keys inside object types.
- **Configuration types**: `bool | int | float | string | enum | json | duration | url | email | color | asset_handle | vault_handle`. Each has a canonical serializer.
- **Feature flags**: `rollout_percentage ∈ [0,100]`; `variants` weights sum to 100 for weighted; `schedule.activate_at < deactivate_at`; targeting jsonb must match a bounded grammar.
- **Environment rules**: `mutability = deploy` cannot be changed via API in `production`; requires deploy-time seed.
- **Branding assets**: MIME allow-list, max size, dimension bounds, malware scan on upload (delegated to storage module).
- **Localization**: locale codes validated against IANA registry; timezones against tz database.
- **Security settings**: cross-field | e.g., cannot disable MFA if tenant plan requires it; password `min_length ≥ 12` for enterprise plan.
- **Import files**: max size 5 MB; must be signed by a known key; schema-checked; dry-run always precedes apply.

---

## 12. Security

### 12.1 RBAC integration
Every category exposes three slugs (`read`, `write`, `approve`). The `admin.access` slug is required for the panel shell. Slugs are declared in code and drift-checked nightly (module 02).

### 12.2 Configuration permissions
- Read of `secret_handle` values returns only the handle, never the resolved secret.
- Write to `security.*`, `auth.*`, `billing.*` always routes through the approval workflow, even for super_admin.

### 12.3 Sensitive configuration
- `sensitivity = restricted`: shown only to holders of `settings.<cat>.read` with active MFA in the last 15 minutes.
- `sensitivity = secret_handle`: values are opaque tokens resolved by the Credential Vault (module 00az); the settings API never returns the plaintext.

### 12.4 Secret management
- No plaintext secrets in `setting_values.value`. A CI lint rejects PRs whose migration inserts values matching common secret regexes.

### 12.5 Audit logging
Every mutation writes to `setting_audit_logs` with hash-chained integrity (`hash = sha256(prev_hash || row_json)`). Audit trail is append-only and covered by module 11 retention policy.

### 12.6 Environment isolation
Values are scoped by `environment` column and by physical database (prod vs staging Supabase project). Cross-env copy requires explicit export/import with signature check.

### 12.7 Approval workflows
Two-person rule enforced by DB trigger: `change_request_approvals.approver_id <> configuration_change_requests.proposed_by`. High-risk categories require ≥ 2 approvals.

### 12.8 OWASP alignment
- API1 BOLA: RLS + tenant GUC on every table.
- API3 excessive data: response DTOs redact `sensitivity ∈ (restricted, secret_handle)` for callers without slug.
- API5 broken function authorization: middleware `require-permission.ts` enforced per route + DB `has_permission` re-check.
- API7 SSRF: any URL-type setting validated against allow-list before use by consumers.
- API8 injection: JSON Schema + parameterized SQL; no dynamic key concatenation.
- API9 improper inventory: OpenAPI 3.1 is the source of truth; drift-checked in CI.

---

## 13. Performance

- **Configuration cache**: in-proc LRU with 60 s TTL and epoch invalidation; hit rate SLO ≥ 99%.
- **Redis (future)**: L2 shared cache with pub/sub invalidation on `settings.updated`.
- **Lazy loading**: only the setting keys touched by a request are fetched; batched via DataLoader-style coalescing per request.
- **Batch updates**: PATCH supports arrays; single transaction, one version, one audit chain entry per batch.
- **Database indexing**: composite index on the hot resolver query `(setting_id, environment, tenant_id)`.
- **Version compression**: `configuration_versions.snapshot` compressed via `pg_compression` (TOAST lz4) and delta-encoded against parent version once > 100 KB.
- **Horizontal scaling**: reads scale via Postgres read replicas + Redis; writes stay on primary.
- **Hot reload optimization**: realtime channel payload carries only the changed key + new epoch; clients fetch on demand rather than receiving full snapshots.

Targets: `get_setting` p50 < 1 ms (cached), p99 < 20 ms (cache miss); flag evaluation p99 < 2 ms; end-to-end propagation p95 < 5 s globally.

---

## 14. Monitoring

Metrics (Prometheus-compatible names):
- `settings_read_total{key,cat,scope}` (sampled 1%)
- `settings_write_total{key,cat,scope,result}` (100%)
- `settings_write_latency_seconds` (histogram)
- `settings_cache_hit_ratio`
- `flag_evaluations_total{key,variant,result}` (sampled)
- `flag_kill_switch_active` (gauge)
- `settings_rollback_total{reason}`
- `settings_approval_pending` (gauge)
- `settings_drift_detected_total` (from nightly reconciler)

Alerts:
- Rollback frequency > 3/hour ⇒ page platform on-call.
- Approval queue age p95 > 24 h ⇒ notify governance owner.
- Cache hit ratio < 95% for 10 min ⇒ investigate invalidation storm.
- Drift detected between declared defaults (code) and DB registry ⇒ open ticket automatically.

Dashboards: change velocity, flag rollout timelines, top writers, mutation failure taxonomy.

---

## 15. Logging & Auditing

- **Configuration logs**: structured JSON with `actor_id`, `tenant_id`, `key`, `scope`, `before`, `after`, `reason`, `request_id`.
- **Feature flag logs**: separate stream, sampled 1% for evaluations, 100% for state changes.
- **Security logs**: 100% for any change to `security.*`, `auth.*`; forwarded to SIEM in real time.
- **Import logs**: full file hash, actor, dry-run report, apply diff.
- **Export logs**: filter, format, signature, downstream recipient (if provided).
- **Approval logs**: proposal → review → decision → apply chain, with per-step latency.
- **Audit logs**: hash-chained (module 11); tamper-evident.
- **Compliance logs**: quarterly signed digest for SOC 2 auditors; auto-generated report per category.

---

## 16. Event-Driven Architecture

CloudEvents 1.0 subjects (all versioned `com.doctools.settings.v1.*`):

| Event | Producer | Consumers |
|---|---|---|
| `setting.updated` | writer.service | cache invalidator, webhook dispatcher, analytics, audit archiver |
| `setting.reset` | writer.service | same as above |
| `configuration.imported` | import-export.service | audit, notifications, admin dashboard |
| `configuration.exported` | import-export.service | audit, compliance archive |
| `flag.enabled` / `flag.disabled` | flag-evaluator | client realtime bridge, analytics, alert engine |
| `flag.rollout_updated` | flag-evaluator | analytics (canary auto-progression), dashboards |
| `configuration.rollback_executed` | rollback.service | audit, notifications, on-call |
| `configuration.validated` | writer.service | UI live-feedback, CI |
| `change_request.created` / `approved` / `rejected` / `applied` | approval.service | notifications, audit, dashboards |
| `emergency_override.activated` | writer.service (break-glass) | on-call page, SIEM, compliance |

Delivery: at-least-once via the internal event bus (Postgres LISTEN/NOTIFY today; NATS or Kafka post-2027). Consumers idempotent by `event.id`.

---

## 17. Integration Strategy

- **Users**: actor identity, MFA state, and self-serve preferences (whitelisted keys only).
- **Organizations**: tenant scope on every value; branding/localization/security per-tenant projections.
- **Roles/Permissions**: RBAC slugs per category; delegation model matches module 02.
- **Dashboard**: `/admin/settings/*`, `/admin/flags`, `/admin/versions`, `/admin/change-requests`.
- **Billing**: subscribes to `billing.*` changes; enforces plan-gated caps (e.g., branding available on Pro+).
- **Analytics**: consumes sampling toggles; receives flag evaluation events for A/B lift.
- **API Platform**: reads `api.rate_limits` and CORS; publishes deprecation windows.
- **Webhooks (00ay)**: every settings CloudEvent is a subscribable topic; retries and DLQ handled there.
- **Integrations (00az)**: enable/disable per capability; credentials by handle only.
- **Notifications**: change-request approvals, kill-switch fires, canary rollbacks.
- **Administration**: composes admin shell (module 10) and audit review (module 11).
- **Future AI Platform**: reads model routing, safety thresholds, cost caps; writes usage overrides per tenant.

---

## 18. Testing Strategy

- **Unit**: resolver precedence matrix; validators; JSON Schema; flag evaluator (targeting, percentage, schedule).
- **Integration**: end-to-end write → event → cache invalidation → read; approval workflow lifecycle; rollback correctness (state equivalence).
- **Validation**: property-based tests (fast-check) over generated setting schemas.
- **Feature flag**: deterministic hash tests; stability across sessions; kill-switch propagation ≤ 5 s.
- **Rollback**: fuzz sequence of writes then rollback to arbitrary prior version; assert state equivalence.
- **Performance**: k6/Grafana load tests | 10k RPS reads, 500 RPS writes; verify SLOs.
- **Security**: RLS matrix in pgTAP; permission enforcement per route; sensitive-value redaction; import file signature.
- **Regression**: golden snapshots of the effective settings map per representative tenant × environment × role; diff on every PR.

CI gate: schema drift check (declared defaults vs DB registry) must be clean.

---

## 19. Scalability

- Registry sized for O(10^4) keys; values for O(10^8) rows with partitioning by `environment` + tenant range.
- Multi-tenant: RLS + tenant GUC + per-tenant Redis namespace.
- Global regions: read replicas per region + regional Redis; writes federate to primary with async fan-out.
- Horizontal scaling: stateless services, sticky nothing.
- Distributed configuration: post-2027, extract into a dedicated Configuration Service (gRPC) with local sidecar cache in each pod.
- Microservices migration: current module boundary already matches service boundary; extraction is mechanical.
- Millions of settings: enforced by pagination, partial fetch, and per-tenant caps (soft limit 5k custom settings per tenant, hard 20k).

---

## 20. Common Anti-Patterns

| Anti-pattern | Why it hurts | Mitigation |
|---|---|---|
| Hardcoded configuration | Requires redeploy; drift; no audit | Registry with defaults; CI lint against magic constants |
| No validation | Corrupts downstream consumers | JSON Schema + type + cross-field validators enforced server-side |
| No versioning | Cannot roll back; blind post-mortems | Immutable `configuration_versions` on every write |
| No rollback | MTTR climbs; incident scope grows | One-click rollback with diff preview |
| Weak permissions | Insider risk; SOC 2 finding | Per-category slugs + two-person approval for high-risk |
| No feature flags | Big-bang deploys; risky launches | First-class flag primitive with kill-switch |
| Poor override logic | Ambiguous precedence; ghost values | Deterministic layer order documented and unit-tested |
| Ignoring audit logs | Compliance failure; forensic gaps | Hash-chained append-only log; quarterly signed digest |
| Secrets in settings | Credential leaks; blast radius | Vault handles only; CI lint blocks plaintext |
| Client-controlled flags | Trivially bypassable | Server-authoritative evaluation, client receives boolean only |

---

## 21. Enterprise Best Practices

- **Configuration Management**: source-of-truth registry in code, declarative seeding, GitOps-friendly export/import.
- **Administration**: MFA-required admin panel; approval workflows on high-risk categories.
- **Security**: least privilege per category; sensitive redaction; secret handles; break-glass with TTL and audit.
- **Performance**: cache with epoch invalidation; batch reads; index the hot query.
- **Scalability**: RLS + tenant scoping; ready for extraction into dedicated Configuration Service.
- **Maintainability**: dot-namespaced keys, never renamed; deprecation windows; drift check in CI.
- **Developer Experience**: `useSetting` + `useFeatureFlag` hooks, typed by generated codegen from registry.
- **Operational Excellence**: canary rollouts, auto-rollback on SLO regression, on-call runbooks per event.
- **Configuration Governance**: category owners, review cadence, deprecation policy, quarterly access review.

---

## 22. Implementation Roadmap

### Phase 1 | Foundation (Weeks 1-3)
- Objectives: registry, resolver with precedence, basic admin UI, audit log.
- Deliverables: `settings`, `setting_values`, `setting_audit_logs` tables; `get_setting(key, ctx)`; `useSetting` hook.
- Dependencies: RBAC (02), Tenants (16).
- Priority: P0. Complexity: M.
- Validation: precedence unit tests green; audit chain verifies; admin can read all categories.

### Phase 2 | Feature flags & versioning (Weeks 4-6)
- Objectives: flags, overrides, versioning, diff, rollback.
- Deliverables: `feature_flags`, `feature_flag_overrides`, `configuration_versions`; flag evaluator; rollback endpoint.
- Dependencies: Phase 1.
- Priority: P0. Complexity: M.
- Validation: kill-switch p95 propagation ≤ 5 s; rollback restores prior state deterministically.

### Phase 3 | Approvals & runtime hot reload (Weeks 7-9)
- Objectives: change requests, two-person approval, realtime propagation, cache layer.
- Deliverables: `configuration_change_requests`, approvals table, realtime channel, L1 cache.
- Dependencies: Phase 2.
- Priority: P1. Complexity: M-H.
- Validation: high-risk categories cannot be written without approval; cache hit ratio ≥ 99%.

### Phase 4 | Import/export, typed projections, canary (Weeks 10-12)
- Objectives: signed import/export, branding/localization/security projections, canary rollout scheduler.
- Deliverables: import-export API, projection services, canary job with auto-rollback.
- Dependencies: Phase 3, module 17 (observability).
- Priority: P1. Complexity: M.
- Validation: import dry-run diff matches apply diff; canary rollback fires on synthetic SLO regression.

### Phase 5 | Enterprise scale & governance (Weeks 13-16)
- Objectives: Redis L2 cache, per-region replicas, quarterly compliance digest, category owner reviews.
- Deliverables: Redis integration, replica routing, compliance report generator, governance dashboard.
- Dependencies: Phase 4.
- Priority: P2. Complexity: H.
- Validation: read SLOs met under 10k RPS load; signed compliance report produced.

### Phase 6 | Distributed configuration service & GitOps (2027+)
- Objectives: extract into gRPC Configuration Service with sidecar cache; GitOps flow for declarative changes.
- Deliverables: `config-service` binary, sidecar library, Git-based promotion pipeline.
- Priority: P3. Complexity: H.
- Validation: dual-write parity for 30 days; cutover with zero-downtime.

---

## 23. Future Readiness

- **Central Configuration Service**: current module boundary maps 1:1 to a future gRPC service; no domain leakage into consumers thanks to the resolver abstraction.
- **Distributed configuration**: sidecar cache per pod; L2 Redis regional; eventual consistency with epoch-based reconciliation.
- **Multi-region**: writes to primary, async fan-out to region replicas; per-region kill switches.
- **Configuration as Code**: registry defaults declared in TypeScript; migrations seed DB; drift-check enforces parity.
- **GitOps**: import/export uses the same signed format as Git-managed declarative sources; PRs propose change requests.
- **AI-based recommendations**: analytics on setting usage + flag lift feeds a recommender that proposes rollout percentages or deprecations.
- **Enterprise policy engine**: OPA/Rego integration to evaluate proposed changes against tenant/org policies before apply.
- **Dynamic runtime policies**: policy-as-data stored as settings; evaluator hot-reloads via the same event bus.
- **Cross-environment synchronization**: signed promotion pipeline (dev → staging → prod) with human gate.
- **Enterprise governance**: category ownership, review cadence, SLA on approvals, quarterly access recertification | all first-class in the model.

---

### Appendix A | Design decision justifications

- **Typed jsonb + JSON Schema over per-type columns**: preserves flexibility for future setting types without migrations, while validation stays strict. Chosen over EAV (opaque) and per-type tables (rigid, cross-type queries painful).
- **Precedence as pure function**: makes resolution testable and cache-friendly; avoids the classic override-of-override bugs seen when precedence is implicit.
- **Immutable version snapshots at group granularity**: balances storage cost against rollback fidelity; full-tenant snapshots would explode; per-key would fragment rollback UX.
- **Hash-chained audit**: cheaper than blockchain, sufficient for SOC 2 tamper-evidence, and verifiable offline.
- **Postgres LISTEN/NOTIFY today, NATS/Kafka later**: avoids premature infrastructure; migration path is well-known and encapsulated behind the events module.
- **Category-scoped RBAC slugs**: prevents privilege sprawl; delegation model matches module 02 without new primitives.
- **Vault handles instead of secret values**: keeps the settings surface non-sensitive by construction; blast radius of a leak is bounded to handles, not credentials.
- **Epoch-based cache invalidation**: correctness under partition; cheaper than per-key TTLs and safer than pub/sub-only invalidation.
