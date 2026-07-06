# Email Template Management Platform Architecture

Owner: Principal Communication Platform Architecture
Audience: Senior backend, platform, DevEx, security, and SRE engineers
Horizon: 2026 → 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | ESP adapters (Resend, SES, SendGrid, Mailgun) | Redis (future) | MJML + Handlebars/MessageFormat rendering

Related modules: `08-notifications.md`, `00bd-branding.md`, `00be-localization-i18n.md`, `00bc-site-settings.md`, `11-audit.md`, `16-multitenant.md`.

---

## 1. Email Template Platform Overview

### 1.1 Purpose
Provide a single, governed system of record for every transactional and system email the SaaS sends. Templates are versioned, brandable, localizable, multi-tenant, and rendered through a deterministic pipeline that guarantees consistent output across ESPs.

### 1.2 Business goals
- Enable non-engineers (marketing, support, product ops) to author and update email copy safely.
- Guarantee brand and legal consistency across every tenant and locale.
- Reduce time-to-launch of a new transactional message from days to minutes.
- Preserve deliverability by enforcing HTML, accessibility, and CAN-SPAM/GDPR compliance at author time.

### 1.3 Technical goals
- Deterministic rendering: identical `(template_version, locale, brand, variables)` inputs produce byte-identical HTML.
- Zero-downtime template updates via immutable versions and pointer-based publish.
- p95 render < 40 ms; p99 < 120 ms.
- 99.99% render availability; ESP-agnostic delivery.
- Full auditability for SOC 2 / ISO 27001.

### 1.4 Responsibilities
Owns: template CRUD, layouts/components, versioning, approvals, rendering, previews, test sends, import/export, render logs, template-scoped audit.
Does NOT own: delivery transport (Notifications + ESP adapters), suppression lists, subscription preferences, marketing campaign orchestration, contact/segment data, brand tokens themselves (Branding), locale bundles for UI (i18n).

### 1.5 Module boundaries
```
                ┌──────────────────────────┐
                │ Email Template Platform  │
                │  (authoring + rendering) │
                └────────────┬─────────────┘
                             │ RenderedEmail{html,text,subject,meta}
                             ▼
                ┌──────────────────────────┐
                │ Notifications Dispatcher │──► ESP Adapter (Resend/SES/…)
                └──────────────────────────┘
   Branding ─► theme tokens          i18n ─► locale bundles
   Site Settings ─► defaults         Audit ─► write-only sink
```

### 1.6 Integration strategy
The template module exposes a single contract to callers: `render(templateSlug, { tenantId, locale, brandId, variables, context }) → RenderedEmail`. Notifications, billing, auth-email-hook, webhook dispatchers, and future AI/marketplace modules all consume this contract; none of them read template rows directly.

---

## 2. Email Template Domain Model

Aggregate root: **EmailTemplate** (identified by `slug` scoped to `tenant_id`, with the global tenant as fallback). All other entities exist inside or in support of that aggregate.

| Entity | Responsibility |
|---|---|
| EmailTemplate | Logical identity of a message (`user.welcome`, `billing.invoice_paid`). Holds category, ownership, active version pointer, lifecycle state. |
| TemplateCategory | Taxonomy (`transactional`, `system`, `security`, `billing`, `notifications`, `marketing`). Drives RBAC, retention, and unsubscribe rules. |
| TemplateLayout | Reusable outer chrome (header, footer, wrapper, CSS reset). MJML source. Layouts are versioned independently. |
| TemplateSection / TemplateComponent | Composable blocks (`hero`, `cta-button`, `invoice-table`, `divider`) referenced from templates and layouts. |
| TemplateVersion | Immutable snapshot: MJML source, compiled HTML, plaintext, subject, preheader, variable schema, layout ref, component refs, checksum. |
| TemplateVariant | Parallel version used for A/B tests or brand overrides sharing a variable schema. |
| LocalizationBundle | Locale-scoped strings (`en-US`, `de-DE`, …) rendered through ICU MessageFormat 2; links to i18n namespace. |
| BrandTheme | Reference (not copy) into the Branding module — resolves logo, palette, typography, footer legal text. |
| DynamicVariable | Declared input in the version's JSON Schema (`user.first_name`, `invoice.amount_cents`). |
| MergeField | Author-facing token surfaced in the editor, mapped 1:1 to a DynamicVariable path. |
| Placeholder | Author-time preview value used for previews and lint. |
| Attachment | Definition of an attachment slot: name, MIME, size limit, source (`static_asset` / `runtime_url` / `signed_storage`). |
| RenderingEngine | Stateless service that composes layout + template + variables + locale + brand into `RenderedEmail`. |
| ApprovalWorkflow | State machine on TemplateVersion (`draft → in_review → approved → published`). |
| AuditRecord | Append-only entry with actor, before/after diff, hash-chained per template. |

Invariants:
- A published template MUST have exactly one active `TemplateVersion` per (locale, brand) combination; unresolved combinations fall back deterministically.
- Version content is immutable after `published`. Edits create a new version.
- Variable schema is a superset of everything referenced in MJML, subject, and plaintext (enforced at save).

---

## 3. Template Hierarchy

Precedence (highest wins) during resolution:
1. Workspace override (optional, enterprise only)
2. Tenant template
3. Brand template (within tenant)
4. Global platform template (tenant = `platform`)

Lifecycle states on a template + its versions:
```
                ┌────────┐  submit   ┌───────────┐  approve  ┌──────────┐  publish  ┌───────────┐
Draft ────────► │ draft  │ ────────► │ in_review │ ────────► │ approved │ ────────► │ published │
                └────────┘           └─────┬─────┘           └────┬─────┘           └─────┬─────┘
                                           │ reject               │ recall               │ archive
                                           ▼                      ▼                      ▼
                                      changes_requested        draft                  archived
```
- **Global** templates are seeded by the platform; tenants may inherit or fork.
- **Localized** templates are locale-specific overlays of the same version; missing locales fall back through `xx-YY → xx → default_locale`.
- **Version history** is fully retained; `published_version_id` is a pointer that flips atomically.
- **Archived** templates remain renderable for historical replays (audit/legal) but cannot be sent for new events.

---

## 4. Template Features

- **Visual editor** — block-based composer built on MJML components; each block maps to a `TemplateComponent`.
- **HTML/MJML editor** — Monaco-based source view with schema-aware autocomplete for variables, brand tokens, and i18n keys.
- **Plaintext version** — auto-derived from MJML with author override; required for deliverability.
- **Reusable layouts** — header/footer/wrapper stored as versioned MJML with well-defined slots (`{{content}}`, `{{preheader}}`).
- **Reusable components** — versioned MJML fragments referenced by `<mj-include>`. Component upgrades are opt-in per template version.
- **Dynamic variables** — declared in a JSON Schema on each version; unknown/missing variables produce lint errors, not runtime failures.
- **Conditional rendering** — `{{#if}} / {{#unless}} / {{#switch}}` with safe expression grammar (no arbitrary JS).
- **Loops** — `{{#each items}}` over declared array variables with maximum iteration guard.
- **Attachments** — declared per template; resolved at render (static asset, signed Storage URL, or runtime handle passed by caller).
- **Dark mode** — mandatory `@media (prefers-color-scheme: dark)` block; palette resolved from Branding dark tokens.
- **Accessibility** — WCAG 2.2 AA: semantic tables, `role="presentation"` on layout tables, `alt` on all `<img>`, minimum contrast enforced by lint.

---

## 5. Rendering Engine

Pipeline (pure function, no side effects except metrics + optional cache write):
```
resolve(template, tenant, brand, locale)
   → load(TemplateVersion, LayoutVersion, ComponentVersions, LocaleBundle, BrandTokens)
   → validate(variables against version schema)
   → interpolate(MessageFormat/ICU for locale strings)
   → expand(Handlebars conditionals + loops in whitelisted grammar)
   → compose(layout ← template ← components)
   → mjml→html + juice (inline CSS) + html-minifier
   → derive plaintext (html-to-text) unless overridden
   → sign(preview links, unsubscribe token)
   → return RenderedEmail { subject, preheader, html, text, headers, attachments, meta }
```

Key rules:
- **Variable resolution** is strict-by-default; fallback values must be declared in the schema (`default`).
- **Localization** uses ICU MessageFormat 2 for plurals/gender/select; runtime formatting via `Intl.*`.
- **Brand injection** happens through CSS custom properties emitted in the layout `<style>`; tokens resolved from Branding at render time.
- **Conditional blocks / loops** are compiled to a safe AST; no `eval`, no template-side function calls.
- **Formatting helpers** are a fixed whitelist (`formatDate`, `formatCurrency`, `formatNumber`, `pluralize`, `titleCase`, `truncate`).
- **Fallback values** are used only when the variable is declared optional; otherwise render fails with `MISSING_REQUIRED_VARIABLE`.
- **Validation** occurs both at save time (author lint) and render time (schema check).
- **Preview mode** renders with `PlaceholderValues` and marks the result `x-preview: true` (never dispatched).

Determinism: given identical inputs, the engine produces byte-identical HTML. This underpins caching and diffing.

---

## 6. Workflow Management

State machine per TemplateVersion:
| State | Enter action | Exit conditions |
|---|---|---|
| draft | `create/update` | submit → in_review; discard |
| in_review | reviewer assigned | approve, request_changes, recall |
| changes_requested | reviewer feedback | resubmit (→ in_review) |
| approved | quorum met | publish, recall |
| published | pointer flipped | archive, superseded (new publish) |
| archived | admin | restore (as draft copy) |

- **Approval rules** are per-category: `transactional` requires 1 reviewer; `billing`/`security` require 2 (four-eyes); `marketing` (future) requires legal sign-off.
- **Rollback** flips `published_version_id` back to a prior version; audit-logged; new version row is not created.
- **Scheduling** is expressed as `publish_at`; a cron worker performs the pointer flip.
- **Version comparison** shows unified diff of MJML, subject, preheader, and variable schema.

---

## 7. Relationships

| Module | Direction | Contract |
|---|---|---|
| Notifications | Notifications → Templates | Calls `render()`; consumes `RenderedEmail`. Never mutates templates. |
| Branding | Templates → Branding | Reads resolved theme tokens for `(tenant, brand)`. |
| Localization | Templates → i18n | Reads locale bundles + fallback chain. |
| Users | Templates → Users | Reads actor identity for authoring/approvals only. |
| Organizations / Tenants | Templates → Tenants | Enforces `tenant_id` scoping; global fallback. |
| Billing / Payments | Billing → Templates | Consumes render output for invoices, receipts, dunning. |
| Dashboard | Dashboard → Templates | Surfaces render/publish metrics. |
| Analytics | Templates → Analytics | Emits usage + performance events. |
| Administration | Admin → Templates | Cross-tenant CRUD + governance. |
| Future AI Platform | AI → Templates | Suggests copy/subject/variants via a separate suggestion API; never writes directly to `published`. |

---

## 8. REST API Architecture

Base: `/api/v1/email-templates`. All endpoints require Supabase JWT + tenant scope. Mutations require `Idempotency-Key`.

| Verb | Path | Purpose | Permission |
|---|---|---|---|
| GET | `/templates` | List (filters: category, status, locale) | `email_templates.read` |
| GET | `/templates/:id` | Read with active version | `email_templates.read` |
| POST | `/templates` | Create template + first draft version | `email_templates.write` |
| PATCH | `/templates/:id` | Update metadata (name, category, description) | `email_templates.write` |
| DELETE | `/templates/:id` | Soft-delete (archive) | `email_templates.admin` |
| GET | `/templates/:id/versions` | List versions | `email_templates.read` |
| POST | `/templates/:id/versions` | Create new draft version | `email_templates.write` |
| POST | `/templates/:id/versions/:vid/submit` | draft → in_review | `email_templates.write` |
| POST | `/templates/:id/versions/:vid/approve` | approve version | `email_templates.approve` |
| POST | `/templates/:id/versions/:vid/publish` | flip active pointer | `email_templates.publish` |
| POST | `/templates/:id/rollback` | publish an older version | `email_templates.publish` |
| POST | `/templates/:id/preview` | render with placeholder or supplied variables | `email_templates.read` |
| POST | `/render` | server-to-server render (called by Notifications) | `email_templates.render` (service role) |
| POST | `/templates/:id/test-send` | send preview to allow-listed recipients | `email_templates.write` |
| POST | `/import` | import MJML/JSON bundle | `email_templates.admin` |
| GET | `/templates/:id/export` | export bundle (MJML + schema + locales) | `email_templates.admin` |
| GET | `/templates/:id/audit` | audit log | `email_templates.admin` |

Server-to-server rendering runs as a Supabase Edge Function (`render-email`) that is JWT-gated to the service role of internal callers.

---

## 9. Database Design

All tables in `public`, tenant-scoped (`tenant_id NOT NULL` with default `platform` tenant). Every table ships with `GRANT` + `ENABLE RLS` + policies in the same migration.

```sql
email_template_categories(id, slug UNIQUE, name, retention_days, requires_unsubscribe bool)

email_templates(
  id uuid PK,
  tenant_id uuid NOT NULL REFERENCES tenants,
  slug text NOT NULL,
  category_id uuid REFERENCES email_template_categories,
  name text, description text,
  status text CHECK (status IN ('active','archived')) DEFAULT 'active',
  published_version_id uuid NULL,
  created_by uuid, created_at timestamptz, updated_at timestamptz,
  UNIQUE (tenant_id, slug)
)

email_template_layouts(id, tenant_id, slug, latest_version_id, ...)
email_template_layout_versions(id, layout_id, mjml, checksum, created_at, created_by)

email_template_components(id, tenant_id, slug, latest_version_id, ...)
email_template_component_versions(id, component_id, mjml, variables_schema jsonb, checksum, ...)

email_template_versions(
  id uuid PK,
  template_id uuid REFERENCES email_templates ON DELETE CASCADE,
  version_number int NOT NULL,
  layout_version_id uuid,
  component_version_ids uuid[],
  mjml_source text,
  html_compiled text,
  text_compiled text,
  subject text,
  preheader text,
  variables_schema jsonb NOT NULL,           -- JSON Schema
  placeholder_values jsonb,
  checksum text NOT NULL,                    -- sha256 over normalized inputs
  state text CHECK (state IN ('draft','in_review','changes_requested','approved','published','archived')),
  created_by uuid, created_at timestamptz,
  UNIQUE (template_id, version_number)
)

email_template_variants(id, version_id, key, mjml_source, subject, ...)

email_template_localizations(
  id, template_version_id, locale text,
  subject text, preheader text, strings jsonb,
  UNIQUE (template_version_id, locale)
)

email_template_variables(
  id, template_version_id, path text, type text, required bool,
  default_value jsonb, description text,
  UNIQUE (template_version_id, path)
)

email_template_attachments(
  id, template_version_id, name, mime_type, source_type,
  source_ref text, max_bytes int
)

email_template_approvals(
  id, template_version_id, actor_id, action text,
  comment text, created_at
)

email_template_render_logs(
  id bigserial, tenant_id, template_id, version_id,
  locale, brand_id, request_id text,
  status text, error_code text, error_detail text,
  render_ms int, html_bytes int, created_at
) PARTITION BY RANGE (created_at)  -- monthly

email_template_audit(
  id, tenant_id, template_id, actor_id, action, before jsonb, after jsonb,
  prev_hash text, hash text, created_at
)
```

Indexes:
- `email_templates (tenant_id, slug)`, `(tenant_id, category_id)`.
- `email_template_versions (template_id, state)`, `(template_id, version_number DESC)`.
- `email_template_localizations (template_version_id, locale)`.
- `email_template_render_logs (tenant_id, template_id, created_at DESC)` per partition; BRIN on `created_at`.

RLS:
- Tenant scope enforced on every table (`tenant_id = current_setting('app.tenant_id')::uuid` OR global).
- Read = `email_templates.read`; write states restricted to matching permission slug.
- Render logs and audit are insert-only from server; select restricted to `email_templates.admin`.

---

## 10. Folder Structure

Backend (Supabase Edge Functions + shared modules):
```
supabase/functions/
  email-templates-api/            # REST facade for CRUD + workflow
  render-email/                   # server-to-server render endpoint
  publish-scheduler/              # cron: publish scheduled versions
  test-send/                      # rate-limited preview sender
  _shared/
    email-templates/
      controllers/                # HTTP handlers → services
      services/                   # application services (Clean Arch)
      repositories/               # Supabase data access
      entities/                   # domain types (Template, Version, …)
      dto/                        # request/response schemas (Zod)
      validators/                 # JSON Schema + MJML lint + a11y lint
      middleware/                 # auth, tenant, idempotency, rbac
      renderer/                   # pure rendering pipeline
        engine.ts
        mjml.ts
        interpolate.ts
        helpers/                  # whitelisted formatting helpers
        cache.ts
      editor/                     # server-side compile for preview
      layouts/                    # seed layouts + loaders
      components/                 # seed components + loaders
      preview/                    # placeholder + preview URL signing
      workflow/                   # approval state machine
      events/                     # domain events + publishers
      routes/                     # route registrations
      config/                     # limits, feature flags, ESP config
      tests/                      # unit + integration harnesses
    shared/                       # cross-module utils (auth, logger, …)
```

Frontend:
```
src/modules/email-templates/
  pages/                          # list, detail, editor, versions, approvals
  components/                     # editor blocks, diff viewer, preview iframe
  hooks/                          # useTemplates, useVersion, useRenderPreview
  api/                            # typed client for the REST facade
  state/                          # React Query keys + mutations
  utils/                          # placeholder resolvers, lint helpers
```

Purpose per directory:
- `controllers/` translate HTTP to service calls; no domain logic.
- `services/` orchestrate use cases (create version, submit, publish).
- `repositories/` are the only place `supabase-js` runs for this module.
- `entities/` and `dto/` keep transport and domain separate.
- `renderer/` is pure and unit-testable without a database.
- `workflow/` centralizes the state machine to avoid scattered checks.
- `events/` emits CloudEvents consumed by Notifications, Analytics, Audit.

---

## 11. Validation Rules

- **Template names / slugs**: slug `^[a-z0-9]+(?:[._-][a-z0-9]+)*$`, ≤ 120 chars, unique per tenant.
- **Variables**: JSON Schema Draft 2020-12; paths dot-notated; every `{{var}}` in MJML/subject/plaintext MUST appear in schema.
- **Merge fields**: whitelisted grammar; unresolved fields fail lint.
- **Layouts**: must expose `{{content}}` slot; MJML must compile; components referenced must exist and be published.
- **HTML**: MJML output passed through sanitizer (`DOMPurify`-equivalent Deno port); disallow `<script>`, `<iframe>`, `on*` attributes, `javascript:` URLs; enforce max size 102 KB (Gmail clip threshold) with warning.
- **Localization**: every published locale must satisfy the version's key set; missing keys are hard errors for `required=true` strings.
- **Attachments**: MIME whitelist, per-attachment ≤ 10 MB, total ≤ 20 MB; virus scan hook (future) before send.
- **Scheduling**: `publish_at` must be in the future, ≤ 90 days out, aligned to a valid tenant timezone.
- **Accessibility lint**: minimum contrast 4.5:1 for body text, all `<img>` require `alt`, no text-in-image for critical CTAs.

---

## 12. Security

- **RBAC** slugs: `email_templates.{read,write,approve,publish,admin,render}`. `render` is granted only to service roles.
- **Template permissions** are category-aware; e.g., only `billing.admin` can approve `billing` templates.
- **HTML sanitization** happens on MJML compile output and again pre-send.
- **Tenant/organization isolation** enforced by RLS + `app.tenant_id` GUC; render service loads only rows for the caller's tenant.
- **Audit logging** is append-only, hash-chained per template (`hash = sha256(prev_hash || row)`), tamper-evident.
- **Secure rendering**: template grammar is a whitelisted AST — no `eval`, no arbitrary function calls, no filesystem/network access from helpers.
- **OWASP alignment**:
  - A01 broken access control → RLS + slug checks.
  - A03 injection → schema-validated variables, sanitized HTML, parameterized SQL.
  - A05 misconfig → default-deny policies; RLS enabled at migration time.
  - A07 identification failures → all mutations require authenticated actor + audit row.
  - A08 integrity failures → immutable versions + checksum + hash-chained audit.
- **Secrets** (ESP API keys, signing keys) live in Lovable Cloud secrets; never in template rows.
- **Preview/unsubscribe URLs** are HMAC-signed with `EMAIL_LINK_SIGNING_KEY`; expire ≤ 7 days for previews.

---

## 13. Performance

- **Template cache**: `(template_id, version_id, locale, brand_id)` → compiled HTML segment cached in Redis (future) / in-memory LRU (today); invalidated on publish.
- **Render cache**: for pure templates (no per-user variables), cache full render for TTL 5 min.
- **Lazy loading** of layouts/components: fetched only when a version references them.
- **Asset optimization**: images referenced via CDN with automatic width/format negotiation; inlined CSS via juice; HTML minified.
- **Queue rendering**: bulk sends (>100 recipients) enqueue to Notifications queue where the renderer runs in worker pool.
- **Database indexing**: see §9; render logs partitioned monthly with BRIN.
- **Compression**: gzip/br at CDN and edge function response.
- **Horizontal scaling**: rendering is stateless — scale edge function concurrency; queue workers scale independently per tenant.

Targets: p50 render 15 ms · p95 40 ms · p99 120 ms · cache hit ratio ≥ 85% for transactional templates.

---

## 14. Monitoring

Metrics (Prometheus-style names):
- `email_template_render_ms` (histogram, labels: `tenant, template, locale, status`).
- `email_template_render_total{status}`.
- `email_template_render_cache_hit_ratio`.
- `email_template_delivery_success_ratio` (from Notifications join).
- `email_template_render_errors_total{code}`.
- `email_template_usage_total{template}` (author-visible).
- `email_template_approval_latency_seconds` (submit → approve).
- `email_template_queue_depth` and `queue_age_seconds`.
- `email_template_locale_coverage_ratio{template}`.
- `email_template_system_up` for health probes.

Alerts:
- Render error rate > 1% for 5 min.
- Delivery success < 98% for any category for 15 min.
- Approval latency p95 > 24 h for `transactional`.
- Queue backlog > 10 000 or age > 5 min.
- Locale coverage < 100% on a published template with mandatory locales.

---

## 15. Logging & Auditing

- **Template logs** — structured JSON: `template_id`, actor, action, diff summary.
- **Render logs** — one row per render (see §9). Sampled at 100% for failures, 10% for successes to keep volume bounded; full trace on `x-debug: true`.
- **Approval logs** — persisted in `email_template_approvals`.
- **Publishing logs** — recorded in audit with `action='publish'` and previous/next `published_version_id`.
- **Security logs** — auth failures, RBAC denials, sanitizer rejections routed to central SIEM sink.
- **Delivery logs** — owned by Notifications; joined by `request_id`.
- **Audit logs** — hash-chained per template, immutable, SOC 2 evidence-grade.
- **Compliance logs** — GDPR/CAN-SPAM proof: unsubscribe link presence, sender identification, opt-out honoring events.

Retention: render logs 90 days, audit logs 7 years, security logs 1 year.

---

## 16. Event-Driven Architecture

All events published as CloudEvents 1.0 on the platform bus (Postgres `LISTEN/NOTIFY` today, NATS/Kafka future).

| Event | Producer | Consumers |
|---|---|---|
| `email_template.created` | API | Analytics, Audit |
| `email_template.updated` | API | Audit, Cache invalidator |
| `email_template.version.submitted` | Workflow | Notifications (reviewers), Audit |
| `email_template.version.approved` | Workflow | Notifications, Audit |
| `email_template.version.rejected` | Workflow | Notifications, Audit |
| `email_template.published` | Workflow | Cache invalidator, Analytics, Audit, Preview refresher |
| `email_template.archived` | API | Cache invalidator, Analytics, Audit |
| `email_template.render.requested` | Renderer | Analytics (sampled), Tracing |
| `email_template.render.completed` | Renderer | Analytics, Notifications (dispatch) |
| `email_template.test_email.sent` | Test-send | Audit, Notifications |

Consumers are decoupled and idempotent (dedup by CloudEvent `id`).

---

## 17. Integration Strategy

- **Notifications** — only caller of `POST /render` for outbound email; owns dispatch/ESP + retries + suppression.
- **Branding** — supplies resolved theme JSON; template renderer never reads Branding tables directly.
- **Localization** — supplies locale bundle keyed by `template_slug + locale`.
- **Users** — provides actor identity + display for audit; SCIM changes never mutate templates.
- **Organizations / Tenants** — supplies `tenant_id` scoping and template hierarchy fallback.
- **Dashboard** — reads `email_template_usage_total`, `approval_latency`, top failures.
- **Billing / Payments** — call `render()` for invoices, receipts, dunning, refunds; templates in `billing` category with 2-reviewer gate.
- **Analytics** — consumes render events for per-tenant reporting.
- **Administration** — cross-tenant governance UI, forced archival, seed template distribution.
- **Future AI Platform** — reads templates + variable schemas to propose new copy/subjects/variants via `POST /suggest`; writes only to `draft` state, never `published`.

---

## 18. Testing Strategy

- **Unit** — renderer helpers, MJML compile, schema validation, workflow transitions, sanitizer allow/deny.
- **Integration** — full pipeline against a seeded tenant: create → submit → approve → publish → render → assert byte-identical.
- **Rendering** — golden-file snapshots per `(template, locale, brand)`; regressions block CI.
- **Localization** — parity tests: every published locale renders without missing keys and passes accessibility lint.
- **Approval workflow** — state-machine tests covering all transitions and RBAC denials.
- **Performance** — k6 render benchmarks; 5k rps sustained; assert p95/p99 targets.
- **Security** — sanitizer fuzzing (script injection, event handlers, data URIs); RLS matrix (tenant A cannot read/write tenant B).
- **Regression** — cron replay of last N production renders against new engine builds; diff must be empty or explicitly approved.

---

## 19. Scalability

- **Millions of templates** — slug-indexed, tenant-partitioned; expected active < 100k per tenant; hard cap enforced.
- **Billions of renders** — engine is stateless; renderer horizontally scales; caches absorb hot paths.
- **Enterprise customers** — dedicated tenant, isolated cache namespace, optional dedicated worker pool.
- **Multi-tenant** — RLS + `tenant_id` on every table; global fallback via `tenant_id = platform`.
- **Global regions** — render nearest to caller (edge function region); template metadata replicated read-only to region caches; writes go to primary.
- **Horizontal scaling** — API, renderer, queue workers scale independently; no sticky sessions.
- **Distributed rendering** — worker pool consumes from partitioned queue keyed by `tenant_id` to preserve per-tenant fairness.
- **Microservices migration** — clean-architecture boundaries let renderer, workflow, and API extract into separate services (gRPC contract already implied by the internal `render()` interface).

---

## 20. Common Anti-Patterns

| Anti-pattern | Why it fails | Correct approach |
|---|---|---|
| Hardcoded templates in code | Cannot iterate without deploy; no audit; no localization | Store in DB with versioning + workflow |
| No versioning / mutate in place | Silent regressions; unable to rollback | Immutable versions + pointer-based publish |
| Weak variable validation | Runtime failures land in customer inboxes | JSON Schema at save time + strict render |
| Poor HTML structure (divs everywhere) | Breaks in Outlook/Gmail dark mode | MJML source → semantic table output |
| Ignoring accessibility | Legal risk; poor UX; deliverability signals | A11y lint blocking publish |
| No localization strategy | Fork explosion; drift between locales | Locale bundles overlay one version |
| No preview system | Authors ship blind; increased bug rate | Deterministic preview with placeholder values |
| Weak approval workflow | Anyone can push to production | Category-based approvals + audit trail |
| Rendering coupled to ESP | Vendor lock-in; can't A/B ESPs | Renderer returns `RenderedEmail`; ESP is downstream |
| Storing secrets in templates | Leakage via previews/exports | Use runtime handles; never embed secrets |

---

## 21. Enterprise Best Practices

- **Email architecture** — separate authoring, rendering, and delivery concerns; single render contract.
- **Template design** — MJML source, ≤ 102 KB output, `<600 px` width, plaintext parity.
- **Brand consistency** — tokens from Branding; no hardcoded colors/fonts in templates.
- **Localization** — plan for RTL and pluralization from day one; treat `en-US` as one locale among many.
- **Performance** — cache aggressively at the pure-function boundary; measure per template.
- **Security** — sanitize twice (compile + send); sign every user-facing URL; audit every change.
- **Scalability** — stateless renderers, partitioned queues, per-tenant quotas.
- **Maintainability** — Clean Architecture; renderer independent of Supabase and HTTP.
- **DevEx** — CLI to lint/preview/export templates locally; typed client generated from OpenAPI.
- **Operational excellence** — dashboards per category, weekly review of top render errors, quarterly locale coverage audits.

---

## 22. Implementation Roadmap

### Phase 1 — Foundation (Weeks 1-3)
- Objectives: schema, RLS, seed layouts/components, basic CRUD.
- Deliverables: `email_templates`, `_versions`, `_localizations`, `_variables`, `_audit`; REST facade for read/write; MJML compile pipeline.
- Dependencies: Branding tokens contract, i18n bundle contract.
- Priority: Critical. Complexity: Medium.
- Validation: create → save → compile → preview.

### Phase 2 — Renderer & Notifications integration (Weeks 4-6)
- Objectives: deterministic render pipeline, cache, Notifications consumes it.
- Deliverables: `render-email` edge function, LRU cache, `RenderedEmail` contract, render logs.
- Priority: Critical. Complexity: High.
- Validation: golden-file snapshots pass; p95 < 40 ms.

### Phase 3 — Workflow, versioning, approvals (Weeks 7-9)
- Objectives: state machine, approvals, publish/rollback, scheduled publish.
- Deliverables: workflow module, approval UI, diff viewer, scheduler cron.
- Priority: High. Complexity: Medium.
- Validation: full workflow tests green; audit chain verifiable.

### Phase 4 — Localization, branding, dark mode, a11y (Weeks 10-12)
- Objectives: locale overlays, brand token injection, dark palette, a11y lint.
- Deliverables: locale editor, brand preview toggle, a11y linter blocking publish.
- Priority: High. Complexity: Medium.
- Validation: parity tests + WCAG 2.2 AA checks.

### Phase 5 — Observability, import/export, admin governance (Weeks 13-15)
- Objectives: metrics, dashboards, alerting, MJML/JSON bundle I/O, cross-tenant admin.
- Deliverables: Prometheus metrics, Grafana dashboards, import/export API, admin console.
- Priority: High. Complexity: Medium.
- Validation: SOC 2 evidence pack generated from audit + logs.

### Phase 6 — Scale-out, distributed rendering, AI hooks, AMP (2027+)
- Objectives: dedicated render service (gRPC), regional caches, AI suggestion API, AMP email + advanced A/B.
- Deliverables: render service extraction, cross-region replication, `POST /suggest`, AMP MIME support, A/B allocator.
- Priority: Medium. Complexity: High.
- Validation: 5k rps sustained; AI suggestions land in `draft` only; AMP validates against Google validator.

---

## 23. Future Readiness

- **AI-assisted generation** — subject/body/variant suggestions from tenant tone-of-voice profile; always land in `draft` for human approval.
- **Visual drag-and-drop builder** — block palette bound to `TemplateComponent` registry; produces MJML.
- **Component marketplace** — publish/consume shared components across tenants with signed provenance.
- **Smart personalization** — variable resolvers can pull from CDP/feature store with strict PII policy.
- **Predictive content optimization** — historical performance feeds subject-line/preheader recommendations.
- **AMP email** — parallel MIME part; validator hook in publish workflow.
- **Advanced A/B testing** — variant allocator with Bayesian stopping, wired through Notifications dispatch metadata.
- **Cross-channel templates** — same content graph renders to SMS/push/in-app via alternate renderers sharing the variable schema.
- **Enterprise content governance** — legal review states, retention policies per category, regional data residency.
- **Headless communication platform** — expose the render contract as a public API for customer-owned dispatch pipelines.
