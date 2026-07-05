# Environment & Configuration Management Blueprint

Owner: Principal Architecture + Platform/DevOps
Audience: Every engineer, SRE, and security reviewer touching deploys, secrets, or config through 2030.
Stack of record: Lovable + React 18 + Vite 5 + TS 5 + Tailwind v3 | Supabase (Lovable Cloud) | Vercel | Sentry + PostHog
Non-negotiable: this document describes the actual, enforced behavior of the platform — not a wish list.

---

## 1. Purpose

### Why Environment Management matters
Environments are the physical embodiment of the software lifecycle. Without disciplined separation, "it works on my machine" scales into outages, data leaks, and compliance findings. A well-designed environment topology lets us:
- Ship 10–20 times a day without touching production data.
- Reproduce any production bug in a lower environment within minutes.
- Onboard a new engineer with zero access to production and full productivity in dev.
- Pass SOC 2 / ISO 27001 environment-separation controls without redesign.

### Why Configuration Management matters
Configuration is code that determines behavior at runtime. If it drifts, applications behave differently in each environment for reasons no one can reproduce. Configuration management ensures:
- The **same artifact** runs in every environment (immutable builds).
- Behavior differences are declared, reviewed, and audited (config, not code).
- Secrets are never in the build artifact, never in git, never in logs.
- A rollback restores both code and configuration atomically.

### Business benefits
- Faster time-to-market (parallel environments, no queueing).
- Lower incident MTTR (identical artifacts, environment-only variables).
- Lower audit cost (traceable secret and config changes).
- Enterprise-sales enablement (customers ask "how do you separate prod?" — we answer with this doc).

### Engineering benefits
- Deterministic builds; bugs cannot be blamed on "different config in prod".
- Feature flags decouple deploy from release, enabling continuous delivery.
- Zod-validated env prevents 3 AM pager for a missing variable.

### Scalability considerations
- Multi-region: config layer already environment-scoped; adding a region is adding a scope, not rearchitecting.
- Multi-tenant: tenant-specific overrides ride on top of environment defaults.
- White-label: brand tokens are configuration, not code.

---

## 2. Environment Strategy

We operate **five logical environments** plus every developer's laptop. Each has a single purpose; no environment does double duty.

| # | Environment | Purpose | Data | Consumers | Uptime SLO |
|---|---|---|---|---|---|
| 0 | Local | dev inner loop | seeded fixtures | one engineer | best-effort |
| 1 | Development (`dev`) | integration on `main` | seeded + synthetic | all engineers | 99% (biz hours) |
| 2 | QA | test automation, exploratory | seeded + PII-free clone | QA + engineers | 99% |
| 3 | Staging | pre-prod release gate; identical to prod | anonymized prod snapshot (weekly) | release captain, QA | 99.5% |
| 4 | Production | live customer traffic | live | customers | 99.9% |
| — | Preview (ephemeral) | per-PR review | seeded + PR-scoped | reviewers | ephemeral |

Notes:
- **QA** and **Testing** are consolidated into one environment (`qa`); "testing" is a lifecycle stage, not a separate infra. If regulatory need forces a split later, `test` can be forked from `qa`.
- **Preview** is not numbered because it's ephemeral (one per PR), destroyed on merge.

### Differences at a glance
| Aspect | Local | dev | qa | staging | prod |
|---|---|---|---|---|---|
| Supabase project | shared "dev" project | shared "dev" project | dedicated "qa" project | dedicated "staging" project | dedicated "prod" project |
| Domain | localhost:8080 | dev.doctools.io | qa.doctools.io | staging.doctools.io | app.doctools.io + custom domains |
| Auth provider creds | Lovable-managed dev | Lovable-managed dev | Lovable-managed dev | Lovable-managed prod (BYO) | Lovable-managed prod (BYO) |
| Payments (Paddle) | sandbox | sandbox | sandbox | sandbox | live |
| Email (Resend) | catch-all inbox | catch-all inbox | catch-all inbox | test domain | production domain |
| Feature flags default | all on | all on | as-in-prod + release candidates | as-in-prod | curated rollout |
| Data | seeded | seeded | seeded + anonymized snapshot | anonymized prod snapshot | live |
| Access | developer laptop | any employee | QA + engineers | on-call + release captain | on-call only, break-glass |
| Rate limits | permissive | permissive | prod-like | prod | prod |
| Log verbosity | debug | info | info | warn | warn |
| Sentry env tag | `local` | `dev` | `qa` | `staging` | `production` |

### Deployment flow (default)
```text
laptop  ──PR──►  Preview (ephemeral, auto)
                       │
                       ▼ (merge to main)
                     dev  ──auto──►  qa  ──manual promote──►  staging  ──approval──►  production
```

### Promotion strategy
- **Artifact promotion, not rebuild.** The exact Vite build (hash-identified) is promoted; only env vars and secrets change.
- **DB migrations** promoted through environments in the same order; a migration cannot skip an env.
- **Config changes** (site_settings, feature flags) promoted via export/import scripts or admin-panel change with audit log.

### Isolation requirements
- Separate Supabase project per environment (independent DB, storage bucket, GoTrue tenant).
- Separate secrets vault per environment; no cross-env reuse.
- Separate Sentry projects tagged with `environment`.
- Separate PostHog project or `environment` property.
- Distinct DNS zones for non-prod (`*.doctools-nonprod.io`) to reduce phishing surface.
- Prod has its own AWS/Cloudflare account (if we ever add self-hosted infra); non-prod shares one.

---

## 3. Environment Architecture

### Configuration hierarchy (lowest → highest precedence)
1. **Compile-time defaults** in source (e.g. `DEFAULT_PAGE_SIZE = 25`).
2. **Static config** (`src/config/site.ts`) — brand, URLs, immutable per build.
3. **Build-time env vars** (`VITE_*`) — baked into the bundle by Vite; environment-specific because each env builds its own artifact only if bundle-embedded values differ… otherwise we promote the same artifact.
4. **Runtime env vars** (server-side, edge functions).
5. **Runtime settings** in Postgres (`site_settings` table, module 12) — changeable without redeploy.
6. **Feature flag evaluation** (`feature_flags` + overrides) — user/workspace/tenant scoped.
7. **Per-request context** (JWT claims, headers, route params).

The higher the layer, the shorter the change latency and the smaller the blast radius on rollback.

### Build-time vs runtime vs deployment-time
| Kind | Where set | Change requires | Examples |
|---|---|---|---|
| Build-time | CI env → Vite | new build | `VITE_APP_VERSION`, `VITE_SENTRY_DSN` |
| Deployment-time | Vercel env / Cloud secrets | new deploy (no rebuild) | Server-side API keys |
| Runtime | Postgres tables | live | Feature flags, site settings |

### Configuration flow through the app
```text
CI build
  ├─ reads VITE_* → embeds in bundle
  └─ produces immutable artifact ─► Vercel deploy
                                       │
                                       ▼
       Runtime container/edge fn ── reads Cloud secrets
                                       │
                                       ▼
       Client boot ── fetches site_settings + user flags ── AuthProvider ── App
```

### Environment boundaries
- Client (browser) sees only `VITE_*` and results of authenticated queries.
- Server (edge fn) sees Cloud secrets and can call service_role-scoped operations.
- Postgres sees no env at all except what SECURITY DEFINER functions receive.
- No environment ever accepts a config value at runtime from an unauthenticated actor (this is a common CSRF/CSP bypass in poorly designed platforms).

---

## 4. Environment Variables

Global rules:
- `SCREAMING_SNAKE_CASE`, no dashes.
- `VITE_` prefix ⇒ public (bundle-embedded). Everything else is server-only.
- Every variable listed in `.env.example` with a one-line description and non-sensitive placeholder.
- Every variable declared in Zod schema `EnvSchema` in `src/config/env.ts` (client) and `serverEnv.ts` (server). Boot fails fast if any required var is missing or invalid.
- Rotation policy (default): API keys 90 d; signing/encryption 180 d; OAuth client secrets on provider policy; break-glass immediate on suspected leak.

### 4.1 Application
| Var | Env | Purpose | Sensitivity |
|---|---|---|---|
| `VITE_APP_ENV` | all | `local\|dev\|qa\|staging\|production` — drives client behavior tags | public |
| `VITE_APP_VERSION` | build | git sha or semver tag, injected by CI | public |
| `VITE_APP_NAME` | build | display name (rarely changes) | public |
| `VITE_APP_BASE_URL` | build | canonical URL for the environment | public |
Naming: `VITE_APP_*` for anything shell-level.

### 4.2 Authentication
| Var | Env | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | all | GoTrue + PostgREST endpoint |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | all | Anon key, safe for browser |
| `VITE_SUPABASE_PROJECT_ID` | all | Used by helpers to construct edge-fn URLs |
| `INVITE_JWT_SECRET` | server | Signs workspace invite links; rotate 180 d |
| `NOTIF_UNSUB_SECRET` | server | Signs unsubscribe links; rotate 180 d |
| `MFA_TOTP_ISSUER` | build | Issuer name shown in authenticator apps |
Notes: All OAuth client credentials (Google, Apple) are Lovable-managed by default; only present in server env when using BYO credentials.

### 4.3 Database
| Var | Env | Purpose |
|---|---|---|
| `SUPABASE_URL` | server | Same as `VITE_SUPABASE_URL` for edge functions |
| `SUPABASE_ANON_KEY` | server | Anonymous key for RLS-scoped operations |
| `SUPABASE_SERVICE_ROLE_KEY` | server | Bypasses RLS; **prod only, extremely restricted**; on Lovable Cloud this is not distributed to users |
| `SUPABASE_DB_URL` | ops only | Direct PSQL access; never in app runtime |
| `SUPABASE_JWKS` | server | JWT verification |
Never load `SERVICE_ROLE_KEY` into the client bundle; CI has a build-time regex check that fails if the string is present in output JS.

### 4.4 Storage
| Var | Env | Purpose |
|---|---|---|
| `STORAGE_BUCKET_PROJECT_FILES` | server | Bucket name, environment-suffixed (`project-files-prod`) |
| `STORAGE_MAX_FILE_MB` | build | Client-side upload cap; enforced server-side too |
| `STORAGE_SIGNED_URL_TTL_SECONDS` | server | Default TTL for signed downloads |
| `VIRUS_SCAN_URL` | server | ClamAV/Cloudmersive endpoint |
| `VIRUS_SCAN_TOKEN` | server | Scanner auth; rotate 90 d |

### 4.5 API
| Var | Env | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | build | Public gateway base for developer portal examples |
| `API_RATE_LIMIT_DEFAULT` | server | Requests per minute per key baseline |
| `API_KEY_HASH_PEPPER` | server | Argon2id pepper for hashing API secrets; rotate carefully (see §11) |

### 4.6 Third-party services
| Var | Env | Purpose |
|---|---|---|
| `PADDLE_API_KEY` | server | Live vs sandbox per env |
| `PADDLE_WEBHOOK_SECRET` | server | HMAC verification of inbound webhooks |
| `PADDLE_ENVIRONMENT` | server | `sandbox\|production` |
| `LOVABLE_API_KEY` | server | AI Gateway; managed rotate via `ai_gateway--rotate_lovable_api_key` |
| `RESEND_API_KEY` | server | Transactional email |
| `RESEND_FROM_ADDRESS` | server | Verified sender per env |

### 4.7 Email
| Var | Env | Purpose |
|---|---|---|
| `EMAIL_PROVIDER` | server | `resend` today; adapter pattern for swap |
| `EMAIL_REPLY_TO` | server | Per-environment reply address |
| `EMAIL_DEV_CATCH_ALL` | dev/qa | Redirect all outbound to a mailbox to prevent leaks |

### 4.8 Monitoring
| Var | Env | Purpose |
|---|---|---|
| `VITE_SENTRY_DSN` | build | Public DSN, safe |
| `SENTRY_DSN_SERVER` | server | Separate project for server errors |
| `SENTRY_ENVIRONMENT` | build+server | `dev\|qa\|staging\|production` |
| `SENTRY_TRACES_SAMPLE_RATE` | build+server | 0.1 dev, 0.05 prod |
| `SENTRY_AUTH_TOKEN` | CI only | Uploads sourcemaps during build |

### 4.9 Analytics
| Var | Env | Purpose |
|---|---|---|
| `VITE_POSTHOG_KEY` | build | Public key |
| `VITE_POSTHOG_HOST` | build | Self-hosted or SaaS |
| `POSTHOG_PERSONAL_API_KEY` | ops | Admin operations, never in app |

### 4.10 Logging
| Var | Env | Purpose |
|---|---|---|
| `LOG_LEVEL` | server | `debug\|info\|warn\|error` per env |
| `LOG_SAMPLE_RATE` | server | 1.0 dev, 0.1 prod for info |
| `LOG_REDACT_KEYS` | server | Comma list; base list hardcoded |

### 4.11 Security
| Var | Env | Purpose |
|---|---|---|
| `WEBHOOK_SIGNING_SECRET` | server | Outbound webhook HMAC per environment |
| `CSP_REPORT_URI` | build | Endpoint to receive CSP violation reports |
| `ADMIN_IP_ALLOWLIST` | server | Optional CIDR list for `/admin/*` routes |
| `HIBP_ENABLED` | server | Toggle leaked-password check |

### 4.12 Feature flags
| Var | Env | Purpose |
|---|---|---|
| `VITE_FLAGS_BOOTSTRAP` | build | Base64 JSON of default flags; hydrates before network |
| `FLAGS_PROVIDER` | server | `db\|posthog` — swap-in point |

### 4.13 Future integrations (reserved names — declared, not populated)
| Var | Purpose |
|---|---|
| `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET` | fallback payments |
| `AI_OPENAI_API_KEY`, `AI_ANTHROPIC_API_KEY` | BYO providers for enterprise |
| `SEGMENT_WRITE_KEY` | CDP if adopted |
| `SLACK_BOT_TOKEN`, `SLACK_SIGNING_SECRET` | Slack integration |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY` | GitHub App integration |
| `AWS_S3_REGION`, `AWS_S3_BUCKET`, `AWS_ROLE_ARN` | Enterprise BYO storage |
| `TENANT_DOMAIN_CERT_PROVIDER` | Enterprise TLS |

Reserving names now avoids naming battles later and makes the audit surface explicit.

### Naming convention summary
- Scope prefix: `VITE_` (public), none (server), `TEST_` (tests only), `CI_` (pipeline only).
- Domain segment: `SUPABASE_`, `PADDLE_`, `AI_`, `EMAIL_`, `LOG_`, etc.
- Suffix intent: `_URL`, `_KEY`, `_SECRET`, `_TOKEN`, `_ID`, `_ENABLED`, `_SAMPLE_RATE`.

---

## 5. Configuration Files

Every file listed lives in git except where explicitly noted.

| File | Scope | Purpose | In git? |
|---|---|---|---|
| `.env.example` | all | Canonical list of every env var with descriptions | ✅ |
| `.env` | local | Developer's local values; Lovable-managed cloud vars | ❌ |
| `.env.test` | tests | Deterministic values for Vitest/Playwright | ✅ (no secrets) |
| `src/config/env.ts` | client | Zod schema, parsed once at boot | ✅ |
| `src/config/serverEnv.ts` | server | Zod schema for edge functions | ✅ |
| `src/config/site.ts` | client | Brand, URLs, defaults | ✅ |
| `src/config/routes.ts` | client | Route path constants | ✅ |
| `src/config/flags.ts` | client | Flag key catalog (types only) | ✅ |
| `src/constants/*.ts` | all | Compile-time invariants | ✅ |
| `supabase/config.toml` | supabase | Auto-generated project config | ✅ (Lovable-managed) |
| `vercel.json` / hosting config | infra | Headers, redirects, regions | ✅ |
| Postgres `site_settings` | server | Runtime settings, admin-editable | ❌ (in DB) |
| Postgres `feature_flags` | server | Runtime feature switches | ❌ (in DB) |

Rules:
- **Global** configuration in `src/config/*`.
- **Feature-specific** configuration inside the feature folder: `src/features/<x>/config.ts`. Exported through the feature's `index.ts` if consumers need it.
- **Environment-specific** values live only in env vars, never in checked-in files.
- **Secrets** never in any git-tracked file, ever, under any circumstance.
- **Runtime** knobs that operators must change without a deploy live in Postgres.

---

## 6. Secrets Management

### Storage
- **Client-embedded publishables** (anon key, Sentry public DSN, PostHog key): in `.env` (Lovable-managed for Supabase vars) and CI env. Safe by design.
- **Server secrets** (API keys, signing secrets, service-role): in **Lovable Cloud secrets** for edge functions and in Vercel/hosting env for any non-edge server code. Never in `.env`, never in the repo.
- **Ops-only** (database URL, Supabase management token): in a password manager (1Password) with access limited to on-call.
- **CI-only** (Sentry auth token for sourcemap upload, npm private tokens): GitHub Actions Secrets, scoped to specific workflows.

### Rotation
| Class | Cadence | Trigger | Owner |
|---|---|---|---|
| OAuth client secrets | provider policy | provider revoke | Auth owner |
| API keys (third party) | 90 d | leak, staff change | Integrations owner |
| Signing secrets (JWT, HMAC) | 180 d | leak | Security |
| Encryption keys | 365 d + envelope | leak, compliance | Security |
| Database creds | 180 d | leak, staff change | Platform |
| Service accounts | 180 d | staff change | Platform |
| Webhook secrets | 180 d | consumer request | Integrations owner |

Each rotation has a runbook in `docs/runbooks/rotate-<secret>.md` describing pre-conditions, dual-write windows (where applicable), validation, and rollback.

### Access control
- Cloud secrets: role-based; only maintainers see production values.
- Least privilege: separate keys per environment (never share prod key into staging).
- Read audit: every secret read from Cloud is logged (managed side).
- Break-glass: emergency prod-secret access requires two on-call approvers and posts to `#sec-incidents`.

### Auditability
- Every secret rotation writes to `audit_logs` (module 11) with `action='secret.rotated'` and `entity_type='secret'`, `entity_id=<name>`.
- GitHub secret scanning + `trufflehog` in CI on every PR blocks accidental commits.
- SBOM published per release; a leaked dependency triggers a scoped rotation check.

### Special handling
- **API key hashing**: user-facing API keys (module 9) are argon2id-hashed with `API_KEY_HASH_PEPPER`. Pepper rotation is a scheduled multi-week migration (dual-hash, verify, re-hash on next use).
- **Envelope encryption**: any field-level encrypted data (future) uses `envelope_key`, itself encrypted by a KMS-managed root; only the KMS handle rotates cheaply.

---

## 7. Configuration Loading Strategy

### Initialization order (client boot)
```text
1. read import.meta.env               (Vite-injected)
2. EnvSchema.parse(env)               (fail fast if invalid)
3. init logger + Sentry (dsn, env)    (so subsequent failures are captured)
4. init supabase client               (uses parsed env)
5. AuthProvider mounts, subscribes onAuthStateChange BEFORE calling getSession()
6. QueryClient boots
7. fetch site_settings (public)       (cached in memory + IndexedDB)
8. hydrate feature flag defaults from VITE_FLAGS_BOOTSTRAP
9. if authenticated: fetch user-scoped flags + permissions
10. App renders
```

### Priority (highest wins)
`request > user override > workspace override > tenant override > env > site_settings > site.ts default`.

### Overrides
- Per-user: dev tools panel (behind flag) allows toggling flags locally without hitting DB.
- Per-workspace/tenant: admin panel, module 12.

### Default values
- Every config field has a safe default; missing runtime setting must never break boot.
- Defaults live in a single object per module so they're diff-friendly.

### Validation
- Zod at every trust boundary.
- Union enums for `APP_ENV` and similar; unknown values reject.
- Cross-field validation (e.g., `PADDLE_ENVIRONMENT='production'` requires `APP_ENV='production'`) in a `.superRefine`.

### Fallback mechanisms
- Feature flag fetch failure ⇒ use bootstrap defaults, log warning, retry with backoff.
- `site_settings` fetch failure ⇒ use `src/config/site.ts` defaults.
- Third-party init failure (Sentry, PostHog) ⇒ continue booting; disable the SDK.

### Failure handling
- **Env parse failure**: render a maintenance page, log to console + `error_reports`, do not attempt Supabase calls.
- **Auth init failure**: unauthenticated state, `/auth` reachable.
- **Persistent runtime setting corruption**: admin panel exposes a "restore defaults" per-key action; audit-logged.

---

## 8. Feature Flags

### Purpose
- Decouple deploy from release.
- Enable progressive rollout, kill switches, and A/B experiments.
- Provide per-user/workspace/tenant targeting for enterprise features.

### Types
| Type | Lifetime | Example |
|---|---|---|
| Release toggle | short (weeks) | `cms.mdx.server_compile` |
| Kill switch | permanent | `api.public.enabled` |
| Permission gate | permanent | `ai.premium` (paired with plan) |
| Ops toggle | permanent | `email.digest.enabled` |
| Experiment | short | `pricing.page.variant_b` (paired with analytics) |

### Environment-specific flags
- Same flag key across all envs.
- Default enabled state per env encoded in `feature_flags.env_defaults jsonb` OR (simpler) via bootstrap files per env.
- Prod defaults to conservative (off / low percentage). Dev defaults to on.

### Release strategy
- New feature is developed behind a flag from commit 1.
- Merge to `main` → deploys to dev with flag on.
- Promote artifact to qa/staging with flag on internally, off publicly.
- Progressive rollout in prod: 1% → 10% → 50% → 100% with soak time per stage.
- Metrics attached (module 6 events) — abort if error rate spikes.

### Rollback strategy
- Flip flag off — instant rollback with no redeploy.
- If flag removal is desired later, deprecate first (mark as `deprecated=true` for 30 d), then remove after code cleanup.

### Experimentation
- Flag `targeting` field supports variant weights (`{variants: [{key:'a',weight:50},...]}`).
- Assignment stable via `hash(user_id + flag_key)`.
- Exposure event emitted once per (user, flag) per session for downstream analysis.
- Not a full experimentation platform (no stats engine); integrate GrowthBook or Statsig when needed.

---

## 9. Multi-Environment Deployment Strategy

### Flow
```text
Laptop
  │  git push branch
  ▼
Preview (auto)  ── PR review, e2e, visual regression
  │  merge to main
  ▼
Dev (auto)      ── smoke tests
  │  auto after 15-min soak
  ▼
QA (auto or manual)  ── full regression, exploratory
  │  release captain promotes daily
  ▼
Staging (manual promotion)  ── final smoke + perf + a11y
  │  two-approver gate
  ▼
Production (manual promotion) ── progressive: canary 5% → 25% → 100%
```

### Approval gates
| Gate | Who | Automation |
|---|---|---|
| PR merge | 1 reviewer (2 for security-critical) | required checks |
| Dev → QA | none (auto) | soak time |
| QA → Staging | release captain | GitHub Action `workflow_dispatch` |
| Staging → Prod | release captain + one on-call | two-key approval in Actions |
| Prod canary → 100% | on-call watches SLO | auto-hold if error budget burn > 2× |

### Rollback procedures
- **Frontend**: Vercel one-click revert to previous deployment (< 60 s).
- **Feature-driven changes**: flip flag off (< 5 s).
- **Migration issues**: never `DOWN` migrate; author forward-fix migration on urgent priority. Runbook enforces this.
- **Secret leak**: rotate immediately via runbook; revoke old key at provider.
- **Data corruption**: PITR (Point-in-Time-Recovery) via Supabase, coordinated with product for user-facing impact.

---

## 10. Configuration Validation

### At application startup
- Client: `EnvSchema.parse` — fails render if broken (dev overlay shows details; prod shows maintenance).
- Server (edge): validate on cold start, return 503 for any request until fixed.

### At deployment
- CI job `verify-config`:
  - Parse `.env.example` and diff against schema — fail if drift.
  - Assert every `VITE_*` referenced in code is declared in schema.
  - Grep built JS for forbidden strings (service-role prefix, live Paddle key prefix).
  - Assert `APP_ENV=production` implies `LOG_LEVEL !== 'debug'`, `SENTRY_ENVIRONMENT='production'`, etc.

### At runtime
- Runtime setting writes go through a validator per key (Zod schema keyed by setting slug).
- Feature flag changes validate rollout percentage bounds and targeting shape.
- Webhook signing secrets validated on receipt (HMAC verify → reject on failure).

### Failure scenarios
| Scenario | Detection | Response |
|---|---|---|
| Missing required var | boot parse | maintenance page + alert |
| Malformed value | parse | maintenance page + alert |
| Runtime setting corruption | schema check on read | fallback to default + alert |
| Flag flip during outage | audit log correlate | roll back flag + write ADR |

### Recovery process
- Cloud secrets: restore via last-known-good from password manager.
- `site_settings` / `feature_flags`: nightly `pg_dump` of these tables to Storage bucket `config-backups`; restore script `scripts/config/restore.ts`.
- If Supabase project is lost: `scripts/infra/reprovision.ts` re-creates via CLI + restores config backups.

---

## 11. Security Architecture

### Secret exposure prevention
- Client vs server split enforced by naming (`VITE_*`).
- CI regex scan of build output.
- ESLint rule bans `process.env.SUPABASE_SERVICE_ROLE_KEY` outside `supabase/functions/**`.
- Sentry scrubbing rules for `password|token|secret|authorization|cookie`.

### Client vs server configuration
- The client is inherently untrusted; nothing in `VITE_*` is a secret.
- The server holds all trust boundaries: DB writes, third-party calls, signed URL generation, webhook verification.

### Environment isolation
- Separate Supabase projects mean separate JWTs, RLS state, storage buckets, and rate limit counters — no bleed.
- Non-prod uses distinct DNS to reduce cookie collision and phishing.

### Access permissions
- Prod secrets accessible to on-call + platform lead only.
- Cloud secrets role-based via workspace members.
- 2FA required on GitHub, Vercel, Supabase, provider accounts.

### Credential management
- Personal accounts never used for shared services; use workspace/team accounts.
- Offboarding checklist rotates all secrets a departing engineer had access to within 24 h.

### Encryption
- TLS 1.2+ everywhere (managed by Vercel/Supabase).
- Postgres encryption at rest (managed).
- Storage encryption at rest (managed).
- Field-level encryption reserved for future SSN/PII columns via envelope pattern.

### Secure defaults
- Auth: HIBP on, MFA required for admin.
- CORS: allow-list per gateway route.
- Cookies: `Secure; HttpOnly; SameSite=Lax` where used.
- Headers: HSTS (2 y, preload), X-Content-Type-Options nosniff, Referrer-Policy strict-origin, Permissions-Policy minimal, CSP as in §11 above.

### OWASP recommendations (applied)
- A02 Crypto: no home-grown crypto; use argon2id/HMAC-SHA256 helpers.
- A05 Misconfiguration: security headers via `vercel.json` reviewed in PR.
- A08 Data Integrity: signed webhooks, signed invite/unsub links.
- A09 Logging Failures: audit_logs append-only + structured logs.

---

## 12. Version Control Strategy

### What belongs in git
- All source code, tests, migrations, edge functions.
- `.env.example` (canonical schema, no secrets).
- `.env.test` (deterministic test values, no secrets).
- `vercel.json`, `supabase/config.toml` (Lovable-managed).
- Docs, ADRs, runbooks.
- GitHub Actions workflows.
- CODEOWNERS, PR templates.

### What never belongs in git
- `.env` (real values).
- Any file with a secret token, private key, DB URL, or password.
- SBOM outputs (generated by CI, uploaded as artifacts).
- Local IDE personal preferences beyond the workspace defaults.

### Environment templates
- `.env.example` mirrors the Zod schema field-for-field; comments describe each variable.
- `scripts/config/gen-env-example.ts` regenerates it from the schema so drift is impossible.

### Ignore files
- `.gitignore` includes: `.env`, `.env.*.local`, `.env.production`, `.vercel`, `.turbo`, `node_modules`, `dist`, `.next` (not used but preemptive), `coverage`, `.DS_Store`, `.vscode/*` except `.vscode/{settings,extensions}.json`.
- `.dockerignore` mirrors it for future containerization.
- `.prettierignore` and `.eslintignore` skip generated files (`src/integrations/**`, `dist`).

### Configuration versioning
- Migrations are the version history for DB schema and (via seed) initial settings.
- `site_settings` changes audited in `audit_logs`.
- Feature flag changes audited similarly.
- Every prod deploy tagged (`v1.4.0`); release notes generated from Conventional Commits.

---

## 13. Monitoring Configuration

### Logging
- `LOG_LEVEL` per env; structured JSON output.
- Log sinks: browser → Sentry breadcrumbs + `error_reports` fallback; edge functions → stdout captured by Supabase + shipped to log aggregator; DB security events → `service_logs`.
- Redaction centralized in `src/lib/logger.ts` (client) and `supabase/functions/_shared/logger.ts` (server).

### Monitoring
- Sentry per env (separate DSNs).
- PostHog per env or single project with `environment` property.
- Uptime pings from external monitor (Better Stack) — one per public URL per env.
- Grafana dashboards for Postgres via Supabase built-in.

### Analytics
- PostHog product events via `track()` facade.
- Server-side events via `events` table + rollups (module 6).

### Performance metrics
- Web Vitals (LCP, INP, CLS, TTFB) reported to Sentry Performance + PostHog.
- API gateway latency histograms (module 9).
- Postgres slow-query alerts.

### Health checks
- `/api/health` edge function returns `{ status, deps: { db, storage, auth, ai_gateway }, version, env, ts }` with per-dep latency.
- Load balancer / Vercel health probe hits it every 30 s.
- Uptime monitor asserts `status='ok'`.

### Tracing
- OpenTelemetry planned; edge functions first, then client (sampled 10%).
- `trace_id` propagated via `traceparent` header; included in structured logs and error reports for cross-signal correlation.

### Error reporting
- Sentry Issues per env; alerts on new issues + regressions.
- Fallback `error_reports` table with fingerprint dedupe (already implemented).

---

## 14. Disaster Recovery

### Backup strategy
- **Database**: Supabase automated daily backups + PITR (7 days default; extend to 30 days on paid plan). Weekly logical dump stored in isolated Storage bucket in a different region.
- **Storage buckets**: nightly manifest + cross-region replication for prod.
- **Config tables** (`site_settings`, `feature_flags`, `role_permissions`, `permissions`, `plans`, `plan_features`): nightly JSON export to `config-backups` bucket.
- **Secrets**: source of truth is Lovable Cloud + password manager; both replicated by vendor SLA; internal quarterly export encrypted with `Age` to offline storage owned by security.

### Configuration backups
- Retention: 30 days daily, 12 months monthly, 7 years yearly.
- Restore validated quarterly via game day: pick a random backup, restore to a scratch project, run smoke.

### Secret recovery
- Runbook `docs/runbooks/secrets-recovery.md`: verify last rotation, restore from password manager, re-deploy to propagate to Cloud secrets, invalidate any tokens that leaked.

### Environment recreation
- `scripts/infra/reprovision.ts` provisions a fresh Supabase project, applies all migrations, imports config backup, uploads seeds.
- Target RTO: 4 h for full non-prod, 2 h for prod (assuming Supabase project available).

### Infrastructure recovery
- Vercel: infra-as-code via `vercel.json` in repo; project settings exported via API on change.
- DNS: managed via Terraform (or Cloudflare API); state in remote backend.
- Supabase project settings that are NOT in `config.toml` documented in `docs/runbooks/supabase-project-settings.md` with screenshots + timestamps of last verification.

### RPO / RTO targets
| Env | RPO | RTO |
|---|---|---|
| Prod | 5 min (PITR) | 2 h |
| Staging | 24 h | 4 h |
| QA/Dev | 24 h | best effort |

---

## 15. Performance Considerations

### Configuration caching
- Client boot fetches `site_settings` once, caches in memory + IndexedDB with `Etag`-style version; refresh via Realtime channel `site_settings:*`.
- Feature flags cached in memory for session; realtime invalidation on admin change.
- `has_permission` results memoized per (user, slug) for 60 s.

### Runtime optimization
- Zod schemas compiled once at module load.
- Env parsing is a single call at boot, not per-render.
- No JSON.parse on hot paths; use structured columns.

### Build optimization
- Vite manual chunk boundaries per §15 of the initialization doc.
- Sourcemaps uploaded to Sentry; not served publicly (or served with `.map` behind auth for enterprise).
- `NODE_ENV=production` disables React devtools.

### Deployment optimization
- Immutable artifact promoted across envs; avoids per-env rebuild time (~30–60 s saved per promotion).
- Vercel prebuilt deployment where possible.

### Environment isolation performance
- Non-prod on shared Supabase project sizes appropriately (compute tier one size down).
- Prod is single-tenant compute; connection pooler tuned (PgBouncer transaction mode).
- No cross-env DB queries — enforced physically.

---

## 16. Documentation Standards

### Environment setup
- `docs/environments/README.md` — table of envs, URLs, owners, on-call.
- `docs/environments/<env>.md` per env — how to access, common tasks, escalations.

### Developer onboarding
- `docs/onboarding.md`: accounts to request, laptop setup, first PR path.
- New engineer sets up local env end-to-end in < 4 h following the guide; anything longer → doc bug.

### Deployment
- `docs/deployment.md`: promotion flow, approval gates, canary rules, rollback runbook links.
- Diagrams in Mermaid (renders in GitHub).

### Secret management
- `docs/secrets/README.md`: what secrets exist, who owns each, rotation cadence, runbook link.
- `docs/runbooks/rotate-<name>.md` per secret class.

### Configuration reference
- `docs/config-reference.md` — auto-generated from Zod schema. Each variable: description, scope, default, sensitivity, rotation, owner.
- Regeneration in CI; drift fails the build.

### Troubleshooting
- `docs/troubleshooting/config.md`: common symptoms (blank prod page, auth loop, missing flag) → likely env/config cause → fix.

---

## 17. Common Risks

| Risk | Symptom | Mitigation |
|---|---|---|
| Configuration drift between envs | works in staging, fails in prod | promote same artifact; only env vars differ; nightly drift job diffs schemas |
| Secret leakage in git | GitHub secret scanning alert | pre-commit `trufflehog`, CI scan, secret rotation runbook |
| Hardcoded values | can't change without redeploy | ESLint rule flags magic strings in config-relevant files; PR review |
| Environment mismatch (prod key in staging) | data corruption, audit finding | separate vaults, distinct key prefixes, CI assertion |
| Deployment failures mid-promotion | half-updated env | atomic Vercel deploys; migrations forward-only with idempotent scripts |
| Permission issues (over-broad access) | insider risk, audit finding | least-privilege reviews quarterly; JIT elevation for prod |
| Human error (wrong env variable) | outage or leak | four-eyes on prod secret changes; Zod validation; canary catches |
| Runtime setting corruption | app misbehavior | schema validation on read + write; default fallback; alert |
| Feature flag left on 100% forever | dead code accumulates | monthly `flag_hygiene` report; 60-day rule |
| Rotation forgotten | expired credentials, outage | calendar reminders + monitoring for `expires_at` fields |
| Log spam containing PII | privacy incident | central logger with redaction; sample writes in unit tests |
| CSP misconfiguration | broken app or open XSS | staged rollout of CSP with report-only phase first |

---

## 18. Best Practices

### Environment
- One purpose per environment; no "it's dev but also QA".
- Never test against production.
- Prod-like data (anonymized) in staging.
- Distinct DNS + creds per env.

### Configuration
- Config as code where reviewable, config as data where operable.
- Same artifact across envs; behavior differences via env vars, not code branches.
- Every config value has a schema.

### Cloud-native
- Immutable infrastructure; treat servers as cattle.
- Deploys are atomic; rollbacks are one click.
- Health checks are contracts; dependencies must publish theirs.
- Every environment is disposable.

### Security
- Fail closed; never open.
- Least privilege everywhere.
- Rotate on schedule; audit every rotation.
- Assume the client is hostile.
- Assume the network is untrusted.

### Maintainability
- Wrap every SDK; the wrapper is the contract.
- Every alert has a runbook.
- Every runbook is rehearsed once per quarter.
- Every non-obvious decision has an ADR.

### Scalability
- Design multi-tenant column patterns from day one.
- Design for a second region before you need one.
- Design for horizontal scale; avoid per-instance in-memory state.

---

## 19. Implementation Roadmap

Legend: **[C]** critical, **[R]** recommended, **[O]** optional. Dependencies noted in parens.

### Phase 1 — Foundations (Week 1)
1. **[C]** Provision three Supabase projects: `dev`, `staging`, `prod` (Lovable Cloud). (blocks all else)
2. **[C]** Create Vercel project; link to GitHub; enable Preview per PR. (1)
3. **[C]** Configure DNS: `app.doctools.io` (prod), `staging.doctools.io`, `qa.doctools.io`, `dev.doctools.io`. (2)
4. **[C]** Write `EnvSchema` + `.env.example`; enforce boot-time parse. (—)
5. **[C]** Populate Cloud secrets in each env from password manager. (1)
6. **[C]** Set `SENTRY_ENVIRONMENT`, `POSTHOG` per env; wire monitoring init. (5)

### Phase 2 — Config plumbing (Week 1)
7. **[C]** `src/config/env.ts` (client) + `src/config/serverEnv.ts` (edge).
8. **[C]** `src/config/site.ts`, `routes.ts`, `flags.ts`.
9. **[C]** Central logger + redaction (`src/lib/logger.ts`).
10. **[R]** Migration for `site_settings`, `feature_flags`, `feature_flag_overrides`. (1)
11. **[R]** Seed default settings and flags per env; export to `config-backups` bucket nightly.

### Phase 3 — CI/CD (Week 2)
12. **[C]** GitHub Actions `ci.yml`: lint, typecheck, test, build, bundle-scan for secrets.
13. **[C]** `verify-config.yml`: env drift check + `.env.example` regeneration diff.
14. **[C]** Deploy pipelines with approval gates staging→prod. (2, 3)
15. **[R]** Sourcemap upload to Sentry from CI.
16. **[R]** Nightly security workflow: `bun pm audit`, `trufflehog`.

### Phase 4 — Secrets discipline (Week 2)
17. **[C]** Document every secret in `docs/secrets/README.md` with owner + rotation.
18. **[C]** Author rotation runbooks for the top 10 secrets (auth, DB, payments, email, webhooks).
19. **[R]** Quarterly rotation calendar in shared calendar with owners.
20. **[R]** Enable GitHub secret scanning + push protection on the org.

### Phase 5 — Feature flags (Week 3)
21. **[R]** `useFeatureFlag` hook + `<CanSee>` component. (10)
22. **[R]** Admin UI to manage flags with audit log integration. (10)
23. **[O]** Bootstrap flags via `VITE_FLAGS_BOOTSTRAP` for offline-first hydration.
24. **[O]** Experimentation adapter (GrowthBook / Statsig) — swap only if needed.

### Phase 6 — Health & DR (Week 3)
25. **[C]** `/api/health` edge function returning per-dep status. (1, 5)
26. **[C]** External uptime monitor per env. (25)
27. **[C]** PITR verified quarterly; document RPO/RTO.
28. **[R]** Nightly config export + validated restore script.
29. **[R]** Game day: rotate a secret, restore a config table, roll back a flag — all under 30 min. Repeat quarterly.

### Phase 7 — Multi-tenant / white-label prep (Week 4+)
30. **[R]** Reserve `tenant_id` on data tables; nullable until first tenant.
31. **[R]** `tenant_themes` table + CSS var injection at boot.
32. **[O]** Region config (`REGION_ID` env var) — introduce when second region is planned.

### Phase 8 — Compliance polish (as needed)
33. **[O]** SBOM per release + signed artifacts.
34. **[O]** SIEM stream for `audit_logs`.
35. **[O]** SOC 2 evidence collection automation.

---

## 20. Future Readiness

### Multi-tenancy
Configuration already layered (tenant > env > default). Adding tenants only requires populating `tenants`, `tenant_themes`, and enabling the tenant override layer in `is_enabled` / `resolve_settings`. No code refactor.

### Plugin system
Plugins declare a `manifest.json` (Zod-validated) that describes required flags, permissions, secrets (stored per-workspace), and routes. Loader resolves them at runtime; loading a plugin never mutates global config, only the plugin's namespace.

### Marketplace
Listings can declare configuration inputs (Zod schemas). Install writes into the installing workspace's scoped settings table (`workspace_plugin_settings`). Never touches global config.

### AI modules
`AI_*` env names reserved (§4.13). Adapter interface abstracts provider; BYO keys via per-workspace secrets stored server-side. Cost gates handled by billing feature flags.

### Third-party integrations
Every new integration follows the wrapper rule (§5 of init doc) and adds a Zod-validated config block. Secrets go through `add_secret`.

### Multiple regions
Config layered by `REGION_ID`. DB reads route via region-aware client; writes go to primary region until multi-primary is required. Feature flag `region.<id>.enabled` for progressive rollout of region.

### Enterprise customers
Enterprise tier grants: BYO OAuth, BYO SMTP, BYO storage, IP allow-list, SAML SSO, custom domain, dedicated data-residency region. Every one of these is a config value; the enterprise tier just unlocks it.

### White-label deployments
Brand tokens (colors, logos, product name) are configuration in `tenant_themes` and `site_settings`. No code fork per customer. Custom domain resolution + theme injection are the only runtime changes.

---

## Acceptance criteria (Definition of Done for this blueprint)

- [ ] Three Supabase projects exist and are wired to their environment slugs.
- [ ] `.env.example` matches `EnvSchema` (verified by CI).
- [ ] Every secret in `docs/secrets/README.md` has an owner and rotation date.
- [ ] Preview URL is generated per PR and destroyed on merge.
- [ ] Prod promotion requires two approvers and produces a Sentry release + PostHog annotation.
- [ ] Config-tables backup runs nightly and has been restored successfully once.
- [ ] `/api/health` returns green in prod and is monitored externally.
- [ ] `docs/config-reference.md` is generated from the schema and current.
- [ ] All runbooks in `docs/runbooks/` open with a "last rehearsed" date within 90 days.

This is what enterprise-grade Environment & Configuration Management looks like on this stack. Ship it as documentation, then execute the roadmap; the codebase never has to be restructured to reach any 2030 requirement listed here.
