# 00q. Content Template Builder

Owner: Principal Architecture | Platform Foundations
Audience: Senior engineers, tech leads, CMS/platform teams
Horizon: 2026 → 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 | Lovable Cloud (Supabase Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno)
Related modules: [00n Module Architecture](./00n-module-architecture.md), [00p Dynamic Form Builder](./00p-dynamic-form-builder.md), [00o Categories](./00o-categories.md), [04 CMS](./04-cms.md), [08 Notifications](./08-notifications.md), [15 AI](./15-ai.md), [16 Multi-tenant](./16-multitenant.md)

---

## 1. Content Template Builder Overview

### 1.1 Purpose
The Content Template Builder (CTB) is the platform's unified engine for defining, versioning, rendering, and distributing **reusable content structures** across every surface that emits content: web pages, blog posts, transactional and marketing email, in-app and push notifications, generated documents (PDF/DOCX), workflow steps, marketplace listings, white-label shells, and — forward-looking — AI-generated artifacts.

CTB replaces per-module template silos (hand-rolled MDX for blog, hardcoded MJML for email, JSX-embedded notification strings) with a **single metadata-driven contract**: one template model, one renderer per output channel, one publishing pipeline, one permission surface.

### 1.2 Business value
- **Time-to-content**: non-engineers ship new email, notification, and landing formats in hours, not release cycles.
- **Brand consistency**: shared design tokens, layouts, and localization enforced centrally; tenant themes cascade automatically (module 16).
- **Compliance**: auditable version history, mandatory review gates, and immutable published snapshots for regulated content (GDPR/SOC 2 evidence).
- **Marketplace revenue**: template packages become a sellable artifact (module 14) with import/export parity.

### 1.3 Technical value
- Eliminates duplication of layout, variable resolution, and sanitization logic across modules.
- Decouples content shape from delivery: the same template feeds email, in-app notification, and PDF via channel-specific renderers.
- AI-ready: templates are pure JSON so a model can propose, diff, and mutate them safely under human approval.
- Extraction-ready: renderer is a stateless pure function → trivial to lift into an edge worker or dedicated microservice.

### 1.4 Reusability
Templates compose: a `Hero` block is authored once and referenced by landing, blog, and email templates. Variable schemas, style tokens, and localization bundles are all first-class reusable primitives.

### 1.5 Extensibility
New template types (`type` enum), new block components (registry), new variable sources (resolver registry), and new output channels (renderer registry) plug in via module manifests (module 00n) — no core changes.

### 1.6 Supported use cases
Page templates, blog post templates, email templates (transactional + marketing), notification templates (in-app, push, SMS), document templates (invoice, contract, report PDFs), landing page templates, workflow step templates, marketplace listing templates, white-label tenant shells, AI content templates (prompt+layout scaffolds).

---

## 2. Overall Architecture

### 2.1 Layered flow
```text
[Author UI: Visual Builder]
        │  (schema JSON)
        ▼
[Template Service]  ──►  [Validation]  ──►  [Version Store]
        │
        ▼
[Publish Pipeline]  ──►  [Compiled Cache]  ──►  [Render Registry]
                                                    │
                    ┌───────────┬──────────┬────────┴────────┬────────────┐
                    ▼           ▼          ▼                 ▼            ▼
                 Web (React) Email (MJML) Notification    PDF/DOCX     AI Prompt
                                          (in-app/push)   (headless)   Scaffold
```

### 2.2 Integrations
| Surface | Integration |
|---|---|
| Frontend | React renderer consumes compiled JSON; blocks map to a component registry; SSR/prerender for public pages |
| Backend | Edge functions (`template-render`, `template-publish`, `template-import`) orchestrate compile + cache + audit |
| REST APIs | PostgREST for CRUD on drafts + metadata; edge functions for publish, render, import/export, preview |
| Database | Postgres tables (see §5), JSONB for schemas, GIN indexes for search |
| Dynamic Form Builder (00p) | Template **variables schema** is a form schema; author UI reuses form renderer for variable configuration and default values |
| CMS (04) | `blog_posts.template_id`, `doc_pages.template_id`, `tools.template_id` reference CTB; publishing a CMS entity resolves via the template's compiled artifact |
| Notifications (08) | `notifications.template_id` + `payload` supplies variables; delivery workers render per-channel |
| Email system | Send pipeline pulls compiled MJML → HTML, injects variables, applies localization |
| Workflow Engine (future) | Workflow steps reference templates for step-level content (approval emails, task descriptions) |
| AI Modules (15, future) | AI proposes template JSON diffs; RBAC-gated auto-apply; AI-generated variable resolvers registered like any other |

---

## 3. Template Lifecycle

State machine, enforced by trigger + service:

```text
Created ─► Draft ─► In Review ─► Approved ─► Published
                        │           │           │
                        └── Rejected┘           ├─► Scheduled ─► Published
                                                ├─► Archived ─► (Restored → Draft)
                                                └─► Deleted (soft)
```

- **Creation**: `POST /templates` creates a `Draft` v0.1.0 with empty schema or cloned from another template.
- **Editing**: autosave every 5s to the current draft version; optimistic concurrency via `updated_at` compare-and-set.
- **Preview**: renders against sample variable payload (stored in `template_previews`) in an isolated sandbox route.
- **Testing**: dry-run render across all target channels; validates block/variable coverage; captures render errors as blockers.
- **Publishing**: freezes the schema into an immutable `template_versions` row with a SemVer bump; updates `templates.published_version_id`.
- **Versioning**: SemVer (MAJOR breaking variable/schema, MINOR additive, PATCH cosmetic) — enforced by publish validator.
- **Archiving**: `status='archived'` hides from pickers, keeps renders reproducible for historical content.
- **Restoring**: archived → draft (new version); never mutates archived record.
- **Deletion**: soft-delete (`deleted_at`); hard-delete via retention job after grace window (default 90 days).

---

## 4. Template Types

`template_type` enum: `page | post | email | notification | document | landing | workflow | marketplace | whitelabel | ai_content`.

Each type declares (in the type registry):
- Allowed root blocks (e.g., `email` disallows `<script>`-backed blocks; `document` allows page-break blocks).
- Required variables (e.g., `email` requires `recipient.email`).
- Compatible channels (email → email; notification → in-app, push, sms; page/landing → web SSR).
- Sanitization profile (see §12).
- Default preview harness.

Types are open-ended: modules register new types via manifest (module 00n) without core migrations.

---

## 5. Template Data Model

Tables (schemas illustrative — implementation follows platform migration rules with explicit GRANT + RLS in the same migration):

### 5.1 `templates` (logical record)
| Column | Purpose |
|---|---|
| `id uuid PK` | Stable ID |
| `tenant_id uuid` | Multi-tenant isolation (module 16) |
| `slug text` | Unique within `(tenant_id, type)` |
| `name text`, `description text` | Human metadata |
| `type template_type` | See §4 |
| `module text` | Owning module slug (module 00n) |
| `category_id uuid` | Optional taxonomy (module 00o) |
| `status template_status` | `draft | in_review | published | scheduled | archived` |
| `published_version_id uuid` | FK → `template_versions.id` (nullable) |
| `current_draft_version_id uuid` | FK → `template_versions.id` |
| `latest_semver text` | Cached for list views |
| `created_by`, `updated_by uuid` | Actor |
| `created_at`, `updated_at timestamptz` | Audit |
| `deleted_at timestamptz` | Soft delete |

### 5.2 `template_versions` (immutable once published)
| Column | Purpose |
|---|---|
| `id uuid PK` | |
| `template_id uuid FK` | |
| `semver text` | e.g. `1.4.0` |
| `state version_state` | `draft | published | archived` |
| `layout_schema jsonb` | Block tree (see §7) |
| `variables_schema jsonb` | Form-schema-shaped variable contract (module 00p) |
| `styles jsonb` | Design tokens overrides (colors, spacing, typography) |
| `localization jsonb` | Per-locale string bundles keyed by node ID |
| `seo jsonb` | `{title, description, canonical, og, jsonLd}` for web types |
| `sanitization_profile text` | Reference into sanitization registry |
| `compiled_artifact jsonb` | Post-publish compiled tree (see §8); null while draft |
| `checksum text` | SHA-256 of `layout_schema` for dedupe |
| `created_by uuid`, `created_at timestamptz` | |

### 5.3 Supporting tables
- `template_blocks` — normalized index of blocks used per version (for search, dependency scan, upgrade).
- `template_variables` — normalized index of variable slugs per version.
- `template_previews` — sample payloads keyed by `(template_id, name)`.
- `template_assignments` — polymorphic `(entity_type, entity_id, template_id, version_id)`; how CMS/notifications/etc. bind to a template.
- `template_revisions_audit` — see module 11 (audit) integration.

### 5.4 Indexes
- `templates (tenant_id, type, status)`, `templates (slug, tenant_id, type)` UNIQUE.
- `template_versions (template_id, semver)` UNIQUE; `(template_id, state)`.
- GIN on `template_versions.layout_schema`, `variables_schema`.
- `tsvector` generated column over `name || description` for search.

---

## 6. Dynamic Variables

Variables are **declared, typed, and resolved** — never free-form string interpolation.

### 6.1 Declaration
`variables_schema` follows the Dynamic Form Builder contract (module 00p): each variable has `slug`, `label`, `type` (`string | number | boolean | date | url | image | richtext | object | array | reference`), `required`, `default`, `validators`, `source`.

### 6.2 Sources (resolver registry)
| Source | Example slugs | Resolver |
|---|---|---|
| `user` | `user.name`, `user.email`, `user.role` | Session-backed |
| `team` / `workspace` | `workspace.name`, `workspace.plan` | Membership-backed (module 03) |
| `system` | `now`, `today`, `tenant.name`, `app.url` | Runtime |
| `entity` | `page.title`, `post.author`, `category.name` | Bound at render via `entity_type + entity_id` |
| `module` | `<module>.<field>` | Module-registered resolvers |
| `custom_field` | `custom.<slug>` | Reads `custom_fields` table |
| `computed` | Sandboxed expression (JSONLogic-derived, same engine as 00p) | |
| `ai` (future) | `ai.summary`, `ai.subject_line` | Deferred resolver → Lovable AI Gateway |

### 6.3 Resolution pipeline
1. Collect declared variables from `variables_schema`.
2. Merge caller-supplied payload with resolver-provided values (caller wins for overrides where policy allows).
3. Validate against schema (Zod compiled from JSON schema); missing required → render fails with structured error.
4. Apply type coercion and localization (dates, numbers, currencies via ICU).
5. Pass frozen context to renderer.

Variables are **never** eval'd; template strings use a whitelisted expression grammar (`{{ user.name | upper }}`) parsed to an AST.

---

## 7. Visual Template Builder

### 7.1 Editor model
- Left rail: block palette (grouped by category, filtered by template type).
- Canvas: recursive block tree, drag-and-drop, keyboard-navigable, WCAG 2.2 AA baseline.
- Right rail: contextual inspector — block props, styles, visibility rules, localization keys.
- Top bar: version + status, preview, publish, device toggle (desktop/tablet/mobile), locale switcher.

### 7.2 Layout primitives
- **Section** → **Row** → **Column** → **Block**.
- Responsive breakpoints follow Tailwind tokens; per-node overrides serialized as `{ base, sm, md, lg, xl }`.
- **Block** components come from a **Block Registry** (registered via module manifest): `Heading`, `RichText`, `Image`, `Button`, `Divider`, `Card`, `Grid`, `Hero`, `Cta`, plus channel-specific (`EmailFooter`, `PdfPageBreak`, `NotificationAction`).

### 7.3 Theming
- Tokens come from `tenant_themes` (module 16) → CSS custom properties on web; inlined into MJML/PDF at compile.
- Dark mode is a token variant, not a duplicate template.
- Author may override tokens at template level (`template_versions.styles`), block level, or leave inherited.

### 7.4 Constraints
- Type-aware validation: `email` type rejects `Video` block; `notification/push` caps character budget per node.
- Nesting depth cap (default 8) prevents pathological trees.

---

## 8. Rendering Engine

### 8.1 Compile phase (on publish)
1. Validate schema (structural + type + variable coverage + sanitization profile).
2. Normalize block tree (stable node IDs, resolved token references, collapsed no-ops).
3. Emit per-channel intermediate:
   - Web → React-compatible JSON (block registry lookup at render).
   - Email → MJML AST → inlined-CSS HTML (via headless MJML in an edge function).
   - PDF/DOCX → structured document AST for a headless renderer (Playwright for PDF; docx generator for DOCX).
   - Notification (in-app/push/sms) → channel payload template.
4. Store as `template_versions.compiled_artifact`; hash into `checksum`.
5. Warm cache (Redis + Postgres materialized cache table).

### 8.2 Render phase (per request)
1. Look up `(template_id, version)` (defaults to published).
2. Fetch compiled artifact from cache; miss → recompile and repopulate.
3. Resolve variables (§6).
4. Apply localization bundle for requested locale (fallback chain: requested → tenant default → `en`).
5. Traverse tree, invoke registered block renderer per node, output channel-native payload.
6. Sanitize output (§12) against the template's declared profile.
7. Emit render event (§15) with duration + node count.

### 8.3 Caching
- Compiled artifact: content-addressed by `checksum` → immutable, safe for CDN.
- Per-locale render output: cached for public web templates only (never for personalized/PII payloads).
- Cache key includes tenant, version, locale, and a `theme_version` bump to invalidate on tenant theme change.

### 8.4 Preview
Preview shares the render path but tags the run `preview=true` (skips send/audit side effects, allows unpublished draft version, applies sample payload).

### 8.5 Delivery
Renderer is a pure function `(template, context, channel) → payload`. Delivery is a separate concern: email pipeline hands payload to provider (module 08 currently, provider-agnostic), web renderer returns React elements, PDF renderer returns a buffer for storage (module 05).

---

## 9. Version History

- Every `template_versions` row is immutable once `state='published'`.
- Draft edits mutate the current draft row until publish; publish clones+freezes into a new SemVer row.
- **Rollback**: creates a new draft seeded from a historical version's schema; does not mutate history.
- **Compare**: JSON diff between any two versions with structural (block tree) + textual (localization) views.
- **Restore**: alias for rollback + immediate publish for the same major line.
- **Audit trail**: every publish/rollback/import emits an `audit_logs` entry (module 11) with actor, diff summary, and reason.

Retention: unlimited by default; a policy job can prune non-published drafts older than N days.

---

## 10. Publishing Workflow

Configurable per template type (via type registry):

```text
Draft ─► In Review ─► Approved ─► Published
                         │
                         └─► Scheduled(publish_at) ─► Published
```

- **Review**: requires `templates.review` permission; reviewer sees diff vs. current published + render preview.
- **Approve**: unlocks Publish; approval recorded on the version row.
- **Publish**: transactional — set `templates.published_version_id`, warm cache, dispatch webhook (module 13).
- **Schedule**: `template_publish_schedules(version_id, publish_at)`; job flips at time.
- **Archive**: `templates.status='archived'`; existing assignments continue rendering the frozen version they pin.
- **Rollback**: publish an earlier version as the new head (records event; keeps forward history).

Multi-approver, dual-control, and per-type policy (e.g., `email` requires legal review) are expressible as declarative rules in the type registry — no code changes.

---

## 11. Import / Export

### 11.1 Formats
- **JSON**: single template, all versions or a specified version, includes `variables_schema`, `styles`, `localization`, `previews`, and manifest metadata.
- **ZIP package**: `template.json` + `assets/` (images, fonts) + `locales/*.json` + `manifest.json` (SemVer, dependencies on block registry versions, checksum).
- **Template libraries**: curated collections shipped as ZIP bundles; installable atomically.
- **Marketplace packages**: same ZIP contract signed with a publisher key (module 14); installation validates signature and RBAC.
- **Backup / restore**: tenant-scoped exporter dumps all templates; restore is idempotent per template `slug + tenant_id`.

### 11.2 Import contract
1. Validate manifest + checksums.
2. Resolve block registry compatibility (missing block → import fails with actionable diagnostics unless `--force-skip` is set).
3. Namespace under target tenant; remap owner/audit IDs to importing actor.
4. Land as `Draft` in target; never auto-publish (except white-label bootstrap, which is admin-gated).

### 11.3 Portability guarantees
- No absolute URLs baked in (assets referenced via manifest paths).
- No tenant-specific IDs in shipped schemas (only slugs).
- Deterministic serialization order for diffable exports in git.

---

## 12. Permissions & Security

### 12.1 RBAC slugs (module 02)
`templates.view`, `templates.create`, `templates.edit`, `templates.review`, `templates.publish`, `templates.archive`, `templates.delete`, `templates.export`, `templates.import`, `templates.manage_variables`, `templates.manage_blocks`, `templates.manage_types`.

### 12.2 RLS
- `templates`, `template_versions`, `template_assignments`, `template_previews`: `tenant_id = current_setting('app.tenant_id')::uuid`; write predicates gated by `has_permission(auth.uid(), <slug>)`.
- Public-read for `status='published'` templates when explicitly marked `public=true` (marketplace, landing).
- All new tables ship with explicit `GRANT` + `ENABLE ROW LEVEL SECURITY` + policies in the same migration (platform standard).

### 12.3 Sanitization
- Sanitization profiles per type (e.g., `email-strict`, `web-standard`, `notification-plain`) enumerate allowed HTML tags/attrs.
- Server-side authoritative sanitization on both compile and render.
- Variable interpolation goes through channel-appropriate encoding (HTML-escape for web/email, plain-text for SMS/push).
- No `dangerouslySetInnerHTML` with untrusted input in the web renderer.

### 12.4 Additional controls
- Signed imports for marketplace packages; unsigned imports require `templates.import` + admin confirmation.
- Field-level redaction hooks for PII variables (masked in preview + audit diffs).
- Rate limits on preview and render endpoints per user/tenant.

---

## 13. APIs

REST surface (PostgREST for CRUD, edge functions for orchestration). All list endpoints are cursor-paginated; all mutation endpoints touching publish/import accept `Idempotency-Key`.

| Method | Path | Purpose | Permission |
|---|---|---|---|
| POST | `/templates` | Create draft | `templates.create` |
| GET | `/templates?type=&status=&q=&cursor=` | Search + list | `templates.view` |
| GET | `/templates/:id` | Read (with versions summary) | `templates.view` |
| PATCH | `/templates/:id` | Update metadata | `templates.edit` |
| DELETE | `/templates/:id` | Soft delete | `templates.delete` |
| POST | `/templates/:id/versions` | Fork new draft version | `templates.edit` |
| PATCH | `/templates/:id/versions/:vid` | Autosave draft | `templates.edit` |
| POST | `/templates/:id/versions/:vid/publish` | Publish (or schedule via body) | `templates.publish` |
| POST | `/templates/:id/versions/:vid/rollback` | Publish an older version | `templates.publish` |
| POST | `/templates/:id/preview` | Render with sample payload | `templates.view` |
| POST | `/templates/:id/render` | Server-side render (channel in body) | callee-gated |
| POST | `/templates/:id/duplicate` | Deep copy | `templates.create` |
| POST | `/templates/:id/archive` | Archive | `templates.archive` |
| GET | `/templates/:id/export?format=json|zip` | Export | `templates.export` |
| POST | `/templates/import` (multipart) | Import package | `templates.import` |
| POST | `/templates/bulk` | Bulk archive/delete/reassign (async job) | scoped |
| GET | `/templates/:id/versions/:a/diff/:b` | Structured diff | `templates.view` |

Responses follow the platform's standard envelope (module 00f REST API): `{ data, meta: { pagination, warnings } }`.

---

## 14. Performance

- **Compiled cache** is the primary perf lever: publish once, render millions of times from precomputed artifacts.
- **Lazy loading** of block registry: the web renderer code-splits blocks so pages ship only what they use.
- **Asset optimization**: images in templates go through Storage pipeline (module 05) with responsive variants; fonts subsetted per template.
- **Query optimization**: `template_versions` reads by (template_id, state='published') are hot — covering index `(template_id, state, semver DESC)`.
- **CDN readiness**: compiled artifacts are immutable + content-addressed → long-max-age cacheable; render output for public web templates cached at the edge with tenant/locale/version cache keys.
- **N+1 avoidance**: assignment lookups batched; single query returns template + version + assets manifest.

Targets:
- Compile p95 < 500 ms (medium template, ~200 nodes).
- Render p95 < 30 ms (web), < 80 ms (email HTML), < 400 ms (PDF).
- Cache hit ratio > 95% on published web templates.

---

## 15. Monitoring & Analytics

Metrics (module 17):
- `template.render{type,channel,tenant_id,status}` counter + histogram (duration).
- `template.compile{type,status}` counter + histogram.
- `template.publish{type}`, `template.rollback{type}`, `template.import{status}`.
- `template.variable.missing{template_id,slug}` — variable resolution gaps.
- `template.cache.hit_ratio` gauge.

Analytics dashboards (module 06):
- Top templates by render volume.
- Publish frequency and reviewer latency.
- Error hotspots (which template + version + block).
- Version churn per template (excess churn → refactor candidate).

Alerts:
- Render error rate > 1% for any published template.
- Missing-variable spike (indicates schema drift with caller).
- Compile failures on publish attempts (blocking authors).

---

## 16. Scalability

- **Thousands of templates**: normalized indexes + type/status filters keep list queries flat.
- **Millions of renders**: stateless render workers, content-addressed cache, CDN offload; per-render DB reads collapse to a single cached lookup.
- **Marketplace**: package signing + sandbox validation on install; independent scale for the marketplace catalog vs. runtime rendering.
- **White-label**: tenant themes cascade at compile-and-render; no per-tenant template forks required for branding-only changes.
- **Multi-tenancy**: RLS on every table; `tenant_id` in every cache key; noisy-neighbor protection via per-tenant rate limits.
- **Future AI generation**: template proposals go through the same publish pipeline (review, approve, publish); no privileged path for AI writes.
- **Microservices migration**: renderer is a pure function with a narrow contract → extractable into an edge worker or dedicated service without schema change.

---

## 17. Common Anti-Patterns

| Anti-pattern | Why it hurts | Mitigation in this design |
|---|---|---|
| Hardcoded templates in code | Requires deploy for content changes; breaks non-engineers | Metadata-first; runtime registry |
| No versioning | Rollback impossible; audit gaps | Immutable `template_versions` + SemVer |
| Poor variable management (string interp) | XSS, silent misses, i18n bugs | Declared, typed, resolver-registered variables |
| Tight coupling to a channel | Duplicate templates per surface | Single schema, N renderers |
| No preview system | Ship-and-pray; production incidents | Sandboxed preview with sample payload store |
| No rollback | Long recovery windows | One-click rollback publishes prior version |
| Monolithic mega-templates | Slow renders, unreviewable diffs | Depth cap, block reuse, composition |
| Free-form HTML from authors | XSS surface | Sanitization profiles + server authority |
| Per-tenant template forks for branding | Fork explosion | Theme tokens cascade at render |
| AI writes bypassing review | Content risk | AI proposals land as drafts; standard review gate |

---

## 18. Enterprise Best Practices

- **Architecture**: keep the renderer pure; keep resolvers side-effect-free within a render; treat compile as the only place that reaches for network.
- **Template design**: prefer composition (reference a shared `Header` block) over duplication; keep variables minimal and well-named.
- **Security**: default-deny sanitization; per-type profiles; signed marketplace imports; PII variables tagged and masked in previews/audit.
- **Performance**: publish-time compile; content-addressed cache; per-channel intermediate representations.
- **Maintainability**: block registry versioned via SemVer; deprecation windows enforced; drift jobs report unused blocks and stale templates.
- **Scalability**: stateless render; CDN-friendly artifacts; per-tenant rate limits.
- **Developer experience**: typed variable schemas surface in editor autocomplete; diff view for reviewers; local `render` CLI seeded from `template_previews` for regression tests.

---

## 19. Implementation Roadmap

| Phase | Objectives | Deliverables | Dependencies | Priority | Complexity |
|---|---|---|---|---|---|
| 1. Foundations | Data model, RLS, PostgREST CRUD | `templates`, `template_versions`, migrations, GRANTs, RLS | Modules 02, 16 | P0 | M |
| 2. Renderer core | Web renderer + block registry, sanitization profiles | React renderer, 10 baseline blocks, sanitizer | Phase 1 | P0 | L |
| 3. Variables | Resolver registry, Zod compile from schema, expression grammar | Resolvers for `user/team/system/entity`, computed engine | Phase 1, module 00p | P0 | M |
| 4. Publishing | Version state machine, publish/rollback edge functions, audit hooks | Publish pipeline, diff service | Phases 1-3, module 11 | P0 | M |
| 5. Visual Builder | Drag-and-drop editor, inspector, preview | Author UI, sample payload store | Phases 2-4 | P0 | L |
| 6. Channels: email + notification | MJML compile, notification payload template | Email renderer, notification renderer, module 08 wiring | Phase 2 | P1 | M |
| 7. Localization | Bundles per locale, fallback chain, ICU formatting | Locale switcher, translator handoff export | Phase 5 | P1 | M |
| 8. Import/Export | JSON + ZIP packages, signature verification | Import/export endpoints, package validator | Phase 4 | P1 | M |
| 9. Document channel | PDF/DOCX renderer | Headless PDF, DOCX generator, storage integration | Phase 2, module 05 | P2 | L |
| 10. Marketplace bridge | Package signing, install flow | Marketplace UX + trust chain | Phase 8, module 14 | P2 | M |
| 11. Scheduling + workflow | Schedule publish, review policies per type | Scheduler job, policy DSL | Phase 4 | P2 | M |
| 12. Observability | Metrics, dashboards, alerts | Metric emitters + dashboards | Modules 06, 17 | P1 | S |
| 13. AI-readiness | Diff-based proposals, review gating | AI proposal endpoint, reviewer UI | Phases 4, 5, module 15 | P3 | M |
| 14. Extraction-ready | Renderer edge worker | Worker deployment, feature flag | Phase 2 | P3 | M |

**Validation checklist per phase**:
- Migrations include GRANT + RLS + policy in same file.
- Every new API has an idempotency + pagination test.
- Every new block has sanitization + a11y tests.
- Every new channel has a golden-render fixture suite.
- Metrics + audit events emitted for state transitions.

---

## 20. Future Readiness

- **AI-generated templates**: models emit `template_versions.layout_schema` JSON; land as Draft; reviewers see diff + preview; identical publish path. Prompt scaffolds themselves are templates of type `ai_content`.
- **Marketplace template store**: signed packages, revenue share via module 14, install validates block registry compatibility.
- **Workflow automation**: workflow steps reference templates for content; step context becomes variable payload.
- **Plugin-defined components**: third-party blocks register via module manifest; sandboxed at render; opt-in per tenant.
- **White-label branding**: tenant themes + per-tenant block overrides cascade automatically at render; no template forks.
- **Multi-region deployment**: compiled artifacts are content-addressed and region-portable; render workers deploy per region and read from region-local Postgres replicas + edge cache.
- **Enterprise customers**: dual-control publishing, retention policies, export-on-offboarding, per-tenant CSP scoping, and SSO-scoped author roles are all first-class in the design above.

---

### Cross-cutting compliance
- Roles never on `profiles`; always `user_roles` + `has_role()` / `has_permission()`.
- Every `public` table ships explicit `GRANT` + `ENABLE RLS` + policies in the same migration.
- All time UTC (`timestamptz`); all monetary values (if any templated) in integer minor units + ISO 4217.
- All mutation endpoints touching publish/import accept `Idempotency-Key`.
- All background jobs (scheduled publisher, retention pruner, drift check) are re-entrant and record `last_run_at` + `last_error`.
