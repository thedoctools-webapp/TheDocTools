# API Key Management Architecture

Enterprise-grade specification for the API Key Management module of the DocTools SaaS platform. Designed for millions of developers, billions of requests, multi-tenant isolation, and future-proof through 2030.

---

## 1. API Key Management Overview

### Purpose
Provide a secure, auditable, developer-friendly credential system that authenticates programmatic access to platform services (Public API, AI Platform, Webhooks, Marketplace, Automation) without exposing user passwords or session cookies.

### Business Goals
- Enable a public API economy (developers, partners, integrations).
- Support enterprise buyers who require scoped, rotatable, revocable credentials.
- Monetize API usage through metering + billing integration.
- Reduce security incidents from leaked, over-privileged, or long-lived credentials.
- Deliver a Stripe-grade developer experience (prefix visibility, one-time reveal, clear rotation UX).

### Technical Goals
- Zero plaintext secrets at rest (Argon2id hashing; KMS-wrapped where applicable).
- Constant-time lookup by prefix; O(1) authentication path.
- p95 gateway auth overhead < 40 ms globally.
- Horizontal scale via stateless validators + Redis cache.
- Full audit trail (SOC 2, ISO 27001, GDPR ready).
- Multi-tenant isolation enforced at DB (RLS) and application layer.

### Responsibilities
- Key issuance, rotation, revocation, expiration, archival.
- Authentication and authorization of API requests.
- Scope, RBAC, ABAC, and IP restriction enforcement.
- Usage metering and rate limiting.
- Audit logging and security event emission.
- Developer-facing management surfaces (dashboard, CLI, API).

### Module Boundaries
- **Owns**: `api_keys`, `api_scopes`, `api_service_accounts`, `api_key_rotations`, `api_key_ip_rules`, `api_request_logs`, `api_key_audit`, `api_rate_limits`.
- **Consumes**: `users`, `workspaces` (organizations), `roles`, `permissions`, `plans`, `usage_records`, `notifications`.
- **Produces**: Domain events consumed by Billing, Analytics, Notifications, Audit, Security.
- **Does NOT own**: End-user session auth (Supabase Auth), OAuth authorization server (future module 25), webhook signing keys (module 13).

### Integration Strategy
The module exposes:
1. A **management plane** (REST endpoints under `/api/keys/*`, dashboard UI, CLI) callable only by authenticated users/admins.
2. A **data plane** — the `api-gateway` edge function which validates keys on every inbound API request.
3. An **event bus** publishing `apikey.*` domain events consumed by other modules.

---

## 2. API Key Domain Model

| Entity | Responsibility |
|---|---|
| **ApiKey** | Root aggregate. Owns identity, prefix, hashed secret, owner, scopes, status, lifecycle timestamps. |
| **KeySecret** | Transient value returned once at creation. Never persisted in plaintext; stored as Argon2id hash + prefix. |
| **KeyScope** | Named permission tag (e.g., `tools.read`, `tools.run`, `billing.read`) validated per endpoint. |
| **PermissionScope** | Join of `KeyScope` to RBAC `Permission`, allowing dynamic scope-to-permission mapping. |
| **OrganizationKey** | ApiKey with `workspace_id NOT NULL`; managed by workspace admins; billable to workspace. |
| **PersonalKey** | ApiKey scoped to a single user; billable to user's personal plan. |
| **ServiceAccount** | Non-human identity (machine-to-machine); parent of long-lived or rotating keys; independent of user session lifecycle. |
| **Environment** | Logical partition (`live`, `test`, `staging`, `sandbox`) encoded in key prefix and enforced at auth. |
| **ApiClient** | Optional metadata: name, homepage, contact email, allowed origins, allowed IPs. |
| **KeyRotationPolicy** | Rules: max age, grace period for old key, mandatory rotation cadence. |
| **UsageRecord** | Aggregated per-key metering (requests, bytes, credits). Feeds billing. |
| **RateLimitProfile** | Named tier (`free`, `pro`, `enterprise`) mapping to per-minute, per-hour, burst, and concurrent limits. |
| **IpRestriction** | CIDR allow-list or deny-list attached to a key. |
| **AuditRecord** | Immutable event: created, rotated, revoked, scope-changed, ip-changed, used-after-expiry. |
| **KeyStatus** | Enum: `pending`, `active`, `rotating`, `suspended`, `revoked`, `expired`, `archived`. |

### Invariants
- A key's plaintext secret exists only in the response of `POST /api/keys`. It is never logged, cached, or retrievable.
- `prefix` is globally unique and indexable; the hash lookup uses prefix + Argon2id verify (constant-time).
- Every state transition writes an `AuditRecord` in the same transaction.
- A revoked key can never re-activate; rotation issues a new `ApiKey` and links via `rotated_from_id`.

---

## 3. API Key Lifecycle

State machine:

```
                +----------+
                | Generate |
                +----+-----+
                     |
                     v
                +----------+
                | Activate |
                +----+-----+
                     |
   +-----------+     v      +-----------+
   |  Rotate   |<--Active-->|  Suspend  |
   +-----+-----+     |      +-----+-----+
         |           |            |
         v           v            v
    (new key)    +-------+    +---------+
                 | Expire|--->| Revoke  |
                 +-------+    +----+----+
                                   |
                                   v
                               +---------+
                               | Archive |
                               +----+----+
                                    |
                                    v
                                +-------+
                                | Delete|
                                +-------+
```

- **Generate**: 256-bit CSPRNG entropy → base62 encoded → prefixed (e.g., `dtk_live_ABCDEFGH_<32 chars>`). Hashed with Argon2id (m=64MB, t=3, p=1). Only hash + prefix stored.
- **Activate**: Row inserted with `status='active'`, `created_at=now()`. Emits `apikey.created`.
- **Validate**: On every request, gateway parses prefix, loads key row by prefix index, Argon2id-verifies suffix, checks status, expiry, IP, scope.
- **Authenticate**: Successful validation binds request to `user_id`, `workspace_id`, `scopes[]`. Sets Postgres GUC `app.actor_id` and `app.workspace_id` for RLS.
- **Authorize**: Route-level scope check + RBAC permission check via `has_permission(user_id, slug)` DB function.
- **Rotate**: New key issued with same scopes; old key enters `rotating` state with configurable grace period (default 24h) before auto-revoke. Emits `apikey.rotated`.
- **Expire**: Background job flips `status='expired'` when `expires_at < now()`. Notifies owner 7/1 days prior.
- **Suspend**: Manual admin action or automated (e.g., abuse detection). Reversible. Blocks auth but preserves history.
- **Revoke**: Terminal state. Auth immediately fails 401. Emits `apikey.revoked`.
- **Archive**: After 90 days revoked, moved to `api_keys_archive` table (cold storage), row removed from hot table; audit retained.
- **Delete**: Hard-delete only for GDPR erasure requests, and only after billing/audit retention windows expire. Audit hash-chain preserves tamper evidence.

---

## 4. Key Types

| Type | Prefix example | Owner | Notes |
|---|---|---|---|
| Personal API Key | `dtk_live_...` | `user_id` | Billed to user; scope ≤ user's own permissions. |
| Organization API Key | `dtk_live_...` + `workspace_id` | workspace | Managed by workspace admins; RLS scopes to `workspace_id`. |
| Team API Key | subset of org | workspace + `team_id` | Scoped to a team's resources within a workspace. |
| Service Account Key | `dtk_svc_live_...` | service_account | No human owner; rotation mandatory; supports mTLS in future. |
| Temporary Key | `dtk_tmp_...` | user/service | `expires_at ≤ now() + 24h`; cannot be renewed, only re-issued. |
| Read-Only Key | any | any | `scopes` contains only `*.read` entries; enforced at authorization. |
| Full Access Key | any | any | `scopes = ['*']`; requires MFA to create; flagged in UI. |
| Environment-Specific Key | `dtk_live_...` / `dtk_test_...` | any | Environment encoded in prefix and validated at auth. |
| OAuth Client Credentials (future) | `client_id` + `client_secret` | app | RFC 6749 §4.4 flow for M2M; issues short-lived JWT access tokens. |

---

## 5. Authentication & Authorization

- **Authentication**: `Authorization: Bearer <api key>` header. Gateway extracts prefix, looks up row, Argon2id-verifies suffix constant-time. On success, sets request identity.
- **Scoped Permissions**: Each endpoint declares a required scope (e.g., `tools.run`). Gateway rejects with `403 insufficient_scope` if not present.
- **RBAC Integration**: Scopes map to the platform's `permissions` table via `api_scope_permissions`. `has_permission(user_id, slug)` enforces the same policy as UI actions — no bypass.
- **ABAC Support**: Additional attribute checks (environment, IP, time-of-day, resource ownership) evaluated in a policy layer after scope + RBAC pass. Uses declarative rules stored in `api_key_policies`.
- **Least Privilege**: UI defaults to smallest matching scope set. Full-access requires MFA re-auth and produces a P2 security event.
- **Permission Validation**: Two layers: (a) scope allow-list on the key; (b) row-level RLS on the underlying data via `app.actor_id`/`app.workspace_id` GUCs.
- **Environment Isolation**: `test` keys cannot access `live` data; enforced by prefix parsing + `environment` column + row filter.
- **Organization Isolation**: RLS clause `workspace_id = current_setting('app.workspace_id')::uuid` on all workspace-scoped tables prevents cross-tenant access even if a key were forged.

---

## 6. API Key Security

- **Hashed Key Storage**: Argon2id (m=64MB, t=3, p=1). Never SHA-only, never bcrypt (bcrypt truncates at 72 bytes).
- **Secret Protection**: Plaintext exists only in the HTTP response body of the `create` call. Not logged, not in error traces, not in analytics.
- **Encryption at Rest**: PostgreSQL disk encryption (Supabase-managed). Sensitive metadata columns (IP rules, allowed origins) encrypted with `pgsodium` when available.
- **Encryption in Transit**: TLS 1.3 mandatory; HSTS with 2-year max-age on gateway domain.
- **Key Prefixes**: `dtk_{env}_{8-char-id}` — identifies environment, aids leak detection (GitHub secret scanning partner program), enables O(1) DB lookup without decrypting.
- **Key Fingerprints**: SHA-256 of the full key stored as `fingerprint` for leak-alert cross-reference without revealing the secret.
- **Secure Key Display**: UI shows only prefix + last 4 chars after creation (`dtk_live_ABCD1234...wxyz`).
- **One-Time Secret Visibility**: Full secret shown once at creation with explicit "copy now, cannot be shown again" warning and copy-to-clipboard action.
- **Key Rotation Policies**: Per-workspace policy: max age (default 365d for personal, 90d for service accounts), forced rotation cadence, grace period during rotation.
- **Secret Scanning**: Public prefix registered with GitHub, GitLab, npm secret scanning partners; leaked keys auto-revoked with owner notification.
- **HSM/KMS Future**: Argon2id salts can be wrapped by AWS KMS / HashiCorp Vault / Azure Key Vault for defense-in-depth (module 25).

---

## 7. Usage Tracking

Every authenticated request writes one row to `api_request_logs` (async, best-effort) and increments an in-memory counter aggregated hourly into `api_usage_hourly` and daily into `api_usage_daily`.

Tracked dimensions:
- Request count (total, 2xx, 4xx, 5xx).
- Rate-limited count.
- Bandwidth (bytes_in, bytes_out).
- Endpoint (`method + path_template`).
- Latency (p50, p95, p99).
- Credit consumption (for metered/AI endpoints).
- Daily and monthly rollups fed to Billing.
- Historical retention: raw 30 days, hourly 90 days, daily 24 months.

---

## 8. Rate Limiting

- **Per-Key Limits**: Token-bucket via `check_rate_limit('apikey:'||key_id, limit, 60)`; default 60 req/min for free, higher for paid.
- **Per-User Limits**: Aggregate cap across all keys owned by a user.
- **Per-Organization Limits**: Workspace-level cap; enforced across all keys in the workspace.
- **Burst Limits**: Token bucket allows short bursts (e.g., 2× steady rate for 10s).
- **Concurrent Requests**: Semaphore per key; enforced in Redis (future) to prevent long-running abuse.
- **Quota Enforcement**: Monthly quota checked from `usage_records`; over-quota returns `429 quota_exceeded` unless plan allows overage billing.
- **Usage Thresholds**: At 80% / 100% of quota, emits `apikey.usage_threshold` event → notifications module.
- **Adaptive Rate Limits**: Anomaly detector tightens limits on abuse patterns (sudden 10× baseline) pending manual review.

Current implementation uses Postgres `request_rate_limits`; migrates to Redis/Upstash when a single bucket exceeds 1k QPS.

---

## 9. Relationships

- **Users**: `api_keys.user_id → auth.users.id`. Personal keys inherit user's max permissions.
- **Organizations (workspaces)**: `api_keys.workspace_id → workspaces.id`. Admin-managed.
- **Teams**: optional `team_id` FK for team-scoped keys.
- **Roles**: scopes map to permissions via `role_permissions`; a key's effective permissions = intersection(user roles, key scopes).
- **Permissions**: `api_scope_permissions` join table.
- **API Platform**: gateway is the sole consumer of key auth.
- **Billing**: `usage_records.api_key_id` links metered use to invoices.
- **Usage Billing**: monthly rollup feeds `plans` overage calculations.
- **Analytics**: `api_request_logs` streamed to analytics pipeline for dashboards.
- **Administration**: super_admin can view/revoke any key with audit.
- **Future AI Platform**: AI runs authenticate via API keys; `ai_runs.api_key_id` set; credit spend attributed to key owner.

---

## 10. REST API Architecture

Base path: `/api/keys` (management plane, user-authenticated via Supabase JWT).

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/keys` | Create key. Returns plaintext secret once. |
| GET | `/api/keys` | List caller's keys (or workspace's, if admin). Filters: status, env, scope. |
| GET | `/api/keys/:id` | View key metadata (never the secret). |
| PATCH | `/api/keys/:id` | Update name, scopes (if narrowing), IP rules, expiry. |
| POST | `/api/keys/:id/rotate` | Issue replacement; old enters grace period. |
| POST | `/api/keys/:id/revoke` | Terminal revoke. |
| DELETE | `/api/keys/:id` | Archive (soft-delete). Hard-delete via GDPR endpoint only. |
| GET | `/api/keys/:id/usage` | Time-series usage (day/week/month). |
| GET | `/api/keys/:id/audit` | Audit log for this key. |
| GET | `/api/scopes` | Catalog of available scopes with descriptions. |

Data plane: `/api/v1/*` served by the `api-gateway` edge function (already scaffolded).

Errors follow RFC 7807 (`application/problem+json`) with `type`, `title`, `status`, `detail`, `instance`.

Versioning via URL path (`/v1/`); breaking changes → `/v2/` with 12-month `Sunset` header.

---

## 11. Database Design

Core tables (all in `public`, all with RLS + GRANTs):

```
api_keys(id, user_id, workspace_id, service_account_id, name, prefix UNIQUE,
         key_hash, fingerprint, environment, scopes text[], status,
         rate_limit_profile, expires_at, last_used_at, last_used_ip,
         rotated_from_id, rotation_grace_until, created_at, updated_at,
         revoked_at, revoked_by)

api_scopes(slug PK, description, category, is_dangerous bool)

api_scope_permissions(scope_slug, permission_slug)

api_service_accounts(id, workspace_id, name, description, created_by, created_at)

api_key_rotations(id, key_id, new_key_id, initiated_by, initiated_at,
                  completed_at, reason)

api_key_ip_rules(id, key_id, cidr, mode ENUM(allow,deny), created_at)

api_key_policies(id, key_id, attribute, operator, value, effect)

api_request_logs(id, api_key_id, user_id, workspace_id, endpoint, method,
                 status_code, duration_ms, bytes_in, bytes_out, ip_hash,
                 user_agent, created_at)
  -- monthly partitioned by created_at

api_usage_hourly(api_key_id, hour, requests, errors, bytes_in, bytes_out,
                 PRIMARY KEY (api_key_id, hour))

api_usage_daily(api_key_id, day, requests, errors, bytes_in, bytes_out,
                credits_used, PRIMARY KEY (api_key_id, day))

api_rate_limits(bucket_key PK, count, window_start)  -- existing

api_key_audit(id, key_id, actor_id, action, before jsonb, after jsonb,
              prev_hash, hash, created_at)  -- hash-chained

api_keys_archive(...)  -- same shape as api_keys, cold storage
```

Indexes:
- `api_keys(prefix)` UNIQUE — auth lookup.
- Partial `api_keys(user_id) WHERE revoked_at IS NULL`.
- Partial `api_keys(workspace_id) WHERE revoked_at IS NULL`.
- `api_keys(expires_at) WHERE status='active'` — expiry sweep.
- `api_request_logs(api_key_id, created_at DESC)`.
- BRIN on `api_request_logs(created_at)` for range scans.

RLS:
- `api_keys`: SELECT own + workspace admin; INSERT self/workspace-admin; UPDATE/DELETE owner + workspace admin + super_admin.
- `api_request_logs`: SELECT via join to owned keys.
- `api_key_audit`: SELECT owner + admin; INSERT service_role only (via trigger).

GRANTs: `authenticated` gets SELECT/INSERT/UPDATE/DELETE as policies allow; `service_role` gets ALL; `anon` gets SELECT on `api_scopes` only.

---

## 12. Folder Structure

```
supabase/functions/
  api-gateway/                  # data plane
    index.ts
  api-keys-manage/              # management plane (optional split)
    index.ts

src/modules/api-keys/           # frontend management UI + hooks
  components/
  hooks/
  pages/
  types.ts

server/modules/api-keys/        # (future) if extracted to Node service
  controllers/                  # HTTP boundary; parse, delegate, respond
  services/                     # use-cases: CreateKey, RotateKey, RevokeKey
  repositories/                 # DB access; hides SQL from services
  entities/                     # ApiKey, ServiceAccount, Scope aggregates
  dto/                          # request/response shapes; validated
  validators/                   # zod schemas for input
  middleware/                   # request context, tenant resolution
  authentication/               # prefix parse, argon2 verify, IP check
  authorization/                # scope + RBAC + ABAC policy evaluation
  rotation/                     # rotation orchestrator, grace timers
  usage/                        # metering, rollups, quota checks
  security/                     # hashing, fingerprinting, leak feeds
  events/                       # domain event publishers + handlers
  routes/                       # HTTP route wiring
  config/                       # env, defaults, feature flags
  tests/                        # unit + integration + contract

server/shared/                  # cross-module utilities
  crypto/                       # argon2, random, constant-time compare
  ratelimit/
  audit/
  errors/
```

Each subdirectory has a single responsibility (Clean Architecture); domain entities never import from infrastructure.

---

## 13. Validation Rules

Enforced with `zod` at DTO boundary and mirrored by DB constraints:

| Field | Rule |
|---|---|
| `name` | trim, 1–80 chars, no control chars. |
| `scopes` | non-empty subset of `api_scopes.slug`; `*` requires MFA. |
| `permissions` (derived) | must be a subset of caller's own permissions. |
| `expires_at` | `null` or `> now() + 5m`; personal max 365d; service_account max 90d. |
| `ip_rules[].cidr` | valid IPv4/IPv6 CIDR; ≤ 50 rules per key. |
| `rate_limit_profile` | must exist in profile catalog; only admins can assign `enterprise`. |
| `metadata` | ≤ 4 KB JSON; keys `^[a-zA-Z0-9_.-]{1,64}$`; no PII. |
| `environment` | one of `live, test, staging, sandbox`. |

Server-side re-validation is mandatory even after client validation.

---

## 14. Security

- **Zero Trust**: every request re-authenticated and re-authorized; no ambient trust from network location.
- **Least Privilege**: default scope set is the smallest that satisfies the requested action.
- **RBAC**: enforced via `has_permission(user_id, slug)` DB function; scopes cannot exceed the owner's roles.
- **ABAC**: attribute policies (env, IP, time, resource owner) evaluated after RBAC.
- **Replay Protection**: optional `X-Timestamp` + `X-Nonce` headers with 5-minute skew window for mTLS/HMAC clients; nonces stored in Redis TTL.
- **Brute Force Protection**: rate limit on failed auth attempts per prefix (10/min), per IP (60/min); exponential lockout with alert.
- **Secret Management**: Argon2id today; KMS-wrapped hash pepper roadmap; HSM for enterprise.
- **Audit Logging**: hash-chained `api_key_audit` (each row includes `prev_hash`, `hash = sha256(prev_hash || row)`), tamper-evident.
- **OWASP API Security Top 10 (2023)**:
  - API1 BOLA → RLS + workspace scoping.
  - API2 Broken Auth → Argon2id, prefix lookup, constant-time compare, MFA on dangerous ops.
  - API3 Broken Object Property Auth → scope-per-endpoint + field-level filtering.
  - API4 Unrestricted Resource Consumption → rate limits + concurrent caps + quotas.
  - API5 Broken Function Auth → route-level scope declaration; deny-by-default.
  - API6 Unrestricted Sensitive Business Flows → adaptive limits + risk scoring.
  - API7 SSRF → allow-list of outbound hosts for webhook keys.
  - API8 Misconfiguration → CI check for permissive scopes; disabled test keys in production.
  - API9 Improper Inventory → OpenAPI is single source of truth; `/developers/reference` auto-generated.
  - API10 Unsafe Consumption of 3rd Party APIs → outbound calls only through vetted connectors.

---

## 15. Performance

- **Caching**: 30-second in-process cache of `(prefix → {key_id, hash, scopes, workspace_id, rate_limit})`; invalidated on rotate/revoke via pub/sub.
- **Redis Validation**: hot-path lookup by prefix in Redis (Upstash) with LRU; Postgres remains authoritative.
- **Connection Pooling**: pgbouncer transaction pooling; edge functions reuse Supabase JS singleton.
- **Index Optimization**: covering index on `api_keys(prefix) INCLUDE (id, user_id, workspace_id, scopes, key_hash, status, expires_at)` to satisfy auth from index alone.
- **Rate Limit Caching**: Redis token buckets when QPS > 1k/bucket; sliding window log for low-QPS accuracy.
- **Distributed Validation**: stateless gateway workers; horizontally scaled behind CDN.
- **Horizontal Scaling**: partition `api_request_logs` monthly; shard usage aggregates by `hash(api_key_id) % N` if needed.
- **Query Optimization**: pre-aggregated `api_usage_daily` powers dashboards; raw logs never queried live in UI.

Targets: p95 auth 40 ms, p99 100 ms; 500 QPS per Deno isolate; 5k QPS per Redis node.

---

## 16. Monitoring

Metrics (Prometheus/OTel):
- `apikey.auth{result}` counter (success/invalid/expired/revoked/ip_denied).
- `apikey.auth.latency_ms` histogram.
- `apikey.rate_limited{route}` counter.
- `apikey.rotation{status}` counter.
- `apikey.security_incident{type}` counter (leak_detected, brute_force, anomalous_usage).
- `apikey.usage.requests{workspace_id}` gauge.
- `api.request.latency_ms{route}` histogram.
- `apikey.health` synthetic probe every 60s.

Dashboards: auth success rate, top keys by traffic, rate-limit hot spots, expiring keys next 7d, revocation velocity, incident timeline.

Alerts (SLO-based):
- Auth error rate > 1% for 10 min → page.
- Any key with 10× baseline traffic sustained 5 min → warn.
- Argon2 verify latency p95 > 80 ms → warn.
- Rate-limiter fail-open (infra error) rate > 0.1% → page.

---

## 17. Logging & Auditing

Structured JSON logs (correlation_id, actor_id, workspace_id, key_id, action, outcome). PII scrubbed at emission.

Categories:
- **Authentication Logs**: every auth attempt (success/failure), prefix (never full key), IP hash, UA.
- **Authorization Logs**: scope + permission check outcomes.
- **Key Creation Logs**: actor, scopes, environment, expiry.
- **Rotation Logs**: old_key_id, new_key_id, grace period.
- **Usage Logs**: `api_request_logs` (endpoint, status, duration, bytes).
- **Security Logs**: brute-force lockouts, IP denies, MFA challenges, leak alerts.
- **Access Logs**: management-plane reads/writes.
- **Compliance Logs**: exports for SOC 2 / ISO 27001 auditors; retained 7 years.

Retention: raw logs 30 days hot, 12 months warm (S3/Glacier), audit + compliance 7 years.

Hash-chained audit prevents undetected tampering; nightly external attestation (signed digest published).

---

## 18. Event-Driven Architecture

All events published to an internal event bus (Postgres LISTEN/NOTIFY today, Kafka/NATS future). Envelope: `{id, type, occurred_at, actor, subject, data, version}`.

| Event | Consumers |
|---|---|
| `apikey.created` | Notifications (email confirmation), Analytics, Audit |
| `apikey.rotated` | Notifications (owner + workspace admins), Audit, Cache invalidation |
| `apikey.revoked` | Notifications, Cache invalidation, Session termination for M2M clients |
| `apikey.expired` | Notifications, Billing (stop metering) |
| `apikey.auth.succeeded` | Analytics (sampled), Usage aggregator |
| `apikey.auth.failed` | Security (brute-force detector), Analytics, Alerting |
| `apikey.rate_limit_exceeded` | Analytics, Notifications (throttled), Adaptive limiter |
| `apikey.permission_changed` | Audit, Cache invalidation, Notifications |
| `apikey.usage_threshold_reached` | Notifications (80%, 100%), Billing (overage) |
| `apikey.security_incident_detected` | Security (SIEM), On-call, Auto-revoke workflow |

Events are idempotent (dedupe on `event.id`), delivered at-least-once.

---

## 19. Integration Strategy

- **Users**: personal key ownership; deleting a user cascades to archive their keys and preserve audit.
- **Organizations**: workspace-scoped keys; billed to workspace; workspace admins manage.
- **Teams**: team-scoped keys inherit team permissions.
- **Roles**: key effective permissions = intersection(owner roles, key scopes).
- **Permissions**: `api_scope_permissions` bridges scopes ↔ permissions.
- **API Platform**: gateway is the only consumer of the auth path; all public API routes register their required scope.
- **Billing**: metered endpoints attribute usage to `api_key_id`; overage → invoice line items.
- **Usage Billing**: `api_usage_daily` feeds monthly aggregation.
- **Analytics**: `api_request_logs` streamed into analytics warehouse; dashboards for adoption, retention, error rates.
- **Dashboard**: management UI at `/dashboard/api-keys` (existing) surfaces creation, rotation, usage, audit.
- **Administration**: `/admin/api-keys` for super_admin — search, revoke, incident response.
- **Notifications**: consumer of `apikey.*` events; email + in-app + webhook to workspace admins.
- **Future AI Platform**: `ai_runs.api_key_id` FK; credit spend attributed; per-key model allow-lists.

---

## 20. Testing Strategy

| Layer | Approach |
|---|---|
| Unit | Pure services (CreateKey, RotateKey, VerifyKey, PolicyEvaluator) with in-memory repos; property tests for prefix generator (uniqueness, entropy). |
| Integration | Real Postgres via test containers; RLS matrix (owner/other-user/other-workspace/admin/anon). |
| Authentication | Constant-time verify, invalid prefix, revoked, expired, IP-denied, environment-mismatch. |
| Authorization | Scope missing, scope superset denied, permission revoked mid-request. |
| Rotation | Grace-period behavior, old key stops working at grace end, new key issued atomically. |
| Rate Limit | Burst, sustained, per-user aggregate, per-workspace aggregate, quota exceeded. |
| Performance | k6 load: 500 QPS baseline, 2k spike; p95 assertions. |
| Security | OWASP API Top 10 checklist; secret-scanning simulation; brute-force detector; audit hash-chain tamper detection. |
| Regression | Golden E2E: create → use → rotate → old-key-grace → old-key-revoked → new-key-works → revoke → 401. |
| Contract | Every gateway endpoint has a Deno test asserting request/response schema. |

Coverage gate: ≥ 90% on `services/` and `authentication/`.

---

## 21. Scalability

- **Millions of API Keys**: `api_keys` remains a normal indexed table (10M rows well within Postgres); prefix index O(log n).
- **Billions of Requests**: `api_request_logs` monthly-partitioned; rollups to `api_usage_daily` keep OLTP fast; raw log retention 30 days.
- **Enterprise Customers**: workspace + tenant scoping (module 16) for data residency and per-tenant limits.
- **Multi-Tenant**: RLS + `app.workspace_id` GUC; cross-tenant queries impossible without super_admin.
- **Global Regions**: gateway deployed to CDN edge; auth cache regional; writes to primary Postgres; read replicas per region for dashboards.
- **Horizontal Scaling**: stateless gateway workers; Redis for rate limits + cache; Postgres read replicas for management plane.
- **Distributed Validation**: cache invalidation via pub/sub on rotate/revoke; eventual consistency window ≤ 5s (acceptable for revoked keys because grace period).
- **Microservices Migration**: current monolith → extract `api-key-service`, `usage-metering-service`, `audit-service` when independent scale/deploy needed.

---

## 22. Common Anti-Patterns

| Anti-pattern | Why it hurts | Correct approach |
|---|---|---|
| Storing plaintext secrets | Full compromise on DB leak | Argon2id hash + prefix only |
| SHA-256-only hashing | GPU brute-force feasible | Use Argon2id (memory-hard) |
| Overly broad scopes (`*`) by default | Blast radius on leak | Least-privilege default; MFA for `*` |
| No key rotation | Long-lived secrets accumulate risk | Enforce max age + rotation reminders |
| Weak rate limiting | Enables abuse and DoS | Per-key + per-user + per-workspace + burst |
| No audit trail | Cannot investigate incidents | Hash-chained immutable audit |
| No environment isolation | Test keys hit prod data | Prefix-encoded env + row filter |
| Long-lived service account keys | Standing risk | Short-lived + mandatory rotation |
| Poor permission design (custom per-endpoint) | Unauditable | Centralized `api_scopes` catalog |
| Returning secret in list endpoint | Repeated leak surface | Show only prefix + last 4 |
| Logging full keys in errors | Secret exfiltration via logs | Scrub at emission; log prefix only |
| Client-only rate limiting | Trivially bypassed | Server-side authoritative |

---

## 23. Enterprise Best Practices

- **API Security**: default deny; scope-per-endpoint; MFA for privileged operations; secret scanning partnerships.
- **Identity Management**: single source of truth for permissions (`role_permissions`); scopes are a projection, never independent.
- **Performance**: cache authoritative auth data; pre-aggregate usage; index for the hot path.
- **Scalability**: partition logs; roll up aggregates; keep OLTP thin.
- **Security**: hash-chained audit; MFA for dangerous ops; leak feeds; adaptive limits.
- **Maintainability**: Clean Architecture layering; DDD entities; zod DTOs mirrored by DB constraints.
- **Developer Experience**: Stripe-grade UX — clear prefix, one-time reveal, copy button, usage dashboard, cURL examples, OpenAPI reference.
- **Operational Excellence**: SLOs with burn-rate alerts; runbooks for common incidents; blameless postmortems.
- **Zero Trust**: no ambient trust; every request re-authenticated; short-lived credentials preferred.

---

## 24. Implementation Roadmap

### Phase 1 | Foundation (Weeks 1–2)
- Objectives: minimum viable key management already scaffolded (`api_keys`, `api_scopes`, `api_request_logs`, `api-gateway`).
- Deliverables: harden Argon2id hashing (replace current SHA-256), add prefix parser, add environment column.
- Dependencies: none.
- Priority: P0. Complexity: M.
- Checklist: Argon2id verify < 50 ms p95; prefix uniqueness enforced; RLS matrix tests pass.

### Phase 2 | Scopes & Authorization (Weeks 3–4)
- Objectives: scope catalog, `api_scope_permissions` mapping, per-route scope declaration.
- Deliverables: `/api/scopes` endpoint; UI scope picker; deny-by-default routing.
- Priority: P0. Complexity: M.
- Checklist: every gateway route declares scope; missing scope returns `403 insufficient_scope`.

### Phase 3 | Rotation & Lifecycle (Weeks 5–6)
- Objectives: rotate endpoint, grace period, expiry sweep, revoke flow, archive.
- Deliverables: state machine, background jobs, notifications.
- Priority: P0. Complexity: M.
- Checklist: rotation E2E green; old key works during grace; auto-revoked at grace end.

### Phase 4 | Usage & Rate Limiting (Weeks 7–8)
- Objectives: per-key + per-user + per-workspace limits, burst, quota, dashboards.
- Deliverables: `api_usage_hourly/daily` rollups, dashboard charts, quota enforcement.
- Priority: P1. Complexity: M.
- Checklist: 429 on limit; usage dashboard live; billing feed verified.

### Phase 5 | Audit & Compliance (Weeks 9–10)
- Objectives: hash-chained `api_key_audit`, admin views, compliance exports.
- Deliverables: audit triggers, admin UI, nightly digest attestation.
- Priority: P1. Complexity: M.
- Checklist: tamper test detects mutation; SOC 2 evidence bundle produced.

### Phase 6 | Security Hardening (Weeks 11–12)
- Objectives: IP rules, brute-force detector, leak-scan integration, MFA-on-create-full-access.
- Priority: P1. Complexity: M.
- Checklist: OWASP API Top 10 checklist green; leak simulation auto-revokes.

### Phase 7 | Service Accounts & Environments (Weeks 13–14)
- Objectives: `api_service_accounts`, `test`/`live` envs, per-env quotas.
- Priority: P2. Complexity: M.
- Checklist: test keys cannot access live data; service accounts rotate on schedule.

### Phase 8 | Scale & Cache (Weeks 15–16)
- Objectives: Redis cache, cache invalidation pub/sub, log partitioning.
- Priority: P2. Complexity: L.
- Checklist: 5k QPS sustained; cache invalidation < 5s post-revoke.

### Phase 9 | Future Readiness (Weeks 17+)
- Objectives: OAuth 2.1 client credentials, HSM-wrapped pepper, adaptive/risk-based auth, AI threat detection.
- Priority: P3. Complexity: L.
- Checklist: OAuth token issuance passes RFC 6749 test suite; risk scores integrated.

---

## 25. Future Readiness

- **OAuth 2.1 Client Credentials**: dedicated `oauth_clients` table; JWT access tokens (short-lived) minted by an authorization-server edge function; API keys remain for simple use cases.
- **OpenID Connect**: for federated enterprise SSO issuing keys post-login; JWKS endpoint published.
- **Fine-Grained Dynamic Scopes**: `api_key_policies` (ABAC) evolves to Cedar/OPA policy engine; scopes become policy expressions.
- **HSM Integration**: Argon2 pepper wrapped by AWS KMS / HashiCorp Vault / Azure Key Vault; secret creation goes through HSM signer.
- **Customer-Managed Keys (CMK)**: enterprise tenants supply their own KMS key for at-rest wrap; per-tenant key rotation.
- **Just-in-Time Access**: short-lived keys minted on demand via approval workflow; `expires_at ≤ now() + 15m`.
- **Risk-Based Authentication**: score requests by IP reputation, UA, geo, velocity; challenge or block high-risk sessions.
- **AI-Based Threat Detection**: baseline per-key usage; ML anomaly detector auto-suspends outliers pending review.
- **Multi-Cloud Secret Management**: pluggable secret backend (Vault/KMS/Key Vault) via `SecretProvider` interface.
- **Enterprise Identity Federation**: SCIM provisioning creates service accounts; SAML/OIDC IdPs auto-provision keys via just-in-time flows.

---

*End of specification. This document is implementation-ready and requires no additional architectural clarification for a senior engineering team to deliver the API Key Management module.*
