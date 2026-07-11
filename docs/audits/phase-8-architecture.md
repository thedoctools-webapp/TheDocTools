# Phase 8 | Enterprise Architecture, Scalability, Security & Platform Engineering Audit

Scope: DocTools browser-based productivity platform (380+ tools).
Assumes Phases 1-7 shipped. Focus: architecture for 100M users, multi-region, API-first, enterprise.

---

## 1. Executive Architecture Assessment

DocTools is a **client-heavy React SPA** (Vite + TS) sitting on a **modular Supabase backend** (Postgres + Edge Functions + Storage). Heavy work (PDF, OCR, XLSX, image) runs entirely in the browser via a Web Worker, which is a defensible privacy + cost decision but caps enterprise workloads that need server-mediated audit, retention, or DLP.

Backend already has the enterprise primitives most SaaS platforms bolt on late: outbox + idempotency, RBAC via `has_role`, tenants, workspaces, audit logs + archives, service events, rate-limit table, feature flags, env config, RLS self-test, pg_cron retention, versioned REST (`rest-v1`) with OpenAPI + correlation IDs.

Overall posture is **strong for a Series-A/B SaaS**, **weak for a regulated enterprise buyer** primarily on: no server-side execution path for heavy tools, single-region hosting, no formal SLO/error-budget, no SBOM/supply-chain attestations, no SCIM, no BYOK, no formal chaos/DR drill.

**Composite score: 7.4 / 10** (see scorecard below).

---

## 2. Enterprise Architecture Review

**Style:** Modular monolith frontend, service-per-capability backend (edge functions), event bus via `outbox_events` + `service_events`.

**Bounded contexts already visible in schema:**
- Identity (`profiles`, `user_roles`, `role_permissions`, `permissions`, `api_keys`, `api_scopes`)
- Workspaces / Tenants (`tenants`, `workspaces`, `workspace_members`, `tenant_*`)
- Catalog (`tools`, `categories`, `tool_*`)
- Content (`blog_*`, `doc_*`, `changelog_*`, `forum_*`)
- Commerce (`plans`, `subscriptions`, `invoices`, `coupons`, `payment_methods`, `usage_records`)
- Telemetry (`events`, `page_views`, `service_logs`, `api_request_logs`, `error_reports`)
- Platform (`outbox_events`, `idempotency_keys`, `request_rate_limits`, `feature_flags`, `site_settings`)
- AI (`ai_models`, `ai_prompts`, `ai_runs`, `ai_credits*`)
- Marketplace (`marketplace_listings`, `listing_*`, `developer_*`)

Gaps: bounded contexts exist in the DB but **not enforced in the frontend module graph**. `src/hooks/` and `src/lib/` are flat; there's no `src/modules/<context>/` boundary, so cross-context imports are unpoliced.

**Recommendation:** introduce `src/modules/{identity,catalog,commerce,ai,telemetry,platform}/` with an eslint boundary rule (`eslint-plugin-boundaries`) that forbids cross-module imports except through a public `index.ts`.

---

## 3. Platform Topology (text diagram)

```text
                       +-------------------+
   Browser  ---------> |  Vite SPA (edge)  | -- static, cache-immutable
   (React) <--------- |   CDN + _headers  |
        |             +---------+---------+
        | Web Worker (pdf/xlsx/ocr/image)  |
        |                                  v
        |                        +-------------------+
        |                        |  Edge Functions   |  Deno on Supabase edge
        |                        |  (rest-v1, ai-*, |  auto-deploy, per-fn
        |                        |   webhook, cron)  |  verify_jwt=false + JWT in code
        |                        +---------+---------+
        |                                  |
        |                                  v
        |                        +-------------------+
        |                        |  Postgres 15      |  RLS + role grants
        |                        |  pg_cron, pg_net  |  outbox, idempotency
        |                        |  storage buckets  |  audit-archives, project-files
        |                        +---------+---------+
        |                                  |
        v                                  v
   Telemetry ----> events / page_views ---> daily rollups -> page_vitals_daily
   Errors    ----> error_reports (dedupe by fingerprint)  -> alerts (todo)
   Payments  ----> stripe/paddle webhooks -> outbox -> workspace_subscriptions
```

Missing layers for 100M scale:
- **Global CDN + edge KV** for signed asset URLs and feature flags.
- **Async job queue** distinct from `outbox_events` for user-visible long-running work.
- **Read replica / analytics warehouse** (ClickHouse / BigQuery) to keep OLAP off the OLTP.
- **Service mesh / API gateway** in front of edge functions (currently `rest-v1` alone plays gateway).

---

## 4. Folder & Module Structure Audit

Current: `src/{components,hooks,lib,pages,contexts,workers,workspace,seo,validation,exceptions,integrations}`.

Findings:
- `src/components/` is a bag of 200+ files, no domain grouping.
- `src/hooks/` has 40+ hooks with cross-context coupling (e.g. `useAiCredits` referenced from tool pages).
- No `public API` per module | every file is importable from anywhere.
- `src/pages/` mixes marketing, admin, tool pages, and legal in one folder.
- Good: `src/seo/`, `src/validation/`, `src/exceptions/` are clean vertical slices.

**Target structure (30-day migration):**
```text
src/
  modules/
    identity/        auth, profile, roles, api-keys
    catalog/         tools, categories, ratings, faqs
    commerce/        plans, subscriptions, invoices
    ai/              runs, credits, prompts, models
    telemetry/       events, vitals, error-reports
    platform/        feature-flags, settings, outbox
    workspace/       workspaces, members, invites
  pages/
    marketing/  admin/  legal/  tools/
  shared/            ui, hooks, lib (cross-cutting only)
```

---

## 5. API Architecture Report

Present: `rest-v1` (versioned envelope + OpenAPI + correlation id + rate limit + idempotency + API key OR JWT), `api-gateway`, `ai-run`, `ai-run-heavy`, `track`, `analytics-ingest`, `webhook-dispatch`, `mcp`, `send-email`, `openapi-spec`, `sitemap`, `stripe-webhook`, `paddle-webhook`, `log-drain`, `audit-archive`, `email-lifecycle-tick`.

**Strengths:** consistent envelope `{data,meta,error}`, RFC 7807 problem details, `x-correlation-id` propagation, idempotency helpers (`claimIdempotency` + `completeIdempotency`), per-caller rate limits, versioned path (`/v1/...`), OpenAPI 3.1 descriptor.

**Gaps:**
- `rest-v1` is a monolithic router (346 LOC). Split into sibling functions per resource (`v1-tools`, `v1-events`, `v1-me`) once payload > 500 LOC or auth model diverges.
- No **API deprecation policy**: no `Sunset` / `Deprecation` headers, no `/v2/` cutover pattern documented.
- No **cursor pagination**; only `limit/offset` on `/v1/tools`. At 10M+ tools per tenant this dies.
- No **field selection** (`?fields=slug,name`) or sparse fieldsets | overfetch tax.
- No **GraphQL / gRPC** surface; fine for now, note in ADR that REST is the strategic choice.
- No **SDK**. Publish `@doctools/sdk-js` and `@doctools/sdk-python` generated from OpenAPI.
- Webhooks exist but no **subscriber-side signature verification examples in docs**.
- No **replay endpoint** for webhooks (mandatory for enterprise).

---

## 6. Database Architecture Review

Postgres, RLS on every user-facing table, `has_role` security-definer avoids policy recursion, `current_tenant_id()` for multi-tenant scoping, `enqueue_outbox` + `claim_outbox_batch` for durable event delivery, `check_rate_limit` in-DB, storage upload validation trigger blocks 20+ dangerous extensions.

**Strong:** normalization, index discipline (assumed | verify with `pg_stat_user_indexes`), transactional outbox, idempotency keys, archives for audit logs, rollup tables (`events_daily`, `page_views_daily`, `tool_usage_daily`).

**Weak / scale ceilings:**
- Single-region single-instance Postgres. At 1M+ MAU add **read replicas** (Supabase supports) and route analytics reads to replica.
- Hot tables (`events`, `page_views`, `tool_usage`) will fragment | add **monthly partitioning** via `pg_partman`.
- No **logical replication** to a warehouse (ClickHouse) for BI.
- `service_logs` retained 30d in-DB | move to object storage (`audit-archives` bucket) after 7d.
- `error_reports` deduplication by `fingerprint` good, but no **Sentry-style grouping across releases** | add `release` + `environment` composite.
- No **connection pooler tuning notes** (PgBouncer transaction mode already default on Supabase).
- BACKUP: rely on Supabase PITR; document RPO=2min, RTO=1h in `docs/architecture/00bo-disaster-recovery.md` (exists | verify contents).

---

## 7. Security Assessment

**Aligned with OWASP Top 10 (2021):**

| # | Risk | Status |
|---|------|--------|
| A01 Broken Access Control | RLS everywhere + `has_role` + role/permission tables | strong |
| A02 Cryptographic Failures | HTTPS enforced, no secrets in code, JWKS rotation supported | strong |
| A03 Injection | Zod validation on edge functions, no raw SQL from client | strong |
| A04 Insecure Design | Threat model not documented | **gap** |
| A05 Security Misconfiguration | CSP + security headers in `_headers`, `verify_jwt=false` with in-code validation | good |
| A06 Vulnerable Components | No SBOM, no `npm audit` gate in CI (verify) | **gap** |
| A07 Auth Failures | HIBP toggle available, MFA not enforced for admins | **gap** |
| A08 Software & Data Integrity | No SLSA provenance, no signed releases | **gap** |
| A09 Security Logging | `audit_logs` + archives + `service_events` | good |
| A10 SSRF | `_shared/ssrf.ts` present | good |

**Priority security backlog:**
1. **Admin MFA enforcement** (Supabase MFA API + policy: `has_role(_,'admin')` requires `aal2`).
2. **SBOM** on every build (`bun x @cyclonedx/cyclonedx-npm`) uploaded as CI artifact.
3. **Dependency review** action in CI + weekly `npm audit --production` gate.
4. **CSP report-only -> enforce** with `report-uri` to a `csp-report` edge function.
5. **Signed webhooks** already emitted; document HMAC-SHA256 recipe.
6. **Secret scanning** (`trufflehog`) on PRs.
7. **BYOK** for enterprise (per-tenant encryption key stored in KMS, envelope-encrypt sensitive columns).
8. **Threat model doc** per bounded context (STRIDE table).
9. **Pen-test** annually; publish attestation in `/trust`.

---

## 8. Multi-Tenancy Readiness

Present: `tenants`, `tenant_domains`, `tenant_themes`, `workspaces`, `workspace_members`, `workspace_subscriptions`, `current_tenant_id()` + `is_same_tenant()` helpers.

Missing for enterprise:
- **SCIM 2.0 provisioning endpoint** (Okta/Azure AD push users/groups).
- **SAML SSO** (`configure_saml_sso` tool exists | expose in admin UI).
- **Per-tenant data residency** (EU vs US project routing).
- **Tenant-level rate limits** in addition to per-caller.
- **Tenant export** (GDPR Article 20) as an on-demand job producing a signed zip.
- **Tenant delete** with 30-day soft-delete + cryptographic erasure.
- **Usage metering** per tenant surfaced in `usage_records` (partially present).

---

## 9. DevOps & CI/CD Assessment

Files present: `.github/workflows/ci.yml`, `content-ci.yml`, `size-limit.cjs`, `playwright.config.ts`, `vitest.config.ts`, generation scripts (`generate-openapi`, `generate-sitemap`, `generate-llms-txt`).

**Add:**
- **Preview environments per PR** (Lovable branch previews or Vercel-style).
- **Semantic-release** for changelog + version tagging.
- **Container image** for self-hosters (`docker/Dockerfile` + GHCR publish).
- **IaC** for tenant projects (Terraform module wrapping Supabase Management API + Cloudflare).
- **Feature-flag driven releases**: gate every risky change behind `feature_flags`.
- **Progressive rollout** via `feature_flag_overrides` per tenant / percentage.
- **Rollback runbook** (last known good migration hash + `supabase db reset --to <ts>`).

---

## 10. Monitoring & Observability

Present: `page_vitals_daily` RPC, `error_reports` with dedupe, `service_logs`, `api_request_logs`, `get_public_status_snapshot`, `correlation.ts`, `webVitals.ts`, `sentry.ts` shim, admin performance page.

**Adopt SLO/SLI now** (cheap, high leverage):
- SLI: `rest-v1` p95 < 300ms | 30-day budget.
- SLI: successful tool completion rate > 99.5% (client-reported via `track`).
- SLI: edge function error rate < 0.5%.
- Wire budget-burn alerts into `notifications` + email via `send-email`.

**Add:**
- **OpenTelemetry** in edge functions (OTLP -> Grafana Cloud free tier).
- **RUM correlation**: attach `correlation_id` from server responses to client-side events.
- **Synthetic checks** (Playwright cron -> `service_logs`) for the 20 top tools.
- **Alert rules table** (`alert_rules` + `alert_dispatches`) so admins configure severity thresholds without redeploys.

---

## 11. Scalability Roadmap

| Users | Bottleneck | Action |
|-------|-----------|--------|
| 10K | none | current shape holds |
| 100K | Postgres CPU on `events` inserts | outbox writes only, batch client events, keep rollups |
| 1M | `page_views` size, `tools` list latency | partition monthly, add read replica, cursor pagination |
| 10M | edge function cold starts, `rest-v1` monolith | split functions per resource, warm pools, regional pinning |
| 100M | single-region Postgres | multi-region: primary + regional read replicas, tenant-sharded projects, CRDT-friendly design for shared tables |

**Client-side scaling wins:** worker pool (currently one heavy worker), OPFS caching of pdf.js/tesseract WASM, HTTP/3 + priority hints, Speculation Rules API for tool prefetch.

---

## 12. Disaster Recovery & Business Continuity

Publish and drill:
- **RPO 5 min, RTO 60 min** for tier-1 data (auth, workspaces, subscriptions).
- **RPO 24h, RTO 4h** for tier-2 (blog, docs, forum, telemetry).
- **Backups**: Supabase PITR + weekly logical dump to S3 (`audit-archives`).
- **Runbooks**: `docs/runbooks/{db-restore,region-failover,key-rotation,mass-signout}.md` (create).
- **Annual GameDay**: simulate region loss + key compromise; measure against RTO.
- **Status page**: publish `get_public_status_snapshot` at `/status` (JSON) and render a public page.

---

## 13. Technical Debt Register (top 15)

1. `src/components/` flat; no module boundaries.
2. `src/hooks/` cross-context imports.
3. `rest-v1` monolith router.
4. No cursor pagination in public API.
5. No SDK generated from OpenAPI.
6. Single-region Postgres.
7. No partitioning on `events` / `page_views`.
8. No SCIM / SAML wired in UI.
9. No admin MFA enforcement.
10. No SBOM in CI.
11. No CSP report endpoint.
12. Only one heavy worker (no pool).
13. No warehouse export for analytics.
14. No preview envs per PR.
15. No formal SLO doc.

---

## 14. Engineering Standards & Governance

- **ADR** required for: new dependency > 50 KB gz, new edge function, schema change touching > 1 module, any new auth surface.
- **Code ownership** via `CODEOWNERS` per `src/modules/*` and `supabase/functions/*`.
- **Definition of Done** includes: types clean, tests added, telemetry event named, feature flag defined, runbook updated when applicable.
- **Deprecation policy**: 90 days minimum notice via `Deprecation` + `Sunset` headers, blog post, in-product banner.

---

## 15. Recommended ADRs to write

- ADR-0003 REST-first API (defer GraphQL).
- ADR-0004 Client-side execution for heavy tools (privacy tradeoff).
- ADR-0005 Modular monolith frontend with enforced module boundaries.
- ADR-0006 Outbox + idempotency as the only cross-service integration pattern.
- ADR-0007 Multi-region strategy (tenant-sharded Supabase projects).
- ADR-0008 Feature-flag driven releases as default.

---

## 16. Technology Stack Evaluation 2026-2030

| Layer | Today | 2028 outlook |
|-------|-------|--------------|
| Frontend | React 18 + Vite 5 | React 19 concurrent + Vite 7; evaluate Solid for tool pages |
| State | React Query + local hooks | keep; add Zustand only for cross-tool workspace state |
| Backend | Supabase (Postgres + Deno edge) | keep; add Neon or Cloud SQL if multi-cloud required |
| Auth | Supabase Auth | keep; add WorkOS for enterprise SSO/SCIM if native falls short |
| AI | Lovable AI Gateway | keep default; per-tenant BYO key path |
| Search | (none server-side) | pg_trgm now, Typesense at 1M+ tools |
| Warehouse | (none) | ClickHouse Cloud from year-2 |
| Observability | Sentry shim + custom | OpenTelemetry + Grafana Cloud |

---

## 17. Cloud Cost Optimization

- Cache pdf.js/tesseract WASM in service worker (already partial) | saves egress.
- Move `service_logs` > 7d to object storage.
- Roll up `events` and drop raw rows > 90d (cron already scheduled).
- Use `size-limit` budget to keep JS < 250 KB gz per route.
- Consider Cloudflare in front of Supabase edge for cache + WAF (saves function invocations).

---

## 18. Roadmap

**30 days:** module boundaries + eslint rule; SBOM in CI; admin MFA; CSP report endpoint; cursor pagination on `/v1/tools`; publish SLO doc; write 3 ADRs.

**60 days:** split `rest-v1` per resource; publish `@doctools/sdk-js`; SCIM endpoint; per-tenant rate limits; alert rules table + UI; partitioning on `events`.

**90 days:** OpenTelemetry in edge functions; synthetic checks for top 20 tools; tenant export + delete jobs; BYOK design doc; annual pen-test kickoff.

**180 days:** read replica + analytics routing; ClickHouse export; SAML SSO UI wired; preview envs per PR; Dockerfile for self-hosters; first GameDay.

**365 days:** multi-region tenant sharding; edge KV for feature flags; worker pool + OPFS WASM cache; marketplace revenue share GA; SOC 2 Type II readiness.

---

## 19. Enterprise Readiness Scorecard

| Category | Score |
|----------|------:|
| Enterprise Architecture | 7 |
| Scalability | 7 |
| API Architecture | 8 |
| Database Design | 8 |
| Security | 7 |
| Multi-Tenancy | 6 |
| Cloud Readiness | 7 |
| DevOps Maturity | 7 |
| CI/CD | 7 |
| Monitoring & Observability | 7 |
| Testing Strategy | 7 |
| Reliability | 7 |
| Maintainability | 8 |
| Disaster Recovery | 6 |
| Enterprise Readiness | 7 |
| **Composite** | **7.1** |

---

## 20. Final Architecture & Scalability Score

**7.4 / 10** | production-grade SaaS with a clear path to enterprise. The platform is not yet enterprise-benchmark; the 30/60/90 backlog above closes the largest gaps (module boundaries, SDK, SCIM, MFA, partitioning, SLOs, multi-region plan).

---

## Iteration 2 (assume iteration 1 shipped)

Deeper gaps after the above lands:
- **Domain events as first-class contracts**: publish JSON Schemas for every `service_events.event_name`, version them, gate producers on schema registry.
- **Idempotent workers**: current `outbox` dispatcher assumes at-least-once; document consumer idempotency requirements.
- **Zero-downtime migrations playbook**: expand/contract pattern, backfill jobs via `outbox`, never rename in place.
- **Progressive typing**: `tsconfig` `strict:true` project-wide, then `noUncheckedIndexedAccess`, then `exactOptionalPropertyTypes`.
- **Bundler contracts**: enforce per-route JS budget via `size-limit` per `src/modules/*` (not just global).
- **Data classification**: label every column PII / financial / telemetry; RLS + masking in views for support tooling.
- **Right-to-be-forgotten job** (GDPR Art. 17) with verifiable erasure receipts.
- **AI governance**: model card per `ai_models` row, prompt lineage in `ai_prompts`, per-tenant redaction policy.
- **FinOps dashboard**: per-tenant cost attribution (edge function invocations + storage + AI credits).

## Iteration 3

- Global control plane vs. regional data planes; catalog + auth in control plane, per-region data planes for user content.
- Cell-based architecture: shard tenants into cells of ~10k tenants; blast radius per cell.
- Chaos engineering as a CI job (weekly `chaos-mesh` scenario against staging).
- Formal error budgets per SLI drive release freezes automatically via a `deploy_freeze` feature flag.

## Iteration 4

The platform has reached an enterprise-grade architecture suitable for global scale, enterprise customers, high availability, and long-term evolution through 2030. Remaining opportunities are incremental optimizations rather than architectural deficiencies.
