# Integrations Platform Architecture

Owner: Principal Integration Architecture
Audience: Senior engineers, platform, security, SRE
Horizon: 2026 → 2030
Stack of record: React 18 + Vite + TS + Tailwind (frontend) | Lovable Cloud (Supabase Postgres 15, PostgREST, GoTrue, Edge Functions on Deno, Storage) | Redis + Queue Workers + Kafka (future) | Kubernetes (future)

---

## 1. Integrations Platform Overview

### Purpose
Provide a single, provider-agnostic surface for discovering, authenticating, configuring, running, monitoring, and governing every third-party connection the SaaS depends on (AI, payments, CRM, storage, comms, ERP, data warehouses, automation). Third-party surface area must never leak into feature modules.

### Business Goals
- Time-to-integrate a new provider < 1 engineering day (adapter + manifest).
- 99.95% integration availability per tenant.
- Enterprise-ready: SSO-scoped credentials, per-tenant isolation, auditability.
- Enable a future Marketplace where third parties publish connectors.

### Technical Goals
- Provider Abstraction: feature modules call capabilities (`crm.contacts.upsert`), not vendors.
- Event-driven, at-least-once sync with idempotency.
- Zero-Trust credential handling (encrypted at rest, decrypted only in short-lived worker contexts).
- Horizontal scale from 10 to 100k active connections without schema change.

### Responsibilities
Provider registry, connection lifecycle, credential vault, OAuth broker, sync engine, health/rate-limit governance, integration audit + analytics, publish integration events to the internal bus.

### Module Boundaries
| Inside | Outside |
|---|---|
| Providers, connectors, connections, credentials, sync jobs, health, integration events | Feature business logic, webhook signing to customers (module 00ay), API key issuance (00ax), billing metering (00aq) |

### Integration Strategy
Hexagonal core (`integrations` domain) + pluggable Provider Adapters. Feature modules depend on **Capability Interfaces** exposed by the platform, never on adapters directly.

---

## 2. Integration Domain Model

```
Provider 1──N Connector 1──N ConnectionProfile 1──N Instance
Instance 1──1 Credential (encrypted, versioned)
Instance 1──N SyncJob 1──N SyncRun
Instance 1──N WebhookSubscription
Instance 1──N HealthCheck
Instance 1──N AuditRecord
Provider 1──N ProviderVersion
```

| Entity | Responsibility |
|---|---|
| **IntegrationProvider** | Vendor identity (Stripe, HubSpot, OpenAI). Owns manifest, categories, supported auth methods. |
| **IntegrationConnector** | Concrete adapter implementation for a Provider + capability set + version. |
| **IntegrationInstance** | Tenant-scoped installation of a Connector; one row per workspace+connector. |
| **ConnectionProfile** | User-facing configuration bundle (region, scopes, environment, mapping). |
| **AuthenticationMethod** | Declarative: oauth2, oauth2_pkce, oidc, api_key, bearer, basic, jwt, hmac, saml. |
| **CredentialStore** | Encrypted record referencing KMS key id + version; never returned in API responses. |
| **ProviderConfiguration** | Manifest: endpoints, scopes, rate limits, capability map, JSON schema for user config. |
| **IntegrationEvent** | Domain event emitted on lifecycle transitions (installed, sync.completed, etc.). |
| **SyncJob** | Definition (schedule, direction, entity, mapping). |
| **SyncRun** | One execution with cursor, counters, status. |
| **WebhookSubscription** | Inbound webhook registration on the provider side. |
| **ConnectionStatus** | Denormalized health snapshot (`healthy|degraded|failed|expired|revoked`). |
| **HealthCheck** | Scheduled probe result (latency, status, error). |
| **RateLimitPolicy** | Per-provider + per-instance token-bucket state. |
| **AuditRecord** | Immutable log of who did what to which integration. |
| **IntegrationVersion** | Semver of connector; supports safe upgrade/rollback. |

Invariants:
- An Instance without a valid Credential is `disabled`.
- Credentials are always encrypted at rest and only accessible via `credential_service.checkout(instance_id, purpose)`.
- Every Instance belongs to exactly one workspace (tenant).

---

## 3. Supported Integration Types

| Type | Auth pattern | Transport | Notes |
|---|---|---|---|
| REST APIs | oauth2 / api_key / bearer | HTTPS/JSON | Default adapter shape |
| GraphQL APIs | oauth2 / bearer | HTTPS/JSON | Adapter exposes query registry |
| Webhooks (inbound) | HMAC / mTLS (future) | HTTPS | Signed via provider secret |
| OAuth Providers | oauth2.1 + PKCE | Browser redirect | Handled by OAuth Broker |
| API Key Providers | api_key | HTTPS | Stored encrypted; never in client |
| OIDC | oidc | Browser | Reused for SSO providers |
| SAML (future) | SAML 2.0 | Browser | Delegated to auth module |
| DB Connectors | user/pass + TLS | Postgres/MySQL wire | Runs in isolated worker VPC |
| Cloud Storage | oauth2 / signed keys | HTTPS | S3, GCS, Azure Blob, Drive |
| AI Providers | api_key / oauth | HTTPS | Routes via AI Gateway (module 00v) |
| Communication | oauth2 | HTTPS/WebSocket | Slack, Teams, Email |
| Payments | api_key + webhook | HTTPS | Stripe/Paddle share adapter pattern |
| CRM / ERP | oauth2 | HTTPS | HubSpot, Salesforce, NetSuite |
| Automation | oauth2 / api_key | HTTPS | Zapier, Make, n8n |
| Enterprise Systems | SAML / mTLS | VPN/PrivateLink | SAP, Workday, Oracle |

---

## 4. Provider Architecture

### Provider Registry
Postgres-backed catalog + in-memory cache (Redis). Registry is the only source of truth for available providers. Feature modules query capabilities, not providers.

### Provider SDK
Internal TypeScript SDK exposing: `defineProvider`, `defineConnector`, `defineCapability`, `defineAuth`, `defineWebhook`. Adapters are pure functions on a `ProviderContext` (fetch, credentials, logger, ratelimit, cursor store).

### Provider Adapters
Isolated modules under `modules/integrations/providers/<slug>/`. Adapters implement Capability Interfaces. Cannot access the DB directly — only via the injected context. This enforces provider substitution.

### Capability Discovery
Each adapter declares capabilities in a manifest: `crm.contacts.upsert`, `storage.file.put`, `payments.customer.get`. Feature modules resolve capabilities via `capabilityRouter.route('crm.contacts.upsert', workspace)`.

### Provider Metadata & Versioning
Manifest is versioned (`v1`, `v2-beta`). New versions live side-by-side; instances are pinned to a version. Upgrades are explicit + reversible.

### Configuration Templates
JSON Schema per connector; drives dynamic form rendering in the UI, server-side validation, and typed adapter input.

### Dynamic Loading & Plugin Architecture
Registry supports adapters delivered as verified plugins (Marketplace). Plugin runtime uses signed manifests, capability sandbox, and per-adapter resource quotas.

---

## 5. Authentication & Credential Management

### Supported Methods
OAuth 2.1 (with PKCE mandatory for public clients), OIDC, API Key, Bearer, JWT (RS256/ES256), Basic (only for legacy), HMAC (signed requests), SAML (future for enterprise SSO-bound integrations).

### OAuth Broker
A single edge function handles: authorization URL construction, state signing (JWT with 5-min TTL), callback exchange, refresh token rotation, revocation on uninstall. Uses PKCE always; stores `code_verifier` in short-lived Redis key.

### Credential Storage
- Symmetric envelope encryption: DEK per record encrypted with tenant KEK; tenant KEK wrapped by platform master key (future: HSM / KMS).
- Row shape: `ciphertext`, `iv`, `auth_tag`, `key_version`, `algo`, `wrapped_dek`, `created_at`, `rotated_at`.
- Access via `credential_service.checkout(instance_id, purpose)` returning a redacted handle usable only within request context. Never serialized to client.

### Rotation
Automatic OAuth refresh at 75% of TTL, jitter to avoid stampede. API key rotation supports "dual-active" grace window (old + new both valid) to prevent downtime. All rotations audit-logged.

### Future Vault Integration
Abstraction (`SecretsBackend`) allows swapping Supabase Vault → HashiCorp Vault / AWS KMS / GCP KMS without adapter changes.

---

## 6. Integration Lifecycle

```
registered → configured → authenticated → validated → active
                                    ↘ failed → reconnect
active → paused → active
active → upgrading → active | rolled_back
active → disabled → archived → deleted (soft, 30d retention)
```

| Stage | Description |
|---|---|
| Provider Registration | Admin publishes/updates a connector manifest via `POST /providers`. |
| Configuration | User fills JSON-Schema-validated config form. |
| Authentication | OAuth flow or API key submission via encrypted channel. |
| Connection Validation | Adapter runs `validateConnection()` probe (identity + minimal permission check). |
| Health Check | Periodic (interval per manifest) probe; updates ConnectionStatus. |
| Synchronization | Scheduled or on-demand SyncJobs execute. |
| Monitoring | Metrics + logs + audit stream continuously. |
| Version Upgrade | Explicit action; adapter runs migration; rollback on failure. |
| Disable | Stops sync, keeps credentials (short TTL). |
| Reconnect | Re-runs OAuth / re-submits key; preserves mappings. |
| Archive | Credentials revoked at provider + wiped locally; config kept for audit. |
| Deletion | Hard-delete after 30-day retention window unless legal hold. |

---

## 7. Synchronization Engine

- **Directions**: one-way (push or pull), two-way (bidirectional with source-of-truth per field).
- **Modes**: incremental (cursor / updated_at watermark), full, batch (chunked), real-time (webhook or streaming).
- **Conflict Resolution**: strategies per field — last-write-wins, source-priority, manual queue.
- **Retry Logic**: exponential backoff with jitter (base 2s, max 6h, max 8 attempts); poison messages → DLQ.
- **Idempotency**: Every outbound mutation carries `Idempotency-Key = hash(instance_id, entity, external_id, run_id)`.
- **Backpressure**: per-connection concurrency cap; global provider quota respected via distributed token bucket (Redis).
- **Watermarks**: `sync_cursors(instance_id, entity, cursor jsonb, updated_at)` — single source for resume.

---

## 8. Integration Monitoring

Signals per instance: connection health, last successful sync, sync duration p50/p95/p99, rows in/out, failure rate, retry count, rate-limit remaining, quota consumption, auth failure count, uptime %.

Aggregations rolled into `integration_stats_hourly` + `integration_stats_daily` (partitioned monthly). Surfaces in dashboard as SLO + drill-down.

---

## 9. Relationships

| Module | Relationship |
|---|---|
| Users | Actor performing install/config; audit subject. |
| Organizations / Workspaces | Tenant boundary; all instances scoped. |
| Teams | RBAC scoping for who can install/manage integrations. |
| API Keys (00ax) | Outbound API keys represent workspace to third parties; issued from same vault. |
| Webhooks (00ay) | Outbound events consumed by customers; distinct from inbound provider webhooks. |
| Notifications (08) | Failure alerts, expiring credentials, reconnect nudges. |
| Billing (07) | Usage-based metering (per sync run, per row synced). |
| Analytics (06) | Usage + adoption dashboards. |
| Dashboard | Integrations Hub UI. |
| Administration | Manifest publishing, tenant overrides, quota management. |
| AI Platform (future) | AI providers are Connectors; capability `ai.chat.completion`. |
| Marketplace (future) | Third-party publishers submit signed connector plugins. |

---

## 10. REST API Architecture

Base: `/api/v1/integrations`. All endpoints require workspace scope + RBAC permission `integrations.<action>`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/providers` | List available providers (filter by category/capability). |
| GET | `/providers/:slug` | Provider detail + manifest + config schema. |
| POST | `/instances` | Install (create instance from provider). |
| GET | `/instances` | List workspace instances. |
| GET | `/instances/:id` | Detail + status. |
| PATCH | `/instances/:id/config` | Update user-facing config. |
| POST | `/instances/:id/auth/start` | Begin OAuth (returns authorization URL). |
| POST | `/instances/:id/auth/callback` | Complete OAuth. |
| POST | `/instances/:id/auth/api-key` | Submit API key (encrypted transit). |
| POST | `/instances/:id/validate` | Run connection probe. |
| POST | `/instances/:id/sync` | Trigger sync (returns run id). |
| GET | `/instances/:id/runs` | Paginated sync runs. |
| GET | `/instances/:id/logs` | Paginated logs (redacted). |
| GET | `/instances/:id/health` | Latest health snapshot. |
| POST | `/instances/:id/credentials/rotate` | Rotate credentials. |
| GET | `/instances/:id/analytics` | Metrics rollup. |
| POST | `/instances/:id/disable` / `/enable` / `/archive` | Lifecycle transitions. |

All list endpoints cursor-paginated. All mutations accept `Idempotency-Key`.

---

## 11. Database Design

All tables `public.integration_*`, tenant-scoped, RLS enforced, `GRANT`s emitted with `CREATE TABLE`.

- `integration_providers(id, slug UNIQUE, name, category, description, logo_url, status, latest_version, capabilities text[], created_at)`
- `integration_provider_versions(id, provider_id, version, manifest jsonb, config_schema jsonb, auth_methods text[], published_at, deprecated_at)`
- `integration_connectors(id, provider_id, version, capability_slug, is_default, created_at)`
- `integration_instances(id, workspace_id, provider_id, version, name, status, config jsonb, connection_status text, last_health_at, installed_by, created_at, updated_at, archived_at)`
- `integration_credentials(id, instance_id, method text, ciphertext bytea, iv bytea, auth_tag bytea, key_version int, wrapped_dek bytea, expires_at, rotated_at, created_at)` — no SELECT on any client role.
- `integration_sync_jobs(id, instance_id, entity, direction, mode, schedule_cron, mapping jsonb, is_active, created_at)`
- `integration_sync_runs(id, job_id, instance_id, status, started_at, finished_at, rows_in int, rows_out int, error jsonb, cursor jsonb)` — partitioned monthly by `started_at`.
- `integration_health_checks(id, instance_id, status, latency_ms int, error text, checked_at)` — partitioned monthly.
- `integration_webhook_subscriptions(id, instance_id, provider_event text, external_id text, secret_hash text, created_at)`
- `integration_rate_limits(instance_id, bucket, tokens numeric, refilled_at)` — hot table, unlogged fallback acceptable.
- `integration_audit(id, workspace_id, instance_id, actor_id, action, before jsonb, after jsonb, ip inet, created_at, prev_hash bytea, hash bytea)` — hash-chained.
- `integration_stats_daily(instance_id, day, syncs int, rows int, errors int, avg_latency_ms int)`.

Indexes: `instances(workspace_id, status)`, `sync_runs(instance_id, started_at desc)`, `health_checks(instance_id, checked_at desc)`, `credentials(instance_id)`, `audit(workspace_id, created_at desc)`.

---

## 12. Folder Structure

```
modules/
  integrations/
    controllers/          # HTTP handlers (edge functions)
    services/             # Application services (use cases)
    repositories/         # DB access, encapsulates SQL
    entities/             # Domain entities + value objects
    dto/                  # Request/response contracts
    validators/           # zod schemas per endpoint
    middleware/           # RBAC, rate limit, idempotency
    providers/            # One folder per provider adapter
      stripe/
      hubspot/
      openai/
    connectors/           # Capability implementations shared across providers
    authentication/       # OAuth broker, PKCE, token refresh
    synchronization/      # Sync engine, cursors, conflict resolver
    monitoring/           # Health probes, metric emitters
    events/               # Domain event definitions + publishers
    routes/               # Route registration
    config/               # Static config + manifest loader
    tests/                # Unit + integration
shared/
  crypto/                 # Envelope encryption
  ratelimit/              # Redis token bucket
  queue/                  # Job producer/consumer
  observability/          # Logger, metrics, tracing
  errors/                 # Typed error hierarchy
```

Each folder has a single reason to change (SRP). Providers cannot import from other providers.

---

## 13. Validation Rules

- **Provider Config**: JSON Schema Draft 2020-12; runtime validator (zod compiled from schema).
- **Credentials**: enforce format per method (API key regex, JWT structure, OAuth token TTL sanity check).
- **OAuth Responses**: verify `state` signature + nonce + issuer; reject if scope subset differs from requested.
- **API Keys**: min entropy, format per provider, checksum where applicable.
- **Connection Profiles**: region allow-list per plan, environment (`sandbox|production`), scope subset check.
- **Sync Settings**: schedule cron parse + min interval (per plan tier), mapping references known fields.
- **Rate Limits**: numeric bounds + must not exceed provider-declared limits.
- **Metadata**: size caps (config < 32KB, mapping < 128KB).

All validation happens server-side; client validation is UX only.

---

## 14. Security

- **Credential Encryption**: envelope with per-tenant KEK; rotation without downtime via `key_version`.
- **Secrets in Transit**: TLS 1.3 only; HSTS; no credential in query strings or logs.
- **RBAC**: permissions `integrations.read`, `integrations.install`, `integrations.configure`, `integrations.rotate`, `integrations.delete`, `integrations.admin`.
- **Tenant Isolation**: RLS on every table `USING (workspace_id = current_setting('app.workspace_id')::uuid)`.
- **OAuth Security**: PKCE mandatory, `state` HMAC-signed, exact redirect URI match, refresh tokens rotated, revocation on uninstall.
- **SSRF Protection**: outbound HTTP client blocks private IP ranges + metadata endpoints; DNS re-check post-resolve.
- **Audit Logging**: hash-chained (`prev_hash` + row hash) for tamper evidence.
- **Rate Limiting**: per-instance + per-workspace + per-IP.
- **OWASP API Security Top 10**: BOLA (RLS), broken auth (signed state + PKCE), excessive data exposure (DTO whitelisting), lack of resources (quota), injection (parameterized SQL + JSON Schema), improper assets (versioned manifests).

---

## 15. Performance

- **Connection Pooling**: PgBouncer transaction mode; outbound HTTP via keep-alive agents per provider host.
- **Caching**: Provider registry in Redis (TTL 5m + pub/sub invalidation); OAuth discovery documents cached 24h.
- **Batch Processing**: sync engine chunks in configurable batch sizes; bulk endpoints preferred.
- **Queue Processing**: BullMQ / pg-boss initially; Kafka when > 5k msg/s sustained.
- **Parallel Sync**: per-instance concurrency = min(provider_limit, plan_limit).
- **DB Indexing**: covering indexes on hot filters (`workspace_id, status`), BRIN on `sync_runs(started_at)` post-partition.
- **Compression**: gzip on payload > 1KB; column compression (TOAST) leveraged for `manifest jsonb`.
- **Horizontal Scaling**: workers stateless; sharded by `hash(instance_id)`.

Targets: p95 API < 150ms, p95 sync overhead (framework) < 50ms, health probe < 500ms.

---

## 16. Monitoring

Metrics (Prometheus / OTel):
- `integration_health{provider,workspace,status}`
- `integration_sync_duration_ms_bucket{provider,entity}`
- `integration_sync_rows_total{direction}`
- `integration_auth_failures_total{provider,reason}`
- `integration_retry_queue_depth{provider}`
- `integration_api_calls_total{provider,method,status}`
- `integration_rate_limit_remaining{provider}`

Alerts: sync failure rate > 5% for 15 min, health failing 3 consecutive probes, credential expiring < 72h, retry queue depth > 10k, provider p95 latency > 5s.

---

## 17. Logging & Auditing

- **Connection Logs**: install, config change, disable — structured JSON, redacted.
- **Sync Logs**: per run summary + per batch debug (retained 30d).
- **Auth Logs**: OAuth start/callback/refresh/failure with reason codes.
- **Security Logs**: forbidden action, RLS denial, rate-limit trip.
- **Webhook Logs**: inbound provider webhook receipt + verification result.
- **Audit Logs**: `integration_audit` table, hash-chained, exportable for SOC 2 / ISO 27001.
- **Compliance Logs**: retention 7 years for financial/healthcare tenants; configurable per workspace.

Every log record includes `trace_id`, `workspace_id`, `instance_id`, `actor_id`. Credential material scrubbed at log producer.

---

## 18. Event-Driven Architecture

Domain events (CloudEvents 1.0 compliant, `type: com.doctools.integrations.*`):

| Event | Consumers |
|---|---|
| `integration.installed` | Analytics, Notifications, Billing |
| `integration.updated` | Audit, Cache invalidation |
| `integration.removed` | Billing (cancel meter), Audit |
| `connection.established` | Notifications, Dashboard |
| `authentication.failed` | Notifications, Security monitoring |
| `sync.started` | Analytics |
| `sync.completed` | Analytics, Billing (usage), Feature modules waiting on data |
| `sync.failed` | Notifications, Incident engine (00aw) |
| `credential.rotated` | Audit, Security |
| `health.check.failed` | Notifications, SRE alerting |

Transport: transactional outbox (`integration_outbox`) → dispatcher → in-process bus (v1), Kafka topic `integrations.events` (v2). All events keyed by `instance_id` for ordered per-instance consumption.

---

## 19. Integration Strategy (module composition)

- **Users / Orgs / Teams**: authorization + audit subject.
- **API Keys (00ax)**: reuse credential vault; API key issuance flows through same encryption primitives.
- **Webhooks (00ay)**: outbound customer webhooks consume integration events; inbound provider webhooks handled here.
- **Billing (07)**: consumes `sync.completed` for usage meters; enforces plan quotas via feature flags.
- **Notifications (08)**: subscribes to failure/expiry events, renders per-user preferences.
- **Analytics (06)**: consumes all lifecycle events into rollups.
- **Dashboard**: Integrations Hub (browse, install, monitor).
- **Administration (10)**: manifest publishing, tenant overrides, feature flag toggles.
- **AI Platform (future)**: AI providers register as connectors exposing `ai.*` capabilities routed through AI Gateway.
- **Marketplace (future)**: third parties publish signed connectors; platform validates + sandboxes.

---

## 20. Testing Strategy

- **Unit**: adapters mocked against contract tests (capability interface conformance).
- **Integration**: real DB (Supabase local), fake provider HTTP server; validates full lifecycle.
- **OAuth**: dedicated harness with mock authorization server (PKCE + refresh scenarios).
- **Sync**: golden-file tests for mapping + conflict resolver; chaos tests for partial failure.
- **Performance**: k6 scripts hitting representative provider mixes; asserts p95 SLOs.
- **Security**: OWASP ZAP scans, credential exfiltration tests (grep logs for token patterns), SSRF matrix.
- **Failure Recovery**: kill worker mid-run → resume from cursor without duplicates.
- **Regression**: pinned manifest versions; snapshot tests for public API contracts.

CI gate: adapter must pass capability contract suite before publish.

---

## 21. Scalability

- **Providers**: registry supports 10k+ providers; DB indexed by category + capability.
- **Connections**: horizontal worker pool sharded by `hash(instance_id)`; each shard independent.
- **Enterprise**: dedicated worker pools per top-tier tenant (via labels), private egress via customer VPC peering (future).
- **Multi-tenant**: RLS + `app.workspace_id` GUC; per-tenant quotas.
- **Global regions**: instance metadata carries `region`; workers pinned per region; cross-region replication via Kafka MirrorMaker (future).
- **Microservices migration**: platform is a modular monolith today; boundaries chosen so `providers/`, `sync engine`, `oauth broker` can extract cleanly.

---

## 22. Common Anti-Patterns

| Anti-pattern | Avoidance |
|---|---|
| Hardcoded providers in feature code | Route via capability interface |
| Credentials in env vars / logs | Vault + `checkout()` API + log scrubbers |
| No retry / infinite retry | Bounded exponential backoff + DLQ |
| Poor versioning | Semver manifests + pinned instances + migration hooks |
| No health monitoring | Mandatory probe per manifest |
| Swallowed errors | Typed error hierarchy + mandatory audit |
| Direct provider SDK use | Provider Adapter pattern is the only allowed path |
| Ignoring rate limits | Distributed token bucket + provider-declared limits |
| Sync without idempotency | `Idempotency-Key` required; enforced by base adapter |
| Coupled sync + business logic | Sync writes to canonical models; business logic reads them |

---

## 23. Enterprise Best Practices

- **Architecture**: Hexagonal + DDD; capability interfaces are the contract.
- **API Design**: REST with cursor pagination + Idempotency-Key + Problem+JSON errors.
- **Security**: Zero-Trust; least-privilege scopes; per-tenant KEK.
- **Performance**: measure before optimize; SLOs codified; k6 in CI.
- **Scalability**: stateless workers; queue-first mutations.
- **Maintainability**: adapter isolation; contract tests; deprecation calendar.
- **Developer Experience**: Provider SDK with typed manifest + generator (`pnpm gen:provider stripe`).
- **Operational Excellence**: runbooks per provider, on-call rotation, chaos GameDays.
- **EIP alignment**: Message Channel, Message Router, Content Enricher, Aggregator, Dead Letter Channel, Idempotent Receiver, Claim Check (for large payloads), Canonical Data Model.

---

## 24. Implementation Roadmap

### Phase 1 — Foundation (Weeks 1-3)
Objectives: registry, instances, RLS, RBAC, audit skeleton.
Deliverables: `integration_providers`, `integration_instances`, `integration_audit` tables; base CRUD APIs; manifest loader.
Dependencies: Auth (01), RBAC (02).
Priority: P0. Complexity: M.
Validation: install/uninstall e2e; RLS matrix passes.

### Phase 2 — Credential Vault + OAuth Broker (Weeks 4-6)
Objectives: envelope encryption, OAuth 2.1 + PKCE, API key flow.
Deliverables: `credential_service`, OAuth edge function, refresh worker.
Priority: P0. Complexity: L.
Validation: token never in logs; refresh survives worker restart.

### Phase 3 — Sync Engine (Weeks 7-10)
Objectives: sync jobs/runs, cursors, retries, idempotency, DLQ.
Deliverables: queue infra, base adapter, mapping DSL.
Priority: P0. Complexity: L.
Validation: 1M row sync completes < 10 min; kill-9 resume works.

### Phase 4 — Health, Monitoring, Notifications (Weeks 11-12)
Objectives: probes, metrics, alerts, integration events.
Deliverables: health worker, OTel wiring, event outbox, notifications hook.
Priority: P1. Complexity: M.
Validation: SLO dashboards live; alert fires on induced failure.

### Phase 5 — First 10 Providers (Weeks 13-16)
Stripe, Paddle, HubSpot, Salesforce, Slack, Gmail, Google Drive, S3, OpenAI, Zapier.
Priority: P1. Complexity: L.
Validation: contract suite green per provider.

### Phase 6 — Analytics + Billing Integration (Weeks 17-18)
Objectives: stats rollups, meter emission.
Validation: usage matches invoice within 0.1%.

### Phase 7 — Admin UI + Manifest Publishing (Weeks 19-20)
Priority: P1. Complexity: M.

### Phase 8 — Enterprise (Weeks 21-24)
SAML-bound integrations, per-tenant KEK rotation UI, private egress prototypes, SOC 2 evidence exports.

### Phase 9 — Marketplace Foundations (Weeks 25-28)
Signed plugin manifests, sandboxed adapter runtime, publisher portal, revenue share hooks.

### Phase 10 — Global Scale-Out (Weeks 29-32)
Kafka event bus, MirrorMaker cross-region, worker sharding, low-code integration builder alpha.

---

## 25. Future Readiness

- **Marketplace Connectors**: signed plugin manifests, sandbox runtime, publisher revenue share (00an integration).
- **Enterprise Connectors**: SAP, Workday, Oracle via mTLS + PrivateLink adapters.
- **AI Provider Integrations**: unified capability `ai.chat`, `ai.embed`, `ai.image`, routed through AI Gateway with cost tracking (00ad).
- **Event Mesh Integration**: Kafka + Schema Registry; CloudEvents envelope everywhere.
- **Hybrid Cloud Connectivity**: customer-managed VPC egress, PrivateLink endpoints per region.
- **Cross-Region Sync**: active-active workers with per-instance region pinning + failover.
- **Low-Code Integration Builder**: visual mapping + trigger/action composition on top of capability catalog.
- **Integration Templates**: preconfigured recipes (e.g., "Stripe → HubSpot customer sync") one-click installable.
- **Intelligent Mapping**: AI-suggested field mappings from schema samples.
- **ESB Compatibility**: expose AMQP / gRPC bridges for legacy enterprise buses.

All future capabilities land without schema break: manifests are versioned, credentials are backend-agnostic, sync engine is capability-driven, events use CloudEvents. The platform is designed to remain relevant through 2030 and beyond.
