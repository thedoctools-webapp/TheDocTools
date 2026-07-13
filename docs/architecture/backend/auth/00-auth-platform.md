# TheDocTools | Enterprise Authentication & Identity Platform Blueprint

Status: Phase 2 | Prompt 04 deliverable
Owners: Principal Security Architect, IAM Lead, Platform Engineering, SRE, Compliance
Target stack: NestJS + TypeScript + Prisma + PostgreSQL 17 + Redis + BullMQ; managed Postgres via Lovable Cloud today
Standards: OAuth 2.1, OIDC, RFC 7519/8725, WebAuthn L3, FIDO2, NIST SP 800-63B (AAL2/AAL3), OWASP ASVS L2, SOC 2, ISO 27001, GDPR

This document is the definitive design for the identity, authentication, and session platform. It is a blueprint, not code. Every workflow is covered; nothing is placeholder. The current Lovable Cloud app uses managed Supabase auth; this blueprint defines the target enterprise platform that Supabase Auth will either evolve into or be extended by, without breaking today's contracts.

---

## 1. Executive Summary

The Identity Platform is the single source of truth for who is signing in, from what device, into which tenant, with what factors, and how long the resulting session is trusted. It is Zero Trust: every request is verified, minimum trust is granted per hop, sessions are short and revocable, and every security event is auditable.

Design pillars
- Passwordless-first, password-tolerant. Passkeys are the default step-up; passwords stay for legacy accounts and enterprise policy.
- Provider-agnostic. Local, social, and enterprise IdPs plug in through the same domain model.
- Multi-tenant to the core. Every session carries `user_id`, `tenant_id`, and (when present) `org_id`.
- Short access tokens (5-10 min), rotating refresh tokens with reuse detection.
- Every side effect is an event, dispatched via the outbox.

---

## 2. Business Requirements

- Onboarding for individuals, teams, and enterprises with domain-verified SSO.
- Frictionless daily sign-in for consumers; policy-driven step-up for admins and payment-affecting actions.
- Enterprise buyers can enforce SSO, MFA, session TTL, IP allow-lists, and device trust per tenant.
- Compliance evidence for SOC 2, ISO 27001, GDPR DSR, and (roadmap) HIPAA and FedRAMP-Moderate.

## 3. Functional Requirements (summary)

Registration, email verification, login (password, social, magic link, OTP, passkey), MFA (TOTP, WebAuthn, backup codes), password reset and change, account recovery, session issuance and refresh, refresh-token rotation with reuse detection, device registration and trust, provider link/unlink, tenant/org invitation, session revocation (single, per device, all), account lock and unlock, security event log, admin impersonation with break-glass audit.

## 4. Non-Functional Requirements

- Availability: 99.95 percent monthly for auth read; 99.9 percent for writes.
- Latency: p95 <= 150 ms for token verify, <= 250 ms for login, <= 400 ms for refresh, <= 800 ms for OAuth callback.
- Throughput: 5k login/s peak, 50k token verify/s peak (via JWKS cache at edge).
- RPO 5 min, RTO 30 min. Cross-region async standby.
- Zero downtime rotation of signing keys and secrets.
- Compliance: SOC 2 Type II, ISO 27001, GDPR, CCPA. HIPAA-adjacent controls in place.

---

## 5. Authentication Architecture

Bounded contexts
- `identity`: users, profiles, credentials, factors, devices, passkeys.
- `sessions`: sessions, refresh tokens, revocations.
- `providers`: local, social (Google, Apple, Microsoft, GitHub via Supabase integration, LinkedIn future), enterprise (OIDC, SAML), passkey/WebAuthn.
- `authz` (out of scope here, integration only): roles, org memberships, permissions.

Ports (interfaces)
- `AuthenticationService` (login orchestrator).
- `TokenService` (mint/verify JWTs, JWKS).
- `SessionService` (session lifecycle).
- `PasswordService` (hash, verify, policy, breach).
- `PasskeyService` (WebAuthn register/authenticate).
- `OtpService` (email OTP, TOTP).
- `EmailVerificationService`.
- `AccountRecoveryService`.
- `DeviceTrustService`.
- `SecurityEventService`.
- `OAuthService` (social + enterprise OIDC).
- `SamlService` (future-ready).

Adapters
- Postgres via Prisma; Redis for rate limits, OTP cache, JWKS, and device risk cache; BullMQ for async jobs; email via Lovable transactional email; secret manager for signing keys.

Trust boundaries
- Public edge (API gateway) verifies JWT signature and expiry only.
- Application services verify tenant, role, and per-request risk.
- Sensitive actions require step-up MFA within the last N minutes (freshness claim).

---

## 6. Authentication Flow Diagrams

Every flow ends with a session (access + refresh) plus a device record. Diagrams live at `docs/architecture/backend/auth/flows/*.mmd`; sequence outlines below.

Password login
1. Client POST `/v1/auth/login` (email, password, device fingerprint).
2. Rate-limit by `(ip, email_hash)`. Argon2id verify. Check breach status.
3. If MFA enabled: return `mfa_required` challenge id; client posts factor. Else issue session.
4. Emit `LoginSucceeded` or `LoginFailed`; write security event.

Passkey login
1. Client GET `/v1/auth/passkey/options?email=` -> server returns `PublicKeyCredentialRequestOptions`, nonce cached in Redis (5 min).
2. Client POST `/v1/auth/passkey/verify` with assertion.
3. Server verifies signature against stored credential, updates counter, issues session.

Magic link
1. POST `/v1/auth/magic-link` (email). Server mints one-time token (32 bytes, single-use, 10 min TTL, IP-bound).
2. Email delivered via Lovable transactional email.
3. GET `/v1/auth/magic-link/consume?token=`. Server verifies, issues session, invalidates token.

Email OTP
- 6-digit code, 5-minute TTL, 5 attempts, exponential lockout.

Social login (Google, Apple; GitHub via Supabase integration)
1. Client -> `lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin })`.
2. Provider callback lands on public same-origin URL.
3. App consumes session from Lovable managed OAuth broker; server links or creates identity record and issues platform JWT.

Enterprise OIDC / SAML
- Tenant admin configures IdP metadata. On login, email domain matches -> redirected to IdP. On callback the platform provisions or matches the user via `just_in_time_provisioning`.

Refresh token rotation
1. Client POST `/v1/auth/token/refresh` with the rotating token (httpOnly, Secure, SameSite=Lax cookie).
2. Server locates token by hash. If revoked or already rotated -> reuse detected: revoke entire token family and force re-auth.
3. Else issue new access + refresh, mark old rotated, chain via `family_id`.

Step-up MFA
- Any endpoint annotated `@RequireFreshMfa(minutes=5)` triggers 401 with `mfa_required` if the freshness claim is stale.

Password reset
1. POST `/v1/auth/password/forgot`. Always 200 to prevent enumeration.
2. Reset token 30 min TTL, single-use, IP+UA bound (loose match).
3. `/reset-password` page consumes it via POST `/v1/auth/password/reset`.

---

## 7. Identity Domain Model

Aggregates
- User (root: `user`, entities: `email_identity`, `password_credential`, `oauth_identity[]`, `passkey[]`, `totp_factor?`, `backup_codes`).
- Session (root: `session`, entities: `refresh_token[]`, `device_binding`).
- Device (root: `device`, VOs: fingerprint, risk score, trust state).
- SecurityEvent (append-only).
- RecoveryRequest (root: request, entities: challenge, verifications).

Value objects
- `Email` (citext, RFC 5322 subset), `HashedPassword`, `TokenHash` (sha256), `Nonce`, `UserAgent`, `IpAddress`, `GeoHint`, `RiskScore`, `Fingerprint`, `Aal` (aal1/aal2/aal3), `Scope`, `TenantId`, `OrgId`.

Invariants
- One primary email per user; secondary emails allowed but not used for login until verified.
- A user has at most one active `password_credential`; history retained.
- A session belongs to exactly one user, one device, one tenant.
- Refresh token belongs to exactly one session and exactly one family; family lifetime <= 90 days.
- Backup codes are single-use, 10 per issuance, superseded on regeneration.

---

## 8. Database Schema & ERD

Schema (proposed physical schema `identity`; today implemented under `public.*`):

Core tables
- `identity.users` (id, primary_email citext unique, email_verified_at, phone, phone_verified_at, name, avatar_url, locale, status enum{active,locked,disabled,pending_deletion}, mfa_enabled bool, aal_current int, created_at, updated_at, deleted_at, deleted_by, version).
- `identity.password_credentials` (id, user_id fk, algorithm enum, hash text, params jsonb, must_change bool, breached_at, created_at, retired_at). One active per user via partial unique index `(user_id) WHERE retired_at IS NULL`.
- `identity.password_history` (id, user_id, hash, created_at).
- `identity.email_identities` (id, user_id, email citext, is_primary bool, verified_at, unique(email)).
- `identity.email_verifications` (id, user_id, email, token_hash, expires_at, consumed_at, ip, ua).
- `identity.oauth_identities` (id, user_id, provider enum, subject text, email citext, id_token_hash, access_token_ct bytea nullable, refresh_token_ct bytea nullable, linked_at, unique(provider, subject)).
- `identity.passkeys` (id, user_id, credential_id bytea unique, public_key bytea, aaguid uuid, sign_count int, transports text[], device_name text, backup_eligible bool, backup_state bool, created_at, last_used_at, revoked_at).
- `identity.totp_factors` (id, user_id unique partial where active, secret_ct bytea, algo enum, digits, period, activated_at, revoked_at).
- `identity.backup_codes` (id, user_id, code_hash, used_at nullable, issued_at).
- `identity.devices` (id, user_id, fingerprint_hash, ua, os, browser, ip_first_seen inet, ip_last_seen inet, geo_first jsonb, geo_last jsonb, trust_state enum{unknown,trusted,challenged,blocked}, risk_score int, first_seen_at, last_seen_at, revoked_at).
- `sessions.sessions` (id, user_id, device_id, tenant_id, org_id nullable, aal int, ip inet, ua, created_at, last_seen_at, expires_at, revoked_at, revoke_reason).
- `sessions.refresh_tokens` (id, session_id, family_id, token_hash unique, prev_id nullable, issued_at, expires_at, rotated_at, revoked_at, ua, ip, replaced_by nullable). Index on `(family_id, issued_at desc)`.
- `identity.recovery_requests` (id, user_id, method enum{email,backup_code,support}, status, created_at, resolved_at).
- `identity.security_events` (id, user_id, tenant_id, kind enum, severity int, ip, ua, meta jsonb, created_at) partitioned monthly.
- `identity.magic_links` (id, user_id, token_hash unique, purpose enum{login,invite,verify}, expires_at, consumed_at, ip_bound inet, ua_bound text).
- `identity.otp_challenges` (id, user_id, purpose enum, code_hash, attempts, expires_at, consumed_at).
- `identity.sso_configurations` (tenant-scoped; already present in DB): provider, metadata, mappings, jit rules.
- `identity.federated_domain_claims` (id, tenant_id, domain, verified_at) for email-domain routing to enterprise SSO.

Indexes (excerpt)
- `users(primary_email)` unique.
- `oauth_identities(provider, subject)` unique.
- `passkeys(user_id, revoked_at)` partial `WHERE revoked_at IS NULL`.
- `refresh_tokens(token_hash)` unique; `refresh_tokens(session_id)`; `(family_id, issued_at desc)`.
- `sessions(user_id, revoked_at) WHERE revoked_at IS NULL`.
- `security_events(user_id, created_at desc)` and per-tenant.
- `devices(user_id, last_seen_at desc)`.

Constraints
- CHECK: `sign_count >= 0`, `attempts >= 0`, `aal in (1,2,3)`.
- No CHECK on `expires_at > now()` (per Cloud DB rules) - enforced by triggers.
- FK cascades: within the User aggregate only (`password_credentials`, `email_identities`, `oauth_identities`, `passkeys`, `totp_factors`, `backup_codes` cascade on `users` delete). Sessions RESTRICT on `users` delete (must revoke first).

RLS strategy
- All tables tenant-agnostic at the row level for `users`; tenant-scoped views for admin surfaces.
- `sessions`, `security_events`, `refresh_tokens`: policies scoped to `auth.uid()`; admin access via `has_role('admin')` or `has_role('moderator')` SECURITY DEFINER helper.
- All GRANTs written explicitly per public-schema rules; service_role always granted.

ERD in `docs/architecture/backend/auth/erd.mmd`.

---

## 9. API Specification

Base: `/v1/auth`. All responses use Problem+JSON on error. All state-changing endpoints require `Idempotency-Key` when marked. All endpoints emit an audit event.

Public (unauthenticated)
- POST `/register` body {email, password?, name?, invite_token?} -> 201 {user_id, verification_sent:true}. Rate 5/min/ip, 20/day/email. Idempotent.
- POST `/login` body {email, password, device_fp} -> 200 {access_token, refresh cookie set} or 401 or 202 {mfa_required, challenge_id}. Rate 10/min/(ip,email).
- POST `/magic-link` body {email} -> 200. Rate 3/min/ip.
- GET `/magic-link/consume?token=` -> 302 to app with session cookie.
- POST `/otp/request` body {email, purpose} -> 200. Rate 3/5min/email.
- POST `/otp/verify` body {email, code, purpose} -> 200 or 401.
- POST `/password/forgot` body {email} -> 200 (always).
- POST `/password/reset` body {token, new_password} -> 200.
- POST `/verify-email` body {token} -> 200.
- POST `/resend-verification` body {email} -> 200. Rate 3/hour/email.
- GET `/passkey/options` params {email} -> 200 {publicKey}.
- POST `/passkey/verify` body {assertion} -> 200 session.
- GET `/oauth/:provider/start?redirect_uri=` -> 302 to provider.
- GET `/oauth/:provider/callback` -> 302 with session.
- POST `/sso/discover` body {email} -> 200 {mode: "sso"|"password", start_url?}.
- GET `/sso/:tenant/start` and `/sso/:tenant/callback` -> 302.

Authenticated (Bearer access token)
- POST `/token/refresh` (cookie) -> 200 new token pair; rotates and reuse-detects.
- POST `/logout` -> 204 revokes current session.
- POST `/logout/all` -> 204 revokes all sessions for user.
- GET `/me` -> 200 identity + factors summary.
- POST `/password/change` body {current, new} -> 200. Requires fresh MFA.
- POST `/mfa/totp/enroll` -> 200 {otpauth_uri, qr}. `/mfa/totp/activate` body {code}.
- POST `/mfa/totp/disable` -> 200. Requires fresh MFA.
- POST `/mfa/backup-codes/regenerate` -> 200 {codes}.
- POST `/passkey/register/options` -> 200 {publicKey}. `/passkey/register/finish` body {attestation}.
- DELETE `/passkey/:id` -> 204.
- GET `/sessions` -> list; DELETE `/sessions/:id` -> revoke a session.
- GET `/devices` -> list; DELETE `/devices/:id` -> revoke a device.
- POST `/providers/:provider/link` -> 302; DELETE `/providers/:provider` -> 204.
- POST `/recovery/start` and `/recovery/verify` for support-assisted recovery.
- POST `/impersonate` (admin) body {user_id, reason} -> 200 short-lived admin session (10 min, audited, banner enforced client-side).

Rate limits enforced by `RateLimitGuard` with Redis token bucket; per-endpoint override annotations.

OpenAPI spec generated into `packages/contracts` and served at `/openapi.json`.

---

## 10. Service Architecture

Application services (use cases) per port in section 5. Each is a single class with a single `execute` method; all dependencies injected as ports. Domain services encode invariants (e.g. `PasswordPolicy`, `PasskeyPolicy`, `SessionPolicy`, `RiskPolicy`). Infrastructure adapters implement ports.

Interaction rules
- Controllers depend only on application services.
- Application services never call other application services directly; they raise domain events, which handlers subscribe to.
- Cross-module calls (e.g. billing needing user profile) happen via events or contracts, never direct import.

---

## 11. Authentication Providers

Local
- Email + password (Argon2id, `m=64MB, t=3, p=2` baseline, tuned per hardware).
- Passwordless: magic link, email OTP.

Social (via Lovable Cloud managed OAuth)
- Google (default), Apple. Microsoft via OIDC enterprise config. GitHub, LinkedIn: only through the external Supabase integration route or a custom OIDC config; not natively enabled in managed Cloud today. This is stated plainly to users when they ask.

Enterprise
- OIDC discovery (Azure AD, Okta, Auth0, Keycloak, generic).
- SAML 2.0 via managed SSO tooling; ACS URL and Entity ID per tenant.
- Domain claim + JIT provisioning + attribute mapping (email, name, groups -> org roles via mapping table).

Passkey / WebAuthn
- Registration ceremony with attestation `none` by default, `direct` for admin roles.
- Sign-count enforced; cross-origin denied; origin allow-list per tenant domain.

Account linking rules
- Same verified email -> link automatically to existing user.
- Different email but same provider subject -> require login to primary account, then link.
- Unlink requires at least one remaining sign-in method.

---

## 12. JWT & Token Strategy

Access token
- JWT, RS256 or EdDSA (Ed25519 preferred where verifier support exists). 5-10 min TTL. Not stored server-side.
- Claims: `iss`, `sub` (user_id), `aud` (per app: `api`, `admin-api`, `ai-runner`), `exp`, `iat`, `nbf`, `jti`, `sid` (session id), `tid` (tenant), `oid` (org, optional), `aal`, `amr` (methods used), `mfa_fresh_until`, `scp` (space-delimited scopes), `role` (top-level), `plan` (billing plan hint), `ai` (credits summary hint), `dev` (device id).
- Audience per deployable; `aud` mismatch is a hard reject.

Refresh token
- Opaque 256-bit random; only its sha256 stored. httpOnly, Secure, SameSite=Lax cookie. TTL 30 days rolling.
- Rotation on every refresh. Reuse -> revoke entire family + emit `SecurityAlertTriggered`.
- Family lifetime cap 90 days regardless of activity.

Keys
- RSA/EdDSA key pairs stored in secret manager. JWKS endpoint at `/.well-known/jwks.json` (public).
- Two active keys during rotation (previous still verifies). Rotation quarterly, automated. Emergency rotation runbook <= 15 min.

Verification hardening (RFC 8725)
- `alg` allow-list. No `none`. No JWK-in-header. Strict `iss`, `aud`, `exp`, `nbf`, `iat` skew 60 s.

---

## 13. Session Management

- One session per (user, device). Concurrent sessions allowed; enterprise policy can cap N per user.
- Sliding window: `last_seen_at` updated per request (batched via Redis; flushed every 60 s).
- Absolute cap independent of sliding: 30 days rolling refresh, 90 days family absolute.
- Revocation: single session, per-device, all-sessions; propagates via revocation cache (Redis) with `sid` deny-list, TTL = access token max age.
- Remember-me: default on for consumer; enterprise tenant policy can disable.
- Multi-device visible in `/sessions`.

Session analytics
- Emit `SessionCreated`, `SessionRefreshed`, `SessionRevoked` to analytics via outbox.

---

## 14. Password Management

- Argon2id with per-env tuned parameters; costs updated quarterly.
- Policy: min length 12, no composition rules (NIST), reject top-100k breached passwords via k-anonymity API cache; optional HIBP check enforced by Lovable Cloud setting.
- History: last 10 hashes retained; block reuse.
- Expiration: off by default (NIST guidance); enterprise tenant policy can enable.
- Reset: single-use token, 30 min TTL, IP+UA loose match, revokes all sessions on success.
- Change: requires current password + fresh MFA; revokes all other sessions.

## 15. MFA & OTP

Factors
- WebAuthn (preferred, AAL3-capable).
- TOTP (RFC 6238), SHA-1 default for compatibility, SHA-256 optional; drift 1 step.
- Email OTP (6 digits, 5 min).
- Backup codes (10, single-use, sha256 stored).
- SMS-ready architecture (adapter port, disabled by default; SS7 risks documented).

Enrollment and step-up
- Any add/remove factor requires fresh MFA.
- Sensitive actions (billing changes, admin console, key rotation) require freshness <= 5 min.

Rate limits
- 5 attempts per 15 min per (user, factor); lockout 15 min; alert on threshold.

## 16. Passkey / WebAuthn

- RP ID = eTLD+1 of the tenant domain. Origin allow-list per RP.
- User verification `preferred` default, `required` for admins.
- Attestation `none` default; `direct` optional for enterprise.
- Discoverable credentials (resident keys) supported.
- Sign-count strictly monotonic; any regression -> credential quarantined + user notified.
- Cross-device: hybrid transport (`caBLE`) allowed; QR flow surfaced in UI.
- Recovery: at least one alternate factor required before removing last passkey unless password is present.

## 17. Device Trust

- Fingerprint = hash(UA, accept headers, screen, tz, canvas noise) with salt per tenant.
- Trust states: `unknown` -> new device email + optional step-up; `trusted` after N successful logins from same fingerprint and passing MFA; `challenged` on risk anomalies; `blocked` on confirmed abuse.
- Risk features: geo velocity, ASN reputation, UA anomaly, time-of-day pattern, failed-login history.
- Risk score 0-100; thresholds configurable per tenant.
- Trusted-device login bypasses OTP but never bypasses passkey/TOTP if enrolled and required by policy.

## 18. Security Event Architecture

- Append-only `identity.security_events` (partitioned monthly).
- Event kinds (excerpt): `login_succeeded`, `login_failed`, `mfa_challenged`, `mfa_succeeded`, `mfa_failed`, `password_changed`, `password_reset_requested`, `password_reset_completed`, `session_created`, `session_revoked`, `refresh_reuse_detected`, `device_new`, `device_trusted`, `device_blocked`, `passkey_registered`, `passkey_removed`, `provider_linked`, `provider_unlinked`, `impersonation_started`, `impersonation_ended`, `sso_provisioned`, `suspicious_activity`.
- Every event carries: user_id, tenant_id (if known), ip, ua, geo, risk_score, request_id, correlation_id, meta jsonb.
- Retention: 400 days hot, 7 years cold for auth-relevant events.

## 19. Event-Driven Design

Domain events (per section 5) published via outbox in the same transaction as the state change. Integration events consumed by:
- Notifications: send login alert, new device email, password change email, MFA change email, suspicious activity email.
- Analytics: session and provider dashboards.
- Billing: `UserRegistered` -> create default plan.
- Audit: mirror to `audit.audit_logs`.
- AI credits: `UserRegistered` -> allocate free tier credits.

Retry: exponential backoff, 5 attempts, then DLQ; on-call alarm at 3 DLQ entries in 10 min.

## 20. Background Jobs

- `cleanup_expired_tokens` (hourly): purge magic links, OTP challenges, refresh tokens past family cap.
- `cleanup_expired_sessions` (hourly).
- `cleanup_verifications` (daily).
- `risk_recompute` (per user, event-driven).
- `send_login_alert` (event-driven).
- `audit_archive` (nightly): move old partitions to cold storage.
- `key_rotation_check` (daily).
- `password_breach_recheck` (weekly): re-check active users against updated breach corpus; flag `must_change`.

Idempotency via `ops.idempotency_keys` and job payload dedup keys.

## 21. Notifications

Channels: email (primary), in-app, webhooks (enterprise), SMS (adapter, disabled), push (adapter, mobile roadmap).

Templates
- Welcome, verify email, password reset, password changed, MFA enabled/disabled, backup codes regenerated, new device detected, new location detected, suspicious activity, session revoked, admin impersonation started.

Per-tenant branding via `tenant_themes`. Localized per user locale. Auth email templates scaffolded through the Lovable auth email flow when custom sender domain is configured.

## 22. Security Controls

OWASP ASVS L2 mapping maintained in `docs/security/asvs-map.md`. Highlights:

- V2 Authentication: Argon2id, breach check, MFA, WebAuthn, rate limits, lockout.
- V3 Session Management: rotating refresh, revocation cache, absolute TTL, httpOnly/Secure/SameSite, CSRF double-submit + Origin check on state-changing non-Bearer requests.
- V4 Access Control: RBAC via `authz.user_roles`; ABAC via policies (integration point only).
- V6 Cryptography: RS256/EdDSA JWT; AES-256-GCM for secret_ct columns; envelope encryption for stored provider tokens.
- V7 Error Handling and Logging: Problem+JSON, no stack traces in production, structured logs with request_id and correlation_id.
- V8 Data Protection: TLS 1.3 only; HSTS 1 year with preload; CSP strict on auth routes; no third-party JS on `/login` and `/reset-password`.
- V9 Communication: mTLS optional for enterprise webhooks.
- V10 Malicious Code: SRI on CDN scripts (none used on auth pages).
- V11 Business Logic: idempotency, replay protection, sequential MFA challenge invalidation.
- V13 API: OpenAPI, contract tests, versioned endpoints.
- V14 Config: secrets never in git, key rotation runbook.

Attack countermeasures
- Credential stuffing: per-(ip, email_hash) throttle, ASN throttle, device fingerprint throttle, breach password rejection, adaptive step-up.
- Session fixation: session id regeneration on privilege boundary crossings (login, MFA success, provider link).
- Token theft: rotation with reuse detection; short access TTL; device binding via `dev` claim.
- Phishing: passkeys default; magic link tokens bound to requester network (loose); email includes originating IP and geo.
- Enumeration: constant-time compares; uniform responses on `/register`, `/password/forgot`, `/otp/request`.

## 23. Monitoring & Observability

Metrics (RED + custom)
- Requests, errors, duration per endpoint.
- Login success rate, MFA challenge rate, MFA success rate, refresh reuse rate.
- New-device rate, blocked-device rate, geo-velocity anomalies.
- JWKS fetch success/latency.
- Session TTL distributions; refresh interval distribution.

Logs: structured JSON with request_id, user_id (hashed if sensitive), tenant_id, event kind. Sinks: Loki + Sentry (errors) + immutable audit sink.

Traces: OTel spans across auth service, token service, session service, notification adapters.

Dashboards: `ops/dashboards/auth.json`. Alerts: `ops/slo/auth.yml`.

Key SLOs
- Login success (excluding user error): 99.5 percent monthly.
- Token verify p95 <= 150 ms.
- Refresh reuse false positive rate <= 0.01 percent.

## 24. Testing Strategy

- Unit: 95 percent line, 100 percent branch on `domain/policies/*`.
- Integration: Testcontainers Postgres + Redis; every service exercised end-to-end.
- API: supertest suites for every endpoint incl. error paths.
- OAuth flow tests: mock provider (Google, Apple, generic OIDC, SAML).
- JWT tests: RFC 8725 attacks (alg none, kid confusion, JWK injection, expired/nbf).
- Passkey tests: registration+authenticate with virtual authenticator, sign-count regression, wrong-origin rejection.
- MFA tests: TOTP drift, backup code single-use, lockouts.
- Security: property-based fuzz on token validators; ZAP baseline on auth routes; semgrep + gitleaks in CI.
- Load: k6 profile for login and refresh at 3x peak; soak 24 h.
- Contract: Pact for public endpoints and events.
- Penetration test checklist maintained; annual third-party pentest.

## 25. Deployment Considerations

- Auth service deployed as part of `apps/api`; can be extracted to `apps/auth` when volume warrants.
- JWKS cached at edge with 5-min TTL; publish new key 24 h before use.
- Rolling deploys; migrations Expand/Migrate/Contract.
- Multi-region: reads local, writes to primary region; sticky by tenant during rollout.
- DR: cross-region async standby; monthly restore test; RPO 5 min, RTO 30 min.

## 26. Documentation

- Architecture overview (this doc).
- Flow diagrams: `docs/architecture/backend/auth/flows/*.mmd`.
- ERD: `docs/architecture/backend/auth/erd.mmd`.
- API: OpenAPI in `packages/contracts` + guided walkthroughs.
- Admin guide: tenant SSO setup, session policy, IP allow-lists.
- Developer guide: adding a provider, adding a factor, adding a scope.
- User guide: how to add a passkey, how to recover an account.
- Runbooks: key rotation, revoke-all incident, credential-stuffing attack response, SSO outage, breached-password mass reset.
- Changelog: semantic; breaking changes gated by contract tests.

## 27. Architecture Decision Records (index)

- ADR-AUTH-001: Passkeys default, passwords tolerated.
- ADR-AUTH-002: Short access tokens + rotating refresh with reuse detection.
- ADR-AUTH-003: RS256/EdDSA asymmetric JWTs; JWKS at well-known endpoint.
- ADR-AUTH-004: Argon2id with tuned costs; no composition rules; HIBP enabled.
- ADR-AUTH-005: Outbox for all auth integration events; no direct cross-context calls.
- ADR-AUTH-006: Device fingerprint + risk score, not IP-only trust.
- ADR-AUTH-007: Tenant-domain-claim routing to enterprise SSO.
- ADR-AUTH-008: WebAuthn is the primary step-up; TOTP is the compatibility factor.
- ADR-AUTH-009: Refresh reuse revokes token family, not just the offending token.
- ADR-AUTH-010: All PII/tokens stored hashed or encrypted at rest; provider tokens envelope-encrypted.

## 28. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Credential stuffing | High | High | Adaptive throttle, breach check, passkey nudge, MFA enforcement |
| Session token theft via XSS | Medium | High | httpOnly + Secure + SameSite + strict CSP + no third-party JS on auth |
| Refresh token replay | Medium | High | Rotation + reuse detection + family revoke |
| Enterprise SSO misconfig | Medium | Medium | Guided setup + metadata validation + JIT preview |
| Passkey lockout | Low | High | Mandatory alternate factor before last passkey removal |
| Signing key compromise | Low | Critical | Dual-key rotation, HSM roadmap, emergency runbook |
| Email deliverability | Medium | Medium | Managed sender + verified custom domain + fallback OTP methods |
| Rate limiter dependency (Redis) | Low | Medium | Fail-closed for auth writes, fail-open with alerts for reads |
| Impersonation abuse | Low | Critical | Break-glass with reason, banner, short TTL, audit + notification to target |
| GDPR erasure conflicts with audit | Medium | Medium | Pseudonymize user_id in audit after erasure; retain hashes only |

## 29. Production Readiness Checklist

- [ ] All endpoints have OpenAPI, Pact, unit + integration + e2e tests.
- [ ] JWKS rotation runbook tested in staging in last 90 days.
- [ ] Refresh reuse test proven in staging; alert wired.
- [ ] Argon2id parameters measured against target hardware.
- [ ] Breach password check enabled and cached.
- [ ] Rate limits configured per endpoint; verified via load test.
- [ ] All security events wired to notifications and analytics.
- [ ] All GRANTs + RLS in place on `identity.*` and `sessions.*`.
- [ ] Backups and PITR verified; DR drill within 90 days.
- [ ] SLOs and dashboards live; on-call runbooks published.
- [ ] SOC 2 evidence captured (access reviews, change management, incident logs).
- [ ] Third-party pentest scheduled annually; findings tracked to closure.
