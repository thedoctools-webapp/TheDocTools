# 1. Authentication & Session

## 1. Purpose & scope
Authoritative identity layer for DocTools. Owns credential verification, session issuance, MFA, passkeys, social/enterprise providers, password hygiene, and session lifecycle. Every other module treats `auth.uid()` and `has_role()` as ground truth.

## 2. Non-goals
- Authorization decisions beyond "is this a valid session" (owned by RBAC module).
- Profile data (owned by User & Team module).
- Multi-tenant domain routing (owned by Multi-tenant module).

## 3. Domain model
```
auth.users (managed)
   1─┐
     ├── public.profiles              (1:1, app-owned mirror)
     ├── public.user_roles            (1:N, security-critical)
     ├── public.notification_preferences
     └── public.api_keys              (personal keys)
```
Invariants:
- Exactly one `profiles` row per `auth.users` (enforced by `handle_new_user` trigger).
- Exactly one baseline `user_roles` row (`role='user'`) per new user (enforced by `handle_new_user_role`).
- Email is case-insensitive-unique (enforced by Supabase auth).

## 4. Data model
Owned by Supabase Auth (`auth.users`, `auth.identities`, `auth.mfa_factors`, `auth.sessions`, `auth.refresh_tokens`). App-owned:

`public.profiles` — `id uuid PK REFERENCES auth.users ON DELETE CASCADE`, `email citext`, `full_name text`, `avatar_url text`, `locale text default 'en'`, `created_at`, `updated_at`.

Indexes: `profiles_email_idx (email)` for admin lookup. No PII in logs.

## 5. RLS & authorization
- `profiles`: `SELECT` self OR `has_role(auth.uid(),'admin')`; `UPDATE` self only, no `id`/`email` change.
- `user_roles`: `SELECT` self OR admin; `INSERT/DELETE` admin only.
- `auth.*`: never queried directly from client; only via GoTrue endpoints.

## 6. API surface
Client (via `@lovable.dev/cloud-auth-js` + `supabase-js`):
- `lovable.auth.signUp({email, password})` → confirms email if enabled.
- `lovable.auth.signInWithPassword({email, password})`.
- `lovable.auth.signInWithOAuth('google' | 'apple', {redirect_uri: origin})`.
- `supabase.auth.resetPasswordForEmail(email, {redirectTo: origin+'/reset-password'})`.
- `supabase.auth.mfa.enroll({factorType:'totp'})` → `challenge()` → `verify()`.
- `supabase.auth.signInWithSSO({domain})` for SAML.

Server (edge): none — auth is delegated to GoTrue.

## 7. State & caching
Single global `AuthProvider` mounts once, subscribes `onAuthStateChange`, and exposes `{ user, session, loading }` via React Context. Rules:
- Register listener BEFORE calling `getSession()`.
- Use `getUser()` (server-validated) for any trust-boundary decision (role check, mutation gate).
- Use `getSession()` only to attach bearer tokens to fetches.
- Never persist session copies in React Query; the auth client is the SoT.

## 8. UX surfaces & routes
- `/auth` — login + signup (tabs). Google + Email/Password by default.
- `/auth/reset` — request reset.
- `/reset-password` — public, consumes `#access_token&type=recovery`, calls `updateUser({password})`.
- `/auth/mfa` — enroll TOTP, view backup codes.
- `/auth/passkeys` — register/remove WebAuthn credentials (via GoTrue WebAuthn once GA; today gated behind feature flag `auth.passkeys`).
- `/auth/sso` — enter work email, redirect to SAML IdP.

## 9. Background jobs
- Nightly `auth_hygiene` (pg_cron 04:00 UTC): purge unconfirmed users older than 30 days, revoke refresh tokens older than 60 days without use.
- Weekly `hibp_recheck`: re-hash a sample of stored password hashes against HIBP prefix API for defense-in-depth (managed by GoTrue when `password_hibp_enabled=true`).

## 10. Observability
Metrics (Grafana / PostHog):
- `auth.login.success`, `.failure{reason}`, `.mfa_required`.
- `auth.signup.success`, `.blocked_hibp`.
- `auth.session.duration_p50/p95`.
- `auth.oauth.callback_latency`.
Alerts:
- `>5%` login failure rate for 10 min → PagerDuty.
- OAuth callback p95 `>2s` for 15 min → warn.
Logs: only user id, event name, IP hash (SHA-256 + rotating salt). Never email or password.

## 11. Security & privacy
- Passwords: bcrypt (GoTrue default), min length 10, HIBP check enabled.
- MFA: TOTP required for `admin`, `super_admin`; enforced by RBAC guard on `/admin/*` routes.
- Passkeys: WebAuthn platform+cross-platform, resident keys preferred.
- Sessions: access token TTL 60m, refresh token rotating, absolute lifetime 30 days.
- Rate limits (GoTrue): 30 login attempts per IP / 15 min; 5 password resets per email / hour.
- CSRF: not applicable (bearer tokens in Authorization header, no cookies for API).
- Recovery flow tokens single-use; expire in 60 min.
- Social OAuth `redirect_uri` MUST be a public same-origin URL (`origin` or `origin/auth/callback`); never a protected route.

## 12. Performance & scale targets
- p95 login < 400 ms server-side.
- 1M MAU headroom (GoTrue horizontally scaled by Supabase).
- Session hydration on cold page load < 150 ms (single `getSession()` call, no network on cache hit).

## 13. Failure modes & recovery
| Failure | Detection | Mitigation |
|---|---|---|
| GoTrue outage | health probe fails | show maintenance banner, disable mutations |
| OAuth provider down | callback timeout | fall back to email/password with toast |
| MFA lockout | user support ticket | admin `POST /admin/users/:id/mfa/reset` (audit-logged) |
| Session desync across tabs | storage event | `onAuthStateChange` broadcasts; app re-hydrates |

## 14. Testing strategy
- Unit: `AuthProvider` state machine (loading→authed→signed_out).
- Integration (Playwright headless via sandbox): signup → confirm → login → MFA enroll → logout.
- Contract: mock GoTrue error codes (`invalid_grant`, `mfa_required`, `weak_password`).
- Chaos: kill session mid-flow; expect graceful re-auth prompt.

## 15. Rollout & migration plan
Phase A (done): email/pass + Google.
Phase B: enforce HIBP + MFA for admins (flag `auth.mfa.required_for_admin`).
Phase C: Passkeys GA behind `auth.passkeys` flag, dark-launch to internal users.
Phase D: SAML SSO per tenant (see Multi-tenant).

## 16. Cost model
GoTrue is bundled in Supabase plan. Cost drivers: MAU (billed by Supabase), SMS OTP (Twilio pass-through, disabled by default), email sends (Resend, ~$0.0008/send).

## 17. Open questions
- WebAuthn user-verification policy (`required` vs `preferred`)?
- Do we support account-linking (Google + password on same email)? Current answer: yes, GoTrue default.
- Session revocation UI (list of active sessions) — deferred to Phase C.
