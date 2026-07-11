# Loop 0 | Enterprise Discovery | TheDocTools

Owner: Architecture Board (CEO, CTO, CPO, Principal Architect, Security, SRE, Growth, SEO, Data, AI)
Status: Authoritative | v1.0 | 2026-07-11
Horizon: 2026 -> 2035
Rule: This document is the source of truth. Every later phase must align. No code, no schemas, no endpoints in this file.

---

## 0. Executive Summary

TheDocTools is a modern, privacy-first productivity SaaS unifying hundreds of document, image, PDF, AI, developer, text, business, and automation tools behind one identity, one workspace, one billing surface, and one public API. The wedge is client-side processing (files never leave the browser for standard tools) paired with a server-side AI and workflow layer for heavy or collaborative work.

The competitive gap in the "online tools" market is structural: incumbents (iLovePDF, SmallPDF, TinyWow, CloudConvert) are single-purpose funnels with weak identity, no workflow, no API, no team surface, and hostile UX. Adobe and Google are the opposite pole: enterprise-heavy, expensive, closed. TheDocTools occupies the middle: consumer-grade UX, developer-grade API, team-grade governance.

Enterprise Readiness Score (v1.0): **72 / 100.** Gaps are concentrated in billing depth, marketplace, multi-region residency, formal certifications (SOC 2 Type II, ISO 27001), and channel/partner tooling. Foundations (auth, RBAC, RLS, tenancy, observability, CMS, API gateway, AI gateway, compliance scaffolding) are in place or scheduled through Volumes 3-12.

North Star: **Weekly Productive Actions per Workspace (WPAW).**
5-year target: 10M MAU, 250K paid workspaces, $150M ARR, 40% API/AI revenue mix.
10-year target: category-defining "workspace for tools," 50M MAU, $1B ARR, platform + marketplace + agentic automation.

---

## 1. Task 1 | Enterprise Discovery

### 1.1 Product goals
- Consolidate the fragmented "online tools" long tail into a single trusted workspace.
- Win on privacy (client-side by default), speed (instant, no upload wait), and breadth (hundreds of tools under one login).
- Convert one-off tool users into workflows, then into teams, then into API consumers.

### 1.2 Business objectives
- Reach product-market fit in prosumer tier by year 1, team tier by year 2, enterprise by year 3.
- Diversify revenue across subscription, usage (AI/API), marketplace take-rate, and white-label.
- Build a defensible moat via workflow graphs, saved pipelines, and an API/marketplace ecosystem.

### 1.3 User personas
1. **Freelance Creator** | designer, writer, marketer. Uses PDFs, images, AI copy. Price-sensitive, converts on "remove watermark / unlimited."
2. **SMB Operator** | 5-50 person team. Needs shared brand kit, shared workflows, invoice-to-org billing.
3. **Developer / Indie Hacker** | consumes the public API to embed conversion, extraction, AI in their own product.
4. **Agency** | white-label reseller, wants tenant isolation, custom domain, custom branding, per-client reporting.
5. **Enterprise IT / Procurement** | needs SSO/SAML, SCIM, DPA, SOC 2, data residency, audit exports, admin console.
6. **Compliance / Legal Officer** | consumes trust center, DSR portal, subprocessor list, evidence artifacts.
7. **End-User in a Regulated Org** | uses tools inside guardrails set by their org admin (allowed tools, retention, region).

### 1.4 Customer journey (macro)
Discover (SEO / long-tail tool page) -> Use anonymously (client-side, instant value) -> Sign up (save history, favorites) -> Upgrade (remove limits, unlock AI) -> Invite team (workspace, shared assets) -> Adopt API (embed in own product) -> Expand to enterprise (SSO, residency, DPA) -> Advocate (referral, marketplace publisher).

### 1.5 Value proposition
- **For end-users:** every tool you need, one login, private by default, instant.
- **For teams:** one workspace, one bill, shared assets, governed usage.
- **For developers:** every tool as an API, one key, transparent pricing, RFC 7807 errors, OpenAPI 3.1.
- **For enterprise:** SSO, SCIM, residency, audit, DPA, evidence on demand.

### 1.6 Revenue opportunities
Subscription (Free / Pro / Team / Business / Enterprise), metered AI credits, metered API calls, marketplace take-rate (30% platform / 70% publisher), white-label per-tenant fee, professional services (integration, migration), certification and training, data-residency premium, on-prem/VPC (long-horizon).

### 1.7 Market positioning
"The workspace for tools." Above iLovePDF/SmallPDF in surface area and governance. Below Adobe/Microsoft in cost and lock-in. Adjacent to Zapier/Make on automation, but centered on document/AI primitives rather than SaaS glue.

### 1.8 Core platform capabilities
Identity & Access | Tool Catalog | Content/CMS | Media | Search | AI Systems | Analytics | Billing | Notifications | Platform Config | Compliance & Trust | Developer Platform | Marketplace | Workflow/Automation | Admin | Observability.

### 1.9 Future expansion opportunities
Agentic workflows (multi-tool AI chains), on-device desktop app (Electron/Tauri wrapping the client-side engine), mobile-first capture (scan-to-workflow), vertical bundles (Legal, HR, Finance, Real Estate), regulated-industry SKUs (HIPAA, FedRAMP Moderate), embedded/OEM ("Powered by TheDocTools"), data-clean-room for compliance-heavy customers.

### 1.10 Enterprise readiness
Foundations (RLS, RBAC via `has_role`, tenancy guard, audit, feature flags, edge functions, observability, trust scaffolding) exist. Gaps: SCIM, SAML SSO (beyond Google), SOC 2 Type II, ISO 27001, HIPAA BAA, multi-region residency, formal DR runbooks with rehearsed RTO/RPO, partner/reseller portal.

---

## 2. Task 2 | Product Vision

- **Mission:** give every person and team a private, fast, unified workspace for every document, media, and AI task they will ever need.
- **Vision:** by 2035, TheDocTools is the default productivity substrate for document and AI work | consumer, SMB, and enterprise | with a public API and marketplace that make it the "Stripe of document operations."
- **Core Principles:** Privacy by default. Client-side first. One workspace. Governed by design. API-shaped. Boringly reliable.
- **Long-Term Goals:** category leadership in unified tools, top-3 in developer document APIs, trusted enterprise vendor with recognized certifications.
- **Target Industries:** professional services, legal, finance, HR, real estate, healthcare (phase 2), education, government (phase 3), agencies, SaaS builders.
- **Target Customers:** prosumers, SMB teams (5-200), mid-market (200-2000), enterprise (2000+), API-first developers, white-label agencies.
- **Market Position:** the unified, privacy-first, API-shaped productivity workspace.
- **Competitive Advantage:** breadth + privacy + workflow + API + governance under one identity and one bill.
- **Business Model:** freemium SaaS + usage metering (AI/API) + marketplace take-rate + white-label + enterprise contracts.
- **Monetization Strategy:** self-serve conversion for prosumer/team; sales-assisted for business/enterprise; PLG loops (tool-page SEO, workspace invites, API keys).
- **North Star Metric:** Weekly Productive Actions per Workspace (WPAW) | a completed tool run, workflow run, or AI generation.
- **Growth Strategy:** programmatic SEO on long-tail tool pages, developer content (llms.txt, OpenAPI, embeddable widgets), workspace invites, marketplace publishers, agency channel.
- **Expansion Strategy:** land on a single tool -> save history -> workflow -> team -> API -> enterprise.
- **Five-Year Vision:** 10M MAU, 250K paid workspaces, $150M ARR, 40% AI/API revenue mix, SOC 2 Type II + ISO 27001, EU + US regions, marketplace with 500+ publishers.
- **Ten-Year Vision:** 50M MAU, $1B ARR, category-defining brand, agentic automation platform, on-prem/VPC option, 5+ regions, HIPAA + FedRAMP Moderate.

---

## 3. Task 3 | Business Requirements (BRD)

- **Business Objectives:** ARR growth, net revenue retention >= 120% (team+), gross margin >= 78%, CAC payback <= 12 months (self-serve) / 18 months (sales-assisted).
- **Success Criteria:** WPAW growth, paid conversion >= 3% self-serve, API revenue >= 20% of ARR by year 3, enterprise logos >= 50 by year 3.
- **Revenue Streams:** subscription, metered AI credits, metered API calls, marketplace take-rate, white-label fees, professional services, training/certification.
- **Subscription Model:** monthly + annual (2 months free), currency-localized, invoice for enterprise.
- **Free Plan:** unlimited client-side tools, capped AI credits, community support, no team features.
- **Premium Plans:** Pro (individual, higher AI, history, priority), Team (5+ seats, shared assets, roles, SSO-Google), Business (SSO SAML, audit exports, priority support), Enterprise (SCIM, residency, DPA, custom SLA, dedicated CSM).
- **API Pricing:** free tier (limited req/mo), pay-as-you-go per call, committed-use discounts, enterprise SLA tier.
- **Usage-Based Billing:** AI credits, API calls, storage GB-months, workflow runs, egress GB.
- **Marketplace Opportunities:** third-party tools, templates, workflow packs, revenue share.
- **Partner Ecosystem:** referral, reseller, technology partners (integrations), agency partners (white-label).
- **Affiliate System:** cookie-based attribution, 20% recurring rev-share, 12-month window.
- **White-Label Strategy:** per-tenant branding, custom domain, custom theme tokens, isolated billing surface.
- **Localization Strategy:** i18n from day 1 (already scaffolded), currency + tax localization, hreflang, per-locale CMS.
- **Global Expansion:** US + EU launch, APAC year 2, LATAM year 3, MENA year 4.

---

## 4. Task 4 | Functional Requirements (FRS, prose only)

Each item below is a capability the platform must express | not a schema.

- **Authentication:** email/password, Google OAuth, magic link, TOTP MFA (mandatory for admin/moderator), SAML SSO (enterprise), SCIM provisioning (enterprise). GitHub OAuth is explicitly unsupported (per project policy).
- **Authorization:** RBAC via `has_role` SECURITY DEFINER, permission checks via `has_permission`, tenant scoping via `withTenant` guard on top of RLS.
- **Organizations:** create/join workspaces, org-level settings, seats, invites, transfer ownership.
- **Users:** profiles (never roles on profile), preferences, notification settings, MFA enrollment, session management.
- **Teams:** sub-groups inside an org, team-scoped assets and permissions.
- **Roles:** admin, moderator, member, guest, plus custom roles (enterprise).
- **Permissions:** action x resource matrix, evaluated server-side, cached client-side.
- **Files:** upload, versioning, tagging, folders, signed CDN URLs, retention policy, legal hold override.
- **Storage:** client-side by default; server-side only when a tool requires it (AI, collaboration, workflow).
- **Tool Execution:** local execution path, worker execution path, remote execution path (AI/heavy). Uniform contract across all three.
- **AI Platform:** provider-agnostic gateway, prompt registry with versioning, embeddings, moderation, per-org budgets, per-tool cost accounting.
- **CMS:** pages, blocks, blog, docs, FAQs, changelog, revisions, i18n, publish workflow.
- **API Platform:** versioned REST (/v1), OpenAPI 3.1, RFC 7807 errors, per-key rate limits, scopes, usage dashboard.
- **Billing:** plans, subscriptions, invoices, ledger, coupons, usage records, dunning, tax, revenue recognition.
- **Analytics:** event ingestion, funnels, cohorts, SEO metrics, A/B tests, admin dashboards.
- **CRM (light):** lead capture, lifecycle stages, integration handoff to external CRM for enterprise.
- **Marketing:** newsletter, referral, lifecycle emails, landing pages via CMS, programmatic SEO.
- **Notifications:** in-app, email, webhook; templates, deliveries, retries, signing.
- **Search:** full-text over tools, docs, blog, changelog; synonyms; boosts; zero-result reporting.
- **Reporting:** admin reports, org-scoped reports, exports (CSV, JSON), scheduled reports.
- **Administration:** admin console, moderation queue, feature-flag admin, evidence generator, audit search.
- **Security:** MFA enforcement, session revocation, IP allow-list (enterprise), device management (enterprise).
- **Monitoring:** metrics, logs, traces, alerts, SLOs, error budgets.
- **Integrations:** Stripe, Paddle, Slack, Zapier, Make, Google Drive, Dropbox, OneDrive, S3, Notion, Linear.
- **Developer Platform:** API keys, docs, SDKs (JS, Python), webhooks, sandbox, changelog.
- **Automation:** workflows chaining tools + AI + conditionals + human approval.
- **Workflows:** save, share, version, publish to marketplace.
- **Audit Logs:** append-only, per-tenant, exportable, retention configurable, evidence-ready.
- **Feature Flags:** per-org, per-user, per-plan, gradual rollout, kill-switch.
- **Localization:** UI, CMS, email, currency, tax; hreflang; per-locale sitemaps.
- **Accessibility:** WCAG 2.2 AA baseline, AAA for critical flows; automated axe checks in CI (already scaffolded).

---

## 5. Task 5 | Non-Functional Requirements (NFR)

- **Availability:** 99.95% platform, 99.99% API gateway, 99.9% AI gateway (provider-bounded).
- **Scalability:** horizontal on edge + Postgres read replicas; queue-shed heavy tasks; CDN for static and cacheable API.
- **Reliability:** re-entrant background jobs, idempotency keys on billing and external calls, outbox pattern for cross-context events.
- **Security:** RLS on every public table, GRANT reviewed per migration, MFA for privileged roles, argon2id for API-key secrets, HSTS, CSP, secrets in Lovable Cloud vault.
- **Maintainability:** bounded contexts (10, matrix locked), no cross-context writes, one owner per entity, ADR-gated changes.
- **Performance:** p75 LCP < 2.0s, INP < 200ms, TTFB < 400ms; API p95 gateway overhead < 40ms.
- **Accessibility:** WCAG 2.2 AA; axe zero-serious in CI.
- **Compliance:** GDPR, CCPA, UK GDPR from day 1; SOC 2 Type I year 1, Type II year 2; ISO 27001 year 2; HIPAA year 3; FedRAMP Moderate year 5.
- **Disaster Recovery:** RPO 15 min, RTO 60 min for platform; RPO 5 min, RTO 30 min for billing.
- **Business Continuity:** documented runbooks, rehearsed quarterly, on-call rotation, incident review with public post-mortems for SEV1.
- **Monitoring:** RED metrics per service, USE metrics per resource, SLO dashboards, error budgets tied to release gates.
- **Logging:** structured JSON, correlation IDs, 30-day hot, 1-year cold, PII scrubbed at edge.
- **Observability:** metrics + logs + traces unified; OpenTelemetry as the wire format.
- **Data Privacy:** client-side by default; server processing only with explicit scope; DSR portal (Volume 12).
- **Data Governance:** owner per dataset, retention policy per table, evidence artifacts generated on schedule.
- **Cost Optimization:** per-tenant cost telemetry, autoscale floors, cold storage tiering, AI cost caps per plan.
- **Latency Targets:** tool page interactive < 2s on 4G mid-tier device.
- **API Performance:** p95 < 250ms excluding provider latency; p99 < 800ms.
- **Database Performance:** p95 query < 50ms on hot paths; slow-query alert > 200ms.
- **Storage Performance:** signed-URL issuance < 50ms; upload throughput saturates client bandwidth.
- **Backup Strategy:** PITR 7 days, daily snapshots 35 days, weekly to cold 1 year, restore test monthly.
- **Recovery Objectives:** see DR above.

---

## 6. Task 6 | Competitor Analysis

### 6.1 Head-to-head axes

| Axis | Adobe Acrobat | iLovePDF | SmallPDF | PDF24 | Canva | TinyWow | CloudConvert | Zamzar | Sejda | PDF Candy | Google Workspace | Microsoft 365 | **TheDocTools** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Breadth of tools | Med | Low | Low | Med | Med (design) | High (shallow) | Med | Med | Low | Low | High (docs) | High (docs) | **High + deep** |
| Client-side privacy | No | No | No | Partial | No | No | No | No | Partial | Partial | No | No | **Yes, default** |
| Unified identity | Yes | Weak | Weak | Weak | Yes | Weak | Yes | Weak | Weak | Weak | Yes | Yes | **Yes** |
| Team workspace | Yes | No | Weak | No | Yes | No | Weak | No | No | No | Yes | Yes | **Yes** |
| Public API | Weak | Yes | No | No | Weak | No | **Strong** | Yes | Weak | No | Strong | Strong | **Strong + unified** |
| AI depth | Med | Low | Low | No | High | Med | Low | No | No | No | Med | High | **High + governed** |
| SEO surface | Low | **Very high** | High | High | Med | High | Med | Med | Med | Med | Low | Low | **Very high (planned)** |
| Pricing clarity | Poor | OK | Poor | OK | OK | Poor | Good | OK | OK | Poor | Complex | Complex | **Good, itemized** |
| Enterprise (SSO/SCIM/DPA) | Yes | Weak | Weak | No | Yes | No | Partial | No | No | No | Yes | Yes | **Planned Y1-Y3** |
| Marketplace | No | No | No | No | Yes (templates) | No | No | No | No | No | Add-ons | Add-ins | **Planned Y2** |
| Developer experience | Weak | Weak | None | None | Weak | None | Good | Weak | None | None | Good | Good | **Best-in-class target** |

### 6.2 Gap analysis and features nobody has together
- Client-side privacy **plus** a proper team workspace **plus** a real developer API.
- Workflow builder that chains client-side tools with server-side AI under one governance model.
- Marketplace where publishers can ship pure client-side tools (WASM/JS) with revenue share.
- Trust Center with live evidence (Volume 12) instead of static PDF reports.
- Per-org AI budget with hard caps, plan-tier gated, surfaced in the same billing UI.
- Programmatic long-tail SEO with editorial governance (already scaffolded in `docs/content/*`).

---

## 7. Task 7 | Technical Feasibility

- **Architecture:** modular monolith on the app tier (React + Vite), event-driven bounded contexts on the data tier (Supabase Postgres + Edge Functions), with a thin API gateway façade for the public surface. Microservices only where a workload demands it (AI heavy, webhook dispatch, sitemap, log drain | already carved as edge functions).
- **Technology Stack:** React 18, Vite 5, TypeScript 5, Tailwind v3, Supabase (Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno), Lovable AI Gateway. Constraints from project memory respected: `@dnd-kit/sortable ^8.0.0`, `resolve.dedupe` for React, no `manualChunks`.
- **Backend:** Postgres as system of record, RLS everywhere, SECURITY DEFINER functions for cross-tenant reads, edge functions for orchestration.
- **Frontend:** SPA with route-level code splitting, workers for heavy tasks, WASM for PDF/image codecs.
- **Database:** Postgres with partitioning for high-volume tables (analytics, audit, api_request_logs), logical replication for warehouses.
- **Cloud Infrastructure:** Lovable Cloud (managed Supabase) with regional expansion via Supabase multi-region as it matures; CDN via platform provider.
- **Object Storage:** Supabase Storage for user assets; consider R2/S3 direct for enterprise BYO-bucket.
- **Caching:** HTTP cache + SWR on the client; Postgres materialized views for dashboards; edge KV (future) for rate-limit hot rows.
- **Search:** Postgres FTS to start (existing scaffolding); pgvector for semantic; Meilisearch/Typesense if scale demands.
- **AI Infrastructure:** Lovable AI Gateway (default). Provider abstraction (Volume 00v) allows swap.
- **Queue System:** outbox in Postgres + edge cron for now; Upstash Redis / SQS-equivalent when volume demands.
- **Monitoring:** OpenTelemetry to a managed backend; Sentry for FE errors (already wired).
- **Deployment:** Lovable-managed CI/CD; preview per PR (existing workflow).
- **CI/CD:** GitHub Actions workflows already present (ci, content-ci, preview, release).
- **Microservices vs Modular Monolith:** modular monolith wins for years 1-3 (team size, complexity, cost). Extract to services only when metrics justify (>1k QPS on a single bounded context, or independent scaling).
- **API Gateway:** existing `api-gateway` edge function pattern (Volume 9) is the canonical façade.
- **Cost, Complexity, Maintenance:** managed platform choices keep ops footprint small; largest cost centers are AI inference and egress.
- **Future Scalability:** clear path via read replicas, partitioning, extraction of hot contexts to dedicated services, multi-region residency.

---

## 8. Task 8 | Enterprise Risk Register

| # | Category | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|---|
| 1 | Technical | RLS misconfiguration exposes cross-tenant data | Med | Critical | `withTenant` guard, migration checklist, quarterly privesc tests (Volume 4) |
| 2 | Technical | AI provider outage | High | High | Provider abstraction, fallback routing, degraded-mode UX |
| 3 | Business | Long-tail SEO algorithm shift | Med | High | Diversify acquisition (API, referral, partners), editorial quality |
| 4 | Legal | GDPR/CCPA DSR non-response | Low | Critical | Volume 12 DSR pipeline, SLA timers, audit evidence |
| 5 | Security | API key leak in customer repos | Med | High | Prefix scan, rotation UX, scopes, per-key rate limit, anomaly detection |
| 6 | Compliance | SOC 2 audit slippage | Med | High | Continuous evidence generation, quarterly internal audits |
| 7 | Infrastructure | Region outage | Low | Critical | Multi-AZ now, multi-region by Y3, DR rehearsals |
| 8 | Vendor Lock-In | Deep Supabase coupling | Med | Med | Bounded contexts, provider abstractions, portable Postgres schema |
| 9 | Scaling | Hot rows in rate-limit table | Med | Med | Redis fallback path documented (Volume 9) |
| 10 | Cost | AI cost blowout | High | High | Per-org budgets, plan caps, threshold events (Volume 6 AI Systems) |
| 11 | Performance | Client-side WASM tool regressions | Med | Med | Size-limit CI (present), perf budget per tool |
| 12 | Data Loss | Accidental drop / bad migration | Low | Critical | PITR, staging rehearsal, migration review gate |
| 13 | DR | Untested restore | Med | Critical | Monthly restore drill, documented RTO/RPO |
| 14 | Operational | On-call burnout | Med | High | Rotation, error-budget-gated releases, blameless post-mortems |
| 15 | Hiring | Key-person dependency | Med | High | Pair programming, ADRs, runbooks, documented ownership matrix |
| 16 | Maintenance | Tech debt in tool catalog | High | Med | Tool contract (`toolContract.ts`), quality matrix, ratchet script |
| 17 | AI Risks | Hallucinated output in regulated content | Med | High | Moderation layer, human-in-loop approval flow |
| 18 | Third-Party | Payment provider deprecation | Low | High | Stripe + Paddle both supported |
| 19 | Reputational | Public trust-center incident | Low | Critical | Live evidence, transparent post-mortems |
| 20 | Product | Feature sprawl dilutes brand | High | Med | Bounded contexts, roadmap discipline, deprecation policy |

---

## 9. Task 9 | Architecture Planning

- **System Context:** Users (web + API) <-> Edge (CDN, gateway) <-> App tier (edge functions, SPA) <-> Data tier (Postgres, Storage, AI Gateway) <-> External (Stripe/Paddle, email, webhooks, integrations).
- **Domain Model:** ten bounded contexts, matrix locked in `docs/engineering/volume-2/02-bounded-context-ownership-matrix.md`. Loop 0 references it as authoritative and does not duplicate ownership.
- **Bounded Contexts:** Identity & Access, Tool Catalog, Content/CMS, Media, Search, AI Systems, Analytics, Billing, Notifications, Platform Config. Plus cross-cutting: Compliance & Trust (Volume 12), Developer Platform (Volume 11), Admin (Volume 7), Observability (Volume 17).
- **Core Modules:** as above; each has its own volume in `docs/engineering/volume-3/*`.
- **Microservices:** carved as edge functions only when isolation, secrets, or scale demand it (api-gateway, webhook-dispatch, ai-run, ai-run-heavy, paddle-webhook, stripe-webhook, sitemap, log-drain, trust-api).
- **Shared Services:** cors, log, problem, rate-limit, service, ssrf, rest-v1 helpers (already present in `supabase/functions/_shared/*`).
- **API Strategy:** REST /v1, OpenAPI 3.1, RFC 7807, cursor pagination on hot paths, idempotency keys on billing/external, `Sunset` header for deprecation, 12-month deprecation window.
- **Database Strategy:** Postgres 15, RLS + GRANT + policies in the same migration; partitioning for analytics/audit/api_request_logs; roles never on profiles.
- **Caching Strategy:** HTTP cache-control + SWR + Postgres materialized views + optional edge KV for hot counters.
- **Storage Strategy:** Supabase Storage with signed URLs; enterprise BYO-bucket roadmap.
- **Search Strategy:** Postgres FTS + pgvector; graduate to dedicated engine if p95 > 200ms.
- **Messaging Strategy:** transactional outbox pattern; events versioned (v1) per matrix.
- **Queue Strategy:** cron + outbox; Redis/queue when sustained > 1k jobs/min.
- **Security Strategy:** MFA for privileged, argon2id for API secrets, CSP, HSTS, SSRF guard, secrets in vault, least-privilege functions.
- **Monitoring Strategy:** OTEL, SLOs per context, error budgets gate releases.
- **Deployment Strategy:** trunk-based, preview per PR, gated by CI (lint, typecheck, tests, size-limit, a11y).
- **Disaster Recovery:** RPO 15m / RTO 60m platform; rehearsed quarterly.
- **Scalability Strategy:** vertical first, then read replicas, then partitioning, then context extraction, then multi-region.
- **Event Architecture:** context-owned publishers; consumers subscribe per matrix; no synchronous cross-context calls on write paths.
- **Folder Structure:** `src/{components,pages,hooks,lib,contexts,integrations,seo,workspace,validation}` and `supabase/{functions,migrations}`; docs in `docs/{architecture,engineering,content,seo}`. Already established.
- **Dependency Graph:** frontend depends on hooks -> lib -> integrations; server functions depend on `_shared/*`; bounded contexts communicate via events, never direct table access.
- **High-Level ERD:** deferred to each volume's data model section (not duplicated here).
- **Data Flow:** user action -> component -> hook -> supabase client or edge function -> RLS check -> function/table -> event outbox -> subscribers -> analytics/notifications.
- **Request Lifecycle (API):** client -> CDN -> `api-gateway` -> auth (prefix + argon2id) -> scope check -> rate limit -> handler (RPC / edge fn) -> problem+json or payload -> `api_request_logs` write -> response.

---

## 10. Task 10 | Technology Selection

| Layer | Choice | Why | Alternatives considered | Trade-off |
|---|---|---|---|---|
| Frontend | React 18 + Vite 5 + TS 5 + Tailwind v3 | Locked by project constraints; huge talent pool; SSR-optional | Next.js, Remix, SvelteKit | No file-based routing; manual SEO plumbing (accepted) |
| State | React Query, Context | Server-state cache maturity | Redux, Zustand | Redux overkill for CRUD |
| Backend | Supabase (Postgres, PostgREST, GoTrue, Storage, Edge Fns) | Managed, RLS-native, edge fns co-located | Firebase, PlanetScale + custom auth | Vendor coupling mitigated by bounded contexts |
| Database | Postgres 15 | RLS, JSONB, pgvector, mature | MySQL, Mongo | Ops requires care at scale (partitioning) |
| Auth | GoTrue (Supabase) | OAuth, MFA, SAML roadmap | Auth0, Clerk | Roadmap dependency for SCIM |
| Storage | Supabase Storage + CDN | Signed URLs, RLS-aware | S3+CloudFront, R2 | Enterprise BYO-bucket planned |
| Caching | HTTP + SWR + MV | Simple, cheap | Redis | Add Redis only when hot rows appear |
| Search | Postgres FTS + pgvector | Zero new infra | Meilisearch, Typesense, Elastic | Graduate when p95 slips |
| Monitoring | OpenTelemetry -> managed backend | Standard wire format | Datadog-only | Portability preserved |
| Logging | Structured JSON -> log-drain edge fn | Central pipeline exists | 3rd-party only | We own scrubbing |
| Queue | Outbox + cron | Ships today | Redis/SQS/Temporal | Add Temporal when workflows demand |
| CI/CD | GitHub Actions (present) | Already wired | CircleCI, Buildkite | Fine at current scale |
| Cloud | Lovable Cloud | Product mandate | Bare AWS/GCP | Faster shipping, managed ops |
| Email | Resend/SES via `send-email` fn | Cheap, reliable | SendGrid, Postmark | Vendor swap trivial |
| Notifications | In-house Notifications context | Owns retries, signing | Knock, Courier | Buy later if backlog grows |
| AI Providers | Lovable AI Gateway (default) | Zero-key path | Direct OpenAI/Anthropic | Abstraction preserved (Volume 00v) |
| Analytics | In-house ingest + warehouse export | Owns PII scrubbing | Segment, Rudderstack | Cost + control |
| Payments | Stripe + Paddle | Global tax, MoR (Paddle) + flexibility (Stripe) | Chargebee | Two vendors, one abstraction |
| Security | RLS + Argon2id + CSP + HSTS + SSRF guard | Defense in depth | WAF-only | RLS is non-negotiable |
| Testing | Vitest + Playwright + axe | Present in repo | Cypress, Jest | Fine at current scale |
| Documentation | Markdown in `docs/*`, ADRs, Swagger UI | Versioned with code | Notion, GitBook | Single source of truth |
| Developer Tools | OpenAPI 3.1, llms.txt, embed.js | Present | Custom SDK-first | Standards-first pays back |
| Admin Tools | Admin console (Volume 7) | In-house | Retool, Forest | Cheaper long-term, tenancy-aware |

---

## 11. Deliverables Index

1. Executive Summary | Section 0
2. Product Vision | Section 2
3. BRD | Section 3
4. FRS | Section 4
5. NFR | Section 5
6. Competitive Analysis | Section 6
7. Technical Feasibility | Section 7
8. Enterprise Risk Register | Section 8
9. Enterprise Architecture Blueprint | Section 9 (+ `docs/architecture/*`)
10. Recommended Technology Stack | Section 10
11. Domain Map | `docs/engineering/volume-2/02-bounded-context-ownership-matrix.md`
12. Module Dependency Map | Section 9 + matrix
13. High-Level Database Blueprint | per-volume data model sections
14. API Strategy | Section 9 + `docs/architecture/09-public-api.md`
15. Security Strategy | Section 9 + `docs/architecture/01-auth-session.md`, `02-rbac.md`
16. Scalability Strategy | Section 9
17. AI Strategy | `docs/architecture/15-ai.md`, `00v-ai-provider-abstraction.md`
18. DevOps Strategy | `docs/architecture/00bl-production-deployment.md`, `00bm-monitoring-observability.md`
19. Cost Estimation | Section 12 below
20. Development Roadmap | Section 13 below
21. Phase-by-Phase Plan | Section 13 below
22. Tech Debt Prevention | Section 14 below
23. Future Expansion | Section 1.9 + Section 15 below
24. Enterprise Readiness Score | Section 0 (72/100) + Section 16 below
25. Top 100 Recommendations | Section 17 below

---

## 12. Cost Estimation (order-of-magnitude, USD/month)

| Stage | MAU | Paid workspaces | Hosting | DB | Storage/CDN | AI inference | Email/Notify | Observability | Total |
|---|---|---|---|---|---|---|---|---|---|
| Seed | 50K | 500 | $0.5K | $0.5K | $0.3K | $2K | $0.2K | $0.3K | ~$4K |
| Series A | 500K | 8K | $3K | $4K | $3K | $25K | $1.5K | $2K | ~$40K |
| Series B | 3M | 60K | $18K | $25K | $20K | $180K | $8K | $12K | ~$260K |
| Scale | 10M | 250K | $60K | $80K | $70K | $600K | $25K | $40K | ~$875K |

AI is the dominant variable cost. Plan caps and per-org budgets (already scaffolded) are the primary control.

---

## 13. Roadmap & Phase Plan

- **Phase 0 (done / in flight):** foundations | auth, RBAC, tenancy, CMS, tool catalog, edge functions, observability, trust scaffolding (Volumes 1-12).
- **Phase 1 (Q3-Q4 2026):** billing depth (Stripe + Paddle unified), team workspace polish, public API v1 GA, developer portal, SOC 2 Type I evidence.
- **Phase 2 (H1 2027):** marketplace beta, workflow builder GA, SSO SAML, SCIM, SOC 2 Type II, ISO 27001 kickoff.
- **Phase 3 (H2 2027):** EU region GA, white-label GA, agency partner program, on-prem/VPC design.
- **Phase 4 (2028):** HIPAA, APAC region, agentic workflows, desktop app.
- **Phase 5 (2029-2030):** FedRAMP Moderate track, LATAM/MENA regions, ecosystem scale.

---

## 14. Technical Debt Prevention

- ADR-gated architectural change (`docs/adr/*`).
- Bounded-context ownership enforced at review; no cross-context writes.
- Migration checklist: GRANT + RLS + policies + rollback.
- Deprecation policy with `Sunset` header and 12-month window.
- Design token ratchet (present) prevents drift.
- Size-limit and a11y gates in CI (present).
- Quarterly architecture audit (`docs/audits/*`).

---

## 15. Future Expansion Opportunities

Agentic multi-tool workflows, desktop and mobile capture apps, vertical bundles (Legal/HR/Finance), regulated SKUs (HIPAA/FedRAMP), embedded/OEM, data clean rooms, publisher marketplace with rev-share, education/certification, on-prem/VPC, regional partner network.

---

## 16. Enterprise Readiness Score | 72 / 100

| Dimension | Weight | Score | Notes |
|---|---|---|---|
| Identity & Access | 10 | 8 | MFA + RBAC + tenancy in place; SAML/SCIM pending |
| Data & RLS | 10 | 9 | Enforced, migration discipline strong |
| API Platform | 10 | 7 | v1 shape defined; SDKs and portal to finish |
| Billing | 10 | 6 | Two providers wired; usage metering to deepen |
| Compliance | 10 | 6 | Volume 12 scaffolded; certifications pending |
| Observability | 10 | 7 | OTEL scaffolding; SLO dashboards to finalize |
| Performance | 10 | 8 | Client-side wedge; budgets in CI |
| DR/BCP | 5 | 5 | Documented; rehearsals to schedule |
| Marketplace/Partners | 5 | 3 | Design only |
| SEO/Growth | 10 | 9 | Programmatic + editorial governance strong |
| Admin/Trust UX | 5 | 6 | Trust API present; console to polish |
| Localization | 5 | 5 | i18n scaffolding present; content coverage partial |
| **Total** | **100** | **72** | |

---

## 17. Top 100 Recommendations

Grouped for scanability. Each is actionable and consistent with existing volumes.

**Strategy (1-10)**
1. Anchor identity messaging on "workspace for tools," not "PDF tools."
2. Publish the North Star (WPAW) internally and gate quarterly planning on it.
3. Treat the public API as a product, not a feature, from Q3 2026.
4. Adopt an explicit deprecation policy with `Sunset` header (already in Volume 9).
5. Make the bounded-context matrix a review gate, not a doc.
6. Fund a Trust Center as a first-class surface, not a footer link.
7. Choose two flagship verticals (Legal, HR) for Phase 2 content and SEO.
8. Commit to SOC 2 Type I in year 1 to unblock mid-market.
9. Ship SCIM before SAML; procurement asks for both, but SCIM blocks deals more often.
10. Codify a "no cross-context writes" rule in CONTRIBUTING.md.

**Product (11-25)**
11. Ship saved workflows as a first-class object, not a preset.
12. Add per-org AI budget UI in the same screen as invoices.
13. Add a "recent tools" and "favorites" surface (already partially present).
14. Add per-tool telemetry with opt-in analytics consent (present).
15. Add a tool-quality scorecard visible to publishers.
16. Ship a public status page bound to SLOs.
17. Ship a public changelog fed by Volume 4 CMS.
18. Add "share as link" for outputs where privacy allows.
19. Add "run again" and "run on file" affordances everywhere.
20. Add a workspace-level default region selector.
21. Add per-tool cost hint before running heavy or paid actions.
22. Add mobile-first capture flows for scanning docs.
23. Add "explain this result" AI affordance where useful.
24. Add a "compare providers" UX for AI-heavy tools (transparency).
25. Add per-org allow-list of tools for regulated tenants.

**Engineering (26-45)**
26. Enforce GRANT + RLS + policy in one migration (already policy).
27. Add a lint that rejects `bg-white`/`text-white` in components (design tokens).
28. Add a lint that rejects em-dashes in user-facing strings (memory rule).
29. Add a CI job that verifies bounded-context ownership by folder.
30. Add contract tests per API route (Deno test, already present for rest-v1).
31. Add k6 load tests for `api-gateway` at 500 QPS (target in Volume 9).
32. Add pgvector benchmarks before expanding semantic surfaces.
33. Add partitioning for `analytics_events_raw`, `audit_logs`, `api_request_logs`.
34. Add outbox worker with retries and dead-letter table.
35. Add a rate-limit fallback to Redis when hot rows appear.
36. Add per-tenant cost telemetry to every edge function.
37. Add a "kill switch" feature flag per public route.
38. Add error-budget-gated releases (block deploys when budget burned).
39. Add a monthly restore drill runbook.
40. Add a quarterly privesc test (already planned in Volume 4).
41. Add ADRs for every new bounded context.
42. Add SBOMs to release artifacts.
43. Add supply-chain policy (pinned lockfile, provenance).
44. Add sub-resource integrity on any third-party script.
45. Add a policy against `manualChunks` (memory rule) and enforce in CI.

**Security & Compliance (46-60)**
46. MFA mandatory for admin/moderator (present).
47. Argon2id for API secrets (present in Volume 9).
48. Constant-time comparison on token verify (present).
49. HSTS + CSP + Referrer-Policy on all responses.
50. SSRF guard on all outbound calls (present).
51. Signed webhooks with rotation (Volume 13).
52. Public trust page with live evidence (Volume 12).
53. Subprocessor list with 30-day notice window (Volume 12).
54. DSR pipeline with SLA timers (Volume 12).
55. Data residency selectable per workspace (Volume 12/16).
56. Legal hold override on retention (Volume 12).
57. Quarterly penetration test with public summary.
58. Annual SOC 2 audit cadence once Type II achieved.
59. HIPAA readiness assessment in year 2.
60. FedRAMP Moderate gap analysis in year 3.

**Performance (61-70)**
61. Route-level code splitting (present).
62. Worker-off-main-thread for all heavy tools.
63. WASM codecs for PDF/image.
64. Preconnect + preload for critical fonts.
65. HTTP/3 on CDN.
66. Cache-Control tuning per API route.
67. Materialized views for admin dashboards.
68. Slow-query alert at 200ms (present-ready).
69. Client bundle budget per route enforced in CI (size-limit present).
70. Server timing headers on edge functions for RUM correlation.

**Growth & SEO (71-80)**
71. Programmatic tool pages with editorial governance (present).
72. Category guides and hub pages per vertical (present).
73. llms.txt + llms-full.txt (present).
74. Structured data (JSON-LD) on every tool page.
75. hreflang for every localized page.
76. Public API docs indexed and linked from tool pages.
77. Embed.js widget for third-party sites (present).
78. Referral program with attribution.
79. Newsletter with lifecycle segmentation.
80. Public roadmap fed by CMS.

**Enterprise & Sales (81-90)**
81. Standard DPA template and data map published.
82. Standard security questionnaire (CAIQ/SIG) responses on Trust page.
83. Custom SLA tier for Enterprise.
84. Named CSM for Enterprise.
85. SCIM before SAML.
86. Audit export with signed manifests.
87. Per-org IP allow-list.
88. Per-org device management.
89. White-label with custom domain + theme tokens.
90. Reseller portal with rev-share reporting.

**Ecosystem (91-100)**
91. Marketplace with publisher agreement and rev-share (70/30).
92. Publisher analytics and payouts.
93. Public SDKs in JS and Python.
94. CLI for API operations.
95. Zapier + Make integrations day 1 of API GA.
96. Slack app for notifications and quick runs.
97. Chrome extension for capture-to-workflow.
98. Desktop app (Tauri) shell around client-side engine.
99. Education program and certification.
100. Annual user conference by year 3.

---

**End of Loop 0.** This document is authoritative. All subsequent phases must extend, not contradict, the decisions above. Amendments require an ADR that references this file by section.
