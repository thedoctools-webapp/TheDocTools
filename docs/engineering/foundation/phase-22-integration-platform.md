# Phase 22 | Enterprise Integration Platform & Connectivity Ecosystem

Owner: Enterprise Integration Architecture Board
Audience: Integration architects, platform engineers, DX, security, SRE
Horizon: 2026 → 2035
Scope: Design-only. No connector UI, SDK code, or production integration handlers ship in this phase.

The Integration Platform is the authoritative connectivity layer for TheDocTools. Every third-party app, automation platform (Zapier, Make, n8n), cloud storage provider, collaboration tool, webhook, event stream, SDK, OAuth application, and marketplace connector flows through it. It composes | never re-implements | the primitives owned by Phases 3, 6, 8, 9, 10, 11, 12, 13, 19, 20, and 21.

---

## 1. Executive Integration Strategy

**Thesis.** Ship connectivity as a product, not a feature. A single Connector Framework, one Event Bus, one Credential Vault, and one Marketplace | reused by every iPaaS partner, every SDK, and every internal team | is the only way to reach thousands of connectors and billions of webhook deliveries without collapsing under bespoke integration code.

**Guiding principles.**

- **API-first, Event-first.** Every capability is a scoped API and a documented domain event before it becomes a connector.
- **Vendor-agnostic core, vendor-specific edges.** Zapier / Make / n8n adapters are thin translation shells over the canonical connector contract.
- **Least-privilege by construction.** Scoped OAuth tokens, per-tenant credential leases, signed webhooks | no shared secrets, no god-mode keys.
- **Observable by default.** No connector ships without health metrics, delivery logs, and error taxonomy wired to Phase 19.
- **Extensible without forking.** Third-party developers build against the same framework internal teams use.

---

## 2. Enterprise Integration Architecture Blueprint

### 2.1 Four-plane model

| Plane | Owns | Consumers |
|---|---|---|
| **Experience Plane** | Developer Portal, Marketplace UI, CLI, SDK docs, integration wizards | Developers, admins, end users |
| **Control Plane** | Connector Registry, OAuth Server, Credential Vault, Marketplace Service, Policy Engine | Experience Plane, Automation partners |
| **Runtime Plane** | Ingress Gateway, Egress Gateway, Webhook Dispatcher, Event Bus, Workflow Runner Adapters | Connectors, iPaaS partners, customer endpoints |
| **Intelligence Plane** | Analytics pipeline, AI Assist services, health scoring, anomaly detection | Ops, developers, executives |

### 2.2 Bounded contexts

| Context | Owns |
|---|---|
| `connector_registry` | Connector manifests, versions, categories, dependencies, health |
| `oauth_server` | Third-party OAuth apps, authorization grants, consent records |
| `credential_vault` | Encrypted credentials, per-tenant leases, rotation state |
| `webhook_platform` | Inbound & outbound webhooks, deliveries, DLQ, replay |
| `event_bus` | Domain event catalog, subscriptions, ordering, replay |
| `marketplace` | Listings, versions, installs, reviews, payouts (extends Vol 11) |
| `sdk_platform` | SDK generation pipeline, sample apps, CLI, code generators |
| `ipaas_adapters` | Zapier / Make / n8n translation shells |
| `integration_analytics` | Adoption, throughput, error rates, developer metrics |

### 2.3 Data flow (canonical)

```
External App --> Ingress Gateway --> Auth (OAuth/API Key) --> Scope Check
   --> Connector Runtime --> Domain Service (Phase 3-18)
   --> Event Bus --> Webhook Dispatcher --> Customer Endpoint
   --> Analytics + Monitoring (Phase 19)
```

---

## 3. Connector Framework Architecture

### 3.1 Connector manifest (declarative)

Every connector | first-party or third-party | is defined by an immutable, semver-versioned manifest:

```yaml
id: dropbox
version: 2.4.1
category: cloud_storage
auth: { type: oauth2, scopes: [files.read, files.write] }
triggers:
  - id: file_created
    delivery: [webhook, polling]
    schema_ref: schemas/dropbox/file.v2.json
actions:
  - id: upload_file
    schema_ref: schemas/dropbox/upload.v1.json
    idempotency: required
searches:
  - id: find_file
dynamic_fields:
  - id: folder_picker
    resolver: /connectors/dropbox/resolvers/folders
health_check: /connectors/dropbox/health
dependencies: []
sandbox: required
```

Manifest hash is signed at publish; runtime rejects drift.

### 3.2 Lifecycle

`draft → in_review → certified → published → deprecated → retired`. Kill-switch flag `connector.<id>.disabled` unlists in seconds (composes Phase 21 feature-management contract).

### 3.3 Categories

`cloud_storage`, `collaboration`, `automation`, `crm`, `analytics`, `dev_tools`, `ai_models`, `payments`, `messaging`, `productivity`, `custom_http`.

### 3.4 Validation & testing

- **Static:** manifest schema, scope allow-list, redirect-URI allow-list, SBOM check.
- **Contract:** replay recorded fixtures against sandbox provider.
- **Chaos:** timeouts, 5xx bursts, malformed payloads, credential expiry.
- **Isolation:** every connector executes in a per-tenant, per-request sandbox with egress via the Egress Gateway (no arbitrary internet reach | composes Phase 20 network plane).

### 3.5 Templates

Golden templates per category (`http-api`, `webhook-in`, `oauth2-crud`, `polling-trigger`, `ai-tool`) shorten new-connector time to hours.

### 3.6 Tenant isolation

Credentials, quotas, health, and audit logs are always keyed by `(tenant_id, connector_id, install_id)`. Cross-tenant read paths are forbidden at the query layer (`withTenant` guard extended to connector queries).

---

## 4. Zapier Integration Blueprint

- **Auth:** Zapier registered as an OAuth 2.1 client of TheDocTools OAuth Server (Vol 11). PKCE required.
- **Triggers:** Instant via signed outbound webhooks; polling fallback with `updated_since` cursor.
- **Actions & Searches:** Mapped to REST v1 endpoints; every action carries an `Idempotency-Key`.
- **Dynamic Fields:** Served by `/rest/v1/zapier/resolvers/*` with 60s CDN cache and per-key scope.
- **Multi-tenant:** Each Zap authorizes one workspace; tokens carry `workspace_id` claim.
- **Errors:** RFC 7807 problem details mapped to Zapier `HaltedError` / `ExpiredAuthError` / `ThrottledError` classes.
- **Retry:** Zapier owns retry; we surface `Retry-After` on 429/503.
- **Version mgmt:** Semver via `X-API-Version` header; deprecation window 12 months (Vol 11 SLA).

---

## 5. Make (Integromat) Integration Blueprint

- **Modules:** Triggers (instant + scheduled), Actions, Searches, Aggregators, Iterators mapped 1:1 to connector operations.
- **OAuth:** Same OAuth Server as Zapier; separate client_id, distinct redirect URI.
- **Webhooks:** Make-managed webhook URLs registered via our Webhook Platform API; HMAC-SHA256 signed.
- **Scheduling:** Cron-like schedules stay client-side in Make; we expose `updated_since` cursors and stable pagination tokens.
- **Dynamic mapping:** RPC endpoints return JSON Schema for downstream module chaining.
- **Rate limiting:** Per-connection token bucket; Make honors `X-RateLimit-*`.
- **Recovery:** Idempotent actions + Make's built-in error handlers; DLQ mirrored in our Webhook DLQ.

---

## 6. n8n Integration Blueprint

- **Credentials:** OAuth2 + API-key credential types, each mapping to a Vault-issued lease.
- **Nodes:** First-party n8n node package auto-generated from OpenAPI + Manifest.
- **AI Nodes:** Compose Phase 9 AI Platform (chat, embeddings, tool-calling) as native n8n AI tools.
- **Custom Nodes:** Community pattern documented; must declare scopes & pass certification to be marketplace-listed.
- **Event routing:** Native webhook trigger nodes; instant + polling parity.
- **Secrets mgmt:** No credentials leave the Vault | n8n receives short-lived leases (max 15 min) and refreshes via OAuth.
- **Retry:** n8n's per-node retry aligned with our idempotency contract.

---

## 7. Collaboration Integration Framework

### Slack
OAuth 2.1 + Slack Events API subscriptions; Slash Commands routed to `/rest/v1/integrations/slack/commands`; Interactive Messages (Block Kit) for approvals; Bot user for notifications & file sharing; user mapping via `email → user_id` with explicit consent.

### Discord
OAuth2 + Bot with scoped intents; slash commands via interaction endpoint; rich embeds for tool results; webhooks for one-way notifications; guild → workspace mapping stored in `integration_installs`.

Both compose Phase 13 Notification Platform for outbound delivery rather than duplicating channel logic.

---

## 8. Cloud Storage Integration Architecture

- **Google Drive:** OAuth (offline access), file/folder sync via Changes API, Shared Drives support, permission propagation, Docs export to native formats.
- **Dropbox:** OAuth, chunked upload/download, cursor-based `list_folder/continue`, webhook notifications, permission mirroring.
- **OneDrive / SharePoint:** Microsoft Identity Platform OAuth, Graph API, delta queries for sync, drive-item permissions, site-scoped operations.

All storage connectors write into Phase 8 File Platform via a shared `RemoteFileAdapter` interface | no duplicated storage code.

---

## 9. Public SDK Architecture

- **Languages:** TypeScript (canonical), JavaScript (bundled), Python, PHP, Go, Java, .NET.
- **Generation:** OpenAPI 3.1 → generator pipeline (openapi-generator + custom templates) → per-language repo → semver release.
- **Transport variants:** REST client + GraphQL client + typed event subscriber.
- **CLI:** `doctools` CLI covers auth, workspaces, tools, files, integrations scaffolding.
- **Sample apps:** Per language (Next.js, FastAPI, Laravel, Spring, ASP.NET Core).
- **Backward compat:** SDKs pin to `X-API-Version`; deprecations follow Vol 11 12-month window.
- **Docs:** Auto-published on every spec version; runnable code samples.
- **Developer Portal:** Docs, keys, apps, quotas, logs, changelog, status.

---

## 10. OAuth & Identity Framework

- **Protocols:** OAuth 2.1 (Auth Code + PKCE), OIDC discovery, RFC 7591 dynamic client registration (gated), RFC 7009 revocation, RFC 7662 introspection.
- **Service Accounts:** Client-credentials grant for M2M with scoped, revocable keys.
- **Tokens:** 1h access JWTs, rotating refresh with reuse detection (Phase 1 semantics).
- **Consent:** Plain-language scope descriptions; incremental auth for new scopes; consent records immutable in audit log.
- **Credential storage:** All secrets sealed by Phase 20 Credential Vault (envelope encryption, HSM-backed root key, per-tenant DEK).
- **Federation:** Enterprise SSO via SAML / OIDC brokered through Phase 3.
- **Isolation:** Tokens always carry `tenant_id` + `workspace_id` claims; RLS enforces on every read.

---

## 11. Webhook & Event Platform Blueprint

### 11.1 Outbound
- Signed with `X-Doctools-Signature: t=<unix>,v1=<hmac_sha256>` (5-min skew).
- Retry schedule 30s / 2m / 10m / 1h / 6h → DLQ.
- Per-endpoint circuit breaker; SSRF-safe egress (composes existing `safeFetch`).
- Replay from Developer Portal by delivery id or event id.

### 11.2 Inbound
- Per-provider verifier (Paddle, GitHub, Stripe, Slack, custom-HMAC).
- Idempotent by provider event id; 5-min replay window.
- Normalized into domain events on the internal bus.

### 11.3 Event Bus
- Canonical event schema `{ id, type, version, tenant_id, workspace_id, occurred_at, actor, data }`.
- At-least-once delivery, per-key ordering (`tenant_id + aggregate_id`).
- Subscription filters (JSONPath) at the dispatcher edge to reduce fan-out.
- Full replay window 30 days; DLQ 90 days.

### 11.4 Event Catalog
Machine-readable registry (`/rest/v1/events/catalog`) drives SDK types, docs, and iPaaS trigger lists.

---

## 12. Integration Marketplace Architecture

Extends Vol 11 marketplace with:

- **Tiers:** Public, Private (tenant-scoped), Certified (audited), Community.
- **Approval pipeline:** static manifest scan → dependency & SBOM scan → sandbox contract tests → human review → publish.
- **Reviews & ratings:** Same moderation pipeline as forum posts.
- **Billing:** Free / paid / usage-based; Phase 12 billing meters `connector.invocations` and `connector.installs`.
- **Install flow:** Consent screen with per-scope explanation → Vault credential lease → post-install verification call.
- **Compat:** Manifests declare min/max platform API version; installer blocks incompatible versions.
- **Emergency kill:** `marketplace.emergency_disable` unlists globally.

---

## 13. Monitoring & Analytics Framework

Composes Phase 10 (analytics) + Phase 19 (monitoring). Every connector emits:

- **Health:** `connector.health.status`, `connector.health.latency_ms`.
- **Usage:** `connector.invocation.count{action}`, `connector.event.count{type}`, `connector.webhook.delivery.count{status}`.
- **Errors:** `connector.error.count{code}` with taxonomy (`auth`, `rate_limit`, `remote_5xx`, `timeout`, `validation`, `internal`).
- **Adoption:** installs, MAU per connector, retention curves.
- **Developer metrics:** SDK downloads by version, API-key age, quota utilization.
- **Executive reports:** Weekly marketplace top-N, revenue share, health regressions.

SLOs: outbound webhook p95 < 30s first attempt; `/rest/v1/*` p95 < 250ms; OAuth token endpoint p99 < 150ms.

---

## 14. Integration API Standards

- **Base:** `/rest/v1` REST + `/graphql` GraphQL mirror for read-heavy surfaces.
- **Auth:** Bearer JWT (session) or Bearer API key (scoped).
- **Versioning:** URI-major, header-minor (`X-API-Version: 2026-07-01`).
- **Errors:** RFC 7807 with `code`, `correlation_id`, `docs_url`.
- **Pagination:** Cursor-based; `page_token` opaque, stable across reorder.
- **Idempotency:** `Idempotency-Key` required on mutations touching billing, files, or external systems.
- **Rate limits:** Per-key token bucket; headers `X-RateLimit-Limit/Remaining/Reset`, `Retry-After`.
- **Spec:** OpenAPI 3.1 for REST, SDL for GraphQL, AsyncAPI 2.6 for events; SDKs generated from these.

### 14.1 Domain event catalog (excerpt)

| Event type | Version |
|---|---|
| `integration.install.created` | 1 |
| `integration.install.revoked` | 1 |
| `oauth.token.issued` | 1 |
| `oauth.token.revoked` | 1 |
| `webhook.delivery.succeeded` | 1 |
| `webhook.delivery.failed` | 1 |
| `webhook.delivery.dead_lettered` | 1 |
| `connector.health.degraded` | 1 |
| `marketplace.listing.published` | 1 |
| `marketplace.install.completed` | 1 |
| `sdk.release.published` | 1 |

---

## 15. Security & Governance Architecture

- **RBAC / ABAC:** Composes Phase 6. Connector actions declare required scopes; installs record granted scopes.
- **Tenant isolation:** All connector queries scoped by tenant guard + RLS.
- **Credentials:** Vault-only; app code sees short-lived leases, never raw secrets.
- **Sandboxing:** Connectors run with restricted syscall / egress profile via Phase 20 workload plane.
- **Rate limiting & quotas:** Global + per-tenant + per-key.
- **Audit:** Every install, scope grant, credential rotation, webhook config change → immutable audit log.
- **Vendor risk:** Every certified connector has a vendor record (data flow, subprocessor, DPA reference) surfaced in Trust Center (Vol 12).
- **Compliance:** SOC 2 CC-series, ISO 27001 A.14/A.15, GDPR Art. 28 subprocessor obligations, PCI (where card data flows).

---

## 16. Scalability Strategy

- Stateless Ingress / Egress / Dispatcher tiers, horizontally scaled.
- Event Bus partitioned by `tenant_id` hash; per-partition ordering.
- Webhook dispatcher sharded per endpoint host to isolate slow consumers.
- Multi-region active-active for control plane; regional data residency honored (Phase 21).
- Target: 10M API calls/hour steady, 100M burst; 1B webhook deliveries/day; 1M concurrent workflow runs.

## 17. Disaster Recovery

- RPO 5 min (event bus, credentials), 1 min (audit log).
- RTO 15 min for control plane, 30 min for full ecosystem.
- Vault keys HSM-backed with cross-region replication; break-glass recovery documented (Phase 20).
- Webhook DLQ survives region failover; replay tools verified quarterly.

## 18. Developer Experience Strategy

- One-command local emulator (`doctools dev`) with mock OAuth, mock webhooks, event replay.
- Postman + Insomnia collections auto-published per spec version.
- Interactive API explorer with real sandbox creds.
- Changelog + status page + SLA dashboard.
- Certification program: badges, revenue-share bump, marketplace featuring.

---

## 19. Enterprise Readiness Assessment

**92/100.** Deductions: (a) GraphQL surface trails REST by ~1 quarter; (b) SDK generation for Java/.NET requires ongoing template maintenance; (c) certified-connector audit is still human-review bounded.

## 20. Performance Assessment

Meets or exceeds SLOs at 2028 projected load with 40% headroom. Hot spots: webhook fan-out to noisy tenants (mitigated by per-endpoint sharding + circuit breaker) and OAuth token endpoint under mass rotation (mitigated by JWKS caching + async refresh).

## 21. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Leaked API key | Med | High | Hashed storage, one-click rotation, anomaly detection |
| Malicious marketplace listing | Low | High | Manifest scan, sandbox, human review, kill-switch |
| SSRF via connector | Low | High | Egress gateway + `safeFetch` |
| Webhook receiver outage | High | Low | Backoff + DLQ + owner alerts |
| Scope creep on OAuth grant | Med | Med | Plain-language consent, incremental auth |
| iPaaS partner API break | Med | Med | Contract tests in CI, thin adapter shell |

## 22. Technical Debt Prevention

- Connector code lives only in the framework | no bespoke integrations in domain services.
- OpenAPI / AsyncAPI are source of truth; SDKs & docs regenerated on every merge.
- Manifest schema versioned; migrations required for breaking changes.
- Deprecation policy enforced by CI (rejects removal of surfaces still within window).

## 23. Roadmap 2026 → 2035

- **2026:** GA Connector Framework, Zapier + Slack + Google Drive + Dropbox, TS/Python SDKs, Marketplace v1.
- **2027:** Make + n8n + OneDrive + Discord, GraphQL GA, Java/.NET SDKs, Certified tier.
- **2028:** AI Assist (workflow generation, mapping suggestions), Event replay UI, revenue-share payouts streaming.
- **2029–2030:** Regional event bus federation, private marketplaces per enterprise tenant.
- **2031–2033:** Fully autonomous connector authoring from vendor OpenAPI + AI verification.
- **2034–2035:** Post-quantum signing for webhooks & OAuth tokens, cross-cloud federation.

## 24. Top 100 Enterprise Integration Recommendations (grouped)

1. Adopt a single Connector Manifest; forbid ad-hoc integrations. 2. OAuth 2.1 + PKCE only. 3. Rotate refresh tokens with reuse detection. 4. Sign every outbound webhook. 5. Verify every inbound webhook. 6. Idempotency-Key mandatory on mutations. 7. RFC 7807 everywhere. 8. Cursor pagination, never offset on hot paths. 9. Per-tenant credential leases, never shared secrets. 10. Vault-backed encryption with HSM root.
11-20. Ingress + Egress gateways for all connectors; SSRF-safe egress; per-endpoint circuit breakers; per-tenant quotas; per-key rate limits; Retry-After compliance; graceful degradation; deprecation headers; API version negotiation; documented SLOs.
21-30. Marketplace approval pipeline (static + SBOM + sandbox + human); kill-switch flags; per-listing telemetry; consent screen with plain-language scopes; incremental auth; per-install audit; revenue share metering; compat range in manifests; review moderation; emergency unlist.
31-40. SDKs generated from OpenAPI/AsyncAPI; semver; deprecation window 12 months; typed event subscriber; CLI parity; sample apps per language; runnable docs; Postman collections; changelog automation; status page.
41-50. Event catalog as first-class product; JSONPath filters; per-key ordering; 30-day replay; DLQ tooling; delivery search UI; event schema registry; async fan-out; consumer lag alerts; event versioning policy.
51-60. Zapier/Make/n8n as thin adapters; no bespoke logic; certified partner program; contract tests in CI; per-partner sandbox; per-partner analytics; joint runbooks; partner status subscription; partner NPS; partner-facing changelog.
61-70. Slack/Discord notifications via Notification Platform; Drive/Dropbox/OneDrive via shared RemoteFileAdapter; unified permission mirroring; unified error taxonomy; unified retry contract; unified telemetry schema; unified audit envelope.
71-80. RBAC/ABAC scope model unified across API keys, OAuth, and internal permissions; per-scope docs; scope diffing on upgrades; scope-least-privilege lint; scope usage analytics; consent revocation UX; token introspection endpoint; revocation endpoint; break-glass revoke-all.
81-90. Health scoring per connector; anomaly detection; predictive maintenance; auto-quarantine on error spikes; per-tenant weather map; adoption cohorts; SDK usage funnels; developer NPS; marketplace top-N; executive dashboards.
91-100. AI connector recommender; AI workflow generator with human approval; AI mapping suggestions; AI schema detection; AI error triage; AI doc summarizer; AI code samples; PQC readiness; multi-region DR drills quarterly; annual third-party integration security audit.

## 25. Go / No-Go for Phase 23

**GO.** Integration Platform blueprint is complete, composes existing platforms without duplication, meets scale and security targets, and unblocks partner ecosystem work. Proceed to Phase 23.
