# Phase 1 | Enterprise Foundation | TheDocTools

Owner: Executive Architecture Board (CTO, Principal Architect, Cloud, DevOps, SRE, Security, Backend, Frontend, Database, API, AI, CMS, Platform, Eng Mgmt)
Status: Authoritative | v1.0 | 2026-07-11
Inherits from: `docs/discovery/loop-0-enterprise-discovery.md`
Horizon: 2026 -> 2035
Rule: This is the engineering constitution. Every later phase must comply. Amendments require an ADR that references this file by section.

---

## 0. Executive Foundation Summary

Phase 0 established what to build and why. Phase 1 fixes **how** to build it: repo shape, folder shape, naming, config, secrets, flags, versioning, and the release gates that keep those choices honest. No features, no schemas, no endpoints in this phase.

Foundation Readiness Score (v1.0): **78 / 100.** The stack, tenancy model, RLS discipline, CI gates, CMS, and edge-function contract already exist in the repo. The gaps this phase closes are: a single documented folder taxonomy, one naming rulebook, one config precedence rule, one flag governance model, one versioning + deprecation policy, and one ADR/RFC process. **Go for Phase 2.**

Non-negotiables established here:
- Single-repo modular monolith. No polyrepo split until a bounded context earns it with metrics.
- Bounded-context ownership matrix (Volume 2) is load-bearing. No cross-context writes.
- Every `public` table ships GRANT + RLS + policies in the same migration.
- Roles never live on `profiles`. Always `user_roles` + `has_role()` / `has_permission()`.
- Secrets never in `.env` for runtime. Lovable Cloud vault only.
- Config precedence: request > user > org > tenant > env > default. Never invert.
- Feature flags gate every risky release. Every flag has an owner and an expiry.
- API is versioned `/v1`, RFC 7807 errors, OpenAPI 3.1, 12-month deprecation with `Sunset` header.
- No em-dashes in user-facing copy. Use pipes or hyphens.
- No hardcoded color utilities in components. Design tokens only.
- `@dnd-kit/sortable` pinned to `^8.0.0`. `resolve.dedupe` required for React. `manualChunks` prohibited.

---

## 1. Task 1 | Project Structure

### 1.1 Monorepo vs Polyrepo

| Axis | Monorepo | Polyrepo | Decision |
|---|---|---|---|
| Cross-context refactors | Trivial | Painful | Mono |
| Ownership clarity | Enforced by folder + CODEOWNERS | Enforced by repo | Mono + CODEOWNERS |
| CI cost | Higher without caching | Lower per repo | Mono + affected-graph CI |
| Release independence | Requires tooling | Native | Mono + release channels |
| Onboarding | One clone, one setup | N clones, N setups | Mono |
| Vendor coupling | None | None | Neutral |

**Decision:** single repo, modular monolith on the app tier, edge functions co-located. Extract to a separate repo **only** when a context meets all three: (a) independent release cadence for 2+ quarters, (b) sustained > 1k QPS or independent scaling need, (c) a dedicated team. Until then, one repo, one lockfile, one CI.

### 1.2 Repository layout (authoritative)

The layout below is the source of truth. Any new folder requires an ADR. Existing paths already present in the repo are marked `[present]`.

```text
/ (repo root)
├─ .github/workflows/               [present]  # ci, content-ci, preview, release
├─ .lovable/                        [present]  # plan, mcp manifest
├─ docs/
│  ├─ adr/                          [present]  # architecture decision records
│  ├─ architecture/                 [present]  # 17-module + 00* deep dives
│  ├─ audits/                       [present]  # phased audits
│  ├─ content/                      [present]  # editorial governance
│  ├─ discovery/                                # Loop 0 (this program)
│  ├─ engineering/
│  │  ├─ volume-1/                              # onboarding + constitution
│  │  ├─ volume-2/                  [present]  # bounded-context matrix
│  │  ├─ volume-3..12/              [present]  # per-context deep dives
│  │  └─ foundation/                            # Phase 1 companion docs
│  ├─ growth/                       [present]
│  └─ seo/                          [present]
├─ public/                          [present]  # static, robots, sitemaps, llms.txt
├─ scripts/                         [present]  # audit, ratchet, generate-*
├─ src/
│  ├─ components/                   [present]  # presentational + shadcn wrappers
│  ├─ contexts/                     [present]  # Auth, Tenant, Preferences
│  ├─ exceptions/                   [present]  # domain error taxonomy
│  ├─ hooks/                        [present]  # data + UI hooks
│  ├─ integrations/                 [present]  # supabase client (auto-gen), lovable
│  ├─ lib/
│  │  ├─ admin/ ai/ authz/ billing/ cms/       [present]
│  │  ├─ compliance/ developer/ mcp/           [present]
│  │  ├─ notifications/ platform/ tenancy/     [present]
│  │  └─ __tests__/                 [present]
│  ├─ pages/                        [present]  # route components (SPA)
│  ├─ routes/                       [present]  # route manifest
│  ├─ seo/                          [present]  # meta, jsonld, registries
│  ├─ styles/                       [present]  # fonts, tokens
│  ├─ validation/                   [present]  # zod schemas
│  ├─ workers/                      [present]  # heavy-task workers
│  └─ workspace/                    [present]  # canvas store, doc preview
├─ supabase/
│  ├─ config.toml                   [present]  # single, do not fork
│  ├─ functions/
│  │  ├─ _shared/                   [present]  # cors, log, problem, rate-limit, ssrf, rest-v1
│  │  └─ <fn>/index.ts              [present]  # one folder per edge function
│  └─ migrations/                   [present]  # timestamped SQL
├─ tests/
│  └─ e2e/                          [present]  # Playwright
├─ index.html                       [present]
├─ package.json                     [present]
├─ tailwind.config.ts               [present]
├─ tsconfig*.json                   [present]
├─ vite.config.ts                   [present]  # resolve.dedupe React, no manualChunks
├─ vitest.config.ts                 [present]
└─ .size-limit.cjs                  [present]  # bundle budgets
```

Rules:
- One bounded context owns one subtree under `src/lib/<context>/`. Cross-context reads go through exposed helpers; cross-context writes go through events (Volume 2 matrix).
- Edge functions are the only place that hold non-user secrets.
- `src/integrations/supabase/client.ts` and `types.ts` are auto-generated. Never edit by hand.
- No folder outside `src/` may import from `src/`. No file inside `src/` may import from `supabase/`.

### 1.3 Shared packages / shared libraries

Kept as internal folders, not published packages, until extraction is earned:
- `src/lib/authz/*` | RBAC + tenancy guard.
- `src/lib/tenancy/*` | tenant scope helpers.
- `src/lib/platform/*` | platform-config accessors.
- `src/validation/*` | zod schemas (identity, catalog, workflow, shared).
- `src/exceptions/*` | error taxonomy + problem+json.
- `supabase/functions/_shared/*` | edge-side shared (cors, log, problem, rate-limit, ssrf, rest-v1 helpers).

### 1.4 Naming conventions (short table, full rules in Task 2)

| Kind | Rule | Example |
|---|---|---|
| Folder | kebab-case | `src/lib/ai-provider/` |
| React component file | PascalCase.tsx | `ToolRunCard.tsx` |
| Hook file | camelCase with `use` prefix | `useToolRun.ts` |
| Non-React module | camelCase | `toolContract.ts` |
| Test file | mirror + `.test.ts(x)` or `.spec.ts` | `toolContract.test.ts` |
| Route file | kebab-case | `pages/developer-portal.tsx` |
| Edge function folder | kebab-case verb-noun | `supabase/functions/webhook-dispatch/` |
| DB table | `snake_case` plural | `api_request_logs` |
| DB column | `snake_case` | `created_at` |
| DB enum type | `snake_case` singular | `app_role` |
| RPC / function | `snake_case` verb-first | `has_role`, `emit_service_event` |
| Env var | `SCREAMING_SNAKE` | `SUPABASE_URL` |
| Secret | `SCREAMING_SNAKE` | `STRIPE_SECRET_KEY` |
| Feature flag | `dot.namespace` | `search.semantic.enabled` |
| Event | `context.entity.action vN` | `billing.invoice.paid v1` |
| Queue | `context.queue-name` | `notifications.email` |

### 1.5 Import conventions

- Absolute imports via `@/*` alias only. No `../../..` beyond one level.
- Order: node builtins > 3rd-party > `@/` > relative > types-only.
- Types-only imports use `import type { ... }`.
- Barrel files (`index.ts`) only at bounded-context boundaries (`src/lib/<context>/index.ts`). No repo-wide barrels.
- Never import from `src/integrations/supabase/types` in edge functions; edge fns declare their own types.

### 1.6 Asset organization

- User-facing static: `public/`.
- Bundled assets (imported by TS): `src/assets/`.
- Generated (sitemaps, openapi, llms.txt): `public/*` produced by `scripts/generate-*`.
- Fonts: `src/styles/fonts.css` + `public/` originals if self-hosted.

### 1.7 Build system

- Vite 5 for the SPA. No `manualChunks`. `resolve.dedupe: ['react','react-dom']` required.
- Vitest for unit. Playwright for E2E. axe for a11y.
- `size-limit` gates the bundle. Budgets per route are non-negotiable.
- `tsgo` for typecheck in CI. `tsc --noEmit` is not used.
- Bun for install + scripts. Lockfile is source of truth.

---

## 2. Task 2 | Coding Standards Handbook

### 2.1 Naming (canonical)

- **Files:** see Task 1.4.
- **Booleans:** `is`, `has`, `can`, `should` prefixes. `isAdmin`, `hasFeature`.
- **Functions:** verbs. `getToolBySlug`, `emitServiceEvent`.
- **React components:** noun phrases. `ToolRunCard`, `EvidenceDownloadButton`.
- **Hooks:** `useX` returns state or actions, never side effects on import.
- **Types:** PascalCase, no `I` prefix. `ToolRun`, not `IToolRun`.
- **Enums (TS):** avoid; prefer string literal unions. If unavoidable, PascalCase members.
- **Constants:** `SCREAMING_SNAKE` for module-scope true constants; `camelCase` for config objects.
- **Test IDs (data-testid):** `context-entity-action`. `billing-invoice-download`.

### 2.2 Database naming (aligns with Supabase + Postgres conventions)

- Tables: `snake_case` plural nouns (`api_keys`, `dsr_requests`).
- Columns: `snake_case`. Timestamps `*_at`. Foreign keys `<table>_id`.
- Enums: `snake_case` singular (`app_role`, `dsr_status`).
- Indexes: `idx_<table>_<cols>[_where]`.
- RLS policies: `"<subject> can <action> <scope>"` in quotes.
- Functions: `snake_case`, verb-first, always `SET search_path = public` when SECURITY DEFINER.

### 2.3 API naming

- Base: `/v1/`.
- Resources plural: `/v1/tools`, `/v1/api-keys`.
- Actions as sub-paths only when non-CRUD: `/v1/tools/:slug/run`.
- Query params snake_case-safe as `camelCase` in body; snake_case in query.
- Errors RFC 7807 `application/problem+json` with `type`, `title`, `status`, `detail`, `instance`, plus `code` for machine parsing.

### 2.4 Event naming

- `context.entity.action vN` (Volume 2 matrix is source of truth).
- Version in the name, not in the payload.
- Additive changes bump neither name nor version; breaking changes require `vN+1`.

### 2.5 Queue naming

- `context.<purpose>` in kebab. `notifications.email`, `analytics.rollup`.
- Retries encoded in queue config, not name.

### 2.6 Environment naming

- `local`, `preview`, `dev`, `staging`, `prod`.
- `preview` = per-PR ephemeral. `dev` = shared long-running dev. `staging` = release candidate mirror of prod.

### 2.7 Commit conventions | Conventional Commits

- `<type>(<scope>): <subject>` under 72 chars.
- Types: `feat`, `fix`, `docs`, `chore`, `refactor`, `perf`, `test`, `build`, `ci`, `revert`.
- Scope is a bounded context or subsystem: `feat(billing): ...`, `fix(authz): ...`.
- Breaking change marker: `!` after type/scope + `BREAKING CHANGE:` footer.
- Squash-merge to `main` with a Conventional Commit title.

### 2.8 Git branching (trunk-based, short-lived branches)

- `main` is always releasable. Deploys from `main`.
- Branches: `feat/<scope>-<slug>`, `fix/<scope>-<slug>`, `chore/<slug>`, `hotfix/<slug>`.
- Max branch age 5 working days. Long-lived branches are prohibited.
- Release channels: `preview` per PR, `staging` on merge (auto), `prod` on release tag (manual gate).
- Hotfix: branch off `main`, PR, merge, tag `vX.Y.Z+hotfix.N`.

### 2.9 Pull Request standards

- Title = Conventional Commit.
- Body sections: **What**, **Why**, **How to verify**, **Rollout / rollback**, **Screenshots** (UI), **Migrations** (list new `.sql` with GRANT/RLS checklist).
- Small PRs. Target < 400 changed lines. Bigger PRs need an ADR link.
- CI green + 1 CODEOWNERS approval required. 2 approvals for `security/*`, `migrations/*`, `authz/*`, `billing/*`.

### 2.10 Code review checklist (must pass every PR)

- [ ] Bounded-context boundaries respected (no cross-context writes).
- [ ] RLS + GRANT + policies in the same migration.
- [ ] Roles never written to `profiles`.
- [ ] No hardcoded color utilities; design tokens only.
- [ ] No em-dashes in user-facing copy.
- [ ] Types are precise (no `any`, no unsafe casts).
- [ ] Errors go through the exceptions taxonomy.
- [ ] Public functions have JSDoc when non-trivial.
- [ ] Feature flag added if release risk > low; flag has owner + expiry.
- [ ] Docs updated (ADR / volume / changelog if user-visible).
- [ ] Tests added (unit for logic, E2E for critical UX).
- [ ] Perf budget respected (size-limit green).
- [ ] Accessibility respected (axe green on touched routes).
- [ ] Secrets not committed; new secrets registered via `add_secret`.

### 2.11 Design principles

- **SOLID:** applied at module scope. Single-responsibility per file; interfaces at context boundaries.
- **DRY:** deduplicate only when the second occurrence is truly the same concept. Prefer duplication over premature abstraction across contexts.
- **KISS:** boring beats clever. New abstractions require an ADR when they cross a context boundary.
- **Clean Code / Clean Architecture:** domain logic in `src/lib/<context>/`, transport in `supabase/functions/*` and hooks, presentation in `src/components` + `src/pages`. Dependencies point inward.
- **DDD:** bounded contexts from Volume 2 are the domain map. Ubiquitous language per context, documented in each volume.
- **CQRS:** applied only where read/write asymmetry is real (analytics, search). Not a default.
- **Event-Driven:** cross-context integration via events (Volume 2 matrix). Synchronous cross-context calls on write paths are prohibited.

### 2.12 Error handling

- All thrown errors extend `AppException` (`src/exceptions/base/AppException.ts`).
- Domain, infrastructure, security, system, validation buckets already exist.
- Edge functions return `application/problem+json` via `supabase/functions/_shared/problem.ts`.
- Never swallow errors. `catch (e) { log; rethrow-or-map; }`.
- PII scrubbed at the reporter boundary (`src/exceptions/filters/scrub.ts`).

### 2.13 Logging

- Structured JSON only. Fields: `ts`, `level`, `service`, `context`, `correlation_id`, `tenant_id?`, `user_id?`, `event`, `message`, `extra`.
- Correlation ID propagated via `x-correlation-id` header (see `src/lib/correlation.ts`).
- Levels: `debug` (dev only), `info`, `warn`, `error`, `fatal`.
- Never log secrets, tokens, or full request bodies containing PII.

### 2.14 Documentation standards

- Every bounded context has one volume in `docs/engineering/volume-3/*` following the 17-section contract.
- Every architectural decision has an ADR in `docs/adr/`.
- Every public API endpoint has an OpenAPI entry generated by `scripts/generate-openapi.ts`.
- Every user-facing feature has a CMS page or changelog entry.
- READMEs at each `src/lib/<context>/` folder describing its public surface.

### 2.15 Type safety

- `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitAny: true`.
- No `any`. Use `unknown` and narrow.
- No non-null assertions (`!`) except in tests.
- Zod schemas are the runtime source of truth; TS types are derived via `z.infer`.
- Discriminated unions for state machines (`status: 'pending' | 'ok' | 'err'`).

### 2.16 API response standards

- Success: `2xx`, payload plus `meta` for pagination.
- Errors: `application/problem+json`.
- Pagination: cursor on hot paths, offset only for admin lists.
- Idempotency: `Idempotency-Key` header on billing and external-mutating routes.
- Rate-limit headers: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`.
- Deprecation: `Sunset` header + `Deprecation` header + link to migration doc.

### 2.17 Validation rules

- Every external input (HTTP body, query, form, event payload) parsed through zod.
- Reject on first error with problem+json; do not partial-accept.
- Shared primitives in `src/validation/shared/*`.
- Schemas versioned when they cross a public boundary.

---

## 3. Task 3 | Environment Configuration Blueprint

### 3.1 Environments

| Env | Purpose | Data | Deploy | Access |
|---|---|---|---|---|
| `local` | Developer laptop | Seed fixtures | manual | dev |
| `preview` | Per-PR ephemeral | Ephemeral DB or sanitized snapshot | auto on PR | reviewers |
| `dev` | Shared long-running | Synthetic | auto on merge to `dev` | eng org |
| `staging` | Release candidate | Sanitized prod snapshot | auto on merge to `main` | eng + QA |
| `prod` | Customers | Live | on release tag | on-call + release manager |

### 3.2 Configuration precedence (never invert)

`request-scoped override > user preference > org setting > tenant setting > env config > code default`.

- Request-scoped is only for admin impersonation flows and is audited.
- User and org settings live in Platform Config context.
- Env config lives in Lovable Cloud secrets / env vars.
- Code defaults must be safe (fail-closed for security, fail-open for non-critical UX).

### 3.3 Runtime vs build configuration

- **Build-time:** anything embedded in the client bundle. Only public values (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`). No secrets.
- **Runtime:** every server-side value. Read from env in edge functions. Never bundled.

### 3.4 Environment variables

- `SCREAMING_SNAKE`. Namespaced by subsystem: `AI_*`, `BILLING_*`, `EMAIL_*`.
- Client-visible env vars **must** be prefixed `VITE_`. All others are server-only.
- Auto-generated by Lovable Cloud: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (edge only), `SUPABASE_DB_URL`, `VITE_SUPABASE_*`. Do not edit.

### 3.5 Regional configuration

- Region selectable per workspace (Volume 12/16). Default `us`.
- Region determines: data residency, AI provider region, email region, log region.
- Regional secrets namespaced: `AI_PROVIDER_KEY_EU`, `AI_PROVIDER_KEY_US`.

### 3.6 Configuration validation

- Boot-time schema check via zod for every server env value. Missing or malformed = fail-fast, no partial start.
- Client boot: guard the three public `VITE_*` values; render a diagnostics page rather than a blank screen if missing.

### 3.7 Configuration versioning

- Env schema versioned in `src/validation/env.ts` (new file, added in this phase's follow-up work).
- Every schema change is a Conventional Commit with `chore(config): ...` and an ADR if it changes precedence.

### 3.8 Health checks

- `GET /healthz` on the api-gateway edge function: DB reachable, cache reachable, AI gateway reachable.
- Boot-time env validation counted as a startup probe.
- Synthetic prod check every 60s from an external monitor.

### 3.9 Fail-safe defaults

- Feature flags default `off`.
- Rate limits default to conservative values.
- AI budgets default to plan floor.
- Retention defaults to the shortest documented value.

---

## 4. Task 4 | Dependency Management Blueprint

### 4.1 Package manager and workspace

- **Bun** for install + scripts. Single lockfile at repo root. No workspaces yet; one project.
- If extraction is earned later, adopt Bun workspaces before switching tools.

### 4.2 Version locking

- Lockfile committed. `bun install --frozen-lockfile` in CI.
- Dependency ranges: caret (`^`) for libraries, exact for anything with runtime side effects or security surface (auth, crypto).
- Pinned by project policy: `@dnd-kit/sortable@^8.0.0` (memory rule).

### 4.3 Updates

- Renovate/Dependabot weekly PRs. Auto-merge patch on green CI. Manual review for minor. ADR for major.
- Quarterly dependency audit tracked in `docs/audits/`.

### 4.4 Security auditing

- `code--dependency_scan` (npm audit) run in CI weekly and on release.
- High/Critical block release. Waivers require a security-approved ADR with expiry.

### 4.5 Third-party library policy

- Prefer libraries with: >1k weekly downloads, active maintenance in last 6 months, permissive license (MIT/Apache/BSD), TypeScript types.
- Reject: GPL/AGPL, unmaintained > 12 months, single-maintainer with no fallback for critical paths.
- New dependency requires: PR justification, alternative comparison, bundle-size impact.

### 4.6 Internal packages

- Kept as `src/lib/<context>/` folders. Not published.
- Extraction to a real package requires an ADR and demonstrated reuse in ≥ 2 projects.

### 4.7 Plugin architecture

- Tool Catalog defines the plugin surface via `toolContract.ts`. Tools declare capability (`local`, `worker`, `remote`) and metadata.
- Third-party plugins (marketplace, Phase 2) load via a sandboxed manifest; no dynamic code execution outside the plugin sandbox.

### 4.8 Dependency injection

- Constructor-style DI at module boundaries (pass clients/services in, don't import globals).
- Global singletons only for: Supabase client, logger, correlation context.

### 4.9 Module isolation

- Enforced by import lints: `src/lib/<a>/*` may not import `src/lib/<b>/*` directly. Cross-context reads use the exposed `index.ts` surface. Cross-context writes use events.

### 4.10 Build optimization

- Route-level code splitting via `React.lazy`.
- Workers off main thread for heavy tasks (`src/workers/*`).
- WASM lazy-loaded per tool.
- `size-limit` budgets per route. Regressions fail CI.
- No `manualChunks` (memory rule).

### 4.11 Tree shaking + dead code

- ESM-only. `sideEffects: false` where safe (verify per package).
- `knip` (or equivalent) run weekly to report unused exports and files.

### 4.12 Technical debt prevention

- ADR-gated architecture changes.
- Ratchet scripts (`scripts/design-token-ratchet.ts` present) block regressions.
- Deprecation policy: mark, log warnings for 90 days, remove.

---

## 5. Task 5 | Secrets Management Architecture

### 5.1 Categories and issuance

| Category | Example | Issued by | Tool | Notes |
|---|---|---|---|---|
| Random signing / encryption | `JWT_SECRET`, `SESSION_SECRET` | This app | `generate_secret` | Never revealed |
| Shared webhook signing | `STRIPE_WEBHOOK_SECRET` | Provider + app match | `add_secret` | User pastes into both |
| Third-party API key | `AI_PROVIDER_KEY`, `RESEND_API_KEY` | Provider | `add_secret` | User obtains from provider |
| Fixed internal value | `INTERNAL_FEATURE_TOKEN` | Known non-random | `set_secret` | Rare |
| Managed | `LOVABLE_API_KEY` | Platform | `rotate_lovable_api_key` | Never `update_secret` |

### 5.2 Storage

- Lovable Cloud vault only. Never `.env` at runtime.
- Client bundle receives only publishable/anon values (`VITE_*`).
- `SUPABASE_SERVICE_ROLE_KEY` is edge-function-only; never client, never docs, never logs.

### 5.3 Rotation

| Secret class | Rotation cadence | Trigger |
|---|---|---|
| Signing keys (JWT/session) | 180 days | scheduled + incident |
| API-key secrets (public API) | user-initiated | user request |
| Provider keys (AI, email, payments) | 365 days | scheduled + incident |
| Webhook signing | 180 days | scheduled + incident |
| DB / storage | platform-managed | provider rotation |

### 5.4 Access

- Least privilege. Edge functions read only what they need via named env.
- No secret leaves the vault except into a process env. Never into a DB column, never into a log.
- Access audited (Volume 11 audit).

### 5.5 Encryption

- Vault at rest encrypted by platform. In-transit TLS 1.2+.
- Secrets used to encrypt user data are wrapped by a KMS-managed KEK (Phase 3 hardening).

### 5.6 Auditing

- Every secret create/update/delete is an audit event.
- Weekly report of secrets nearing rotation.

### 5.7 Zero-trust principles

- No implicit trust between edge functions. Each verifies its caller (auth header, HMAC for internal, or gateway signature).
- No shared long-lived tokens across services.

### 5.8 Emergency rotation runbook

1. Identify blast radius (which secret, which routes, which tenants).
2. Rotate via `update_secret` or provider dashboard + `add_secret`.
3. Invalidate dependent sessions/keys.
4. Force redeploy edge functions.
5. Notify affected tenants if data exposure is possible (DSR + notification pipeline).
6. Post-mortem within 5 business days.

---

## 6. Task 6 | Configuration Management Architecture

### 6.1 Layers

| Layer | Owner | Scope | Change cadence | Example |
|---|---|---|---|---|
| Global | Platform Config context | all envs | ADR-gated | brand, default plan |
| Application | Platform Config | per env | release-gated | theme tokens, nav config |
| Module | Bounded context | per module | PR-gated | search weights |
| Tenant | Platform Config | per tenant | admin UI | data residency, allow-list |
| Organization | Identity & Access | per org | admin UI | invite policy |
| User | Identity & Access | per user | user UI | preferences, notifications |
| Feature | Feature Flag platform | per flag | flag UI | rollout |
| Runtime | Request-scoped | per request | code | impersonation, correlation |

### 6.2 Static vs dynamic

- **Static:** compiled or built-in (theme baseline, route manifest). Change requires deploy.
- **Dynamic:** DB or edge KV (feature flags, search weights, plan features). Change is near-instant.
- **Remote:** admin-editable dynamic values with an audit trail and cache invalidation event.

### 6.3 Cache

- Client: React Query for user/org/tenant values with sensible `staleTime`.
- Edge: in-memory LRU per instance for hot values, invalidated by `platform_config.setting.changed` event.
- DB: materialized views for expensive derived config.

### 6.4 Validation

- Every config write validated by a zod schema.
- Every config read tolerates absence (safe default), never throws for missing non-critical.

### 6.5 Inheritance and overrides

- Precedence per Section 3.2. Merges are shallow unless the schema declares deep-merge.
- Overrides logged with `who / when / why`.

### 6.6 Documentation

- Each config key documented in the owning volume with: description, default, allowed values, precedence, change-impact.

### 6.7 Monitoring and audit

- Every dynamic config change emits `platform_config.setting.changed v1` (Volume 2 matrix).
- Admin console shows history and diff.

---

## 7. Task 7 | Feature Flag Architecture

### 7.1 Flag types

- **Release flags:** short-lived, gate an incomplete feature. Expire ≤ 60 days.
- **Ops flags / kill switches:** long-lived, disable a subsystem in an incident. No expiry, but reviewed quarterly.
- **Permission flags:** gate a feature by plan/role. Long-lived, owned by Billing/Identity.
- **Experiment flags:** A/B or multivariate. Expire at experiment end + 30 days.

### 7.2 Targeting axes

- Global, environment, user, role, org, tenant, plan, cohort, percentage rollout, scheduled window, dependency (flag depends on another).

### 7.3 Governance

- Every flag has: owner, type, created, expiry (release/experiment), description, rollout plan, rollback plan.
- Weekly report of expired flags. Expired flags block release until removed or extended with justification.
- Flag admin actions audited (Volume 11).

### 7.4 Evaluation

- Server-side evaluation is source of truth.
- Client hydrates a snapshot at boot; SSE or short-poll for live changes on critical flags.
- Fail-safe: unknown flag = `off`. Provider outage = last known good.

### 7.5 Analytics

- Every evaluation logged (sampled) with `flag`, `variant`, `user_hash`, `context`.
- Powers experiment analysis in Analytics context.

### 7.6 Rollback

- One-click disable in admin console.
- Kill switches are one-hop, no cache warm-up required.

---

## 8. Task 8 | Versioning & Release Strategy

### 8.1 Semantic versioning

- App follows SemVer for user-visible releases: `MAJOR.MINOR.PATCH`.
- MAJOR = user-visible breaking change (rare for SaaS; typically routes/URLs/permissions).
- MINOR = additive features.
- PATCH = fixes.

### 8.2 API versioning

- URL-versioned: `/v1/`, `/v2/`. Never header-versioned for the public API.
- Additive changes stay in current version.
- Breaking changes create `/vN+1` and mark `/vN` with `Deprecation` + `Sunset` headers, 12-month window.

### 8.3 Database versioning

- Timestamped migrations under `supabase/migrations/`. Never edit a shipped migration.
- Every migration: forward-only + safe (add column nullable, backfill, then constrain).
- Every migration: GRANT + RLS + policies in the same file for new public tables.
- Rollback plan documented in the PR body; automated rollback only for pre-flight failures.

### 8.4 Release channels

- **preview** | per-PR ephemeral. Reviewers only.
- **staging** | continuous on merge to `main`. QA + internal.
- **prod** | on tag `vX.Y.Z`. Manual gate, error-budget check, on-call ack.
- **beta** | opt-in via feature flag, not a separate build.
- **LTS** | not applicable in year 1 (single tenant surface). Reassess when white-label + on-prem land.

### 8.5 Breaking change policy

- No breaking change without: ADR, 12-month deprecation, migration guide, telemetry showing < 5% affected traffic before removal.
- Communication: changelog + email + in-app banner for affected tenants.

### 8.6 Deprecation policy

- Mark: `Deprecation: true` + `Sunset: <RFC 7231 date>` + `Link: <migration-guide>`.
- Log warnings on every use.
- Contact top-N affected tenants directly for enterprise.
- Remove only after Sunset date and < 1% traffic.

### 8.7 Rollback strategy

- Frontend: previous artifact re-deploy in < 5 min.
- Edge functions: previous version re-deploy in < 5 min.
- DB: forward-fix preferred; rollback only for pre-flight-failed migrations.

### 8.8 Release notes and changelog

- `CHANGELOG.md` (present) follows Keep-a-Changelog.
- User-visible changes also flow to CMS changelog for the public site.
- Semantic-release (`.releaserc.json` present) produces version + notes on merge.

### 8.9 Version compatibility matrix

- Maintained in `docs/engineering/foundation/compatibility-matrix.md` (added in this phase's follow-up).
- Rows: SDK version. Cols: API version. Cells: supported / deprecated / removed.

### 8.10 Upgrade guides

- Every deprecation ships with a migration guide in `docs/engineering/upgrades/`.

---

## 9. Task 9 | Foundation Validation

### 9.1 Architecture review

- Bounded contexts locked (Volume 2). No cross-context writes. Events matrix reviewed.
- Modular monolith confirmed appropriate for Phase 2-3.
- Foundation Score: **8/10.** Gap: workflow engine boundary not fully formalized (Volume 4).

### 9.2 Security review

- RLS + GRANT enforced. MFA for privileged. Argon2id for API secrets. SSRF guard present.
- Foundation Score: **9/10.** Gap: quarterly privesc test cadence to schedule.

### 9.3 Performance review

- Route-level splitting, workers, WASM, size-limit budgets present.
- Foundation Score: **8/10.** Gap: server-timing headers not universal.

### 9.4 Scalability review

- Read replicas + partitioning path documented.
- Foundation Score: **7/10.** Gap: hot-row rate-limit fallback to Redis not wired.

### 9.5 Maintainability review

- Ownership matrix, ADRs, per-context READMEs (to add), lint gates.
- Foundation Score: **8/10.** Gap: per-context READMEs incomplete.

### 9.6 Cloud readiness

- Managed platform, edge functions, secrets vault, storage, CDN present.
- Foundation Score: **8/10.** Gap: multi-region roadmap not yet costed.

### 9.7 DevOps readiness

- CI, preview, release workflows present. Semantic release configured.
- Foundation Score: **8/10.** Gap: error-budget-gated releases not yet automated.

### 9.8 Developer experience

- One clone, one install, one command to run. Typed everywhere. Docs deep.
- Foundation Score: **8/10.** Gap: onboarding guide (Volume 1) to write.

### 9.9 Documentation review

- Architecture volumes present. ADRs present. Editorial governance present.
- Foundation Score: **9/10.** Gap: Foundation companion docs to add.

### 9.10 Enterprise readiness

- Auth, RLS, tenancy, compliance scaffolding present; certifications pending.
- Foundation Score: **7/10.** Gap: SCIM, SAML, formal certifications.

**Weighted total: 78 / 100.**

---

## 10. Deliverables Index

1. Executive Foundation Summary | Section 0
2. Enterprise Folder Structure | Section 1
3. Engineering Standards Guide | Section 2
4. Coding Standards Handbook | Section 2
5. Repository Strategy | Section 1.1
6. Naming Convention Guide | Sections 1.4 + 2.1-2.6
7. Environment Configuration Blueprint | Section 3
8. Dependency Management Blueprint | Section 4
9. Secrets Management Architecture | Section 5
10. Configuration Management Architecture | Section 6
11. Feature Flag Architecture | Section 7
12. Versioning & Release Strategy | Section 8
13. Git Workflow | Sections 2.7-2.9
14. Branching Strategy | Section 2.8
15. Code Review Checklist | Section 2.10
16. CI/CD Foundation Requirements | Section 11 below
17. Infrastructure Readiness Checklist | Section 12 below
18. Cloud Readiness Assessment | Section 9.6 + 12
19. Security Baseline | Section 13 below
20. Performance Baseline | Section 14 below
21. Developer Experience Standards | Section 15 below
22. Documentation Standards | Section 2.14
23. Enterprise Engineering Checklist | Section 16 below
24. Risk Register | Section 17 below
25. Technical Debt Prevention Plan | Section 4.12 + 18 below
26. Future Expansion Guidelines | Section 19 below
27. ADR Template | Section 20 below
28. Foundation Readiness Score | Section 0 + 9
29. Top 100 Foundation Recommendations | Section 21 below
30. Go / No-Go for Phase 2 | Section 22 below

---

## 11. CI/CD Foundation Requirements

Every PR must pass, in order:

1. Install (frozen lockfile).
2. Typecheck (`tsgo`).
3. Lint (eslint + custom rules: no em-dash in strings, no hardcoded colors, no `manualChunks`).
4. Unit tests (Vitest).
5. Size-limit budgets.
6. Build.
7. E2E smoke (Playwright, critical routes).
8. A11y (axe on touched routes).
9. Dependency scan (weekly + on release).
10. Migration lint (GRANT + RLS + policies present for new public tables).

Release additionally requires: green staging soak > 30 min, on-call ack, error-budget check.

---

## 12. Infrastructure Readiness Checklist

- [x] Managed Postgres with PITR
- [x] Managed edge functions
- [x] Managed storage + CDN
- [x] Secrets vault
- [x] CI/CD with preview envs
- [ ] Multi-region read replicas (Phase 3)
- [ ] Redis for hot rate-limit rows (when earned)
- [ ] External synthetic monitor (Phase 2)
- [ ] Public status page (Phase 2)
- [ ] Error-budget-gated release automation (Phase 2)

---

## 13. Security Baseline

- MFA required for admin/moderator (present).
- RLS on every public table (enforced).
- Argon2id for API-key secrets (Volume 9).
- CSP, HSTS, Referrer-Policy on all responses.
- SSRF guard on outbound (present).
- Signed webhooks with rotation.
- Secrets never in `.env` at runtime; never in logs; never in DB.
- Quarterly privesc test (Volume 4) + annual pen test.
- SBOM on release artifacts (Phase 2).

---

## 14. Performance Baseline

- Web Vitals: LCP < 2.0s p75, INP < 200ms p75, CLS < 0.1 p75.
- API: p95 < 250ms (excluding provider), p99 < 800ms.
- DB: p95 hot query < 50ms; slow alert > 200ms.
- Client bundle: budgets in `.size-limit.cjs`. Regression fails CI.
- Worker off main thread for anything > 50ms sync work.

---

## 15. Developer Experience Standards

- One clone. `bun install`. `bun dev`. Ready in < 60s.
- Typed end-to-end. Zod at every boundary.
- One command to run tests. One command to run E2E.
- Storybook or component preview (Phase 2) for design-system components.
- Docs colocated. ADRs in `docs/adr/`. Per-context READMEs.
- New engineer productive within 3 days per Volume 1 onboarding guide.

---

## 16. Enterprise Engineering Checklist

- [x] Bounded contexts documented and locked
- [x] Ownership matrix authoritative
- [x] RLS + GRANT discipline
- [x] MFA for privileged roles
- [x] Structured logging with correlation
- [x] Error taxonomy
- [x] OpenAPI 3.1 + RFC 7807
- [x] Design tokens (no hardcoded colors)
- [x] i18n scaffolding
- [x] a11y CI gate
- [ ] SCIM + SAML (Phase 2)
- [ ] SOC 2 Type II (Phase 2-3)
- [ ] Multi-region residency (Phase 3)
- [ ] Public status page (Phase 2)
- [ ] Marketplace publisher agreements (Phase 2)

---

## 17. Foundation Risk Register

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| 1 | Config precedence inverted in a hotfix | Med | High | Precedence documented (3.2); lint or test asserts precedence in code |
| 2 | Flag rot (expired flags left in code) | High | Med | Weekly expiry report blocks release; owner required |
| 3 | Secret leak into client bundle | Low | Critical | Lint that only `VITE_*` env is read from client; build-time assert |
| 4 | Migration without GRANT/RLS | Med | Critical | Migration lint (Section 11) |
| 5 | Cross-context write | Med | High | Import lints + review checklist |
| 6 | Bundle bloat regression | Med | Med | `size-limit` gate |
| 7 | ADR bypass (silent architectural change) | Med | High | CODEOWNERS on architecture folders + review discipline |
| 8 | Rollback failure due to non-additive migration | Low | Critical | Forward-only + safe-migration policy |
| 9 | Dependency vulnerability shipped | Low | High | Dep-scan gate |
| 10 | Environment drift local vs prod | Med | Med | Env schema validation; sanitized snapshots for staging |

---

## 18. Technical Debt Prevention Plan

- ADR-gated architecture changes.
- Ownership matrix enforced at review.
- Ratchet scripts for design tokens (present) and (to add) for imports, colors, em-dashes.
- Quarterly audit under `docs/audits/`.
- Every deprecation has a Sunset date and a remove-by ticket.
- No `TODO` without an issue link and owner.
- Flag expiry enforced.

---

## 19. Future Expansion Guidelines

- New bounded context requires: ADR, entry in Volume 2 matrix, volume in `docs/engineering/volume-3/`, RLS + GRANT discipline, ownership assignment, event vocabulary.
- Extraction to microservice requires: sustained > 1k QPS or independent scaling need, independent release cadence for 2+ quarters, dedicated team, ADR.
- Extraction to a separate repo requires: successful microservice extraction + shared-code strategy (published package + versioning).
- New region requires: residency schema entry, provider keys per region, DR rehearsal per region, DPA updates.

---

## 20. ADR Template

Path: `docs/adr/NNNN-short-title.md`.

```markdown
# ADR NNNN | <Title>

- Status: Proposed | Accepted | Superseded by ADR-XXXX | Deprecated
- Date: YYYY-MM-DD
- Deciders: <roles>
- Consulted: <roles>
- Informed: <roles>

## Context
Why this decision is needed. Constraints. Prior art.

## Decision
The choice, in one paragraph. Imperative voice.

## Consequences
Positive, negative, neutral. Include cost, complexity, migration impact.

## Alternatives considered
List with one-line rationale for rejection.

## Compliance
- Which volumes/sections change.
- Which flags/configs are added.
- Which migrations are required.

## References
Links to volumes, tickets, external docs.
```

---

## 21. Top 100 Foundation Recommendations

**Repo & structure (1-10)**
1. Single repo, modular monolith. Do not split until earned.
2. Adopt CODEOWNERS mapping bounded contexts to folders.
3. One barrel per context at `src/lib/<context>/index.ts`.
4. Enforce `@/*` alias imports; ban deep relative imports.
5. Enforce import boundaries between contexts via lint.
6. Keep edge functions co-located under `supabase/functions/`.
7. Never edit auto-generated Supabase client/types.
8. Keep one `supabase/config.toml`; never fork.
9. Add per-context README documenting public surface.
10. Add Volume 1 onboarding guide in `docs/engineering/volume-1/`.

**Naming (11-20)**
11. kebab-case folders; PascalCase components; camelCase modules.
12. `use*` hooks; verbs for functions; nouns for components.
13. snake_case DB; enum types singular; policies as quoted sentences.
14. Events as `context.entity.action vN`.
15. Env vars `SCREAMING_SNAKE`; client-visible only `VITE_*`.
16. Feature flags `dot.namespace`.
17. Test IDs `context-entity-action`.
18. No `I`-prefixed types.
19. Boolean prefixes `is/has/can/should`.
20. Migration filenames timestamped; never rename shipped migrations.

**Coding standards (21-35)**
21. `strict: true`, `noUncheckedIndexedAccess`, `noImplicitAny`.
22. No `any`; use `unknown` and narrow.
23. Zod at every external boundary; derive TS via `z.infer`.
24. Errors extend `AppException`; edge fns return problem+json.
25. Structured JSON logs with correlation id.
26. Conventional Commits with bounded-context scope.
27. Trunk-based development; branches < 5 days old.
28. Squash-merge with Conventional Commit title.
29. Small PRs (< 400 lines); larger require ADR link.
30. CODEOWNERS approval for security/authz/billing/migrations.
31. Every user-facing string free of em-dashes.
32. Every component uses design tokens; no hardcoded colors.
33. Every risky release gated by a feature flag.
34. Every deprecation ships with a migration guide.
35. Every public function non-trivial has JSDoc.

**Config & env (36-45)**
36. Precedence: request > user > org > tenant > env > default.
37. Client bundle carries only `VITE_*` values.
38. Boot-time env validation; fail-fast on missing.
39. Regional secrets namespaced by region suffix.
40. Health endpoint checks DB + AI + cache.
41. Synthetic external monitor every 60s in prod.
42. Fail-safe defaults: flags off, budgets floor, retention shortest.
43. Sanitized prod snapshot to staging; never real PII.
44. Env schema versioned in `src/validation/env.ts`.
45. Every dynamic config change emits `platform_config.setting.changed v1`.

**Dependencies (46-55)**
46. Bun + committed lockfile; `--frozen-lockfile` in CI.
47. Renovate weekly PRs; auto-merge patch.
48. `code--dependency_scan` weekly + on release.
49. Reject GPL/AGPL and unmaintained > 12 months.
50. New dep requires justification + bundle-size delta.
51. Pin `@dnd-kit/sortable@^8.0.0`.
52. `resolve.dedupe: ['react','react-dom']` in Vite.
53. No `manualChunks`.
54. Route-level splitting + workers + WASM lazy.
55. `knip` weekly for unused exports.

**Secrets (56-65)**
56. Vault only; never `.env` at runtime.
57. `generate_secret` for random signing keys.
58. `add_secret` for provider and webhook shared secrets.
59. `set_secret` only for known fixed values.
60. `rotate_lovable_api_key` for `LOVABLE_API_KEY`.
61. Rotate signing keys 180d, providers 365d.
62. Never log secrets or full request bodies with PII.
63. `SUPABASE_SERVICE_ROLE_KEY` edge-only.
64. Audit every secret create/update/delete.
65. Emergency rotation runbook rehearsed annually.

**Flags (66-73)**
66. Every flag has owner + type + expiry.
67. Expired release flags block release until removed.
68. Kill switches one-hop, no cache warm-up.
69. Server-side evaluation is source of truth.
70. Client hydrates snapshot at boot; live updates on critical flags.
71. Unknown flag = off.
72. Flag evaluations logged sampled for experiments.
73. Flag admin actions audited.

**Versioning & release (74-83)**
74. SemVer for the app.
75. URL-versioned public API (`/v1`).
76. Additive changes stay in current version.
77. Breaking changes new `/vN+1` + 12-month deprecation.
78. `Sunset` + `Deprecation` headers on deprecated routes.
79. Forward-only migrations; nullable-then-backfill-then-constrain.
80. Trunk-based release: staging on merge, prod on tag.
81. Error-budget check gates prod release.
82. Semantic-release produces version + notes.
83. Rollback in < 5 min for FE and edge fns.

**Security & compliance (84-90)**
84. MFA mandatory for admin/moderator.
85. RLS + GRANT + policies same migration.
86. Argon2id for API-key secrets.
87. CSP, HSTS, Referrer-Policy on all responses.
88. SSRF guard on outbound.
89. Quarterly privesc test; annual pen test.
90. SBOM on release artifacts by Phase 2.

**Performance (91-95)**
91. Web Vitals budgets enforced.
92. `size-limit` gate per route.
93. Worker anything > 50ms sync.
94. Server-timing headers on edge fns.
95. Materialized views for admin dashboards.

**DX & docs (96-100)**
96. `bun install && bun dev` ready in < 60s.
97. ADR for every architectural change.
98. Per-context README with public surface.
99. Volume 1 onboarding guide.
100. Foundation compatibility matrix maintained under `docs/engineering/foundation/`.

---

## 22. Go / No-Go for Phase 2

**Decision: GO.**

Rationale: the foundation is stable enough that Phase 2 (feature build-out) will not silently accrete architectural drift. The remaining gaps (SCIM/SAML, error-budget automation, per-context READMEs, Volume 1 onboarding, compatibility matrix) are tracked and non-blocking. Enter Phase 2 with the following pre-work parallelizable inside Phase 2:

- Add `docs/engineering/foundation/compatibility-matrix.md`.
- Add `docs/engineering/volume-1/onboarding.md`.
- Add per-context README stubs under each `src/lib/<context>/`.
- Wire migration lint (GRANT + RLS presence check) into CI.
- Wire em-dash and hardcoded-color lints.
- Schedule the first quarterly privesc test.

**End of Phase 1.** Amendments require an ADR referencing this file by section.
