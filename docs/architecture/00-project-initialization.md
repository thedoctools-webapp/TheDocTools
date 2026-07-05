# Project Initialization Blueprint | DocTools SaaS

Owner: Founding CTO / Principal Architecture
Audience: Every engineer joining the codebase between 2026 and 2031
Stack of record: Lovable + React 18 + Vite 5 + TypeScript 5 + Tailwind v3 | Supabase (Lovable Cloud) | Vercel (optional edge) | Sentry + PostHog
Non-negotiable: nothing in this document is aspirational. Every line describes how the repo actually behaves the moment it is initialized.

---

## 1. Project Initialization Goals

### 1.1 Why initialization matters
The first two weeks of a codebase set conventions that compound for the next decade. Files created before rules exist become templates by imitation. A late attempt to "add structure" costs 10–100× more than getting it right on day one because every existing file must be relitigated and every developer's muscle memory rewritten. Initialization is therefore a one-shot investment in future velocity, security posture, and hiring speed.

### 1.2 Long-term maintainability goals
- A new senior engineer opens a PR within one working day of joining.
- Any file's purpose is inferable from its path without reading it.
- Deleting a feature is a single-folder operation.
- Upgrading a dependency never requires touching more than one adapter file.
- The build is deterministic across machines; lockfile is the SoT.

### 1.3 Scalability goals
- Horizontal: same codebase serves 100 or 1,000,000 users unchanged.
- Vertical: adding a new module never touches an existing module's files (open/closed).
- Organizational: 10 teams can ship in parallel without merge conflicts because features are folder-isolated.
- Data: every table is designed for RLS, tenant scoping, partitioning, and 3-tier retention from day one.

### 1.4 Development workflow goals
- Local dev boots in < 10 s (Vite HMR).
- Full CI (lint + typecheck + test + build) < 5 min.
- Preview URL per PR.
- Zero-downtime deploys.
- Migrations reviewed like code; never applied ad-hoc.

---

## 2. Recommended Project Architecture

### 2.1 Overall architecture
Client-side React SPA served as static assets, talking to Supabase (Postgres + PostgREST + GoTrue + Storage + Edge Functions). Business logic that requires secrets, cross-user reads, or third-party calls lives in Deno edge functions. Everything else lives in Postgres with RLS as the primary authorization boundary.

```text
Browser (React SPA)
   │  supabase-js (bearer JWT)
   ▼
PostgREST ── Postgres (RLS, triggers, functions)
GoTrue ─────┘
Storage
Edge Functions (Deno) ── 3rd-party APIs, Paddle, Resend, AI Gateway
```

### 2.2 Feature-based architecture
Not "by technical type" (`/components`, `/hooks`, `/services`) but "by feature slice" (`/features/billing`, `/features/cms`). Each feature owns its components, hooks, services, tests, and types. Cross-feature reuse is explicit via `src/lib` and `src/shared`. This is preferred over layered architecture because product changes are almost always feature-shaped, not layer-shaped: a "billing change" should not require editing 12 folders.

### 2.3 Modular architecture
Each feature module exports a single `index.ts` public API. Internal files are not imported directly from outside the module (enforced by ESLint boundaries rule). Modules are dependency-graphed; cycles are forbidden. This lets us later extract modules to packages or microservices without archaeology.

### 2.4 Separation of concerns
- **Presentation** (`components/`, `features/*/components`) — pure UI, no data fetching.
- **Data** (`features/*/api`, `features/*/hooks`) — React Query + Supabase.
- **Domain** (`features/*/lib`) — pure functions, framework-agnostic, unit-testable.
- **Infrastructure** (`src/integrations/*`, `src/lib/*`) — SDK wrappers, adapters.
- **Application shell** (`src/app/*`) — routing, providers, layouts.

### 2.5 Future scalability
The same folder shape supports:
- Extracting a feature to a package (`packages/billing`).
- Extracting a feature to a service (edge function or standalone).
- Multi-tenant runtime injection (theme + tenant provider wraps the tree).
- Plugin points at feature boundaries (registry pattern).

### 2.6 Why this architecture
1. Product changes map 1:1 to folder changes.
2. Ownership (CODEOWNERS) is precise per feature.
3. Blast radius of a bad change is bounded to a folder.
4. Onboarding: a new engineer learns one feature end-to-end before touching another.
5. LLM-assisted refactors (Lovable, Copilot) perform better in bounded contexts.

---

## 3. Initial Project Structure

```text
.
├── public/                        static assets served as-is (favicon, robots.txt, sitemap seed)
├── src/
│   ├── app/                       application shell
│   │   ├── App.tsx                router + top-level providers
│   │   ├── router.tsx             route table (lazy-loaded)
│   │   ├── providers/             AuthProvider, QueryProvider, ThemeProvider, TenantProvider
│   │   └── layouts/               AppShell, PublicLayout, AdminLayout, AuthLayout
│   ├── features/                  one folder per business capability (see §2.2)
│   │   ├── auth/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── api/               supabase queries + edge fn calls
│   │   │   ├── lib/               pure domain logic
│   │   │   ├── types.ts
│   │   │   ├── routes.tsx
│   │   │   └── index.ts           public API of this feature
│   │   ├── dashboard/
│   │   ├── users/
│   │   ├── teams/
│   │   ├── rbac/
│   │   ├── cms/
│   │   ├── files/
│   │   ├── notifications/
│   │   ├── analytics/
│   │   ├── api-keys/
│   │   ├── admin/
│   │   ├── audit/
│   │   ├── settings/
│   │   ├── billing/               scaffolded, gated by flag
│   │   ├── marketplace/           scaffolded, gated by flag
│   │   └── ai/                    scaffolded, gated by flag
│   ├── components/                cross-feature UI primitives (buttons, dialogs, data-table)
│   │   ├── ui/                    shadcn-generated primitives — do not hand-edit
│   │   └── shared/                composed shared components (PageHeader, EmptyState)
│   ├── hooks/                     cross-feature hooks (useDebounce, useMediaQuery)
│   ├── services/                  cross-feature service adapters not owned by any feature
│   ├── lib/                       framework-adjacent helpers (logger, fetcher, cn, date)
│   ├── utils/                     pure utilities (formatters, parsers, guards)
│   ├── types/                     global TS types + generated Supabase types
│   │   ├── database.ts            re-export of integrations/supabase/types
│   │   └── env.d.ts               typed import.meta.env
│   ├── contexts/                  React contexts that are not feature-scoped
│   ├── middleware/                request/response interceptors for supabase-js and fetch
│   ├── config/                    static config objects, sourced from env
│   │   ├── env.ts                 zod-validated env
│   │   ├── site.ts                brand, urls, defaults
│   │   ├── routes.ts              route constants
│   │   └── flags.ts               flag key catalog
│   ├── constants/                 truly constant values (enums, regexes, size caps)
│   ├── integrations/              generated / vendor-owned code — do not hand-edit
│   │   ├── supabase/              client.ts + types.ts (auto-generated)
│   │   └── lovable/               cloud-auth-js wrapper (auto-generated)
│   ├── styles/
│   │   ├── globals.css            Tailwind layers + design tokens (HSL variables)
│   │   └── tokens.css             semantic color/typography tokens
│   ├── assets/                    imported assets (icons, illustrations)
│   └── main.tsx                   entry
├── supabase/
│   ├── migrations/                sequential SQL migrations (never edited after merge)
│   ├── functions/                 edge functions (Deno), one folder each
│   ├── seed/                      idempotent seed SQL for local + preview
│   └── config.toml                auto-generated, do not hand-edit project-level settings
├── database/                      DB documentation + ERD sources (Mermaid, dbml)
├── docs/
│   ├── architecture/              the 17-module docs (see docs/architecture/README.md)
│   ├── adr/                       Architecture Decision Records (ADR-000, ADR-001, ...)
│   ├── runbooks/                  on-call runbooks per alert
│   ├── onboarding.md
│   └── deployment.md
├── tests/
│   ├── unit/                      pure lib/util tests (Vitest)
│   ├── integration/               feature-level tests with MSW + testing-library
│   ├── e2e/                       Playwright against local preview
│   └── fixtures/                  shared test data
├── scripts/                       repo automation (typegen, migrate, seed)
├── .github/
│   ├── workflows/                 CI, CD, security, release
│   ├── ISSUE_TEMPLATE/
│   └── CODEOWNERS
├── .lovable/                      Lovable metadata (plan.md, meta.yaml if design system)
├── .env.example                   documented, never contains real values
├── .env                           local only, gitignored (Lovable-managed for cloud vars)
├── .editorconfig
├── .nvmrc
├── .npmrc                         registry + private packages
├── .gitignore
├── .prettierrc, .prettierignore
├── eslint.config.js
├── tsconfig.json, tsconfig.node.json
├── tailwind.config.ts
├── postcss.config.js
├── vite.config.ts
├── vitest.config.ts
├── playwright.config.ts
├── package.json
├── bun.lockb (or package-lock.json)
├── LICENSE
└── README.md
```

### Directory purposes (one-liner each)
- **public/** — served verbatim; never imported.
- **src/app/** — the composition root: routing, providers, layouts.
- **src/features/** — vertical slices; the only place product code grows.
- **src/components/** — reusable UI primitives shared by ≥2 features.
- **src/hooks/** — cross-feature React hooks.
- **src/services/** — cross-feature service adapters (e.g., analytics facade).
- **src/lib/** — glue and helpers with side effects (logger, fetch, date).
- **src/utils/** — pure, side-effect-free helpers.
- **src/types/** — ambient types and re-exported generated types.
- **src/contexts/** — non-feature React contexts.
- **src/middleware/** — interceptors (supabase-js, fetch, error mappers).
- **src/config/** — validated static configuration surfaced from env.
- **src/constants/** — enums, regex, size caps, magic numbers.
- **src/integrations/** — vendor-owned, generated code; never edited.
- **src/styles/** — Tailwind layers and design tokens.
- **src/assets/** — imported binaries.
- **supabase/** — DB migrations, edge functions, seed data.
- **database/** — human-facing DB docs, ERD, dictionaries.
- **docs/** — architecture, ADRs, runbooks.
- **tests/** — unit, integration, e2e.
- **scripts/** — repo maintenance scripts.

---

## 4. Development Environment Setup

### Required software
- Node.js **20 LTS** (pinned via `.nvmrc`).
- Bun **1.x** as package manager (Lovable default) OR npm 10 (documented fallback).
- Git **2.40+**.
- Docker Desktop (for local Supabase optional; most work uses the cloud project).
- Supabase CLI **latest** (for local db validation).
- Deno **1.x** (only if editing edge functions locally).

### IDE recommendations
- **VS Code** (primary).
- Cursor / Zed acceptable — same extension parity via `.vscode/extensions.json`.

### Required extensions (checked into `.vscode/extensions.json`)
- `dbaeumer.vscode-eslint`
- `esbenp.prettier-vscode`
- `bradlc.vscode-tailwindcss`
- `ms-playwright.playwright`
- `denoland.vscode-deno` (scoped to `supabase/functions/**`)
- `redhat.vscode-yaml`
- `github.vscode-github-actions`

### `.vscode/settings.json` (opinionated, checked in)
```jsonc
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": { "source.fixAll.eslint": "explicit" },
  "typescript.tsdk": "node_modules/typescript/lib",
  "typescript.preferences.importModuleSpecifier": "non-relative",
  "deno.enablePaths": ["supabase/functions"],
  "files.eol": "\n"
}
```

### Git configuration
- `core.autocrlf=input`
- `pull.rebase=true`
- Enforce signed commits (`commit.gpgsign=true`) for maintainers.
- `.gitattributes` normalizes line endings and marks lockfiles as binary.

---

## 5. Dependency Strategy

Every dependency has a designated owner file that wraps it. No feature imports a third-party library directly except through that wrapper. This keeps upgrades and swaps cheap.

### Core
| Package | Purpose | Wrapper |
|---|---|---|
| `react`, `react-dom` | UI runtime | — |
| `react-router-dom` | routing | `src/app/router.tsx` |
| `@tanstack/react-query` | server-state cache | `src/lib/query.ts` |
| `@supabase/supabase-js` | data + auth SDK | `src/integrations/supabase/client.ts` |
| `@lovable.dev/cloud-auth-js` | managed OAuth | `src/integrations/lovable/index.ts` |
| `zod` | runtime validation | used inline; schemas live beside features |
| `date-fns` | date math | `src/lib/date.ts` |
| `clsx` + `tailwind-merge` | className merging | `src/lib/cn.ts` |
| `sonner` | toasts | `src/lib/toast.ts` |
| `lucide-react` | icons | direct import allowed |
| `recharts` | charts | direct import in dashboard features |
| `@radix-ui/*` via shadcn | primitives | `src/components/ui/*` |

### Dev
| Package | Purpose |
|---|---|
| `typescript` | strict TS |
| `vite`, `@vitejs/plugin-react-swc` | build |
| `eslint` + `typescript-eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-boundaries` + `eslint-plugin-unused-imports` | linting + module boundaries |
| `prettier` + `prettier-plugin-tailwindcss` | formatting |
| `@types/*` | types |
| `tsgo` (or `tsc`) | typecheck in CI |
| `knip` | dead-code / unused-export detection |
| `depcheck` | unused deps |

### Testing
| Package | Purpose |
|---|---|
| `vitest` + `@vitest/coverage-v8` | unit + integration |
| `@testing-library/react` + `@testing-library/user-event` | component testing |
| `msw` | HTTP mocking (integration) |
| `@playwright/test` | e2e |
| `@axe-core/playwright` | a11y |

### Validation
- **Zod everywhere at trust boundaries**: URL params, form input, edge function bodies, webhook payloads, env parsing. Never trust a `JSON.parse` result without a schema.

### Logging & Observability
| Package | Purpose |
|---|---|
| `@sentry/react` | client errors + performance |
| `posthog-js` | product analytics + feature flags (optional; module 12 covers) |
| `@sentry/deno` (or manual `fetch`) | edge fn errors |

### Utilities
| Package | Purpose |
|---|---|
| `nanoid` | ids where UUID is overkill |
| `zustand` (optional) | tiny client state where Context is heavy |
| `react-hook-form` + `@hookform/resolvers` | forms with Zod |

### Justification principles
- Every added package must justify its bundle-size cost (< 30 KB gz for direct-imported UI libs).
- Prefer packages with TypeScript-first, tree-shakeable ESM.
- Prefer packages maintained by ≥ 3 contributors with ≥ monthly releases.
- Reject libraries that duplicate a Supabase primitive we already have.

---

## 6. Environment Variables

### Naming conventions
- `VITE_*` — public, embedded in client bundle at build.
- No prefix — server-only (edge functions).
- `TEST_*` — used only in test environments; never in production code.
- `PUBLIC_URL_*` — full URLs for OAuth redirects.
- SCREAMING_SNAKE_CASE always.

### Client (baked into bundle — treat as public)
```
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
VITE_SUPABASE_PROJECT_ID
VITE_APP_ENV=development|preview|production
VITE_APP_VERSION           # injected by CI from git sha or tag
VITE_SENTRY_DSN            # public DSN
VITE_POSTHOG_KEY           # public
VITE_POSTHOG_HOST
```

### Server / edge (never in client bundle)
```
SUPABASE_URL
SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY   # Cloud users: unavailable, do not fabricate
LOVABLE_API_KEY             # managed
RESEND_API_KEY
PADDLE_API_KEY
PADDLE_WEBHOOK_SECRET
INVITE_JWT_SECRET
NOTIF_UNSUB_SECRET
SENTRY_DSN_SERVER
```

### Environments
| Env | Where values live | Access |
|---|---|---|
| local dev | `.env` (Lovable-managed for cloud vars) | developer only |
| CI | GitHub Actions Secrets | ephemeral |
| preview | Vercel/Netlify preview env | isolated per PR |
| production | Lovable Cloud secrets + Vercel prod env | on-call only |

### Rules
- `.env.example` is the source of truth for _which_ variables exist; must be committed.
- `.env` is `.gitignore`d; must never contain production secrets.
- Every `import.meta.env` read is centralized in `src/config/env.ts` and Zod-validated at boot. Missing/malformed vars fail-fast with a readable error before any UI renders.
- Rotate secrets quarterly by policy; rotation runbook in `docs/runbooks/rotate-secrets.md`.
- Never `console.log` secrets — enforced by ESLint rule + Sentry scrubbing.

---

## 7. Configuration Management

### Layers (highest wins)
1. Feature-flag override (per user/workspace/tenant, module 12).
2. Feature flag (percentage / targeting).
3. Environment variable.
4. Static config (`src/config/site.ts`).
5. Compile-time default.

### Application config
`src/config/site.ts` holds brand identity, support URLs, default locale, feature catalog metadata. Immutable at runtime.

### Environment config
`src/config/env.ts` — Zod-parsed, typed:
```ts
export const env = EnvSchema.parse(import.meta.env)
```

### Feature flags
- Keys catalog in `src/config/flags.ts` (single source; used by TS narrowing).
- Client hook `useFeatureFlag(key)`; server `is_enabled(...)` in Postgres.
- Rollout via admin panel; audit-logged on change.

### Runtime configuration
Anything that must change without redeploy lives in `site_settings` (module 12). Client reads once at boot; realtime subscription for admin-tweaked keys.

### Secrets management
- Lovable Cloud secrets for all server-side keys.
- Never `.env`-committed.
- Rotation policy: 90 days for API keys, 180 days for signing secrets, immediate on suspected leak.
- Break-glass: `docs/runbooks/rotate-*.md`.

---

## 8. Git Strategy

### Branching model — **Trunk-based with short-lived branches**
- `main` is always deployable.
- Feature branches: `feat/<scope>-<slug>`, max 3 days alive.
- Fix branches: `fix/<scope>-<slug>`.
- Chore/docs/refactor: `chore/*`, `docs/*`, `refactor/*`.
- No long-lived `develop` branch. Release branches only for hotfixes off a tag: `release/1.4.x`.

### Commit convention — **Conventional Commits**
`<type>(<scope>): <summary>` where type ∈ `feat|fix|chore|docs|refactor|perf|test|build|ci|revert`. Enforced by `commitlint` in a `commit-msg` hook (via `simple-git-hooks`).

Examples:
```
feat(billing): add Paddle checkout session
fix(auth): reset password redirect on Safari
chore(deps): bump vite to 5.4.10
```

### Pull request workflow
1. Draft PR opened immediately (shares intent early).
2. CI green required (`lint`, `typecheck`, `test`, `build`).
3. PR template forces: what/why, screenshots for UI, migration notes, rollback plan.
4. CODEOWNERS auto-requests reviews.
5. At least 1 approval; 2 for anything touching `supabase/migrations/**` or `.github/workflows/**`.
6. Squash-merge only; PR title becomes commit; branch auto-deleted.

### Code review process
- Reviewer SLA: first response < 4 business hours.
- Author responds to every comment (accept, refute, defer with ticket).
- Nits prefixed `nit:` and are non-blocking.
- Security-sensitive PRs (auth, RBAC, RLS, billing) require the on-call security reviewer.

### Release workflow
- Every merge to `main` deploys to production automatically (see §18).
- Tags follow **semver** on the app version: `v1.4.0`.
- Release notes generated from Conventional Commits (`changesets` or `release-please`).

### Version tagging
- `vMAJOR.MINOR.PATCH` on every prod release.
- Migrations tagged separately by filename timestamp; never renamed after merge.

---

## 9. Coding Standards

### Naming conventions
| What | Convention | Example |
|---|---|---|
| Component files | `PascalCase.tsx` | `UserAvatar.tsx` |
| Hook files | `useCamelCase.ts` | `useWorkspace.ts` |
| Utility/lib files | `camelCase.ts` | `formatCurrency.ts` |
| Test files | mirror + `.test.ts(x)` | `formatCurrency.test.ts` |
| Types-only file | `types.ts` inside feature |  |
| Constants file | `constants.ts` |  |
| Route files | `routes.tsx` per feature |  |
| React components | `PascalCase` | `<UserAvatar/>` |
| Hooks | `useX` | `useAuth` |
| Functions | `camelCase`, verb-first | `fetchInvoices` |
| Booleans | `is/has/can/should` prefix | `isLoading` |
| Constants | `SCREAMING_SNAKE_CASE` | `MAX_UPLOAD_BYTES` |
| Enums | `PascalCase` singular | `SubscriptionStatus` |
| Types/Interfaces | `PascalCase`, no `I` prefix | `Invoice`, not `IInvoice` |
| Generic params | single letter or `TFoo` | `T`, `TItem` |
| Zod schemas | `PascalCase` + `Schema` | `InvoiceSchema` |

### Folder conventions
- `kebab-case` for folder names (`api-keys`, `blog-posts`).
- One feature = one folder under `src/features/`.
- No default exports for utilities and hooks (named exports only). Default exports allowed for React page components used by lazy routing.

### Database naming
- Tables: `snake_case`, plural (`user_roles`, `blog_posts`).
- Columns: `snake_case`, singular (`created_at`, `owner_id`).
- Primary key: `id` (uuid).
- Foreign key: `<referenced_table_singular>_id` (`workspace_id`).
- Timestamps: `created_at`, `updated_at`, `deleted_at` (all `timestamptz`).
- Booleans: `is_*`, `has_*`.
- Enums: `<domain>_status`, values lowercase.
- Indexes: `<table>_<cols>_idx`; unique: `_key`.
- RLS policies: `"<role/audience> can <action> <resource>"`.
- Functions: `snake_case`, verb-first; SECURITY DEFINER functions prefixed with domain (`has_role`, `is_workspace_member`).

### API naming
- REST paths: `/v<major>/<plural-noun>[/<id>[/<sub-resource>]]`, kebab-case, lowercase.
- Query params: `snake_case`.
- JSON keys: `snake_case` on the wire, converted to `camelCase` at the client edge (or kept snake in TS — pick one and enforce).
- Actions that aren't CRUD: `POST /v1/subscriptions/:id/cancel` (verb after resource).

---

## 10. Code Quality

### ESLint (`eslint.config.js`)
- Base: `@eslint/js` recommended + `typescript-eslint` strict + `react-hooks` recommended.
- Additional rules:
  - `no-console` (allow `warn`, `error`) — force `logger` usage.
  - `no-restricted-imports` — block `@supabase/supabase-js` outside `src/integrations/supabase/`.
  - `boundaries/element-types` — enforce feature isolation.
  - `unused-imports/no-unused-imports` — error.
  - `import/order` — grouped and alphabetized.
  - Custom rule (project-local): forbid em-dashes (`—`) in strings and JSX text.

### Prettier
- `semi: false`, `singleQuote: true`, `printWidth: 100`, `trailingComma: "all"`, `arrowParens: "always"`.
- `prettier-plugin-tailwindcss` for class ordering.

### Formatting enforcement
- Pre-commit hook (`simple-git-hooks` + `lint-staged`) runs `prettier --write` and `eslint --fix` on staged files.
- CI runs `pnpm format:check` + `pnpm lint` — fail on diff.

### Static analysis
- `tsc --noEmit` (or `tsgo`) with strictest options:
  ```jsonc
  {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "exactOptionalPropertyTypes": true,
    "useUnknownInCatchVariables": true,
    "verbatimModuleSyntax": true
  }
  ```

### Dead-code detection
- `knip` weekly in CI; fails PR if unused exports/files exceed baseline.

### Dependency auditing
- `bun pm audit` (or `npm audit`) in nightly CI.
- Dependabot (or Renovate) weekly PRs, grouped by ecosystem, auto-merge patch updates after CI.
- `code--dependency_scan` (Lovable) invoked before each release tag.

---

## 11. Security Baseline

### Authentication
- Supabase Auth (email/password + Google). MFA (TOTP) for admin roles from day one. HIBP leaked-password check enabled.

### Authorization
- All authorization in Postgres RLS.
- Roles in dedicated `user_roles` table (never on profile).
- Permission checks via SECURITY DEFINER `has_role` / `has_permission`.
- Every `public` table: `GRANT` + `ENABLE RLS` + `POLICY` in the same migration.

### Environment security
- `.env` gitignored; secret scanning enabled on the repo (GitHub secret scanning + `trufflehog` in CI).
- No secret ever logged.

### Secret handling
- Lovable Cloud secrets for all server keys.
- Rotation runbook (§7).
- Client bundle audit in CI: fail if `SUPABASE_SERVICE_ROLE_KEY` or any non-`VITE_` env token appears in the built JS.

### Dependency security
- SCA via `bun pm audit` + Dependabot.
- SBOM generated per release (`cyclonedx-bom`).
- Pin exact versions for security-critical packages (auth, crypto).

### OWASP top-10 considerations
| Risk | Mitigation |
|---|---|
| A01 Broken Access Control | RLS + edge-function guards |
| A02 Cryptographic Failures | Supabase-managed TLS, bcrypt/argon2id for keys |
| A03 Injection | Parameterized queries only; no `execute_sql`; Zod validation |
| A04 Insecure Design | ADRs for every trust-boundary decision |
| A05 Misconfiguration | CSP, HSTS, X-Frame-Options headers on hosting |
| A06 Vulnerable Deps | audit + Dependabot |
| A07 Auth Failures | MFA, HIBP, rate limits |
| A08 Data Integrity Failures | Signed webhooks (HMAC), signed invite tokens |
| A09 Logging Failures | Structured logs + audit_logs table |
| A10 SSRF | Outbound webhook egress allow-list, block RFC1918 |

### Input validation
- Zod schemas at every boundary — forms, URL params, edge fn bodies, webhook payloads.
- Length caps and MIME allow-lists on all uploads.

### Rate limiting
- Postgres `check_rate_limit(bucket, limit, window)` used from edge functions.
- Enforce per: IP, user, api-key, workspace.
- Login and password reset rate-limited by GoTrue.

### CSP (initial policy)
```
default-src 'self';
script-src 'self' 'wasm-unsafe-eval' https://*.sentry.io https://*.posthog.com;
style-src 'self' 'unsafe-inline';
img-src 'self' data: https:;
connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.sentry.io https://*.posthog.com;
frame-ancestors 'none';
```

---

## 12. Error Handling Foundation

### Global error handling
- Client: React `<ErrorBoundary>` at app root + per-route boundaries.
- Unhandled rejections: `window.addEventListener('unhandledrejection', ...)` routes to Sentry + `error_reports`.
- Server (edge): `withErrorHandler(handler)` wrapper that catches, logs, returns RFC 7807.

### API error structure (RFC 7807 `application/problem+json`)
```json
{
  "type": "https://docs.doctools.io/errors/rate-limited",
  "title": "Too Many Requests",
  "status": 429,
  "detail": "Retry after 30 seconds.",
  "instance": "/v1/tools/foo/run",
  "trace_id": "01HXXXXXXXXX"
}
```

### Error boundaries
- Root boundary renders friendly message + retry.
- Route boundaries preserve navigation.
- Never swallow errors silently; always `logger.error` with context.

### User-friendly errors
- Map error codes to human copy in `src/features/*/lib/errors.ts`.
- Toast for transient errors, inline for form errors, full-page for auth/network.

---

## 13. Logging Strategy

### Levels
`fatal` (page crash), `error` (recoverable failure), `warn` (unexpected but continued), `info` (state change), `debug` (dev-only).

### Categories
| Category | Sink | Retention |
|---|---|---|
| Application logs | Sentry breadcrumbs + PostHog events | 30 d |
| Error logs | Sentry + `error_reports` table fallback | 90 d |
| Audit logs | `audit_logs` (append-only) → archive | 90 d hot / 7 y cold |
| Security logs | `service_logs` + SIEM stream | 1 y |
| Performance logs | Sentry Performance + Web Vitals events | 30 d |

### Structured format (server + client)
```json
{ "ts":"…","level":"info","service":"web","route":"/dashboard","user_id":"…","trace_id":"…","message":"…","meta":{…} }
```

### Redaction rules (centralized in `src/lib/logger.ts` + edge equivalent)
- Strip fields matching `password|token|secret|authorization|cookie` at any depth.
- Hash emails and IPs with rotating daily salt before persisting.
- Cap `meta` at 8 KB; overflow truncated.

---

## 14. Monitoring Strategy

### Application monitoring
- Sentry Performance (transactions, spans) sampled 10%.
- Web Vitals (LCP, INP, CLS) reported to PostHog + Sentry.

### Error monitoring
- Sentry Issues; alert on new issue types + regression on resolved issues.
- Fingerprint-based dedupe (client + server).

### Analytics
- PostHog: funnels, retention, feature usage.
- Product analytics events schema-registered (`docs/architecture/06-analytics.md`).

### Health checks
- `/api/health` edge function returns `{ db, auth, storage, ai_gateway }` with timings.
- External uptime pinger (Better Stack / Grafana Synthetic) every minute.

### Dashboards
- One per module (auth, billing, api-gateway, cms, files) + one exec KPI board.

### Alerts
- Routed to PagerDuty by severity: `sev-1` phone, `sev-2` chat, `sev-3` daily digest.
- SLO-based (error budget) rather than raw thresholds — see module 17.

---

## 15. Performance Baseline

### Lazy loading
- Every route lazy-loaded via `React.lazy` in `src/app/router.tsx`.
- Non-critical components (charts, editors) lazy-loaded with a suspense fallback.

### Code splitting
- Vite manual chunks: `react`, `supabase`, `charts`, `editor` split to separate chunks.
- `import()` boundaries at feature level.

### Caching readiness
- React Query defaults: `staleTime: 30s`, `gcTime: 5min`.
- HTTP: static assets fingerprinted; `Cache-Control: public, immutable, max-age=31536000`.
- HTML: `Cache-Control: no-cache`.
- CDN in front of Vercel (default).

### Image optimization
- Use `<img>` with `loading="lazy" decoding="async"` and explicit `width`/`height`.
- Store originals in `blog-media` bucket; serve resized via Supabase Storage transform (`?width=800`).
- SVG icons via `lucide-react` (tree-shaken).

### Database optimization readiness
- Every FK has an index.
- Every table > 100k rows expected has an appropriate composite index designed at creation.
- `EXPLAIN ANALYZE` snapshot committed for every hot query.
- Partitioning documented for `events`, `page_views`, `audit_logs` (module 6 & 11).
- Slow-query alert via `supabase--slow_queries`.

### Bundle budget
- Initial JS < 200 KB gz.
- Fail CI when regressed by > 10% via `size-limit`.

---

## 16. Documentation Standards

### README (repo root)
- 1-minute pitch, quickstart (`bun install && bun dev`), links to onboarding, deployment, architecture, contribution guide, license.

### Architecture documentation
- `docs/architecture/README.md` indexes 17 module docs.
- Each module follows the 17-section contract.

### ADRs
- `docs/adr/NNNN-<slug>.md` for every non-trivial decision. Template: context / decision / consequences / status.

### API documentation
- OpenAPI spec generated from route handlers; hosted at `/developers/reference`.
- Versioned by URL major segment.

### Database documentation
- `database/erd.md` (Mermaid) + `database/dictionary.md` (columns, types, constraints).
- Auto-regenerated by a script that introspects `information_schema` and diffs against committed docs.

### Developer onboarding
- `docs/onboarding.md`: accounts to request, local setup checklist, "first PR" starter tasks, mentor assignment.

### Deployment guide
- `docs/deployment.md`: environments, promotion flow, rollback runbook, on-call rotation.

### Runbooks
- One per alert in `docs/runbooks/`. Every alert links to its runbook.

---

## 17. Testing Foundation

### Pyramid
- **Unit** (Vitest) — pure functions in `lib/`, `utils/`, and feature `lib/`. Fast, > 70% of test count.
- **Integration** (Vitest + Testing Library + MSW) — components with data hooks, mocked Supabase.
- **E2E** (Playwright) — critical user journeys against a local preview (`bun dev`) or preview URL.
- **Contract** — edge functions tested with `deno test` + recorded fixtures for external APIs.
- **DB** — pgTAP tests for RLS policies (`supabase test db`).

### Coverage targets
- Overall lines ≥ 70%, feature `lib/` ≥ 90%, RLS policies 100%.

### Folder structure
```
tests/
  unit/
  integration/
  e2e/
  fixtures/
supabase/tests/           # pgTAP
supabase/functions/*/test.ts
```

### Conventions
- Test file name mirrors source (`useAuth.ts` → `useAuth.test.ts`), colocated for feature-internal tests, in `tests/` for cross-cutting.
- Arrange / Act / Assert blocks separated by blank lines.
- No snapshot tests for arbitrary DOM; use them only for stable data transforms (MDX → HTML).
- Data factories in `tests/fixtures/` (`makeUser`, `makeWorkspace`) — never inline giant literals.

---

## 18. CI/CD Readiness

### GitHub Actions workflows
- `.github/workflows/ci.yml` on every PR:
  1. Setup Node + Bun cache.
  2. `bun install --frozen-lockfile`.
  3. `bun lint`, `bun typecheck`, `bun test`, `bun build`.
  4. Upload build artifact.
  5. Playwright e2e (headed=false) against built app.
- `.github/workflows/security.yml` nightly: `bun pm audit`, `trufflehog`, dependency review.
- `.github/workflows/release.yml` on tag: build, upload SBOM, publish release notes.

### Deployment
- Preview: every PR gets a Vercel preview URL wired to a preview Supabase project (or the shared cloud with schema branching).
- Production: merge to `main` triggers Vercel prod deploy after CI green.
- Migrations: applied via Lovable Cloud migration tool as part of the PR review; only ever forward-only.

### Environment promotion
`local → PR preview → production`. No manual copy of code between; only config differs.

### Rollback strategy
- **Frontend**: Vercel instant rollback to the previous deployment (< 60 s).
- **Migrations**: never rolled back; forward-fix migration authored, reviewed, applied.
- **Feature flags**: primary rollback for behavior changes — flip flag, no deploy needed.
- Runbook: `docs/runbooks/rollback.md`.

### Release cadence
- Continuous deploy; average 5–20 prod deploys/day.
- Weekly tagged release for external changelog consumers.

---

## 19. Scalability Considerations

### 1M+ users
- All hot tables partitioned (events, page_views, audit_logs) from day one.
- All list queries paginated (cursor for hot paths).
- Realtime subscriptions scoped tightly (per-user, per-workspace).
- Rate limits at API gateway + per-key.
- CDN in front of static + cache-friendly response headers.
- Postgres read replica added at ~10k QPS; supabase-js reads routed via `db.readonly` client.

### Multi-tenancy
- `tenant_id` column pattern reserved on every user-owned table (module 16). Backfilled to default tenant now; migration to enforce `NOT NULL` when the first paying tenant onboards.

### Microservices migration path
- Each feature already has a public `index.ts` — extractable to a package.
- Edge functions are already single-purpose Deno modules — trivially portable to Cloudflare Workers or Fly Machines.
- The only shared state is Postgres — extractable via schema-per-service if needed later.

### Marketplace, AI, Plugins
- Adapter interfaces defined up front (module 15 AI adapter, module 14 listing types).
- Registry pattern: `src/features/plugins/registry.ts` maps a slug to a dynamic import.
- Sandboxing plan documented before v1 (module 14 open questions).

### Third-party integrations
- Every integration wrapped in `src/integrations/<vendor>/` with a stable internal interface.
- Outbound webhooks module (13) is the generic mechanism for downstream consumers.

---

## 20. Common Mistakes

| Mistake | Consequence | Prevention |
|---|---|---|
| Storing roles on `profiles` | privilege escalation | Roles table + `has_role` (RBAC memory) |
| Skipping RLS "for now" | data leaks | RLS mandatory on every table before merge |
| Missing `GRANT` after `CREATE TABLE` | app cannot read the new table | Migration template enforces the four-step order |
| Recursive RLS policies | infinite recursion | SECURITY DEFINER helpers |
| Hand-editing generated files | overwritten on next sync | `src/integrations/*` marked read-only in review |
| Layered folders (`components/`, `services/`) instead of features | change fan-out | Feature-slice architecture from day one |
| Inline Supabase calls in components | untestable, unmockable | React Query + feature `api/` layer |
| No env validation | broken deploys, silent misconfig | Zod-parsed `src/config/env.ts` fails fast |
| Console.log everywhere | leaks + noise | Central logger + ESLint `no-console` |
| Missing pagination | queries degrade at 10k rows | Cursor pagination convention |
| Migrations edited after merge | drift, unreproducible envs | Immutable migration files; forward-only |
| No idempotency on webhook consumers | duplicate charges | Event-id dedupe + upserts |
| Coupling to Sentry SDK APIs | vendor lock | `src/lib/logger.ts` wrapper |
| No error budgets | alert fatigue | SLO-driven alerting (module 17) |
| Skipping ADRs | tribal knowledge, re-litigation | `docs/adr/` required for non-trivial choices |

---

## 21. Best Practices (enterprise-grade)

1. **Optimize for reading**, not writing — code is read 10× more than written; verbose names, colocated tests, ADRs.
2. **Fail closed** everywhere — RLS defaults deny, flags default off, gateway default 401.
3. **One-way doors get ADRs** — reversible choices don't.
4. **Every alert has a runbook** or it isn't an alert; it's noise.
5. **Every table has audit hooks** for security-relevant fields.
6. **Every mutation is idempotent** where a retry can occur.
7. **Every third-party call has a timeout, retry, and circuit breaker.**
8. **Every feature has a kill switch** (feature flag).
9. **Every secret has a rotation runbook.**
10. **Every deploy is reversible in one click** (flags, rollback).
11. **Every dependency is wrapped** in a project-owned adapter.
12. **Every list endpoint paginates and every big table partitions.**
13. **Every environment is reproducible** from `main` + secrets + a fresh Supabase project.
14. **Every new engineer ships to prod in week 1** with a starter task that touches lint, test, migration, and deploy.
15. **Every PR fits on one screen** or is split; PRs > 400 lines require justification.
16. **Every quarter has an incident review + housekeeping sprint** to burn tech debt intentionally.
17. **Every model of scale doubling** (10× users) triggers a re-review of the top 5 query plans and top 5 dashboards.

---

## 22. Implementation Roadmap

Legend: **[C]** critical, **[R]** recommended, **[O]** optional.

### Phase 0 — Repo bootstrap (Day 0)
1. **[C]** Create GitHub repo; add `LICENSE`, `README.md` skeleton, `.gitignore`, `.gitattributes`, `.editorconfig`, `.nvmrc`.
2. **[C]** Initialize Lovable project + connect to GitHub (bidirectional sync).
3. **[C]** Enable Lovable Cloud (Supabase); record project ref + publishable key in `.env`.
4. **[C]** Commit baseline `package.json`, `tsconfig.json`, `vite.config.ts`, `tailwind.config.ts`, `postcss.config.js`.
5. **[C]** Add CODEOWNERS, PR template, issue templates, SECURITY.md.

### Phase 1 — Tooling & conventions (Day 1)
6. **[C]** ESLint config (typescript-eslint + boundaries + import + unused-imports + no-console).
7. **[C]** Prettier + tailwind plugin + `.prettierrc`.
8. **[C]** `simple-git-hooks` + `lint-staged` + `commitlint`.
9. **[C]** `tsconfig` in strict mode with all `strict*` flags enabled.
10. **[R]** `knip`, `depcheck`, `size-limit` scripts.
11. **[C]** `.vscode/settings.json` + `.vscode/extensions.json`.

### Phase 2 — Structure & design system (Day 1–2)
12. **[C]** Create top-level folders per §3.
13. **[C]** `src/styles/globals.css` + `tokens.css` with HSL semantic tokens; Tailwind config maps tokens.
14. **[C]** shadcn primitives generated into `src/components/ui/` (do not hand-edit).
15. **[C]** App shell: `App.tsx`, `router.tsx`, `providers/` (Auth, QueryClient, Theme, Tenant), `layouts/`.

### Phase 3 — Config & security scaffolding (Day 2)
16. **[C]** `src/config/env.ts` with Zod schema; enforce fail-fast.
17. **[C]** `src/config/site.ts`, `routes.ts`, `flags.ts`.
18. **[C]** `src/lib/logger.ts`, `toast.ts`, `cn.ts`, `date.ts`, `query.ts`.
19. **[C]** Global `<ErrorBoundary>` + `window.error` / `unhandledrejection` wiring.
20. **[R]** Sentry SDK init + PostHog init behind env flag.

### Phase 4 — Backend foundations (Day 2–3)
21. **[C]** First migration: `profiles`, `user_roles`, `has_role`, `has_permission`, triggers `handle_new_user`, `handle_new_user_role`.
22. **[C]** RLS policies + GRANTs on every table (four-step contract).
23. **[C]** `workspaces`, `workspace_members`, `is_workspace_member` (module 3).
24. **[C]** `audit_logs`, `log_audit` function (module 11).
25. **[C]** `request_rate_limits` + `check_rate_limit` (module 9).
26. **[R]** `feature_flags`, `feature_flag_overrides`, `is_enabled` (module 12).
27. **[R]** `site_settings` (module 12).

### Phase 5 — Auth & session (Day 3)
28. **[C]** Enable Email/Password + Google via `configure_social_auth`.
29. **[C]** Enable HIBP check.
30. **[C]** `/auth`, `/reset-password`, `/auth/callback` routes.
31. **[C]** `AuthProvider` with `onAuthStateChange` + `getUser` for trust checks.
32. **[R]** MFA (TOTP) enrollment UI; require MFA for admin.

### Phase 6 — Feature slices bootstrap (Day 3–4)
33. **[C]** Scaffold each feature folder in `src/features/*` with `index.ts`, `routes.tsx`, `README.md`, empty `components/`, `hooks/`, `api/`, `lib/`, `types.ts`.
34. **[C]** ESLint `boundaries` rule enforces feature isolation.
35. **[R]** Placeholder pages for `billing`, `marketplace`, `ai` behind feature flags.

### Phase 7 — Testing & CI (Day 4)
36. **[C]** Vitest config + a passing example test per test type.
37. **[C]** Playwright config + a passing smoke test.
38. **[C]** GitHub Actions `ci.yml`.
39. **[R]** `security.yml` nightly; `release.yml` on tag.
40. **[R]** Dependabot config; auto-merge patch after CI.

### Phase 8 — Observability & docs (Day 4–5)
41. **[C]** `error_reports` table + client logger `ship()` fallback.
42. **[C]** `/api/health` edge function.
43. **[C]** `docs/architecture/README.md` + 17 module docs.
44. **[C]** `docs/onboarding.md`, `docs/deployment.md`, first ADRs (repo layout, RBAC, RLS).
45. **[R]** External uptime monitor pointed at `/api/health`.

### Phase 9 — Deploy & guardrails (Day 5)
46. **[C]** Vercel project connected to `main`; preview per PR.
47. **[C]** CSP + security headers configured at hosting layer.
48. **[C]** Bundle budget check (`size-limit`) in CI.
49. **[R]** SBOM generation on release tags.
50. **[R]** Rollback runbook rehearsed once.

### Phase 10 — Future-ready hooks (Week 2+)
51. **[R]** `tenant_id` column reserved on all data tables (nullable now; enforced when first tenant onboards).
52. **[R]** `plugins/registry.ts` skeleton.
53. **[R]** AI adapter interface stub (`src/features/ai/adapter.ts`) — unimplemented but typed.
54. **[O]** Marketplace listing schema drafted in ADR; no tables yet.
55. **[O]** OpenAPI generator scaffold; empty spec published to `/developers/reference`.

---

## Acceptance checklist (post-initialization)

- [ ] `bun install && bun dev` boots the app in < 10 s on a clean checkout.
- [ ] `bun lint`, `bun typecheck`, `bun test`, `bun build` all pass on `main`.
- [ ] A new PR opens a preview URL with Auth + Dashboard reachable.
- [ ] Creating a user auto-provisions `profiles`, `user_roles`, and `workspaces` rows.
- [ ] Every `public` table has GRANTs + RLS + at least one policy.
- [ ] `.env.example` matches the Zod schema in `src/config/env.ts`.
- [ ] `docs/architecture/` contains 17 module docs and an index.
- [ ] Sentry receives a test error; PostHog receives a test event.
- [ ] Rollback via Vercel preview → prod verified once.
- [ ] CODEOWNERS routes every folder to a real reviewer.
- [ ] All secrets present in Cloud secrets; none in `.env` beyond `VITE_*` publishables.

This checklist is the definition of done for Project Initialization. Ship it before the second feature branch is opened.
