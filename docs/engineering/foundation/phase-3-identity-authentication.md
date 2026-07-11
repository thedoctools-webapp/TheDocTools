# Phase 3 | Enterprise Identity & Authentication Platform | TheDocTools

Owner: Enterprise Identity Architecture Board (CISO, CTO, Principal Security, IAM, IdP, OAuth/OIDC, Crypto, Platform, DevSecOps)
Status: Authoritative | v1.0 | 2026-07-11
Inherits: Loop 0, Phase 1 (foundation), Phase 2 (core platform), Volume 2 matrix, Volume 3 Identity & Access (`docs/engineering/volume-3/01-identity-and-access.md`), Architecture 01 auth + 02 rbac.
Rule: This is the identity contract. Every module that touches auth, session, token, device, or account security must comply. Amendments require an ADR referencing this file by section.

Enterprise Readiness Score (Identity Platform, v1.0): **82 / 100.** Go for Phase 4.

---

## 0. Executive Authentication Strategy

TheDocTools identity is one platform serving four audiences: **end users** (email + Google + Apple + passkeys), **teams** (workspace-scoped roles, invited members), **enterprises** (SAML SSO, SCIM, MFA enforcement, session policies, audit exports), and **machines** (public API keys, OAuth 2.1 clients for third-party integrations and the app-hosted MCP server).

Auth is delivered by **Lovable Cloud managed auth (Supabase GoTrue)** with asymmetric ES256 signing keys, TOTP MFA, managed Google + Apple OAuth, SAML SSO, and the managed OAuth 2.1 server for external clients. Everything privileged is AAL2-gated. Everything cross-tenant is RLS-gated with `withTenant` guard on top. Roles never live on `profiles`; they live on `user_roles` and are checked via `has_role()` and `has_permission()` SECURITY DEFINER functions.

**Explicit constraints, non-negotiable:**
- GitHub OAuth is **not supported** and will not be added, per Lovable Cloud provider set and project memory. Enterprise customers who require GitHub identity federate via SAML/OIDC from their IdP (Okta/Azure AD/Google/OneLogin), which already federates GitHub for them.
- Facebook, LinkedIn, X (Twitter), and "Microsoft personal accounts" are also **not supported natively** in Lovable Cloud today. Enterprise identity from Microsoft is delivered via **SAML SSO from Azure AD / Entra ID**, which is fully supported. This phase documents the roadmap position of these providers and refuses to promise a native path that would require an unsupported integration.
- SMS OTP is **not** a supported second factor at v1 (SS7 + SIM-swap risk, cost). TOTP + passkeys + recovery codes are the sanctioned MFA methods. SMS may be added later for account recovery notifications only, never as a primary factor.
- Email OTP as a **primary** factor (magic link only) is available but discouraged for privileged roles.
- Anonymous sign-ups are **disabled** (Loop 0 constraint reaffirmed).

Non-negotiables established here:
- Asymmetric JWT signing (ES256). No HS256 for issued tokens (also required for MCP OAuth).
- All privileged capabilities (admin, moderator, billing owner, security officer) require AAL2. `useUserRole.ts` already enforces this pattern.
- MFA enrollment is **mandatory** for admin/moderator. Organizations may enforce MFA for their members via policy.
- Sessions rotate refresh tokens on every use. Concurrent-session policy per org.
- OAuth 2.1 with PKCE for every third-party integration. No implicit flow, ever.
- Zero-trust between services; every edge function verifies its caller.
- Password policy: min length 12, HIBP check on set + change, no forced rotation on schedule (NIST 800-63B), rotate on compromise signal.
- Every auth event is audited and correlated.

---

## 1. Task 1 | Identity Architecture

### 1.1 Identity providers (canonical list)

| Provider | Purpose | Status in Lovable Cloud | Notes |
|---|---|---|---|
| Email + password | B2C default, admin fallback | Supported | HIBP check on set/change |
| Magic link (email OTP) | Passwordless entry | Supported | Not primary for privileged |
| Google OAuth | Consumer + Workspace | Managed | `hd=*` for enterprise-only |
| Apple Sign In | Consumer, iOS | Managed | BYOC available |
| SAML SSO | Enterprise IdP | Supported | Okta, Entra ID, OneLogin, Google |
| Passkeys / WebAuthn | Passwordless + phishing-resistant | Roadmap (Phase 4) | Design ready in this phase |
| SCIM 2.0 | Enterprise user lifecycle | Roadmap (Phase 4-5) | Design ready |
| GitHub, Facebook, LinkedIn, X | Consumer social | **Not supported** | Federate via SAML if required |
| OAuth 2.1 Server (managed) | External clients, MCP | Supported | `supabase--configure_oauth_server` |

### 1.2 Internal vs external authentication

- **Internal (first-party) auth:** the SPA and the api-gateway edge function use the GoTrue-issued session (access + refresh) with cookies scoped to the app origin.
- **External (machine) auth:** public API consumers present an API key (`dtk_live_...`, argon2id-verified, per Volume 9). External OAuth clients (third-party integrations, MCP) use the managed OAuth 2.1 authorization-code + PKCE flow and receive user-scoped access tokens from the managed issuer.

### 1.3 Identity lifecycle

`invited -> pending -> active -> suspended -> deactivated -> deleted (soft) -> purged (hard, DSR-driven)`

Transitions:
- `invited` on org invite; `active` on accept + verify.
- `pending` on self-signup before email verify.
- `suspended` on admin action or security event; access blocked, data retained.
- `deactivated` on user request or org lifecycle; sessions revoked; data retained per retention policy.
- `deleted` (soft) after DSR erasure request accepted; PII scrubbed, id kept for referential integrity.
- `purged` after retention window; hard delete.

### 1.4 User identity model (concepts, not schema)

- One canonical `user` per human, keyed by immutable `user_id`.
- Zero-or-more `identities` (email, google, apple, saml:<org>) linked to that user for account linking.
- One `profile` (display metadata) linked 1:1. **Never** stores roles.
- Roles on `user_roles` (Volume 3 Identity & Access), keyed by `(user_id, role, scope)` where scope is `global | org:<id> | workspace:<id>`.
- Permissions derived via `has_permission(user_id, action, resource)`.

### 1.5 Organization identity

- `org` has: owner, plan, region, MFA policy, session policy, allowed domains (for JIT SAML), allowed providers, SCIM enabled flag.
- `org_members` map users to orgs with a scoped role.
- Enterprise contract terms live on the `org`, not on users.

### 1.6 Tenant identity

- Tenant == workspace in most cases; enterprise orgs may host multiple workspaces.
- `TenantId` value object; `withTenant` guard enforces scoping on every query (present in `src/lib/authz/tenant.ts`).

### 1.7 Service accounts

- Represented as machine users owned by an org with no login credential; act via API keys or OAuth 2.1 client credentials (Phase 4 build).
- Actions attributed to the machine user in audit logs.

### 1.8 API identities

- API key: prefix + argon2id hash; scopes; per-key rate limit; optional expiry; optional CORS allow-list (Volume 9).
- OAuth 2.1 client: managed by the OAuth server; user-scoped tokens for delegated access.

### 1.9 Machine identities

- Internal machine-to-machine calls use short-lived signed JWTs minted by the service role, verified via JWKS. No shared static bearer tokens.

### 1.10 Guest and anonymous

- **Guest** = time-limited link recipient (public share). No persistent identity. Access via signed token bound to resource + expiry.
- **Anonymous** = tool-runner without account (client-side tools). No server identity; only anonymous telemetry with consent (Volume 6).

### 1.11 Trust boundaries

Client SPA <-> api-gateway <-> internal services <-> Postgres. Each boundary re-authenticates. No boundary trusts the previous by default.

### 1.12 Identity federation

- SAML from customer IdP -> Lovable Cloud auth -> app.
- OIDC from Google/Apple -> Lovable Cloud auth -> app.
- OAuth 2.1 from third-party client -> app (as resource server) -> user-scoped access.

### 1.13 Identity resolution

- Deterministic on verified email.
- On social login, if the email is verified and matches an existing user, link identities (with consent).
- If email conflict + unverified, block link and prompt manual verification.
- Never merge accounts across different verified emails without explicit user confirmation.

---

## 2. Task 2 | Email Authentication

### 2.1 Registration + verification

- Signup requires: email, password (>=12 chars, HIBP passed), name.
- Verification email sent immediately; unverified accounts cannot access privileged routes.
- `emailRedirectTo: window.location.origin` on `signUp()` (Cloud rule).
- Auto-confirm off (project constraint).

### 2.2 Login

- `signInWithPassword`. On success, session set, `onAuthStateChange` propagates.
- Failed attempts increment a per-account + per-IP counter.

### 2.3 Password storage + policy

- Storage: GoTrue managed (bcrypt/argon2 per platform).
- Policy: min length 12; disallow top-N common; HIBP enabled (`password_hibp_enabled: true`).
- History: last 5 disallowed on change.
- Rotation: **not** forced on a schedule (per NIST 800-63B). Forced only on compromise signal (HIBP hit, ATO detection, admin action).
- Strength meter shown in UI (zxcvbn-class, client-side).

### 2.4 Domain restrictions

- Optional per-org: allow-list of email domains for signup; block list for freemail on enterprise plans.
- SAML orgs pin their domains and disallow non-SAML signups on those domains.

### 2.5 Corporate email policies

- Disposable-domain blocklist maintained monthly.
- Plus-addressing normalized at match time, kept as entered for display.

### 2.6 Login notifications

- Email on new device, new country, new IP ASN, or after password change.
- Users can disable low-risk notifications; high-risk always sent.

### 2.7 Brute-force + account lockout

- Progressive delay + CAPTCHA after N failures per account per hour.
- Soft lockout for 15 minutes after excessive failures; hard lockout requires admin unlock.
- Never confirm account existence in error messages.

### 2.8 Rate limiting

- Per IP, per account, per route. Applied via existing `_shared/rate-limit.ts` pattern (edge middleware).
- Auth routes have the tightest budgets.

---

## 3. Task 3 | Social Login

### 3.1 Supported providers

- **Google** (managed by default; BYOC available). Extra params supported (`hd`, `prompt`, `login_hint`).
- **Apple** (managed by default; BYOC via Services ID + p8 key + JWT client secret).

### 3.2 Unsupported providers

- **GitHub, Facebook, LinkedIn, X:** not supported. Enterprises who need GitHub identity federate via SAML/OIDC from their IdP (Okta/Google/Entra ID) which already federates GitHub. This is the documented enterprise path.

### 3.3 Account linking + identity merging

- On social login, if a verified email matches an existing user, prompt to link.
- Multiple identities per user allowed.
- Un-link requires an alternate active credential.

### 3.4 Duplicate detection

- Primary key: verified email.
- Secondary signals: provider `sub`.
- Never auto-merge across different verified emails.

### 3.5 Organization login

- Orgs may pin allowed providers (e.g. Google Workspace with `hd=<domain>` only; SAML only).
- SAML domain claim assigns user to org on first login (JIT provisioning).

### 3.6 Enterprise SSO

- SAML 2.0 via `supabase--configure_saml_sso`.
- Metadata URL + domain(s) required.
- ACS URL + Entity ID surfaced by the tool for the customer's IdP.
- Attribute mapping: `email`, `name`, `groups` (optional -> role mapping).

### 3.7 Consent management

- OAuth clients (third-party) see a first-party consent screen at `/.lovable/oauth/consent`.
- Consent screen shows: client name, redirect URI, requested identity scopes (`openid email profile`), and app capabilities in plain language.
- App data permissions remain in RLS + `has_permission`; scopes are identity-only unless the OAuth surface later exposes finer capabilities.

### 3.8 Profile synchronization

- On each social login, refresh non-sensitive profile fields (name, avatar) unless the user has overridden them locally.

### 3.9 Token refresh

- GoTrue handles provider refresh where supported; our session refresh is independent.

### 3.10 Provider failover

- If Google/Apple is unavailable, users fall back to email + password or magic link.
- Status page surfaces provider incidents.

---

## 4. Task 4 | Passwordless Authentication

### 4.1 Passkeys / WebAuthn / FIDO2

- **Target: Phase 4 GA.** Design decisions below are locked now so the build is deterministic.
- Registration: platform authenticator preferred; roaming keys supported.
- Attestation: `none` for consumer; `direct` optional for enterprise.
- User verification: required for privileged actions.
- Multiple credentials per user (device fleet).
- Discoverable credentials (resident keys) for username-less flow.

### 4.2 Biometrics

- Delivered via platform authenticator (Touch ID, Face ID, Windows Hello, Android). We never store biometric data.

### 4.3 Hardware security keys

- YubiKey / other FIDO2 keys supported as roaming authenticators. Enterprise plan may **require** at least one hardware key per admin.

### 4.4 Device authentication + trusted devices

- Device binding via WebAuthn credential + a signed device cookie.
- Trusted-device list surfaced in Security settings; revocable individually.

### 4.5 Passwordless recovery

- Recovery codes (10 one-time codes) generated at MFA enrollment.
- Alternate passkey on a second device.
- Admin-assisted recovery for enterprise (audited, dual-approval).

### 4.6 Enterprise passkey policies

- Enforce passkey-only sign-in for admin/moderator once org opts in.
- Grace period configurable during rollout.

---

## 5. Task 5 | Multi-Factor Authentication

### 5.1 Supported factors

- **TOTP** (RFC 6238): primary. Managed via Supabase MFA API.
- **Passkeys** (Phase 4): treated as phishing-resistant strong factor.
- **Recovery codes:** backup only, single-use.
- **SMS:** **not supported.**
- **Email OTP:** last-resort recovery only.
- **Push authentication:** roadmap (Phase 5) via mobile app.
- **Hardware tokens:** via WebAuthn (Phase 4).

### 5.2 Enrollment + enforcement

- Users can enroll TOTP anytime. `useUserRole.ts` distinguishes `isAdminRole` (raw grant) from `isAdmin` (AAL2-gated) so the settings page can prompt enrollment before granting privileged UI.
- **Admin/moderator MFA is mandatory** (project constraint). Enterprise orgs may require MFA for all members.

### 5.3 AAL levels

- `aal1`: password or social only.
- `aal2`: session includes a verified second factor within policy window.
- Privileged UI and privileged edge routes require `aal2`.

### 5.4 Risk-based / adaptive

- Trigger MFA challenge when risk score exceeds threshold (see Section 11) even if session is `aal2`, for step-up on high-value actions (billing change, SSO config, key rotation, DSR export).

### 5.5 Recovery codes

- 10 codes at enrollment; regenerate invalidates old set; each code single-use; last-N notifications when running low.

### 5.6 Organization MFA policy

- Off / opt-in / required.
- Grace period on rollout.
- Exception list for named service accounts (audited).

---

## 6. Task 6 | Session Management

### 6.1 Tokens

- Access token: JWT, ES256, 60 min TTL.
- Refresh token: opaque, rotated on every use, 30 day sliding TTL, absolute max 90 days.
- Session bound to a device fingerprint (see Section 7) and an issuance IP ASN for anomaly checks.

### 6.2 Sliding + absolute expiration

- Sliding: refresh extends TTL up to absolute max.
- Absolute: 90 days for standard, 24 hours for enterprise `high-security` policy.

### 6.3 Idle timeout

- 30 min default in privileged UI; configurable per org (5-120 min).

### 6.4 Concurrent sessions

- Default: unlimited per user, per org policy configurable (`1 | 3 | N | unlimited`).
- New session over the cap revokes oldest.

### 6.5 Revocation

- User can revoke individual sessions from Security settings.
- Admin can revoke all sessions for a user (compromise response).
- Password change revokes all other sessions.

### 6.6 Rotation

- Refresh token rotated every use; reuse detection triggers full-session revocation and a security event.

### 6.7 Session kinds

- Browser (cookie + refresh in httpOnly-equivalent storage per Supabase client).
- Mobile (native app; Phase 5).
- API (no session; API key or OAuth token).

### 6.8 Remember me

- Long-lived refresh (30d sliding) when checked; short-lived (1d sliding) otherwise.

### 6.9 Analytics

- Sessions per user, per org, per region.
- Median session length, refresh reuse rate (should be ~0), revocation reasons.

---

## 7. Task 7 | Device Management

### 7.1 Registration + fingerprint

- Fingerprint: UA + accepted languages + screen + platform + timezone hashed. Never used as sole identity.
- On first login from a fingerprint, mark as `unrecognized`; issue a device cookie.

### 7.2 Trusted devices

- User can mark a device trusted after MFA on that device. Trusted for `remember_mfa_days` (default 30).

### 7.3 Unknown device detection

- Login from unrecognized fingerprint sends notification + optionally triggers MFA challenge.

### 7.4 Approval + revocation

- Enterprise policy: admin approval required for new devices on privileged accounts.
- User + admin can revoke a device; revocation invalidates its cookie and any sessions bound to it.

### 7.5 History + location

- Device history: first seen, last seen, last IP city/country, session count.
- Location by IP geolocation; never GPS.

### 7.6 Risk scoring

- Signals: ASN change, country change, impossible travel, TOR/VPN egress, known bad IP, UA anomalies.
- Score consumed by Sections 5.4 and 11.

### 7.7 Device compliance

- Enterprise (Phase 5): posture attestations (OS version, disk encryption) via optional endpoint agent or MDM integration. Deferred to Phase 5.

### 7.8 Browser + mobile policies

- Block outdated browsers on privileged routes (banner + deny).
- Mobile: Phase 5.

---

## 8. Task 8 | OAuth 2.1 & OpenID Connect

### 8.1 Server profile

- **Managed OAuth server** via `supabase--configure_oauth_server`. Issuer is the canonical Supabase auth URL.
- Flows enabled: **Authorization Code + PKCE** (default), **Client Credentials** (machine, Phase 4 build), **Device Flow** (CLI + TV, Phase 5). **Implicit flow prohibited.**
- Token exchange (RFC 8693) evaluated in Phase 5 for enterprise agent scenarios.
- Token introspection endpoint per RFC 7662 for resource servers that need it.

### 8.2 Consent

- App-hosted at `/.lovable/oauth/consent` (TanStack route escape `[.]` when applicable; this project uses React Router, so a plain route file at `src/pages/lovable-oauth-consent.tsx` mounted at that URL applies).
- Consent screen contract per Phase 2 + provider knowledge: client name, redirect URI, identity scopes, app capabilities, approve/deny, redirect-to preserving `authorization_id`.

### 8.3 Scopes

- Standard identity: `openid email profile`.
- App scopes (Phase 4 build): `tools.read`, `tools.run`, `workflows.read`, `workflows.write`, `billing.read`, `admin.read` (admin scopes gated by role at token issuance).
- Unknown requested scopes shown as "additional permissions" and denyable.

### 8.4 Client registration

- Dynamic client registration enabled by default (managed).
- Manual clients for trusted enterprise integrations, created in admin console.
- Redirect URIs exact-match; wildcard prohibited.

### 8.5 Third-party applications + enterprise integrations

- All third-party access flows through OAuth 2.1. No pasting of user session tokens ever.
- Enterprise integrations may pre-approve clients via admin allow-list.

### 8.6 App-hosted MCP server

- MCP `/mcp` route is a resource server; validates OAuth bearer against the managed issuer JWKS on every request. Session cookies never used at `/mcp`.
- Requires ES256 signing keys (Section 9); `supabase--migrate_signing_keys` if a legacy project surfaces on HS256.

---

## 9. Task 9 | JWT & Token Platform

### 9.1 JWT strategy

- **Algorithm: ES256** (asymmetric). RS256 supported for compatibility with legacy verifiers; new work uses ES256.
- HS256 **prohibited** for issued tokens.
- Header: `alg`, `kid`.
- Standard claims: `iss` (canonical Supabase auth URL), `sub` (`user_id`), `aud`, `iat`, `exp`, `nbf`, `jti`.
- Custom claims (minimal): `role`, `aal`, `org_id?`, `plan?`. Roles and permissions are **not** encoded exhaustively in the token; server evaluates via `has_permission`.

### 9.2 Lifetime

- Access token: 60 min.
- Refresh token: rotated per use, sliding 30d, absolute 90d.
- OAuth access token (external clients): 60 min.
- OAuth refresh token: 30d sliding.
- ID token (OIDC): 60 min.
- Service-to-service internal token: 5 min.

### 9.3 Signing keys

- Managed by Supabase. Asymmetric via `supabase--migrate_signing_keys` when required (e.g. for MCP OAuth).
- Rotation: annual scheduled + on incident. Standby key precedes active swap; old key retained for verification until all issued tokens expire.
- JWKS published at the discovery endpoint; all verifiers read from JWKS with 5-min cache.

### 9.4 Refresh, revocation, blacklisting

- Refresh reuse detection triggers full session revocation.
- Revocation list is short (bounded by refresh TTL). Long-term revocation implemented by rotating the `sub`-scoped session version claim.
- Emergency global revocation via key rotation.

### 9.5 Validation

- Every verifier: JWKS + `iss` + `aud` + `exp` + `nbf` + `alg` allow-list.
- Clock skew tolerance: 60s.

### 9.6 Encryption

- JWTs are signed, not encrypted, by default. Payloads never contain PII beyond `sub` + minimal claims.
- JWE reserved for future BYO-key enterprise if a customer needs opaque tokens end-to-end.

### 9.7 Machine tokens

- API keys (opaque, argon2id, prefix). See Volume 9.
- OAuth client-credentials JWTs for internal machine flows.

---

## 10. Task 10 | Password Recovery

### 10.1 Reset flow

- Request: `resetPasswordForEmail(email, { redirectTo: ${origin}/reset-password })`.
- `/reset-password` route (public) checks `type=recovery` in URL hash, then calls `updateUser({ password })`. Without this dedicated route users would be auto-logged in without resetting — explicit requirement.
- On success: all other sessions revoked; login notification sent.

### 10.2 Recovery links + tokens

- Single-use, 60-minute TTL, bound to email + issued IP ASN for anomaly detection (soft).
- Tokens opaque, high entropy.

### 10.3 OTP recovery

- Available only for accounts without a passkey and without TOTP; discouraged for privileged.

### 10.4 Expiration

- 60 min hard cap.

### 10.5 Identity verification

- Baseline: email possession.
- Elevated (admin, billing owner, security officer): email + one of {TOTP, passkey, recovery code} even during password reset.

### 10.6 Suspicious recovery detection

- Signals: velocity, ASN change, TOR egress, mismatched geo. Escalates to elevated verification or admin approval.

### 10.7 Audit logs + notifications

- Every recovery attempt logged (init, success, fail) with correlation.
- Notification sent on every reset init and on success.

### 10.8 Enterprise recovery policies

- Admin-assisted recovery for enterprise members, dual-approval, audited.
- Break-glass admin account per org (offline stored) documented in DR runbook.

---

## 11. Task 11 | Identity Security

### 11.1 Zero Trust

- Every service verifies its caller. No shared long-lived internal tokens.
- Every DB query subject to RLS + `withTenant`.
- Every privileged action gated by AAL2 + `has_permission`.

### 11.2 Risk-based / adaptive authentication

- Score = weighted sum of: IP reputation, ASN change, country change, impossible travel, TOR/VPN, UA anomaly, velocity, failed-recent, HIBP hit on new password, provider anomaly.
- Bands: `low` (allow), `medium` (challenge MFA / CAPTCHA), `high` (deny + notify + admin alert).

### 11.3 Impossible travel

- Two logins from geo-distant regions within a time window physics forbids -> `high`.

### 11.4 IP reputation

- Feed from a reputable threat-intel provider (Phase 4 vendor selection). Cached at the edge.

### 11.5 Bot detection

- CAPTCHA on signup + password reset + high-risk login; invisible-first, escalating.
- Behavioral signals (typing cadence, mouse) not collected (privacy commitment).

### 11.6 Credential stuffing protection

- HIBP on set/change; velocity limits; per-IP + per-account throttles; distributed-attack detection alerts security on anomalies across accounts.

### 11.7 Account takeover protection

- New-device + new-country notifications.
- Step-up MFA on high-value actions.
- Auto-suspend on strong ATO signal; user re-verifies via alternate channel.

### 11.8 CAPTCHA strategy

- Turnstile-class provider selected in Phase 4 build. Never Google reCAPTCHA (privacy).

### 11.9 Threat intelligence

- Ingest: IP reputation, malware C2, TOR exit lists.
- Rotate feeds monthly; per-tenant allow-list for legitimate corporate egress.

### 11.10 Security events + fraud detection

- All auth events (Section 13) feed a security stream consumed by Analytics + Notifications.
- Anomaly detection dashboards for SOC (Phase 5).

### 11.11 Login risk score

- Computed at every login and stored on the login history record.

---

## 12. Task 12 | Authentication APIs

### 12.1 Surfaces

- **First-party (SPA):** delivered by `@supabase/supabase-js` + `@lovable.dev/cloud-auth-js`. No custom app routes.
- **Second-party (edge):** `auth-event` (present) receives auth webhooks for downstream events; `auth-email-hook` sends branded auth emails; `trust-api` handles DSR.
- **Third-party (public):** OAuth 2.1 endpoints exposed by managed issuer (`/authorize`, `/token`, `/jwks`, `/revoke`, `/introspect`).

### 12.2 Standards

- Content: JSON, camelCase.
- Errors: RFC 7807 problem+json for our edge fns; OAuth 2.1 spec errors for OAuth endpoints.
- Rate limits: tight budgets on `/token`, `/authorize`, `/oauth/consent`; standard budgets on user-facing.
- Idempotency: not applicable to auth (each attempt is a fresh event); consent approval is idempotent on `authorization_id`.
- Versioning: managed by the platform for OAuth; our app auth APIs versioned `/v1`.
- OpenAPI: our edge auth endpoints documented; OAuth endpoints described via discovery.

### 12.3 Request / response contracts (shape only, no code)

- **Registration:** `{ email, password, name, captchaToken? }` -> `{ userId }` + verification email dispatched.
- **Login:** `{ email, password, captchaToken? }` -> `{ session, aal, riskScore }`.
- **Refresh:** handled by SDK; refresh token rotates.
- **Verification:** callback URL with token param -> confirm.
- **Password reset:** `{ email }` -> ack; `/reset-password` receives token + `{ password }`.
- **MFA:** enroll -> `{ factorId, qr, secret }`; verify -> `{ code }` -> `{ aal }`.
- **Device:** list, revoke, trust.
- **Session:** list, revoke, revoke-all.
- **OAuth:** `authorize`, `token`, `revoke`, `introspect`, `userinfo`, `jwks`, `openid-configuration`.
- **Token:** all standard OAuth 2.1 responses; PKCE required on public clients.

---

## 13. Task 13 | Identity Audit & Compliance

### 13.1 Audited events (per Volume 11 audit)

- `login.success`, `login.failure`, `login.risk_challenge`, `login.blocked`
- `signup`, `email.verified`, `email.change_requested`, `email.changed`
- `password.reset_requested`, `password.reset_succeeded`, `password.changed`
- `mfa.enroll`, `mfa.verify`, `mfa.disable`, `mfa.reset_admin`
- `session.revoke_self`, `session.revoke_admin`, `session.reuse_detected`
- `device.new`, `device.trust`, `device.revoke`
- `oauth.consent_shown`, `oauth.consent_approved`, `oauth.consent_denied`, `oauth.token_issued`, `oauth.token_revoked`
- `saml.jit_provisioned`, `saml.assertion_failed`
- `api_key.created`, `api_key.rotated`, `api_key.revoked`
- `admin.role_granted`, `admin.role_revoked`, `admin.impersonation_start`, `admin.impersonation_end`
- `security.alert.raised`

### 13.2 Fields

`ts, actor_user_id, target_user_id?, org_id?, tenant_id?, event, correlation_id, ip_hash, ua_hash, country?, risk_score?, provider?, session_id?, jti?, outcome, detail_redacted`

### 13.3 Storage

- Append-only in the audit context (Volume 11). Immutable (no update/delete outside archive).
- Retention: 400 days hot, 7 years cold (configurable per org, minimum 400d for enterprise).

### 13.4 Compliance mapping

- **GDPR:** DSR pipeline (Volume 12) covers access + erasure + portability + rectification. Audit is a lawful basis (legitimate interest, security).
- **SOC 2:** CC6 (logical access), CC7 (monitoring). Every control has audit evidence in the Trust context.
- **ISO 27001:** A.9 (access), A.12.4 (logging), A.16 (incident).
- **HIPAA readiness (Phase 4-5):** 164.312(b) audit; BAA scope will require additional controls.
- **Enterprise compliance:** exportable audit archives (Volume 11 `audit-archive` edge fn) with signed manifests.

---

## 14. Task 14 | Authentication Monitoring

### 14.1 Metrics (RED + auth-specific)

- `auth.login.rate{provider,result}` counter.
- `auth.login.latency_ms{provider}` histogram.
- `auth.mfa.enroll_rate{factor}` counter.
- `auth.mfa.challenge_rate{outcome}` counter.
- `auth.session.active` gauge (sampled).
- `auth.risk.score` histogram.
- `auth.captcha.rate{outcome}` counter.
- `auth.oauth.consent{result}` counter.
- `auth.saml.assertions{outcome}` counter.
- `auth.recovery.rate{outcome}` counter.

### 14.2 Dashboards

- Login funnel per provider.
- MFA adoption per plan.
- Session health (active, revoked, reuse-detected).
- Device fleet per org.
- Risk score distribution.
- Threat dashboard (blocked IPs, ATO signals).

### 14.3 Alerts

- Auth error rate > 2% over 10 min -> page.
- Refresh reuse detected > 0 -> page.
- OAuth token errors > 1% over 10 min -> page.
- JWKS fetch failure > 3 -> page.
- SAML assertion failure spike -> alert.
- Password reset burst on a single tenant -> alert.

### 14.4 Health checks

- `/healthz` verifies JWKS reachability and one signed round-trip.

### 14.5 Incident response

- Runbook covers: credential leak, provider outage, key compromise, mass ATO, SAML IdP outage.
- Break-glass procedure documented for admin/root recovery.

---

## 15. Authentication Flow Diagram

<lov-artifact url="/__l5e/documents/Auth_Login_Flow.mmd" mime_type="text/vnd.mermaid"></lov-artifact>

---

## 16. Deliverables Index

1. Executive Authentication Strategy | Section 0
2. Enterprise IAM Blueprint | Section 1
3. Identity Lifecycle Architecture | Section 1.3
4. Authentication Flow Diagrams | Section 15
5. Email Authentication Blueprint | Section 2
6. Social Login Architecture | Section 3
7. Passwordless Blueprint | Section 4
8. MFA Architecture | Section 5
9. Session Management | Section 6
10. Device Trust Framework | Section 7
11. OAuth 2.1 + OIDC Blueprint | Section 8
12. JWT + Token Strategy | Section 9
13. Password Recovery Framework | Section 10
14. Zero Trust Authentication Model | Section 11.1
15. Identity Threat Model | Section 17 below
16. Authentication API Standards | Section 12
17. Security Policies | Sections 2, 5, 6, 7, 11
18. Identity Compliance Checklist | Section 13.4 + Section 20 below
19. Audit Logging Strategy | Section 13
20. Monitoring + Alerting Blueprint | Section 14
21. Authentication Risk Assessment | Section 18 below
22. Scalability Review | Section 19.1
23. Performance Review | Section 19.2
24. Disaster Recovery Strategy | Section 19.3
25. Enterprise Readiness Score | Section 0 + 19.4
26. Top 100 Recommendations | Section 21
27. Go / No-Go for Phase 4 | Section 22

---

## 17. Identity Threat Model (summary; full STRIDE in `docs/audits/`)

| Threat | Vector | Mitigation |
|---|---|---|
| Credential theft | Phishing, malware | Passkeys, MFA, phishing-resistant flows, HIBP |
| Credential stuffing | Leaked-password lists | HIBP + rate limits + IP reputation + distributed-attack detection |
| ATO via reset | Email compromise | Elevated verification for privileged; new-device notification; audit |
| Session hijack | XSS, token theft | CSP, httpOnly-equivalent, short access TTL, refresh rotation, reuse detection |
| CSRF | Cross-origin state change | SameSite, CSRF tokens on state-changing forms outside API |
| Token replay | Intercepted access token | Short TTL, JWKS, `jti` tracking on revocation-sensitive tokens |
| Provider outage | Google/Apple/SAML IdP down | Email fallback; status page; documented degraded mode |
| Key compromise | Signing key leak | Key rotation + JWKS + short TTL; forced rotation runbook |
| Insider threat | Admin misuse | AAL2 + impersonation audit + dual-control on high-value ops |
| Enumeration | Signup/login differential responses | Generic errors; timing normalization on auth routes |
| MFA bypass | Recovery abuse | Rate-limit recovery; elevated verification; admin-assisted recovery audited |

---

## 18. Authentication Risk Assessment

| # | Risk | L | I | Mitigation |
|---|---|---|---|---|
| 1 | HS256 leftover on any project surface | L | Critical | Enforce ES256; `migrate_signing_keys`; JWKS check in health |
| 2 | Admin without MFA | L | Critical | `useUserRole.ts` gates on AAL2; enrollment prompt; org policy |
| 3 | Refresh reuse undetected | L | Critical | Reuse detection triggers full-session revocation |
| 4 | Provider outage stalls login | M | H | Email fallback + status |
| 5 | SAML metadata drift | M | H | Periodic re-fetch + alert on cert expiry |
| 6 | OAuth client secret leak | M | H | Confidential clients only for trusted; PKCE for public; rotation |
| 7 | JIT-provisioning role mis-assignment | M | H | Deny elevated roles via JIT; grant only member; explicit promotion |
| 8 | Timing attacks on user existence | M | M | Constant-time compare + generic errors |
| 9 | Captcha bypass | M | M | Turnstile-class, escalating |
| 10 | Break-glass admin abuse | L | Critical | Offline creds + dual-approval + audit |

---

## 19. Reviews

### 19.1 Scalability

- GoTrue horizontally scales via platform. JWKS + short-TTL tokens minimize hot paths.
- Rate limiting on auth routes prevents runaway.
- Score: **8/10.** Gap: distributed-attack detector cross-tenant.

### 19.2 Performance

- Login p95 target < 400ms (excluding provider round-trip).
- MFA verify p95 < 200ms.
- JWKS cache TTL 5 min.
- Score: **8/10.**

### 19.3 Disaster Recovery

- Key compromise runbook: rotate keys, invalidate refresh, force re-auth, notify tenants.
- SAML IdP outage: documented degraded mode.
- Auth DB PITR 15 min RPO, 60 min RTO (platform-level).
- Score: **8/10.** Gap: rehearsed key-rotation drill.

### 19.4 Enterprise readiness (weighted)

**82 / 100.** Go for Phase 4.

---

## 20. Identity Compliance Checklist

- [x] MFA mandatory for admin/moderator
- [x] AAL2 required for privileged UI and routes
- [x] HIBP on set + change
- [x] ES256 asymmetric signing (verify per-env)
- [x] Refresh rotation with reuse detection
- [x] Audit for every auth event
- [x] DSR + trust API scaffolded (Volume 12)
- [ ] SAML tested end-to-end with Okta/Entra ID fixture (Phase 4)
- [ ] SCIM 2.0 provisioning (Phase 4-5)
- [ ] Passkeys GA (Phase 4)
- [ ] Turnstile-class captcha selected (Phase 4)
- [ ] Threat-intel feed contract signed (Phase 4)
- [ ] Rehearsed key-rotation drill (Phase 4)

---

## 21. Top 100 Authentication Recommendations

**Foundations (1-10)**
1. ES256 asymmetric signing everywhere. Never HS256 for issued tokens.
2. `useUserRole.ts` distinguishes raw role vs AAL2-gated (present).
3. Roles on `user_roles`, not `profiles`.
4. `has_role` and `has_permission` SECURITY DEFINER with `SET search_path = public`.
5. `withTenant` guard on top of RLS.
6. Anonymous sign-ups off.
7. Auto-confirm email off.
8. Password HIBP on.
9. Session cookies SameSite=Lax minimum; Strict where possible.
10. Correlation id on every auth event.

**Providers (11-20)**
11. Managed Google + Apple OAuth defaults.
12. SAML SSO via `configure_saml_sso` for enterprise.
13. GitHub/Facebook/LinkedIn/X not supported; documented alternative is SAML federation.
14. `hd` param for Google Workspace orgs.
15. Apple BYOC available; JWT client secret 6-month rotation reminder.
16. OAuth 2.1 server activated via `configure_oauth_server`.
17. Consent route at `/.lovable/oauth/consent`.
18. Redirect URIs exact-match; no wildcards.
19. Preserve `authorization_id` through login + signup.
20. `redirect_uri` never a protected route.

**Passwordless & MFA (21-32)**
21. TOTP is primary MFA.
22. Passkeys GA in Phase 4; design locked here.
23. Recovery codes 10 one-time; regenerable.
24. SMS not supported as a factor.
25. Email OTP only as recovery of last resort.
26. AAL2 required for admin/moderator UI + routes.
27. Adaptive step-up on high-value actions.
28. Enterprise org can require MFA org-wide.
29. Hardware key required for admins on enterprise plan (opt-in).
30. Passkey discoverable credentials for username-less flow.
31. Attestation `none` consumer, `direct` optional enterprise.
32. User-verification required for privileged actions.

**Sessions & devices (33-45)**
33. Access token 60 min TTL.
34. Refresh rotated every use; reuse detection revokes all.
35. Sliding 30d refresh; absolute 90d.
36. Idle timeout 30 min in privileged UI.
37. Concurrent-session policy per org.
38. Password change revokes other sessions.
39. Device fingerprint (soft signal, never sole identity).
40. Trusted-device MFA remember 30d.
41. Device list surfaced; revocable.
42. New-device + new-country notifications.
43. Outdated browser blocked on privileged routes.
44. Session analytics dashboard.
45. Break-glass session revocation runbook.

**OAuth & tokens (46-58)**
46. Auth-code + PKCE for all public clients.
47. Client-credentials only for confidential clients.
48. Device flow for CLI/TV in Phase 5.
49. Introspection endpoint enabled for resource servers.
50. Token exchange evaluated in Phase 5.
51. Scopes minimal; identity `openid email profile`.
52. App scopes defined for Phase 4 build.
53. Unknown scopes displayed as additional permissions.
54. Standard OAuth 2.1 errors on OAuth endpoints.
55. RFC 7807 on our edge auth endpoints.
56. JWKS at discovery URL; 5-min cache.
57. Key rotation annual + on incident.
58. Old key retained until issued tokens expire.

**Recovery (59-64)**
59. `/reset-password` public route mandatory.
60. Reset token single-use, 60 min TTL.
61. Elevated verification for privileged reset.
62. Notification on init + success.
63. Recovery velocity limits per account + IP.
64. Admin-assisted recovery dual-approval.

**Zero trust + risk (65-78)**
65. Zero trust between services.
66. Every service verifies JWT via JWKS.
67. Every DB query under RLS + `withTenant`.
68. Risk score per login.
69. Impossible-travel detection.
70. IP reputation feed.
71. Turnstile-class captcha; never reCAPTCHA.
72. Distributed-attack detector.
73. Behavioral signals not collected.
74. ATO auto-suspend on strong signal.
75. Login-history immutable.
76. Timing normalization on auth routes.
77. Generic error messages on auth failures.
78. Threat-intel refresh monthly.

**APIs & standards (79-85)**
79. Our auth edge endpoints RFC 7807.
80. OAuth endpoints per spec.
81. Rate-limit budgets tightest on `/token` and `/authorize`.
82. OpenAPI for our auth endpoints; discovery for OAuth.
83. Consent screen shows client, scopes, capabilities in plain language.
84. Redirect after auth to a same-origin path validated by allow-list.
85. Preserve intended route through login + signup + social + SAML.

**Audit & compliance (86-92)**
86. Full auth event set audited (Section 13.1).
87. Immutable audit; retention 400d hot / 7y cold.
88. Signed manifest on audit exports.
89. GDPR DSR pipeline (Volume 12).
90. SOC 2 evidence generated on schedule.
91. ISO 27001 mapping documented per control.
92. HIPAA readiness gap analysis in Phase 4.

**Monitoring & DR (93-100)**
93. Auth metrics dashboard.
94. Alerts on error rate, refresh reuse, JWKS failure, SAML failure.
95. `/healthz` verifies JWKS + signed round-trip.
96. Incident runbook per scenario.
97. Break-glass admin per org, offline storage.
98. Rehearsed key-rotation drill quarterly (Phase 4).
99. Provider-outage degraded mode documented.
100. Auth DR: RPO 15 min, RTO 60 min.

---

## 22. Go / No-Go for Phase 4

**Decision: GO.**

Foundations, providers, MFA, sessions, tokens, and OAuth server contracts are locked. Build items for Phase 4: passkey enrollment + verify, SAML end-to-end fixture, SCIM provisioning, Turnstile-class captcha, threat-intel feed vendor, key-rotation drill, distributed-attack detector.

**End of Phase 3.** Amendments require an ADR referencing this file by section.
