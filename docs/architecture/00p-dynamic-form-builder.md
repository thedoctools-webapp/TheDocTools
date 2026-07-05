# 00p. Dynamic Form Builder Architecture

Status: Architectural blueprint. No implementation code. Sibling to 00-series blueprints. Cross-references: 00c (database), 00d (data model), 00e (service layer), 00f (REST API), 00g (validation), 00h (exceptions), 00i (logging), 00j (queues), 00k (statistics), 00l (activity), 00m (health), 00n (modules), 00o (categories), 02 (RBAC), 04 (CMS), 05 (files), 11 (audit), 16 (multi-tenancy).

---

## 1. Dynamic Form Builder Overview

### 1.1 Purpose
Provide a **schema-driven, low-code form engine** that renders, validates, submits, and versions any form on the platform from JSON metadata — with zero application redeploys. Forms are first-class domain objects, not React files.

### 1.2 Business Value
- Non-engineers ship forms (surveys, intake, settings) in minutes.
- Feature velocity: new modules reuse the engine instead of coding forms.
- White-label and per-tenant customization without forks.
- Auditability of every schema and submission for compliance (GDPR, SOC2, HIPAA-ready).

### 1.3 Technical Value
- One rendering + validation pipeline replaces N bespoke forms.
- Uniform RBAC, i18n, telemetry, and error semantics.
- Extractable bounded context (00n) — engine, storage, and runtime are independently evolvable.
- Server-authoritative validation eliminates entire classes of trust-the-client bugs.

### 1.4 Low-Code Philosophy
- **Schema is source of truth**; UI editor and code SDK both produce the same JSON.
- **Configuration over code**: 95% of forms need no custom component.
- **Progressive disclosure**: simple forms in the visual builder; complex ones via schema + typed extension points.

### 1.5 Reusability
- Field library, layout primitives, validators, and conditional expressions are shared across every module.
- Templates and partial schemas (`$ref`) enable composition.

### 1.6 Extensibility
- Custom field types registered via module manifest (00n).
- Custom validators and data-source providers pluggable at runtime.
- Sandboxed expression language for conditional logic — no arbitrary JS execution.

### 1.7 Supported Use Cases
CRUD forms, wizards, settings panels, filters/search, surveys, feedback, approvals, imports, registration/profile, billing checkout, marketplace listings, workflow inputs, plugin config screens.

---

## 2. Overall Architecture

Clean Architecture layering; module boundary per 00n.

```
┌──────────────────────────────────────────────────────────────────┐
│ Frontend                                                          │
│  Builder UI (drag/drop) ── SchemaEditor ── JSON Schema             │
│  Runtime <FormRenderer schema={...} value={...} onSubmit=... />    │
│  Field Registry · Layout Primitives · Expression Evaluator (sbx)   │
└──────────────────────┬───────────────────────────────────────────┘
                       │  /api/v1/forms/*   /api/v1/forms/:id/submit
┌──────────────────────▼───────────────────────────────────────────┐
│ Backend  Controllers → FormService · ValidationService ·          │
│           SubmissionService · VersionService · TemplateService     │
│  Zod (00g) · Policies (02) · Outbox → Events (00l/11/00k)         │
└──────────────────────┬───────────────────────────────────────────┘
                       │
┌──────────────────────▼───────────────────────────────────────────┐
│ PostgreSQL  forms · form_versions · form_fields (denorm cache) ·  │
│  form_submissions · form_submission_values · form_templates ·     │
│  form_data_sources · RLS + GRANTs (02, cloud-db-workflow)         │
└──────────────────────┬───────────────────────────────────────────┘
                       │
     ┌─────────────────┼──────────────────┬────────────────┐
     ▼                 ▼                  ▼                ▼
 Activity(00l)    Audit(11)         Analytics(00k)    Queue(00j)
 form.published   diff snapshots    submission stats  webhooks, email,
                                                       workflow triggers
```

- **REST APIs** exposed via 00f; edge functions handle write-heavy submissions with rate limiting.
- **Validation Engine** runs identically in browser (fast feedback) and server (authoritative) using the same schema (§8).
- **Auth/RBAC**: gate builder actions and per-form/per-field visibility (02, §10).
- **Dashboard**: `/admin/forms` for builder, `/admin/forms/:id/submissions` for review.
- **Notifications (08)**: submissions trigger email/push via subscriptions.
- **Activity Timeline (00l)** & **Audit (11)**: every mutation emits events; audit stores diffs.
- **Analytics (00k)**: rollups for submission funnel, drop-off per field, validation error hotspots.
- **Workflow (future)**: submission events feed the workflow engine as triggers.
- **Plugins**: register field types, validators, and data sources through the module manifest (00n).

---

## 3. Form Lifecycle

State machine: `draft → in_review → published → (archived | superseded)`; independent soft-delete overlay.

- **Creation**: `POST /forms` creates a `forms` row + `form_versions` v1 (`draft`).
- **Draft**: mutable via `PATCH /forms/:id/versions/:v`; not renderable outside builder/preview.
- **Configuration**: fields, layout, validators, conditions, permissions, i18n all edited in the draft version.
- **Validation**: server compiles the draft into an internal AST; rejects with structured errors before publish.
- **Preview**: `/forms/:id/preview?version=draft` renders with fake data + test personas (role/permission simulation).
- **Testing**: named test cases stored in `form_versions.test_cases`; run in CI-like harness (§18).
- **Publishing**: `POST /forms/:id/versions/:v/publish` — atomic swap; previous `published` becomes `superseded`; emits `forms.form.published`.
- **Editing**: creates a new draft branched from the current `published` version (immutable history).
- **Versioning**: SemVer per form (`major.minor.patch`); breaking field changes bump major (§13).
- **Archiving**: hides from pickers, blocks new submissions, preserves existing.
- **Restoring**: undo archive/soft-delete within retention window.
- **Deletion**: soft delete → retention (default 90d) → purge job (00j); submissions handled per data-retention policy (may outlive form).

---

## 4. Form Types

Type is metadata on `forms.form_type`, driving default layout, permissions, and lifecycle hooks. Engine core is identical.

| Type | Purpose | Notes |
|---|---|---|
| `create` | Insert a new domain entity | Binds to a target resource collection. |
| `edit` | Update existing entity | Requires entity loader + optimistic lock. |
| `registration` | Sign-up | Integrates with Supabase Auth. |
| `profile` | User self-service | Auto-loads `auth.uid()` scope. |
| `settings` | Config panels | Persists to `settings` (12) with schema validation. |
| `search` | Query composition | Emits query DSL, not a submission. |
| `filter` | List filters | Same as search, scoped to a table view. |
| `approval` | Approve/reject | Triggers workflow states. |
| `survey` | Multi-question | Anonymous submission optional. |
| `feedback` | Free-form input | Rate-limited + spam-checked. |
| `wizard` | Multi-step | Server-side step state, resumable. |
| `import` | File-driven bulk create | Queue-backed (00j), per-row validation. |
| `billing` (future) | Checkout, plan changes | Integrates with 07. |
| `marketplace` (future) | Listing intake | Integrates with 14. |
| `custom` | Anything else | Registered by plugin/module. |

---

## 5. Form Schema

Canonical JSON schema stored in `form_versions.schema jsonb`. Every field explained.

| Field | Type | Purpose |
|---|---|---|
| `id` | bigint | Internal FK. |
| `uuid` | uuid v7 | External stable identifier. |
| `tenant_id` | uuid | Multi-tenant scope (16); null for global system forms. |
| `name` | text | Human name, localized via `i18n`. |
| `slug` | text | Unique per `(tenant, module)`; drives URLs. |
| `description` | text | Editorial description. |
| `module` | text | Owning module (00n) — governs permissions and event routing. |
| `form_type` | enum | See §4. |
| `version` | text | Active SemVer of the published version. |
| `status` | enum | `draft | in_review | published | archived`. |
| `layout` | object | Root layout node (§7). |
| `sections[]` | array | Ordered logical groupings; each has `id`, `title`, `visibility`. |
| `rows[]` / `columns[]` | array | Grid primitives inside a section. |
| `fields[]` | array | Field definitions (§6); each has `id`, `name`, `type`, `label`, `props`, `default`, `binding`. |
| `validation_rules[]` | array | Per-field + cross-field rules (§8). |
| `conditional_rules[]` | array | Show/hide/enable/require/compute expressions (§9). |
| `permissions` | object | Per-field/section RBAC slugs and roles (§10). |
| `data_sources[]` | array | Named remote/local sources for selects, autocomplete, computed defaults. |
| `localization` | object | Locale map: `{ locale: { labels, help, options } }`. |
| `theme` | object | Design tokens override (colors, spacing, density). |
| `metadata` | jsonb | Extension bag; not query-indexed. |
| `test_cases` | array | Sample payloads with expected validation results. |
| `created_by` / `updated_by` | uuid | Actors. |
| `created_at` / `updated_at` | timestamptz | Standard timestamps. |
| `published_at` | timestamptz | Publication marker on version. |
| `deleted_at` | timestamptz null | Soft-delete tombstone. |

Design notes:
- **One JSONB payload per version** — atomic snapshots, cheap diffs, straightforward rollback.
- **`form_fields` denormalized cache** — one row per field per version — enables cross-form field search, telemetry joins, and indexed permission checks without opening JSONB.
- **`binding`** decouples field id from persistence path (`profile.first_name`), so the same field can target different entities.

---

## 6. Field Types

Every type registered in a **Field Registry** with: schema (Zod), default `props`, renderer, validator, serializer, permission descriptor, telemetry key. Custom fields plug into the same interface.

| Category | Types | Notes |
|---|---|---|
| Text | `text`, `textarea`, `rich_text`, `markdown`, `code`, `json` | Rich text uses sanitized MDX subset (04). |
| Numeric | `number`, `range`, `rating` | Precision + min/max in props. |
| Contact | `email`, `phone`, `url` | Built-in format validators. |
| Secret | `password` | Never echoed; strength meter optional. |
| Temporal | `date`, `time`, `datetime` | Timezone-aware; ISO 8601 wire format. |
| Boolean | `checkbox`, `switch` | `switch` for settings feel. |
| Choice | `radio`, `select`, `multi_select`, `autocomplete`, `tags` | Static or data-source backed. |
| Platform Pickers | `category`, `user`, `role`, `team` | Query platform APIs with scope. |
| Uploads | `file`, `image`, `video`, `audio`, `document` | Signed URLs via Storage (05); MIME + size caps. |
| Visual | `color`, `signature` | Signature stored as SVG + hash. |
| Structured | `repeater`, `nested_group` | Recursive; depth capped. |
| Advanced | `calculated`, `hidden`, `custom` | Calculated = expression only, never user-editable. |
| Plugin | `plugin:<vendor>.<name>` | Registered via manifest; sandboxed. |

Behavior contract every field implements:
`serialize(value) → JSON`, `deserialize(json) → value`, `validate(value, ctx) → issues[]`, `render(props, ctx) → ReactNode`, `permissionCheck(ctx) → boolean`, `telemetryKey`.

---

## 7. Form Layout Engine

Layout is a tree of typed nodes; the renderer walks the tree, delegating to primitives.

Primitives: `Form → Section → (Tabs | Accordion | Wizard | Panel | Grid) → Row → Column → Field`.

- **Single/Multi Column**: 1–12 column responsive grid.
- **Grid Layout**: CSS Grid with per-breakpoint spans.
- **Cards / Panels**: visual grouping without semantic weight.
- **Tabs / Accordion**: progressive disclosure; visibility rules per tab.
- **Wizard**: server-side step state (`form_submissions.step`); resumable, back/next guards.
- **Sections**: primary grouping; carry titles, help, and permissions.
- **Responsive**: breakpoints `sm/md/lg/xl`; layout nodes accept `spans` per breakpoint.
- **Mobile/Desktop**: same schema; renderer chooses stacked vs. grid based on breakpoint.
- **Accessibility**: WCAG 2.2 AA baseline — semantic HTML, labels linked via `htmlFor`, aria-describedby for help/errors, focus order matches layout order, keyboard-first, prefers-reduced-motion respected.

---

## 8. Validation Engine

Zod is the runtime; schema is compiled from JSON on load and cached. Same compiled validator runs client + server.

- **Built-ins**: `required`, `min/max_length`, `min/max`, `pattern`, `email`, `phone` (E.164), `url`, `date_after/before`, `numeric_step`.
- **Uniqueness**: async check via `data_source` (`GET /uniqueness?field=&value=`) with debounce; server re-verifies before commit.
- **Cross-field**: rules reference other fields (`fields.password_confirm == fields.password`).
- **Custom**: named validator registered in module; receives `(value, ctx)`, returns issues.
- **Server-side**: authoritative; client validation is UX only. `SubmissionService` re-runs the full pipeline.
- **Async**: batched, cancelable, debounced (default 300ms); results cached per session per input.
- **Business rules**: expressed as validator chains + preconditions (e.g., "cannot request refund > 90 days after order").
- **Error format**: unified issue shape `{ path, code, message, severity, params }` propagated to renderer for inline display and to APIs via 00h error envelope.

Justification: single validator source prevents client/server drift, the top cause of "silent data corruption" bugs in low-code platforms.

---

## 9. Conditional Logic

Sandboxed, sideeffect-free expression language (JSONLogic-derived) with a typed context: `{ fields, user, roles, tenant, workflow, now, i18n }`.

Rule shape:
```
{ when: <expression>, effect: "show|hide|enable|disable|require|optional|set", target: "<field_id|section_id>", value?: <expression> }
```

- **Show/Hide**: renderer skips the node; unrendered fields are excluded from submission.
- **Enable/Disable**: rendered but read-only; retains value.
- **Conditional Sections**: same rule engine at section granularity.
- **Calculated Values**: `set` effect on calculated fields; recomputed on dependency change.
- **Dependencies**: computed at compile time; renderer subscribes each target to its deps for O(1) re-eval.
- **Nested**: expressions support boolean composition and short-circuit.
- **Role-based**: `roles.includes('admin')` etc.
- **Status-based**: `workflow.status == 'approved'`.
- **Workflow rules**: expressions can read workflow context passed by the host.

Anti-abuse: expressions are parsed to AST; unknown identifiers fail compile; no loops, no I/O, evaluation time capped (fail-safe hide).

---

## 10. Permissions & Security

RBAC slugs (02) registered by module manifest:

`forms.view`, `forms.view_all`, `forms.create`, `forms.update`, `forms.delete`, `forms.publish`, `forms.archive`, `forms.restore`, `forms.manage_fields`, `forms.manage_layout`, `forms.export`, `forms.import`, `forms.submit`, `forms.submissions.view`, `forms.submissions.view_all`, `forms.submissions.export`, `forms.templates.manage`.

- **Ownership**: `forms.owner_id` grants implicit update; org admins can override.
- **Field-level permissions**: each field carries `visible_to[]` and `editable_to[]` (roles or permission slugs). Enforced in both renderer (hide) and server (strip on read, reject on write).
- **Section-level**: same model at section granularity.
- **Sensitive fields**: `sensitivity: pii|phi|secret`; drives extra RLS, redaction in logs, and field-level encryption at rest (pgcrypto/KMS).
- **RLS**: `forms` and `form_submissions` scoped to `tenant_id`; submissions scoped to submitter for self-service, plus `forms.submissions.view_all` for admins.
- **CSRF/XSRF**: SameSite=strict cookies + double-submit token on submit endpoints.
- **File uploads**: signed URLs only; MIME sniffing server-side; virus scan queue.
- **Rate limiting**: per user + per form on submit and validate endpoints.
- **OWASP**: input validation everywhere, output encoding, no HTML sink for user text (sanitize rich text), authenticated everything, secrets never in schema, audit all mutations, deny-by-default RLS.

---

## 11. Dynamic Rendering Engine

- **Load**: `GET /forms/:slug?version=published` returns compiled bundle (schema + i18n + data-source manifests). Cached via `ETag` + `Cache-Control: private, max-age=60, stale-while-revalidate=300`.
- **Compile**: schema → normalized IR (fields, layout tree, dep graph, validator plan). Compilation memoized by `(form_uuid, version, locale)`.
- **Render**: React tree walks the IR; each node → primitive component → field via registry. Uncontrolled inputs with a central store (Zustand/React Hook Form) for perf.
- **Validate**: on blur (field), on change (deps), on submit (full). Client uses compiled validator; async validators throttled.
- **Submit**: `POST /forms/:id/submissions`; server re-validates, applies conditional logic to strip hidden fields, writes `form_submissions` + `form_submission_values`, emits events.
- **Update**: for edit forms, server returns pre-populated bindings; optimistic locking via `updated_at`.
- **Cache**: schema in React Query with tag `form:<uuid>:<version>`; invalidated on publish via SSE/pubsub.
- **Re-render**: only nodes whose deps changed (fine-grained subscriptions).
- **Optimize**: code-split field registry per used types (dynamic import), virtualize repeaters > 50 rows, defer non-visible sections.

---

## 12. REST API Architecture

Base: `/api/v1/forms`. All routes tenant-scoped, RBAC-gated, paginated (00f), errors per 00h.

| Method | Path | Purpose |
|---|---|---|
| POST | `/forms` | Create form (auto-draft v1). |
| GET | `/forms/:id` | Fetch metadata + active version. |
| PATCH | `/forms/:id` | Metadata (name, slug, module) only. |
| DELETE | `/forms/:id` | Soft delete. |
| POST | `/forms/:id/restore` | Restore. |
| POST | `/forms/:id/archive` | Archive. |
| POST | `/forms/:id/duplicate` | Deep copy with new slug. |
| GET | `/forms/:id/versions` | List versions. |
| POST | `/forms/:id/versions` | Create new draft from base. |
| PATCH | `/forms/:id/versions/:v` | Update draft schema. |
| POST | `/forms/:id/versions/:v/publish` | Publish. |
| POST | `/forms/:id/versions/:v/rollback` | Publish an older version as new head. |
| GET | `/forms/:id/preview?version=` | Render-ready compiled bundle for builder. |
| POST | `/forms/:id/validate` | Dry-run validate payload. |
| POST | `/forms/:id/submissions` | Submit. |
| GET | `/forms/:id/submissions` | List/filter/paginate. |
| GET | `/forms/:id/submissions/:sid` | Detail. |
| POST | `/forms/:id/export` | JSON/ZIP export. |
| POST | `/forms/import` | Import package. |
| GET | `/forms?search=&module=&status=` | Search list. |
| POST | `/forms/bulk` | Bulk create/update/delete. |

Idempotency: submit endpoints accept `Idempotency-Key` header; server dedupes for 24h.

---

## 13. Version History

- **Immutable versions**: published versions never mutate. Edits create a new draft branched from head.
- **Drafts**: mutable; one active draft per form at a time (configurable).
- **Rollback**: publishing an older version creates a new head that copies its schema — history stays linear.
- **Comparison**: server returns structured diff (`added/removed/changed` at field, validator, and rule granularity) for the builder's diff view.
- **Restore**: same as rollback but from archived versions.
- **Approval history**: `form_versions.review_state`, `reviewers[]`, `decisions[]` when approval workflow enabled.
- **Change history**: `audit_logs` per mutation with before/after snapshot references (blob refs, not full payload, to control size).
- **Audit trail**: read via `GET /forms/:id/history` — joins versions + audit entries + activity.

Retention: keep all published versions indefinitely; drafts older than N days garbage-collected by 00j.

---

## 14. Import / Export

- **JSON**: canonical form package `{ schema, i18n, data_sources_manifest, templates?, test_cases? }`.
- **CSV / Excel**: submission export only (forms are structural, not tabular).
- **ZIP packages**: bundle multiple forms + shared components + sample data; used for module distribution.
- **Template export**: `form_templates` are reusable partials (`$ref`-able) exported as JSON.
- **Module export**: rolls up all forms owned by a module (00n) into one package.
- **Migration support**: schema carries `schema_version`; importer migrates older schemas via registered upgraders.
- **Backup**: nightly export of all published versions to Storage (05) as compressed JSONL, retained per policy.
- **Restore**: import round-trips; integrity checks (checksums, referenced data sources exist).

Import safety: dry-run validate + diff report before commit; permission slug required (`forms.import`).

---

## 15. Performance

- **Schema caching**: compiled IR cached in-memory (LRU) and in Redis (future); ETagged for browser.
- **Lazy rendering**: sections rendered on demand (tabs/wizard steps mounted when active).
- **Field virtualization**: repeaters and long selects use windowing.
- **Code splitting**: field registry lazy-loads renderers per type actually used.
- **Pagination**: submissions endpoints keyset paginated.
- **Background validation**: async validators offloaded; UI shows pending state.
- **Efficient queries**: `form_fields` denorm table for cross-form joins (analytics, permissions); JSONB read only when the full schema is needed.
- **Bundle optimization**: renderer core < 40 KB gz; per-field chunks < 10 KB gz target.

Targets: p95 form load < 300 ms at 500 fields; p95 submit round-trip < 400 ms; p99 client render for 100 fields < 100 ms after schema loaded.

---

## 16. Monitoring

Instrument per 00m / 00k.

- **Form usage**: renders, unique users, per form, per version.
- **Submission rate**: total, per form, per tenant; funnel step-through for wizards.
- **Validation errors**: per field code counter — top offenders drive UX fixes.
- **Performance**: render time, submit latency, async-validator duration; p50/p95/p99.
- **API usage**: RPS + error rate per endpoint.
- **Rendering time**: browser RUM via PostHog.
- **Storage**: submission table growth, JSONB payload size histogram.
- **User activity**: top submitters, admin editors; anomaly detection on schema churn.

Health contribution: form engine reports a composite score to 00m (submit success rate, validate latency, publish success rate).

---

## 17. Logging & Auditing

- **Activity (00l)**: `forms.form.created|updated|published|archived|restored|deleted`, `forms.version.created|published|rolled_back`, `forms.submission.created|updated|deleted`.
- **Audit (11)**: full before/after diffs on schema changes; actor, IP, UA, correlation ID.
- **Security logs**: RBAC denials, RLS violations, suspicious submit patterns (rate-limit hits, expression eval failures).
- **Field changes**: field-level diff stored in audit for granular history.
- **Layout changes**: tracked as part of schema diff with a `layout_only: true` marker for filtering.
- **Publishing history**: dedicated `form_publish_events` for compliance queries.
- **Submission history**: value-level audit optional per field via `audit_values: true`; PII fields tokenized in audit records.

Retention: 7y for compliance-marked forms, 90d default otherwise (aligned with 11 archives).

---

## 18. Testing Strategy

- **Unit**: field validators, expression evaluator, schema compiler.
- **Integration**: FormService → DB with real Postgres; RLS matrix; publish/rollback flows.
- **Rendering**: React Testing Library snapshots per field type; interaction tests via user-event.
- **Validation**: property-based (fast-check) — random schemas + payloads; invariants (server issues ⊇ client issues) always hold.
- **Permission**: matrix per RBAC slug × role × field sensitivity; pgTAP for RLS.
- **Accessibility**: axe-core in CI on rendered example forms across every field type; keyboard traversal tests.
- **Performance**: k6 for submit; Lighthouse budgets for render; long-form soak (500 fields) with regression thresholds.
- **Regression**: `test_cases` embedded in every form are executed on every deploy against the compiled validator — schemas cannot ship if their own tests fail.

Coverage: 90% lines in services + validators + expression evaluator; 100% in permission and RLS suites.

---

## 19. Scalability

- **Thousands of forms**: metadata table stays small; JSONB size guardrails per version (default 1 MB, soft warn at 512 KB).
- **Millions of submissions**: `form_submissions` partitioned by month; hot partition covered by indexes on `(form_id, created_at)` and `(submitter_id, created_at)`; cold partitions archived to Storage (Parquet) after N months.
- **Custom modules**: field registry + validator registry + data-source registry all plugin-driven (00n) — zero core changes to add new capability.
- **Marketplace**: form templates and field plugins distributed via marketplace (14).
- **Workflow engine (future)**: submissions emit domain events consumed by the workflow runtime; back-pressure via queues (00j).
- **Enterprise customers**: dedicated tenants, per-tenant quotas (forms count, submissions/day, storage), SLAs surfaced in 00m.
- **White-label**: theme tokens per tenant; layout unchanged.
- **Multi-tenancy**: `tenant_id` first-class; RLS on every table; cross-tenant reads forbidden.
- **Microservices migration**: engine boundary follows 00n; can lift to a dedicated service (own DB schema, sync via events) without consumer changes because the API contract is stable.

---

## 20. Common Anti-Patterns

| Anti-pattern | Consequence | Mitigation |
|---|---|---|
| Hardcoded forms in React | Every change is a deploy; no per-tenant variance. | Schema-first from day one; lint bans handwritten form JSX inside the platform. |
| No versioning | Rollback impossible; audit gaps. | Immutable versions + rollback API. |
| Poor validation (client only) | Data corruption; security holes. | Server re-validates with same compiled schema. |
| Duplicated schemas across modules | Drift and rework. | Templates + `$ref` partials; shared field registry. |
| Overly complex layouts | Un-editable in builder; slow to render. | Layout depth cap; complexity budget with warnings. |
| No reusable components | Copy-paste sprawl. | Enforced field registry; custom components must register. |
| Massive forms | Unusable UX, huge payloads. | Wizard split; field count soft cap with UX warning. |
| Tight coupling to CMS or Auth | Cannot extract or reuse. | Module boundary (00n); explicit service contracts. |
| Sensitive data in URL/query | Leaks in logs. | POST only for submissions; sensitive fields flagged. |
| Unbounded expressions | DoS via crafted rules. | Sandbox with time/complexity caps at compile time. |

---

## 21. Enterprise Best Practices

- **Architecture**: strict layers; single public contract per module (00n); no cross-module DB access.
- **Schema design**: SemVer versions, immutable published payloads, denorm cache for hot reads, JSONB for structure.
- **Security**: server-authoritative validation, field-level RBAC, encrypted PII, signed uploads, deny-by-default RLS.
- **Performance**: compile once and cache; lazy load; index the fields you filter by; keyset paginate everything.
- **Maintainability**: test_cases as executable specs; ADRs for schema evolution; SemVer discipline.
- **Scalability**: partition submissions; archive cold data; queue heavy operations; plan for extraction.
- **Developer experience**: typed SDK derived from Zod; storybook per field type; golden templates.
- **Operational excellence**: dashboards for submit success, validator errors, publish frequency; runbooks for schema rollback, submission replay, PII scrub.

---

## 22. Implementation Roadmap

### Phase 1 — Foundation (P0, M)
- **Objectives**: schema shape, tables, RLS, GRANTs, field registry skeleton, minimal renderer for text/number/select/checkbox.
- **Deliverables**: migrations (`forms`, `form_versions`, `form_fields`, `form_submissions`, `form_submission_values`), FormService CRUD, Zod schema for form JSON.
- **Dependencies**: 00c, 00e, 00g, 00n, 02.
- **Validation**: create/read/update/delete form; render + submit a 5-field form end-to-end.

### Phase 2 — Validation Engine (P0, M)
- **Objectives**: unified client/server validation, error envelope, cross-field rules.
- **Deliverables**: schema compiler, validator plan, `POST /validate`, error UI wiring.
- **Dependencies**: Phase 1, 00g, 00h.
- **Validation**: property tests pass; server issues ⊇ client issues invariant holds.

### Phase 3 — Layout & Conditional Logic (P0, M)
- **Objectives**: sections/tabs/wizard/grid, expression evaluator, show/hide/enable/require/calculated.
- **Deliverables**: layout primitives, sandboxed evaluator, dependency graph, dep-scoped re-render.
- **Dependencies**: Phase 1-2.
- **Validation**: sample wizard form with conditionals passes accessibility + interaction tests.

### Phase 4 — Versioning & Lifecycle (P0, M)
- **Objectives**: draft/publish/rollback/archive/restore/soft-delete, diff view.
- **Deliverables**: version APIs, publish transaction, structured diff, activity/audit wiring.
- **Dependencies**: Phase 1-3, 00l, 11.
- **Validation**: publish → rollback → re-publish round-trip preserves data; audit shows full history.

### Phase 5 — Builder UI (P1, L)
- **Objectives**: `/admin/forms` visual editor — drag/drop, field inspector, preview, publish workflow.
- **Deliverables**: builder app, template picker, preview persona switcher.
- **Dependencies**: Phase 1-4.
- **Validation**: non-engineer builds and publishes a 20-field form unaided in < 15 min.

### Phase 6 — Extended Fields & Data Sources (P1, M)
- **Objectives**: uploads, pickers (category/user/role/team), rich text, code/JSON, repeaters, nested groups; data-source registry.
- **Deliverables**: file upload flow via 05, picker components, repeater with virtualization.
- **Dependencies**: Phase 1-5, 05, 00o.
- **Validation**: form with every field type renders + submits; a11y passes.

### Phase 7 — Submissions Ops (P1, M)
- **Objectives**: submission list/detail, filter/search, export, retention.
- **Deliverables**: `/admin/forms/:id/submissions`, CSV/Excel export, partitioning migration, purge job (00j).
- **Dependencies**: Phase 1-6, 00j.
- **Validation**: 1M submissions perf targets met; export streams without OOM.

### Phase 8 — i18n, Theming, Templates (P1, S)
- **Objectives**: multi-locale schemas, per-tenant theme tokens, template library + import/export.
- **Deliverables**: locale editor, theme override layer, template CRUD, JSON/ZIP import/export.
- **Dependencies**: Phase 1-7.
- **Validation**: form renders in ≥ 3 locales; template round-trip identical.

### Phase 9 — Observability & Governance (P2, M)
- **Objectives**: dashboards, alerts, PII scrubbing, retention policies enforced.
- **Deliverables**: 00k rollups, 00m widgets, PII tokenization pipeline.
- **Dependencies**: Phase 1-8, 00k, 00m.
- **Validation**: alerts fire on synthetic validator-error spike; PII redaction verified.

### Phase 10 — Extensibility & Marketplace (P2, M)
- **Objectives**: plugin fields, plugin validators, marketplace distribution.
- **Deliverables**: manifest hooks, sandbox for plugin renderers, marketplace integration (14).
- **Dependencies**: Phase 1-9, 00n, 14.
- **Validation**: sample plugin field installs, renders, validates without core changes.

### Phase 11 — Workflow & AI-Assist (P3, L)
- **Objectives**: submission-triggered workflows, AI-assisted schema generation (future AI module).
- **Deliverables**: workflow event adapter, AI schema draft endpoint (guarded).
- **Dependencies**: Phase 1-10, workflow engine, 15.
- **Validation**: approval form triggers workflow; AI-generated schema passes lint + compiles.

Complexity legend: S=1-2w, M=3-6w, L=6-12w for one focused squad.

---

## 23. Future Readiness

- **Workflow Automation**: submission events are first-class outbox events; workflow engine subscribes without engine changes.
- **Approval Processes**: `form_versions.review_state` + `approvals` table plug into workflow; approval forms are just typed forms.
- **Electronic Signatures**: `signature` field stores SVG + hash + timestamp + signer identity; extensible to eIDAS/DocuSign providers via data-source plugins.
- **Plugin-defined Fields**: manifest-registered types + sandboxed renderers/validators.
- **Marketplace Templates**: templates and field plugins packaged as marketplace items (14).
- **AI-assisted Form Generation**: AI module (15) proposes schema → human reviews in builder → publish uses same lifecycle; no bypass path.
- **Event-driven Architecture**: outbox pattern (00j) means every lifecycle and submission event is a durable message; add Kafka/Redis Streams transport later without engine changes.
- **White-label Deployments**: theme tokens + i18n + per-tenant templates deliver branded forms with no code changes.
- **Multi-tenancy**: `tenant_id` first-class; RLS default; quotas per tenant.
- **Enterprise Customers**: SLAs, dedicated partitions, per-tenant retention, exportable audit trails, SSO-scoped RBAC — all fit within the model above.

---

**End of blueprint.** Ready for implementation without further architectural clarification.
