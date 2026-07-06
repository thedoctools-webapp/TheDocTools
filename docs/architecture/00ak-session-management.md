# 00ak. Session Management Architecture

Owner: Principal Architecture | Identity, Security, Platform
Audience: Senior engineers, security, SRE, IAM leads
Horizon: 2026 → 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 | Lovable Cloud (Supabase: Postgres 15, GoTrue, PostgREST, Storage, Edge Functions on Deno) | Redis (future) | Queue workers (future) | Event bus (future) | Kubernetes (future)

This module specifies Session Management. It is deliberately decoupled from Authentication (00ae/01), User Profiles (00aj), RBAC (00af), Permissions (00ag), Teams (00ah), Audit (11), Notifications (08), and the AI platform (15). Sessions consume authentication events from Supabase Auth (GoTrue); they never mint credentials and never own authorization state.

---

## 1. Session Management Overview

### 1.1 Purpose
Own the runtime notion of "who is currently signed in, from where, on what, and under which policy." Provide the trust envelope every request is evaluated inside, and the kill switch when that trust is revoked.

### 1.2 Business goals
- Enable enterprise customers to enforce concurrency, idle timeout, device trust, and forced-logout policies.
- Give users transparent control of their sessions and devices ("where am I signed in?").
- Meet SOC 2, ISO 27001, HIPAA, and PCI DSS session-management controls out of the box.
- Reduce account takeover through anomaly detection and risk-based re-authentication.

### 1.3 Technical goals
- Strict separation: GoTrue owns tokens; this module owns *session records, device state, policy, and risk*.
- Zero Trust: every request validated; no ambient trust from "was authenticated once."
- Sub-10ms validation p95 at 10k RPS.
- At-least-once event delivery to Audit, Notifications, Analytics.
- Horizontally scalable, cache-first, DB-of-record.

### 1.4 Module responsibilities
- Materialize a session record for every GoTrue-issued session.
- Track device, IP, geo, user-agent, activity heartbeat.
- Enforce session policies (concurrency, idle, absolute, remember-me).
- Detect risk (impossible travel, new device, token reuse).
- Provide revocation APIs (self, admin, forced).
- Emit lifecycle events.
- Expose read APIs for the "Active Sessions" UI.

### 1.5 Module boundaries (what sessions do NOT own)
| Concern | Owner |
|---|---|
| Passwords, MFA factors, OAuth linking, JWT signing | Supabase Auth (GoTrue) |
| Refresh token secrets | GoTrue |
| Roles / permissions | 00af / 00ag |
| Profile data | 00aj |
| Team membership | 00ah |
| Audit storage | 11 |
| Notification delivery | 08 |

### 1.6 Integration strategy
- **Ingress**: Supabase `auth-event` webhook (login, refresh, logout, user.updated) is the source of truth for token lifecycle. An edge function `session-ingest` translates events into session-record mutations.
- **Egress**: `session_events_outbox` → dispatcher → audit/notifications/analytics.
- **Read model**: `v_session_self`, `v_session_admin` (RLS + SECURITY DEFINER).
- Other modules never write to session tables; they read via views or subscribe to events.

---

## 2. Session Domain Model

```text
                 ┌─────────────────────────────┐
   auth.users ──►│          sessions           │  1:N per user
                 │  envelope + status + policy │
                 └──┬────────┬────────┬────────┘
                    │        │        │
        ┌───────────┘        │        └────────────────┐
        ▼                    ▼                         ▼
   session_devices     session_activity          session_risk_events
   trusted_devices     session_history           session_policy_bindings
                       session_token_refs        session_geo
```

### 2.1 Entities

| Entity | Responsibility |
|---|---|
| **Session** | Envelope for a signed-in principal on one device/browser. Holds `id`, `user_id`, `device_id`, `type`, `status`, `created_at`, `last_seen_at`, `idle_expires_at`, `absolute_expires_at`, `policy_id`, `risk_score`. |
| **Active Session** | `status='active'`. Serves traffic. |
| **Expired Session** | `status='expired'` due to idle or absolute timeout. Retained for audit; not usable. |
| **Revoked Session** | `status='revoked'` (user, admin, forced, risk). Immediately unusable; tokens denylisted. |
| **Device** | A logical client (fingerprint + platform). One device may host many sessions across time. |
| **Browser / OS** | Parsed sub-facets of the User-Agent, stored on device for display and risk. |
| **SessionMetadata** | Denormalized fields for display/query: ip, city, country, asn, isp, ua_family, platform. |
| **SessionStatus** | Enum: `pending` \| `active` \| `idle` \| `expired` \| `revoked` \| `compromised`. |
| **RefreshTokenReference** | Opaque handle: `refresh_jti_hash` (SHA-256 of the JTI). Never the token itself. |
| **AccessTokenReference** | `access_jti`, `iat`, `exp`. Used for denylist checks; never the token bytes. |
| **SessionPolicy** | Named, versioned set of rules (concurrency, idle, absolute, remember-me, MFA requirements). Bound per tenant/role. |
| **TrustedDevice** | Device explicitly marked trusted by user (post-MFA). Extends idle, suppresses re-challenge. |
| **SessionHistory** | Append-only log of state transitions for a session (for user timeline and forensics). |
| **RiskEvent** | Detected anomaly attached to a session (impossible travel, new device, token reuse). |

### 2.2 Invariants
- Every session has exactly one `device_id`. Anonymous device is not permitted (unknown => fingerprint-derived synthetic).
- `refresh_jti_hash` is unique across all non-revoked sessions (rotation invariant).
- `absolute_expires_at > created_at`; `idle_expires_at <= absolute_expires_at`.
- Transitions to `revoked`/`compromised` are terminal.
- No plaintext tokens ever land in this module.

---

## 3. Session Lifecycle

```text
                        auth.user.signed_in
                                 │
                                 ▼
                          [pending] ──ingest ok──► [active]
                                                      │
                                            ┌─────────┼──────────┐
                                            │         │          │
                                       heartbeat   refresh    idle >T
                                            │         │          ▼
                                            └─────────┘        [idle]
                                                      │           │
                                                      │      re-activate
                                                      │           │
                                                      ▼           ▼
                                             absolute >T ────► [expired]
                                                      │
                                                      ▼
                             user/admin/risk ────► [revoked]
                                                      │
                                     token reuse ──► [compromised] ──► notify + step-up
```

### 3.1 Transitions
- **Login**: GoTrue emits `user.signed_in`; `session-ingest` creates row with `status='pending'`, resolves device (fingerprint + UA + IP), assigns policy, then flips to `active`.
- **Validation** (per request): edge/middleware calls `validate_session(access_jti, refresh_jti_hash, ip, ua)` (see §7).
- **Refresh**: GoTrue rotates tokens; ingest updates `refresh_jti_hash`, appends `session_history` row, resets `idle_expires_at`.
- **Activity tracking**: throttled heartbeat updates `last_seen_at` at most once per 60s per session.
- **Idle detection**: sweeper cron flags sessions where `now() > idle_expires_at` as `idle` (still refreshable until absolute); after grace window (default 5m) → `expired`.
- **Expiration**: `now() > absolute_expires_at` → `expired` regardless of activity.
- **Revocation**: user "Sign out here / everywhere", admin action, or risk engine. Writes denylist, calls GoTrue admin API to invalidate refresh token.
- **Logout**: user-initiated on this device only.
- **Forced logout**: policy change (e.g., role revoked, password changed, tenant policy tightened) fans out revocations.
- **Recovery**: after `compromised`, user re-authenticates with step-up (MFA/passkey); a new session is created; the compromised one stays terminal.
- **Cleanup**: partitioned purge of `expired`/`revoked` sessions older than retention (default 90d for records, 400d for audit projection).

---

## 4. Session Types

`sessions.type` discriminator drives policy defaults and UX.

| Type | Typical policy | Notes |
|---|---|---|
| **Web** | idle 30m, absolute 12h, remember-me 30d | Default browser session; SameSite=Lax cookie for refresh. |
| **Mobile** | idle 30d, absolute 90d | Long-lived; requires biometric re-auth for sensitive ops. |
| **Desktop** | idle 7d, absolute 30d | Native apps; device-bound refresh token. |
| **API** | absolute 1h; no idle | Token exchanged from an API key (see 09). Not a browser session. |
| **Admin** | idle 10m, absolute 4h, MFA required, no remember-me | Elevated risk. |
| **Developer** | idle 60m, absolute 8h | Console/CLI dev; higher rate-limit budget. |
| **Enterprise (SSO/SAML)** | tenant-defined | Policy comes from `tenant_policies`. |
| **Service** | key-based, non-interactive | Machine-to-machine; separate table `service_sessions`. |
| **AI Agent (future)** | scoped, short-lived, must be delegated by a human session | Tracks `principal_id` and `delegated_from_session_id`. |

---

## 5. Device Management

- **Registration**: on first sight of `(user_id, device_fingerprint)`, insert into `session_devices` with `first_seen_at`, initial trust=`unknown`.
- **Trusted devices**: user can mark a device trusted after successful MFA; stored in `trusted_devices` with `trust_expires_at` (default 30d, tenant-configurable, max 180d).
- **Unknown devices**: allowed but flagged; may trigger step-up per policy.
- **Fingerprinting**: composite hash of stable signals only | UA family+major, platform, language, timezone offset, hardware concurrency bucket, canvas/audio hash (opt-in, GDPR-aware). Never PII. Rotates gracefully on browser updates via similarity threshold.
- **Naming**: auto-generated ("Chrome on macOS - San Francisco"); user-editable.
- **Metadata**: platform, OS, browser, model (mobile), app version, install id (mobile/desktop), push token ref (opaque).
- **Last activity**: derived from `sessions.last_seen_at` max per device.
- **Device revocation**: revokes all live sessions on that device and removes trust.
- **Remote logout**: user or admin can revoke any session on any device from the "Active Sessions" UI.

Privacy: fingerprint inputs disclosed in privacy notice; user may opt-out of canvas/audio signals (falls back to lower-entropy fingerprint + more frequent step-up).

---

## 6. Session Policies

Policies are **named, versioned rows** in `session_policies`, bound per tenant, per role, or per session type. Resolution order: session type default → tenant override → role override → user override (only if allowed by tenant). Narrowest wins; "deny" (shorter timeout, MFA required) always overrides "allow."

| Setting | Default (web) | Enterprise typical |
|---|---|---|
| `max_concurrent_sessions` | 10 | 3-5 |
| `idle_timeout_seconds` | 1800 | 900 |
| `absolute_timeout_seconds` | 43200 | 28800 |
| `refresh_expiration_seconds` | 2592000 (30d) | 86400 (1d) |
| `remember_me_allowed` | true | false |
| `remember_me_seconds` | 2592000 | n/a |
| `trusted_device_allowed` | true | true (with MFA) |
| `trusted_device_max_seconds` | 2592000 | 604800 (7d) |
| `session_rotation_seconds` | 900 | 300 |
| `mfa_required` | false | true |
| `mfa_step_up_on` | new_device, admin_action | new_device, new_geo, sensitive_action |
| `force_logout_on` | password_change, role_revoke | + policy_change, tenant_lockdown |
| `ip_allowlist_cidrs` | null | tenant-defined |
| `geo_allowlist` | null | tenant-defined |

Policies are versioned; changing a policy creates a new version and enqueues re-evaluation of affected live sessions.

---

## 7. Session Validation Engine

Called by API gateway / edge middleware / RLS-fronting functions on every authenticated request.

```text
validate_session(access_jti, refresh_jti_hash, ctx{ip, ua, geo, path, method}) -> Decision
```

Steps (short-circuit on failure):

1. **JWT signature & claims** (delegated to `verify_jwt` using JWKS). Reject on invalid signature, `exp<now`, `iss` mismatch.
2. **Session lookup** by `refresh_jti_hash` (Redis first, Postgres fallback). Miss => `unauthenticated`.
3. **Status check**: must be `active`. `idle` => allow read-only + trigger refresh prompt; `expired`/`revoked`/`compromised` => reject.
4. **Expiration**: `now < absolute_expires_at`; enforce idle window.
5. **Denylist**: `access_jti` not in short-TTL denylist (Redis SET, TTL = access token lifetime).
6. **Device consistency**: fingerprint delta within tolerance vs `session_devices.fingerprint`; UA family stable.
7. **IP / geo**: within tenant allowlist; impossible-travel score under threshold.
8. **Risk assessment**: compute `risk_score` from (new_geo, new_asn, ua_delta, velocity, prior events).
9. **Policy evaluation**: MFA required and satisfied? Sensitive route needs step-up? Concurrent-session cap not violated by this session's continuation?
10. **Audit** (async, sampled at info, always at warn/error): write to `session_history`, emit `session.validated` (sampled), or `session.denied` (always).
11. **Decision**: `allow` | `challenge_mfa` | `challenge_step_up` | `deny_expired` | `deny_revoked` | `deny_risk`.

Latency budget: p95 < 8ms (Redis hit path), < 25ms (Postgres path).

---

## 8. Security & Risk Detection

- **Concurrent sessions**: exceeding `max_concurrent_sessions` triggers policy: oldest-out (default), or deny-new (enterprise). Emits `session.concurrency_violation`.
- **Impossible travel**: haversine distance / elapsed_time > 900 km/h between two active sessions or two successive activities => risk event, force step-up.
- **New device**: unseen `device_id` for user in trailing 90d => notify + step-up per policy.
- **New location**: unseen (country, region) or new ASN => risk event; step-up on sensitive routes.
- **Suspicious IP**: match against Tor exit list, known VPN/proxy ranges, threat feeds (MaxMind, AbuseIPDB). Score contribution, not automatic deny (avoid false positives).
- **Session hijacking**: refresh token presented from materially different device fingerprint OR IP+ASN change with UA delta => mark `compromised`.
- **Token reuse (rotation break)**: refresh token JTI already rotated (i.e., `previous_refresh_jti_hash` presented) => mark `compromised`, revoke entire session family, notify user with high-severity alert.
- **Anomaly detection**: velocity (requests/sec spikes), unusual hour vs user baseline, atypical route mix. Phase 5 uses a lightweight model (isolation forest offline, online scoring).
- **Risk scoring**: weighted sum bucketed to `low`/`medium`/`high`/`critical`. Thresholds tenant-tunable. Decisions:
  - low: allow
  - medium: log, prompt step-up for sensitive
  - high: force step-up
  - critical: revoke + notify + require re-auth with MFA

---

## 9. Relationships

| Related module | Relationship |
|---|---|
| **Users / Profiles (00aj)** | `sessions.user_id` FK to `auth.users`; profiles read `last_seen_at` for display. |
| **Auth (GoTrue)** | Source of truth for tokens; `session-ingest` subscribes to `auth-event` webhook. |
| **Roles (00af)** | Role change triggers `session.policy_reevaluate`; may force logout. |
| **Permissions (00ag)** | Sensitive slugs (e.g., `billing.write`) can require step-up at validation time. |
| **Teams / Orgs (00ah)** | Tenant defines policies; workspace switch may re-scope session context (`session_context` sub-row). |
| **Notifications (08)** | Consumes `session.new_device`, `session.risk.high`, `session.compromised`. |
| **Audit (11)** | Every state transition and risk event via `log_audit()`. |
| **Analytics (06)** | Consumes anonymized session events for MAU/DAU, geo, device mix. |
| **Developer APIs (09)** | API tokens exchange to `type='api'` sessions; separate quota. |
| **Admin (10)** | Force-logout, view sessions, revoke devices, adjust tenant policy. |

---

## 10. REST API Architecture

Base path: `/api/v1/sessions`. JSON, ETag'd, cursor-paginated.

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/current` | user | Details of the caller's current session. |
| GET | `/` | user | List caller's active sessions across devices. |
| GET | `/history` | user | Paginated history (last 90d). |
| POST | `/current/heartbeat` | user | Throttled; updates `last_seen_at`. |
| DELETE | `/:id` | user | Revoke a specific session (must belong to user). |
| DELETE | `/others` | user | Revoke all except current ("Sign out everywhere else"). |
| DELETE | `/all` | user | Revoke every session (forces re-auth here too). |
| GET | `/devices` | user | List devices with aggregated session state. |
| POST | `/devices/:id/trust` | user | Mark device trusted (requires MFA). |
| DELETE | `/devices/:id/trust` | user | Remove trust. |
| DELETE | `/devices/:id` | user | Revoke device + all its sessions. |
| GET | `/alerts` | user | Security alerts for this user. |
| POST | `/admin/users/:user_id/force-logout` | admin | Revoke all sessions for a user. |
| POST | `/admin/tenants/:tenant_id/force-logout` | admin | Tenant-wide. |
| GET | `/admin/search?...` | admin | Query across tenants (permissioned). |

Contracts:
- Envelope `{ data, meta: { etag, risk, policy_version }, links }`.
- Errors RFC 7807 with `type: "urn:sessions:<code>"`.
- Rate limits: heartbeat 1/min/session; list 30/min/user; admin search 60/min/actor.
- Idempotency-Key required on all destructive endpoints.

---

## 11. Database Design

### 11.1 Tables (public schema)

```text
sessions(
  id uuid PK DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id uuid NOT NULL REFERENCES session_devices(id),
  type text NOT NULL DEFAULT 'web',
  status text NOT NULL DEFAULT 'pending',
  policy_id uuid NOT NULL REFERENCES session_policies(id),
  policy_version int NOT NULL,
  refresh_jti_hash bytea NOT NULL,
  previous_refresh_jti_hash bytea,
  access_jti_current text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  idle_expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_reason text,
  risk_score int2 NOT NULL DEFAULT 0,
  tenant_id uuid,
  workspace_id uuid,
  UNIQUE (refresh_jti_hash)
) PARTITION BY RANGE (created_at)

session_devices(
  id uuid PK,
  user_id uuid NOT NULL,
  fingerprint_hash bytea NOT NULL,
  display_name text,
  platform text,
  os_family text, os_version text,
  ua_family text, ua_version text,
  model text, app_version text,
  first_seen_at timestamptz, last_seen_at timestamptz,
  trust_state text NOT NULL DEFAULT 'unknown',
  UNIQUE (user_id, fingerprint_hash)
)

trusted_devices(
  user_id uuid, device_id uuid,
  trusted_at timestamptz, trusted_by_session uuid,
  trust_expires_at timestamptz,
  PK (user_id, device_id)
)

session_policies(
  id uuid PK, name text, version int,
  scope text CHECK (scope IN ('type','tenant','role','user')),
  scope_ref text,
  rules jsonb NOT NULL,
  created_at, created_by,
  UNIQUE (name, version)
)

session_policy_bindings(
  policy_id uuid, target_kind text, target_id text,
  priority int, active bool,
  PK (policy_id, target_kind, target_id)
)

session_activity(
  session_id uuid, ts timestamptz,
  ip inet, geo jsonb, ua text, route text,
  PRIMARY KEY (session_id, ts)
) PARTITION BY RANGE (ts)

session_history(
  session_id uuid, at timestamptz,
  event text, from_status text, to_status text,
  actor uuid, reason text, meta jsonb,
  PRIMARY KEY (session_id, at)
) PARTITION BY RANGE (at)

session_risk_events(
  id uuid PK, session_id uuid, user_id uuid,
  kind text, score int2, severity text,
  signals jsonb, detected_at timestamptz,
  resolved_at timestamptz, resolution text
)

session_token_denylist(
  jti text PK, session_id uuid,
  denied_at timestamptz, expires_at timestamptz
)

session_events_outbox(
  id bigserial PK, ts timestamptz DEFAULT now(),
  type text, payload jsonb, dispatched_at timestamptz
) PARTITION BY RANGE (ts)

service_sessions(
  id uuid PK, api_key_id uuid, principal_id uuid,
  scopes text[], created_at, expires_at, last_used_at
)
```

### 11.2 Indexes
- `sessions(user_id, status)` partial WHERE `status='active'`.
- `sessions(refresh_jti_hash)` unique.
- `sessions(access_jti_current)` for reverse-lookup during rotation.
- `sessions(idle_expires_at) WHERE status='active'` for sweeper.
- `sessions(absolute_expires_at) WHERE status IN ('active','idle')`.
- `session_devices(user_id, last_seen_at DESC)`.
- `session_activity` BRIN on `ts` post-partitioning.
- `session_risk_events(user_id, detected_at DESC)`.
- `session_token_denylist(expires_at)` for TTL purge.

### 11.3 Grants & RLS (pattern)

```sql
GRANT SELECT ON public.sessions TO authenticated;
GRANT ALL ON public.sessions TO service_role;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "self_read" ON public.sessions FOR SELECT
  TO authenticated USING (user_id = auth.uid());
CREATE POLICY "admin_read" ON public.sessions FOR SELECT
  TO authenticated USING (public.has_permission(auth.uid(), 'sessions.admin.read'));
-- No client INSERT/UPDATE/DELETE; all mutations via SECURITY DEFINER RPCs.
```

Mutations are routed through SECURITY DEFINER functions: `session_create`, `session_refresh`, `session_revoke`, `session_mark_compromised`, `session_extend_idle`. Direct client writes are revoked.

### 11.4 Triggers
- `session_history_bump` on `sessions` UPDATE writes a history row.
- `session_audit_trigger` calls `log_audit()` on status change and revocation.
- `session_denylist_on_revoke` inserts `access_jti_current` into denylist with `expires_at = access_exp`.
- Partition manager creates next-month partitions 7 days ahead.

### 11.5 Forbidden
- Never store plaintext access or refresh tokens.
- No CHECK constraints depending on `now()`.
- No public `INSERT/UPDATE/DELETE` policies.

---

## 12. Folder Structure

```text
src/modules/sessions/
  controllers/          # Edge Function + client route handlers
    session.controller.ts
    device.controller.ts
    admin.controller.ts
  services/             # Application use-cases
    CreateSession.ts
    RefreshSession.ts
    RevokeSession.ts
    RevokeOthers.ts
    TrustDevice.ts
    ForceLogout.ts
    ValidateSession.ts
  repositories/         # Data access (Supabase, Redis)
    SessionRepo.ts
    DeviceRepo.ts
    PolicyRepo.ts
    DenylistRepo.ts
    RiskEventRepo.ts
  entities/             # Pure domain objects + invariants
    Session.ts
    Device.ts
    Policy.ts
    RiskScore.ts
  dto/                  # zod schemas for I/O
    SessionDto.ts
    DeviceDto.ts
  validators/           # ip, ua, jti, fingerprint validators
    ip.ts
    userAgent.ts
    jti.ts
    fingerprint.ts
  middleware/           # requireSession, heartbeat, idempotency
    requireSession.ts
    rateLimit.ts
    heartbeat.ts
  policies/             # Authorization guards
    sessionPolicy.ts
    adminPolicy.ts
  security/             # Risk engine, denylist, rotation, fingerprint
    riskEngine.ts
    impossibleTravel.ts
    tokenRotation.ts
    fingerprintService.ts
    threatFeeds.ts
  events/               # Outbox producers + typed contracts
    events.ts
    outbox.ts
  jobs/                 # Background workers
    idleSweeper.ts
    absoluteSweeper.ts
    denylistPurger.ts
    partitionManager.ts
    riskRescorer.ts
    policyReevaluator.ts
  routes/
    v1.routes.ts
  config/
    limits.ts
    policyDefaults.ts
    threatFeedSources.ts
  tests/
    unit/
    integration/
    security/           # OWASP session tests
    contract/
shared/
  cache/                # Redis client + keyspaces
  geo/                  # MaxMind bindings
  crypto/               # JWT verify, JTI hashing
  time/                 # UTC + IANA helpers
```

Purpose:
- **controllers**: thin adapters, no logic.
- **services**: transactional orchestration; single source of side effects.
- **repositories**: Redis/Postgres access only.
- **security/**: single home for risk, rotation, fingerprint | avoids scatter.
- **jobs/**: idempotent, re-entrant, record `last_run_at`, `last_error`.

---

## 13. Validation Rules

| Field | Rule |
|---|---|
| session id | UUIDv4/v7 |
| device id | UUID |
| fingerprint | 32-byte hash, base64url |
| IP | valid IPv4/IPv6; not in RFC1918 unless internal call |
| user agent | <=1024 chars, parseable |
| access_jti | JWT `jti` claim present, <=64 chars |
| refresh_jti_hash | exactly 32 bytes (SHA-256) |
| idle_expires_at | > now, <= created_at + policy.idle |
| absolute_expires_at | > idle_expires_at, <= created_at + policy.absolute |
| trusted device name | 1..64, no control chars |
| policy rules | schema-validated JSON (zod), all numbers > 0, bounded to sane maxima |
| tenant/workspace_id | must match caller's context |

Cross-field: `previous_refresh_jti_hash` must equal the prior current hash on refresh (rotation integrity).

---

## 14. Security

- **Token protection**: never persist or log token bytes; hash JTIs; store only references. Access tokens live in `Authorization` header or HttpOnly cookie; never `localStorage` for enterprise mode.
- **Cookies**: `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict` for admin), `Path=/`, `Domain` scoped, prefix `__Host-`. Rotate on privilege escalation.
- **Session hijacking prevention**: bind refresh to device fingerprint + IP-ASN class; mismatch => step-up or `compromised`.
- **Replay prevention**: refresh rotation with `previous_refresh_jti_hash` check; any reuse => family revoke.
- **Session rotation**: rotate access token per `session_rotation_seconds`; rotate refresh on every use.
- **Encryption**: TDE at rest; column encryption for `session_activity.ip` if tenant requires ("IP redaction mode"); TLS 1.3 in transit.
- **RBAC**: admin session APIs gated by `sessions.admin.*` permissions (00ag).
- **Audit**: `log_audit()` on every state transition; risk events always logged.
- **OWASP Session Management** (ASVS v4 §3): all controls covered:
  - unique, unguessable IDs (delegated to GoTrue; hashed here).
  - regeneration on privilege change.
  - absolute + idle timeout enforced server-side.
  - immediate invalidation on logout.
  - secure cookie flags.
  - CSRF via SameSite + double-submit token on state-changing routes.
  - no ID in URL, no ID in logs.
- **Zero Trust**: every request validated; no trust cached beyond token exp + short Redis TTL.

---

## 15. Performance

- **Caching**:
  - Redis: `sess:{refresh_jti_hash}` -> compact session state; TTL = min(idle, 5m).
  - Redis: `deny:{access_jti}` SET; TTL = access_exp.
  - Redis: `policy:{policy_id}:{version}` -> rules.
  - Client: React Query for `/sessions` UI, 30s stale.
- **Indexing**: see §11.2.
- **Cleanup jobs**:
  - Idle sweeper every 60s over `active` where `idle_expires_at < now`.
  - Absolute sweeper every 5m.
  - Denylist purger every 60s.
  - Partition drop for `session_activity`/`session_history` beyond retention.
- **Query optimization**: keyset pagination on history; avoid `count(*)` over partitioned tables (use `pg_stat`).
- **Lazy loading**: `/sessions` returns envelope; device details on demand.
- **Connection pooling**: PgBouncer transaction pool; separate pool for validation path.
- **Read replicas**: validation path may read from nearest replica with LSN gate on refresh row.

Targets:
- Validation p95 < 8ms (cache hit), < 25ms (miss).
- `/sessions` p95 < 120ms.
- Cleanup lag < 60s.

---

## 16. Monitoring

Metrics:
- `sessions.active` (gauge, by type/tenant)
- `sessions.created.total`, `sessions.revoked.total{reason}`, `sessions.expired.total{cause}`
- `sessions.validate.total{decision}`, `sessions.validate.latency.ms`
- `sessions.concurrent.per_user` (histogram)
- `sessions.risk.events.total{kind, severity}`
- `sessions.devices.registered.total`, `sessions.devices.trusted.total`
- `sessions.token.reuse.total` (should be ~0)
- `sessions.api.latency.ms{route}`

Alerts:
- Token reuse > 0 in 5m (P1).
- `compromised` rate > baseline * 3 (P1).
- Idle sweeper lag > 5m (P2).
- Denylist size growth anomaly (P3).
- Validation error rate > 1% (P2).
- Impossible-travel spikes per tenant (P2).

Traces: OTel spans across ingress → validate → risk → decision; correlation id in every log line.

---

## 17. Logging & Auditing

Streams:
- **Session logs**: creation, refresh, revoke; PII-safe (no tokens, hashed IP for public logs).
- **Auth logs**: mirrored inbound events for correlation.
- **Security logs**: risk events, denials; full retention.
- **Risk logs**: signals used, scores, decisions.
- **Device logs**: registrations, trust changes, revocations.
- **Audit logs**: canonical via `log_audit()` into `audit_logs` (11); 90d hot, 2y warm, 7y cold.
- **Compliance logs**: SOC 2-relevant events tagged and exported daily to compliance bucket.

Never log: token bytes, full JTIs (use last-8 suffix), full IPs when tenant enables IP redaction (log /24 or /48 aggregate).

---

## 18. Event-Driven Architecture

Transport: `session_events_outbox` → dispatcher → bus (Phase 4: NATS/Kafka). At-least-once; idempotency keys.

| Event | Payload | Consumers |
|---|---|---|
| `session.created` | session_id, user_id, device_id, type, geo | Notifications (new-login), Analytics, Audit |
| `session.refreshed` | session_id, rotation_count | Analytics |
| `session.expired` | session_id, cause | Audit, Analytics |
| `session.revoked` | session_id, actor, reason | Notifications, Audit, Search cache purge |
| `session.compromised` | session_id, signals | Notifications (P1), Audit, Admin console |
| `session.device.registered` | device_id, user_id, ua, geo | Notifications (opt-in), Analytics |
| `session.device.trusted` | device_id, expires | Notifications, Audit |
| `session.risk.detected` | event_id, kind, severity | Notifications (>=high), Audit, Admin |
| `session.forced_logout` | scope, target, actor | Audit, Notifications |
| `session.user.logged_out` | session_id | Analytics |

Consumers must be idempotent on `(event_id)`.

---

## 19. Integration Strategy

| Module | Contract |
|---|---|
| **Supabase Auth** | `auth-event` webhook → `session-ingest`; GoTrue admin API used for server-side refresh revocation. |
| **Users / Profiles (00aj)** | Read-only cross-module: profile shows `last_seen_at`, active devices count via view. |
| **Roles / Permissions (00af/00ag)** | Role change fires `session.policy_reevaluate`; sensitive permission checks may require step-up. |
| **Teams / Orgs (00ah)** | Tenant policy resolution; workspace switch attaches `workspace_id` to session context. |
| **Notifications (08)** | Subscribes to `session.*` for new-device, compromised, forced-logout emails/push. |
| **Audit (11)** | Every state change; two-person rule for admin destructive ops. |
| **Analytics (06)** | Anonymized session events; MAU/DAU, geo/device mix. |
| **Admin (10)** | Force logout, tenant policy edit, session search. |
| **Developer APIs (09)** | API tokens exchange to service sessions; separate quota and denylist. |
| **AI Platform (15)** | Agent sessions delegated from human sessions; TTL <= parent; revoked cascades. |

Rule: no cross-module joins in app code; use views/events.

---

## 20. Testing Strategy

- **Unit**: entities (invariants, transitions), risk engine (impossible travel math, weightings), fingerprint hasher.
- **Integration**: ingest → sessions → validate paths against real Postgres + Redis.
- **Security** (OWASP ASVS §3): fixation, hijacking, rotation break, CSRF, cookie flags, timing attacks on validation.
- **Lifecycle**: state-machine tests covering every transition, including illegal ones.
- **Concurrency**: N parallel refreshes on same session must produce exactly one rotation, others must fail-safe.
- **Performance**: k6 at 10k validate/sec; sweeper at 1M rows.
- **Chaos**: Redis outage (fallback to Postgres), GoTrue webhook delay (ingest queue backpressure).
- **Regression**: golden tests on `validate_session` decisions across policy matrices.
- **Migration**: shadow ingest against prod-shaped traffic before cutover.

Coverage floor: 85% lines; 100% on `security/`, `policies/`, `services/`.

---

## 21. Scalability

- **Scale envelope**: 20M active sessions, 500M `session_activity` rows/day, 50k validate/sec peak.
- **Partitioning**: monthly RANGE on `sessions.created_at`; daily on `session_activity` and `session_history`; drop by retention.
- **Sharding path**: `user_id` hash | naturally per-user.
- **Multi-tenancy**: `tenant_id` on `sessions`, RLS gates; per-tenant policy caches.
- **Global regions**: session home region on `sessions.home_region`; validation runs at edge against nearest replica; writes route to home; Redis regional with async replication for denylist convergence.
- **Horizontal scaling**: stateless validators; workers auto-scale on queue depth; DB read replicas + PgBouncer.
- **Microservices migration**: bounded context, own schema, own events, own API surface | extract by pointing consumers at the same views/events and moving tables to `sessions_*` schema; no consumer code changes.

---

## 22. Common Anti-Patterns

| Anti-pattern | Why bad | Avoidance |
|---|---|---|
| Storing raw tokens in DB | Breach = takeover for all users | Store only JTI hashes; keep bytes in client-only cookies |
| Infinite sessions ("never expire") | Standing risk, compliance violation | Enforce absolute timeout; remember-me is bounded, revocable |
| No refresh rotation | Enables replay | Rotate on every use; detect reuse → compromise |
| Weak device tracking | Impossible to build "sign out everywhere" | First-class `session_devices` with fingerprint |
| No revocation | Can't stop takeover in progress | Denylist + admin revoke API + GoTrue call-through |
| Client-side session state as truth | Trivially forged | Server is authoritative; client caches only |
| Ambient trust ("logged in once") | Zero Trust violation | Validate every request |
| Weak audit trail | No forensics, no compliance | `log_audit()` on every transition; `session_history` append-only |
| No risk detection | Free reign for attackers | Impossible travel, new device, token reuse at minimum |
| Improper cleanup | Table bloat, slow queries | Partitioning + sweeper + drop-old |
| Session ID in URL | Leaks via referer/logs | Cookies only; never query string |
| Sharing sessions across tenants after switch | Data leak | Attach `workspace_id`; re-scope on switch |
| MFA bypass via trusted device with no expiry | Backdoor | Trust always has an expiry; MFA required to grant |

---

## 23. Enterprise Best Practices

- **Session security**: OWASP ASVS §3 fully covered; rotation, denylist, MFA step-up, device trust with expiry.
- **Zero Trust**: every request validated; no trust cached beyond signed token + short server-side TTL.
- **Architecture**: bounded context, ports/adapters, single writer per aggregate (session).
- **Performance**: cache-first with Redis, keyset pagination, partitioned time-series tables.
- **Scalability**: partitioning + read replicas + regional Redis; extraction-ready.
- **Maintainability**: OpenAPI spec pinned; contract tests block breaking changes; isomorphic zod schemas.
- **Developer experience**: local Supabase + mock GoTrue events; fixtures for common risk scenarios.
- **Operational excellence**: runbooks for token reuse spike, tenant lockdown, forced-logout at scale, Redis failover.
- **Compliance**: SOC 2 CC6.1/CC7.2, ISO 27001 A.9.4, PCI DSS 8.1.8/8.2.8, HIPAA §164.312(a)(2)(iii), GDPR Art. 32.

---

## 24. Implementation Roadmap

### Phase 1 | Foundation (Weeks 1-3)
- **Objectives**: session records materialized from GoTrue; base APIs; RLS.
- **Deliverables**: tables (sessions, session_devices, session_history, session_policies), ingest edge function, `/sessions/current`, `/sessions`, `DELETE /:id`, self-revoke, audit trigger.
- **Dependencies**: 00ae Users, 00ag Permissions, 11 Audit, GoTrue webhook access.
- **Priority**: P0. **Complexity**: M.
- **Validation**: every GoTrue login produces a session row; self can list/revoke; RLS matrix passes.

### Phase 2 | Policy & Validation (Weeks 4-6)
- **Objectives**: policy engine, `validate_session` RPC, idle/absolute sweepers, denylist.
- **Deliverables**: `session_policies`, bindings, sweeper jobs, denylist table + Redis mirror, validation middleware.
- **Priority**: P0. **Complexity**: M.
- **Validation**: idle/absolute timeouts enforced within 60s; validation p95 < 25ms.

### Phase 3 | Device & Trusted Device (Weeks 7-9)
- **Objectives**: fingerprint service, `session_devices`, trusted devices with MFA gate, remote logout UI.
- **Priority**: P0. **Complexity**: M.
- **Validation**: user can name/trust/revoke devices; trust always expires.

### Phase 4 | Risk Engine v1 & Events (Weeks 10-12)
- **Objectives**: impossible travel, new device/geo, token-reuse detection; outbox + dispatcher; notifications wired.
- **Priority**: P0. **Complexity**: L.
- **Validation**: red-team scenarios trigger correct decisions; events delivered ≥99.9%.

### Phase 5 | Enterprise Policies & SSO (Weeks 13-16)
- **Objectives**: tenant policies, IP/geo allowlists, forced-logout on policy change, SAML/OIDC session type.
- **Priority**: P1. **Complexity**: L.
- **Validation**: tenant lockdown revokes within SLO; policy versioning drives re-eval.

### Phase 6 | Scale & Regionalization (Weeks 17-20)
- **Objectives**: partitioning at scale, Redis regional replication, read replicas, k6 to 10k validate/s.
- **Priority**: P1. **Complexity**: L.
- **Validation**: SLOs held under load; failover drills pass.

### Phase 7 | Continuous & Risk-Based Auth (Weeks 21-24)
- **Objectives**: behavioral baselines, step-up on sensitive routes, WebAuthn/passkey step-up.
- **Priority**: P2. **Complexity**: M.
- **Validation**: sensitive routes challenge appropriately; false-positive rate < 2%.

### Phase 8 | AI-Powered Threat Detection (Weeks 25-28)
- **Objectives**: online anomaly scoring, feedback loop from admin dispositions.
- **Priority**: P2. **Complexity**: L.
- **Validation**: precision/recall targets on labeled test set.

### Phase 9 | Microservice Extraction (optional, Weeks 29-32)
- **Objectives**: extract sessions service behind API gateway; consumer changes = zero.
- **Priority**: P3. **Complexity**: L.
- **Validation**: blue/green; error budget preserved.

---

## 25. Future Readiness

- **Enterprise SSO**: session type + policy scope already model tenant-level rules; ingest normalizes SAML/OIDC into the same envelope.
- **MFA**: policy has `mfa_required` and `mfa_step_up_on`; validator returns `challenge_mfa`.
- **Passkeys (WebAuthn)**: treated as a step-up factor; trusted device state complements passkey binding.
- **Risk-based auth**: risk engine already central; add features without breaking API.
- **Continuous auth**: validator is per-request; add lightweight behavioral signals to risk engine.
- **AI-powered threat detection**: outbox stream + labels give training + inference pipeline.
- **Cross-region session replication**: `home_region` + regional Redis; denylist convergence via CRDT set.
- **Device trust scoring**: trust_state extensible from enum to numeric score with policy thresholds.
- **Enterprise identity federation**: SCIM-provisioned users get pre-bound policies; SSO groups map to policy bindings.
- **Future SaaS security**: hooks in place for JIT access, break-glass sessions, delegated admin sessions, and AI-agent delegated sessions with parent-child revocation cascade.

---

**End of module 00ak | Session Management.**
