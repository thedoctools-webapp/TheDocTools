# 00ae. User Management Architecture

> Enterprise-grade User Management module for the DocTools SaaS platform. Owns the user profile, account lifecycle, preferences, and relationships across every other module. Strictly separated from Authentication (module 01), RBAC (module 02), and Teams (module 03).

---

## 1. User Management Overview

### 1.1 Purpose
Provide the **canonical, module-agnostic representation of a person** (or non-human principal) on the platform. Every other module - Billing, Files, Projects, Notifications, Analytics, Audit, AI - reads user identity, preferences, and lifecycle state from here.

### 1.2 Business Goals
- Deliver a frictionless onboarding funnel with measurable activation.
- Enable enterprise adoption via multi-tenant, SSO-ready, SCIM-ready accounts.
- Guarantee data-subject rights (GDPR, CCPA, DPDP) without engineering ad-hoc scripts.
- Support monetisation surfaces (plan, credits, workspace) with a stable user reference.

### 1.3 Technical Goals
- **Single source of truth** for `user_id` across the platform.
- **Zero coupling** to auth credentials, roles, or team membership tables.
- **Event-driven** propagation of user changes to downstream consumers.
- **Sub-100 ms** profile read at p95 via caching.
- **Auditability** of every mutation to a user record.

### 1.4 Responsibilities
| Owned | Not owned |
|---|---|
| Profile fields, avatar, bio, locale, tz | Passwords, MFA, sessions (module 01) |
| Preferences & UI settings | Role assignments (module 02) |
| Onboarding progress | Workspace membership (module 03) |
| Account status machine | Plan / seat entitlements (module 07) |
| Soft delete / GDPR erasure | Notification delivery (module 08) |
| User activity summary | Full audit log storage (module 11) |

### 1.5 Module Boundaries
```
      ┌────────────────────────────────────────────────────┐
      │                Auth (module 01)                    │
      │  auth.users  ─ credentials, sessions, MFA, OAuth   │
      └───────────────┬────────────────────────────────────┘
                      │ 1:1 (id)                    trigger: handle_new_user
                      ▼
      ┌────────────────────────────────────────────────────┐
      │       User Management (this module - 00ae)         │
      │  profiles, user_preferences, user_settings,        │
      │  user_metadata, user_status_history,               │
      │  user_onboarding, user_verifications,              │
      │  deleted_accounts, user_activity_daily             │
      └───────────────┬────────────────────────────────────┘
                      │ user_id (FK, RESTRICT|CASCADE per module)
      ┌───────────────┼──────────┬──────────┬──────────┐
      ▼               ▼          ▼          ▼          ▼
   Teams (03)     RBAC (02)  Billing(07) Files(05)  AI (15)
```

### 1.6 Integration Strategy
Every downstream module references `profiles.id` (which equals `auth.users.id`). Cross-module reads happen through:
1. **Direct FK reads** for hot paths (join `profiles` in one query).
2. **Domain events** on `user.*` topics for async projections.
3. **Public interface** exposed as `user.service.ts` (repository + service) that other modules import - never raw SQL against `profiles`.

---

## 2. User Domain Model

```
User (aggregate root)
├── Identity      (id, external refs)
├── Profile       (name, avatar, bio, company, socials)
├── Localization  (locale, timezone, country, language)
├── Preferences   (notification, comms, accessibility)
├── Settings      (theme, default workspace, session)
├── Metadata      (extensible JSONB, marketing, referrer)
├── Verification  (email, phone, identity, domain)
├── Onboarding    (steps completed, checklist progress)
├── Status        (state machine + reason + actor)
├── AccountType   (personal | business | enterprise | service | system | ai)
└── Activity      (last_active_at, last_ip_hash, last_ua_hash)
```

### 2.1 Entity Responsibilities
| Entity | Responsibility |
|---|---|
| **User** | Aggregate root; enforces invariants (single active status, one profile). |
| **Profile** | Human-readable identity: name, avatar, bio, company, job title. |
| **Preferences** | User's choices about how the product behaves for them. |
| **Settings** | System-level defaults (theme, default_workspace_id, session_ttl). |
| **Metadata** | Extensible JSONB bag for marketing, referral, UTM, custom fields. |
| **Verification** | Verified channels (email, phone, corporate domain, KYC). |
| **Onboarding** | Progress through the activation checklist. |
| **Status** | Current lifecycle state plus history for audit. |
| **Activity** | Rolled-up last-seen and per-day activity counters. |

### 2.2 Invariants
- Exactly one `profiles` row per `auth.users.id` (enforced by trigger).
- `status` is one of a fixed enum; illegal transitions rejected by trigger.
- `deleted_at IS NULL` for all queries by default (soft-delete first).
- PII fields (email, phone) are **mirrored, not owned** - `auth.users` remains authoritative.

---

## 3. User Lifecycle

### 3.1 State Machine
```
             ┌──────────┐   verify email    ┌────────┐
   signup →  │ pending  │ ────────────────► │ active │◄────┐
             └────┬─────┘                   └───┬────┘     │ reactivate
                  │ invite path                 │          │
                  ▼                             │          │
             ┌──────────┐   accept invite       │          │
             │ invited  │ ─────────────────────►│          │
             └──────────┘                       │          │
                                                │ admin    │
                                                ▼          │
                                    ┌───────────────┐      │
                                    │  suspended    │──────┤
                                    └──────┬────────┘      │
                                           │ auto (failed  │
                                           │ logins etc.)  │
                                           ▼               │
                                    ┌───────────────┐      │
                                    │   locked      │──────┘
                                    └──────┬────────┘
                          user opt-out ►   │
                                           ▼
                                    ┌───────────────┐  30d grace
                                    │ deactivated   │─────────────►┐
                                    └───────────────┘              │
                                                                   ▼
                                                          ┌───────────────┐
                                                          │  soft_deleted │
                                                          └──────┬────────┘
                                                                 │ 30d retention
                                                                 ▼
                                                          ┌───────────────┐
                                                          │  hard_deleted │  (GDPR)
                                                          └───────────────┘
                                    ┌───────────────┐
                                    │   banned      │  (terminal, moderator)
                                    └───────────────┘
                                    ┌───────────────┐
                                    │   archived    │  (dormant > 24 mo)
                                    └───────────────┘
```

### 3.2 Transitions (allowed)
| From → To | Trigger | Actor |
|---|---|---|
| pending → active | email verified OR admin activate | system / admin |
| invited → active | invite accepted | user |
| active → suspended | admin action, ToS violation | admin / moderator |
| active → locked | N failed logins, security signal | system |
| suspended|locked → active | admin unlock, cooldown elapsed | admin / system |
| active → deactivated | user opt-out | user |
| deactivated → soft_deleted | 30 day grace elapsed | job |
| soft_deleted → hard_deleted | 30 day retention elapsed OR GDPR request | job / admin |
| active|dormant → archived | no activity 24 months | job |
| any (except hard_deleted) → banned | severe abuse | admin |

Illegal transitions raise `USER_INVALID_STATUS_TRANSITION` and are rejected by a `BEFORE UPDATE` trigger.

### 3.3 Lifecycle Sub-flows
- **Registration** - `auth.users` insert → trigger creates `profiles` + `user_preferences` + `user_onboarding` + status `pending`.
- **Invitation** - workspace invite creates `profiles` in `invited` state with `invited_by`.
- **Activation** - email verified → status `active` + `user.verified` event.
- **Onboarding** - checklist rows updated per step; `onboarding.completed` event when all required steps done.
- **Recovery** - suspended/locked accounts can be recovered by admin or automatic cooldown.
- **Deactivation** - user-initiated pause; sessions revoked, notifications muted, data retained.
- **Soft delete** - status `soft_deleted`, PII redacted from live tables, foreign keys retained via `deleted_accounts`.
- **Hard delete / GDPR** - PII purged, `deleted_accounts` receives tombstone with hash for audit.
- **Reactivation** - only allowed from `deactivated` or `soft_deleted` (within retention window); creates new `user_status_history` row.

---

## 4. User Architecture (Account Types)

`account_type` (enum) is orthogonal to status. It drives capability defaults and billing surfaces.

| Type | Description | Auth backing | Notes |
|---|---|---|---|
| **personal** | Self-serve consumer | `auth.users` password / OAuth | Default on signup. |
| **business** | SMB account | `auth.users` | Belongs to a business workspace, invoicing enabled. |
| **enterprise** | Tenant-managed | SAML/OIDC via SSO | `tenant_id` required, SCIM-provisioned. |
| **guest** | Read-only external | `auth.users` (anon or invited) | Time-boxed, no billing. |
| **service** | Non-human, API-only | API key + service credential | Owned by a workspace; role scoped. |
| **staff** | Internal DocTools employee | `auth.users` + `@doctools.com` domain lock | Elevated audit, MFA required. |
| **system** | Platform automation | Internal service token | Cannot log in via UI. |
| **ai** (future) | AI agent principal | Delegated auth from a human owner | Isolated permission scope; every action tagged with owner. |

Rules:
- `service`, `system`, `ai` never own a `personal` workspace; they attach to an existing one.
- `staff` accounts cannot be members of tenant workspaces without an approval flow.
- Type is captured at creation and mutable only by super_admin (audited).

---

## 5. Profile Management

### 5.1 Fields
| Group | Field | Type | Notes |
|---|---|---|---|
| Basic | `full_name` | text | 1..120 chars; trimmed. |
|  | `display_name` | text | Optional public alias. |
|  | `username` | citext | Optional, unique, reserved list. |
| Avatar | `avatar_url` | text | Signed URL from Supabase Storage bucket `avatars`. |
| Bio | `bio` | text | Max 500 chars; markdown subset. |
| Company | `company_name`, `job_title` | text | Nullable. |
| Socials | `social_links` | jsonb | `{twitter, github, linkedin, website}` - schema validated. |
| Location | `country_code` | text(2) | ISO-3166-1. |
|  | `city` | text | Optional, free text. |
| Localization | `locale` | text | BCP-47, default `en-US`. |
|  | `timezone` | text | IANA, default `UTC`. |
|  | `language` | text | ISO-639-1. |
| Accessibility | `a11y` | jsonb | `{reduced_motion, high_contrast, font_scale}`. |

### 5.2 Avatar Pipeline
1. Client requests signed upload → `avatars/{user_id}/original.<ext>`.
2. Edge function `avatar-transform` generates `128`, `256`, `512` variants.
3. `profiles.avatar_url` stores the canonical (256px) URL; larger resolved on demand.
4. Uploads validated: `image/*`, ≤ 2 MB, dimensions ≤ 4096.

---

## 6. Account Settings

Split from `preferences` because settings influence system behavior, preferences influence user-perceived behavior.

| Field | Type | Default | Purpose |
|---|---|---|---|
| `theme` | enum(light,dark,system) | system | UI theme. |
| `language` | text | en-US | UI language. |
| `timezone` | text | UTC | Rendering of timestamps. |
| `default_workspace_id` | uuid | null | Workspace to load post-login. |
| `session_ttl_minutes` | int | 60 | Preferred access-token lifetime (bounded by policy). |
| `privacy` | jsonb | `{profile_visibility:'members', activity_visibility:'private'}` | Public / members / private. |
| `security` | jsonb | `{require_mfa:false, allowed_login_methods:['password','google']}` | Non-authoritative preferences; auth enforces the max. |
| `communications` | jsonb | `{product:true, marketing:false, digest:'weekly'}` | Consent per channel. |
| `future_settings` | jsonb | `{}` | Forward-compatible bag. |

Every settings write goes through a validator that enforces enum boundaries and never trusts client-side defaults.

---

## 7. User Status Management

### 7.1 Statuses
| Status | Meaning | Login allowed | Visible to others |
|---|---|---|---|
| `pending` | Email unverified | ✓ (limited) | no |
| `invited` | Awaiting invite acceptance | no | no |
| `active` | Fully operational | ✓ | yes |
| `inactive` | Voluntary pause (light) | ✓ | no |
| `suspended` | Admin-imposed pause | no | flagged |
| `locked` | Security lock | no | no |
| `banned` | Terminal moderation | no | no |
| `deactivated` | User self-close | no | no |
| `soft_deleted` | 30-day retention window | no | no |
| `archived` | Dormant > 24 months | ✓ (reactivates) | no |
| `verified` | Attribute, not a status - stored on `user_verifications` |

### 7.2 Status Change Contract
Every mutation writes a row in `user_status_history`:
`(user_id, from_status, to_status, reason, actor_id, actor_type, created_at)`.

Enforced by a trigger that (a) validates transition legality via a lookup table and (b) emits a `user.status_changed` domain event.

---

## 8. User Relationships

| Module | Relationship | Cardinality | Cascade |
|---|---|---|---|
| Auth | `profiles.id = auth.users.id` | 1:1 | ON DELETE CASCADE |
| RBAC | `user_roles.user_id` | 1:N | ON DELETE CASCADE |
| Workspaces | `workspace_members.user_id` | N:M | ON DELETE CASCADE |
| Subscriptions | `subscriptions.user_id` | 1:N (personal) | ON DELETE RESTRICT (billing keeps history) |
| Billing | `invoices.user_id`, `payment_methods.user_id` | 1:N | ON DELETE RESTRICT |
| Credits | `ai_credits.user_id`, `ai_credit_ledger.user_id` | 1:N | ON DELETE RESTRICT |
| API Keys | `api_keys.user_id` | 1:N | ON DELETE CASCADE |
| Files | `project_files.created_by` | 1:N | ON DELETE SET NULL (retain file, drop owner) |
| Projects | `projects.owner_id` | 1:N | ON DELETE RESTRICT (transfer required) |
| Audit | `audit_logs.actor_id` | 1:N | ON DELETE SET NULL |
| Notifications | `notifications.user_id` | 1:N | ON DELETE CASCADE |
| Analytics | `events.user_id`, `page_views.user_id` | 1:N | ON DELETE SET NULL (retain aggregate) |

`hard_delete` codifies the cascade contract: modules with `RESTRICT` must be resolved (transfer ownership) before deletion is allowed.

---

## 9. REST API Architecture

Base: `/api/v1/users`. All routes require a valid session unless marked public. RLS enforces per-row access even when a handler forgets.

| Method & Path | Purpose | Auth | Notes |
|---|---|---|---|
| `POST /auth/register` | Register | public | Delegates to Auth module; profile created via trigger. |
| `GET /users/me` | Current user + profile + prefs + settings | user | Returns composite DTO. |
| `PATCH /users/me` | Update profile | user | Partial JSON; validated. |
| `GET /users/me/preferences` | Read prefs | user | |
| `PATCH /users/me/preferences` | Update prefs | user | |
| `GET /users/me/settings` | Read settings | user | |
| `PATCH /users/me/settings` | Update settings | user | |
| `POST /users/me/avatar` | Upload avatar | user | Returns signed URL contract. |
| `POST /users/me/deactivate` | Self-deactivate | user | Requires reason enum. |
| `POST /users/me/delete` | Request account deletion | user | Enters 30-day soft-delete. |
| `POST /users/me/restore` | Cancel pending deletion | user | Allowed within retention. |
| `GET /users/me/activity` | Recent activity summary | user | Paginated. |
| `GET /users/:id` | Public profile view | user | Respects `privacy.profile_visibility`. |
| `GET /users?query=…` | Directory search | user | Scoped to shared workspaces. |
| `POST /admin/users/:id/suspend` | Admin suspend | admin | Reason mandatory. |
| `POST /admin/users/:id/unlock` | Admin unlock | admin | |
| `DELETE /admin/users/:id` | Admin hard delete | super_admin | GDPR path. |
| `POST /admin/users/:id/restore` | Admin restore | admin | Within retention window. |
| `GET /admin/users/:id/activity` | Activity feed | admin | Audit-logged view. |

Response envelope:
```json
{ "data": { … }, "meta": { "request_id": "…" } }
```
Errors follow RFC 7807 problem+json with a stable `type` URN (`urn:doctools:user:invalid_status_transition`, etc.).

---

## 10. Database Design

Tables live in `public` and follow the platform contract: GRANT-first, then RLS, then policies.

### 10.1 Table catalogue
| Table | Purpose |
|---|---|
| `profiles` | Canonical profile (already exists). Extended with `username`, `display_name`, `country_code`, `bio`, `company_name`, `job_title`, `social_links`, `account_type`, `status`, `deleted_at`. |
| `user_preferences` | Notification, communication, accessibility prefs. |
| `user_settings` | Theme, default workspace, privacy, security prefs. |
| `user_metadata` | Extensible JSONB (marketing, UTM, custom fields). |
| `user_status_history` | Append-only status transitions. |
| `user_onboarding` | Checklist progress per user. |
| `user_verifications` | Verified channels (email, phone, domain, KYC). |
| `user_activity_daily` | Rolled-up counters for last_seen / actions. |
| `deleted_accounts` | Tombstones for soft/hard deletes (retain hashed refs for audit). |
| `user_audit_events` | Local audit projection (mirrors `audit_logs` filtered on `entity_type='user'`). |

### 10.2 Key columns
```
profiles(
  id uuid PK REFERENCES auth.users ON DELETE CASCADE,
  email citext,
  full_name text,
  display_name text,
  username citext UNIQUE,
  avatar_url text,
  bio text,
  company_name text,
  job_title text,
  country_code text CHECK (length(country_code)=2),
  locale text DEFAULT 'en-US',
  timezone text DEFAULT 'UTC',
  social_links jsonb DEFAULT '{}'::jsonb,
  account_type text NOT NULL DEFAULT 'personal',
  status text NOT NULL DEFAULT 'pending',
  last_active_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

user_preferences(user_id PK FK, notification jsonb, communications jsonb,
                 accessibility jsonb, updated_at);

user_settings(user_id PK FK, theme text, language text, timezone text,
              default_workspace_id uuid, privacy jsonb, security jsonb,
              session_ttl_minutes int, future_settings jsonb, updated_at);

user_metadata(user_id PK FK, data jsonb DEFAULT '{}'::jsonb, updated_at);

user_status_history(id uuid PK, user_id FK, from_status text, to_status text,
                    reason text, actor_id uuid, actor_type text, created_at);

user_onboarding(user_id PK FK, steps jsonb, completed_at timestamptz, updated_at);

user_verifications(id uuid PK, user_id FK, channel text, target text,
                   verified_at timestamptz, evidence jsonb,
                   UNIQUE(user_id, channel, target));

user_activity_daily(user_id, day date, sessions int, actions int,
                    PRIMARY KEY(user_id, day));

deleted_accounts(user_id PK, email_hash text, deleted_at, reason,
                 hard_deleted_at timestamptz);
```

### 10.3 Indexes
- `profiles(status) WHERE deleted_at IS NULL`
- `profiles(account_type)`
- `profiles(lower(email))` (already unique via auth.users, kept for search)
- `profiles USING gin (to_tsvector('simple', coalesce(full_name,'')||' '||coalesce(username,'')))` for directory search
- `user_status_history(user_id, created_at DESC)`
- `user_activity_daily(day)` partitioned by month at scale
- `user_verifications(user_id, channel)`

### 10.4 RLS matrix (excerpt)
| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| profiles | self ∪ same-workspace member ∪ admin | trigger only | self (whitelist fields) ∪ admin | admin only |
| user_preferences | self ∪ admin | self | self ∪ admin | admin |
| user_settings | self ∪ admin | self | self ∪ admin | admin |
| user_metadata | self ∪ admin | self | self ∪ admin | admin |
| user_status_history | self (own rows) ∪ admin | system/admin | none (append-only) | none |
| user_onboarding | self | self | self | admin |
| user_verifications | self ∪ admin | system | system/admin | admin |
| deleted_accounts | admin | system | system | none |
| user_activity_daily | self ∪ admin | system | system | none |

GRANTs follow the platform rule: `authenticated` gets the DML implied by policies, `service_role` gets `ALL`, `anon` gets nothing.

### 10.5 Triggers
- `enforce_status_transition` - validates against a `user_status_transitions` lookup table.
- `write_status_history` - AFTER UPDATE OF status writes a history row.
- `touch_updated_at` - shared `update_updated_at_column()`.
- `emit_user_event` - AFTER INSERT/UPDATE/DELETE inserts into an outbox table (`user_events_outbox`) for the event bus worker.
- `redact_on_soft_delete` - on `status='soft_deleted'`, redact `full_name`, `avatar_url`, `bio`, `social_links`; keep `id`.

---

## 11. Folder Structure

```
src/modules/users/
├── config/                   # module-level constants, feature flags, enums
├── controllers/              # HTTP handlers (or edge function entrypoints)
│   ├── currentUser.controller.ts
│   ├── userProfile.controller.ts
│   ├── userPreferences.controller.ts
│   ├── userSettings.controller.ts
│   └── admin/user.controller.ts
├── services/                 # use-cases, orchestrate repos + events
│   ├── profile.service.ts
│   ├── preferences.service.ts
│   ├── settings.service.ts
│   ├── lifecycle.service.ts  # status transitions
│   ├── onboarding.service.ts
│   └── deletion.service.ts   # soft/hard delete, GDPR
├── repositories/             # pure data access, no business logic
│   ├── profile.repo.ts
│   ├── preferences.repo.ts
│   ├── settings.repo.ts
│   ├── statusHistory.repo.ts
│   └── activity.repo.ts
├── entities/                 # domain aggregates & value objects
│   ├── user.entity.ts
│   ├── profile.entity.ts
│   ├── status.vo.ts
│   └── accountType.vo.ts
├── dto/                      # zod schemas + inferred types (wire contracts)
│   ├── updateProfile.dto.ts
│   ├── updatePreferences.dto.ts
│   └── adminSuspend.dto.ts
├── validators/               # cross-field validation not expressible in zod
├── middleware/               # rate limit, PII redaction, request logging
├── policies/                 # authorization predicates consumed by RBAC
│   ├── canViewProfile.ts
│   └── canModifyUser.ts
├── events/                   # domain event definitions + publisher wrappers
│   ├── user.events.ts
│   └── publisher.ts
├── jobs/                     # background jobs (deletion, archive, digest)
│   ├── purgeSoftDeleted.job.ts
│   ├── archiveDormant.job.ts
│   └── rollupActivity.job.ts
├── routes/                   # route registration (Express-style or edge)
└── tests/
    ├── unit/
    ├── integration/
    └── contract/
shared/
├── errors/                   # typed domain errors (UserInvalidStatusTransition…)
├── result/                   # Result<T,E> helpers
├── logger/                   # request-scoped logger factory
├── db/                       # Supabase client wrappers, transaction helpers
├── events/                   # generic event bus interface
└── types/                    # cross-module DTO types
```

Directory intent:
- **controllers** hold no logic; parse input, call service, format response.
- **services** are the only place transactions and multi-repo orchestration live.
- **repositories** never import services; they return entities or DTOs, never `any`.
- **entities** enforce invariants in constructors / factory methods.
- **dto** = wire contracts; imported by both controllers and clients (SDK).
- **policies** are pure functions; consumed by RBAC middleware.
- **events** are typed; each event has an interface + a publisher helper.
- **jobs** are idempotent, single-tenant per run.

---

## 12. Validation Rules

All input validated with **zod** at controller boundary; DB adds a second belt-and-braces layer via CHECK constraints and triggers.

| Field | Rules |
|---|---|
| `full_name` | trim, 1..120, disallow control chars |
| `display_name` | trim, 1..60 |
| `username` | `^[a-z0-9_](?:[a-z0-9_.-]{1,28}[a-z0-9_])?$`, case-insensitive unique, reserved-list check (`admin`, `api`, `www`, etc.) |
| `email` | RFC 5322 subset + `citext`, MX check on registration only |
| `phone` | E.164 via `libphonenumber`; store canonical + display |
| `avatar_url` | must be Supabase Storage URL for `avatars/{user_id}/...` |
| `bio` | ≤ 500 chars; markdown allow-list (no HTML) |
| `country_code` | ISO-3166-1 alpha-2 enum |
| `locale` | BCP-47 regex + allow-list of supported locales |
| `timezone` | must exist in IANA `tzdata` |
| `social_links` | url per platform, `https://`, host allow-list per platform |
| `metadata.custom_fields` | per-tenant JSON Schema (registered in `tenant_settings`) |
| `notification.channels[]` | subset of `['email','push','inapp','sms']` |

Every validator returns a discriminated `Result` with error codes so controllers can map to problem+json without leaking messages.

---

## 13. Security

- **RLS everywhere** - `profiles` and all user_* tables have policies; `service_role` is the only bypass and is used only by edge functions.
- **Field-level ACL** - `users/me` returns full record; `users/:id` returns a `PublicProfileDTO` that strips email, phone, metadata, settings.
- **PII classification** - fields tagged (`pii:direct`, `pii:contact`, `pii:sensitive`) in metadata; logger auto-redacts based on tag.
- **Encryption at rest** - Postgres AES-256 (Supabase default). Sensitive columns (`phone`, KYC evidence) additionally encrypted with `pgsodium` secret-managed keys.
- **Encryption in transit** - TLS 1.2+; HSTS on all app hosts.
- **Audit logging** - every mutation of `profiles`, `user_settings`, `user_status_history` writes to `audit_logs` via `log_audit()`.
- **GDPR** -
  - Right to access: `/users/me/export` returns a signed ZIP within 30 days.
  - Right to erasure: `POST /users/me/delete` → soft delete → hard delete after retention; `deleted_accounts` stores only `sha256(email)`.
  - Right to rectify: standard PATCH endpoints; changes audited.
- **OWASP** - input validation, output encoding, rate limits, CSRF (bearer tokens, no cookies for API), broken access control tests in CI.
- **Session revocation** - status changes to `suspended|locked|banned|deleted` publish `user.session_revoke` consumed by Auth module.

---

## 14. Performance

- **Indexing** - see §10.3; add covering indexes as query planner reports.
- **Read caching** - Redis cache `user:{id}` (composite DTO) with 60 s TTL, invalidated on `user.*` events. Public profile cached 5 min.
- **Lazy loading** - `metadata`, `activity` fetched on-demand, not in the `me` payload by default.
- **Pagination** - keyset pagination on `(created_at, id)` for directory queries; no `OFFSET` beyond 1000.
- **Search** - GIN full-text on `profiles`; heavy directory search offloaded to a search service (Meilisearch/OpenSearch) at scale.
- **Background rollup** - `rollup_user_activity_daily` scheduled hourly.
- **Query budgets** - p95 targets: `GET /users/me` < 80 ms; profile update < 150 ms; directory search < 250 ms.
- **N+1 avoidance** - repository methods expose batch variants (`findByIds`).

---

## 15. Monitoring

Metrics (Prometheus / PostHog):
- `users.registrations.total{account_type}`
- `users.activated.rate`
- `users.active.daily`, `users.active.monthly`
- `users.profile.update.total`, `.failed`
- `users.deleted.soft`, `users.deleted.hard`
- `users.verifications{channel,status}`
- `users.api.latency{route}` p50/p95/p99
- `users.status.transition{from,to}`

Dashboards: activation funnel, retention cohorts, deletion trend, admin-action volume.

Alerts:
- Signup success < 90% for 15 min.
- Profile update error rate > 2% for 10 min.
- Hard-delete job failure.
- Sudden spike in `banned` transitions (moderation runaway).

---

## 16. Logging & Auditing

| Log stream | Contents | Retention |
|---|---|---|
| **User logs** | Structured JSON per request handler: `event`, `user_id`, `request_id`, `latency_ms`. | 30 d hot / 1 y cold |
| **Profile logs** | Diff of changed fields (old→new) with PII redacted. | 1 y |
| **Settings logs** | Same as profile logs, separated for compliance reports. | 1 y |
| **Security logs** | Status transitions, admin actions, failed authz decisions. | 2 y |
| **Audit logs** | Written via `log_audit()`; canonical audit trail for regulators. | 7 y (compliance) |
| **Activity logs** | Aggregated in `user_activity_daily`. | Indefinite (aggregate) |
| **Compliance logs** | GDPR/CCPA requests, export/erasure tickets. | 7 y |

Redaction rules enforced by the logger factory - fields tagged `pii:*` are hashed or omitted based on log stream.

---

## 17. Event-Driven Architecture

Events published via an **outbox table** (`user_events_outbox`) drained by a worker to the event bus (initially Supabase Realtime → later Kafka/NATS).

| Event | Payload | Consumers |
|---|---|---|
| `user.created` | `{user_id, email_hash, account_type}` | Analytics, Notifications (welcome), Billing (create customer), Onboarding |
| `user.updated` | `{user_id, changed_fields[]}` | Cache invalidator, Search indexer |
| `user.verified` | `{user_id, channel}` | RBAC (auto-elevate), Onboarding |
| `user.profile.updated` | `{user_id, diff}` | Search indexer, Feed |
| `user.status.changed` | `{user_id, from, to, reason, actor}` | Auth (revoke sessions if applicable), Notifications, Audit |
| `user.deleted` | `{user_id, mode: soft\|hard}` | Every module that owns user data (cascade or reassign) |
| `user.restored` | `{user_id}` | Cache warmer, Notifications |
| `user.preferences.updated` | `{user_id, changed_fields[]}` | Notifications (channel routing), UI cache |
| `user.locked` / `user.suspended` | `{user_id, reason, actor}` | Auth (revoke), Notifications (admin), Audit |
| `user.onboarding.completed` | `{user_id}` | Analytics, Growth |

Each event has a schema (JSON Schema stored in `packages/contracts/events/user/`), a monotonic version, and idempotency key = `outbox_id`.

---

## 18. Integration Strategy

| Module | Contract |
|---|---|
| **Auth (01)** | On `auth.users` insert, trigger creates profile+prefs+settings+onboarding. On `user.status.changed → suspended/locked/deleted`, Auth revokes sessions. |
| **Teams (03)** | Workspace creation uses `handle_new_user_workspace`. Membership joins `profiles` for display. |
| **RBAC (02)** | Roles reference `user_id`. `has_role()` and `has_permission()` are the only authz surfaces used by user module. |
| **Billing (07)** | Subscribes to `user.created` to create Stripe/Paddle customer; `user.deleted (hard)` triggers detach + credit note. |
| **Subscriptions / Credits** | Attach at `user_id` level; deletion path requires resolution (cancel or transfer). |
| **Developer APIs (09)** | API keys FK `user_id`; suspending user cascades to key revocation. |
| **Files (05)** | On `user.deleted (hard)`, files reassigned to workspace or purged based on tenant policy. |
| **Analytics (06)** | Events tagged with `user_id` (hashed for anon). Aggregates retain hash after deletion. |
| **Notifications (08)** | Reads `user_preferences.communications` to gate channels. |
| **Administration (10)** | All admin actions go through the module's admin controllers - never raw SQL. |

---

## 19. Testing Strategy

- **Unit** - entities/value objects (invariants), validators (edge inputs), policies (decision matrix). Vitest.
- **Integration** - repository + Postgres (Testcontainers or Supabase local): RLS matrix, trigger behaviour, transition legality, cascade rules.
- **API** - handler-level tests with auth stubs; asserts response envelope, status codes, problem+json shape.
- **Contract** - JSON Schema of every event validated in CI; DTO snapshots pinned.
- **Security** - authorization tests per role × endpoint (matrix); OWASP ZAP baseline on staging.
- **Performance** - k6 profiles: 1k RPS on `/users/me`, 100 RPS on directory search; assert p95 budgets.
- **Regression** - golden dataset of transitions replayed nightly; migration tests run rollups on last-known-good snapshot.
- **Chaos** - kill outbox worker mid-drain; verify at-least-once + idempotency.

---

## 20. Scalability

- **Vertical first** - one Postgres primary handles millions of profiles; the module design does not require sharding to reach 10M users.
- **Read replicas** - directory search and admin analytics read from replicas; `me` reads from primary or replica behind read-your-writes token.
- **Partitioning** - `user_activity_daily`, `user_status_history`, `user_events_outbox` partitioned by month.
- **Multi-tenancy** - `tenant_id` on `profiles` (default tenant for self-serve); RLS predicate `tenant_id = current_setting('app.tenant_id')::uuid`.
- **Multi-region** - Postgres logical replication per region for read-local; writes routed to primary. `locale`, `timezone`, `country_code` drive region hints.
- **Microservices migration** - module boundary already respected via `user.service.ts`. Extraction path: (1) publish events, (2) move writes behind API, (3) migrate `profiles` schema to owned DB with change data capture.
- **Horizontal scaling** - stateless controllers behind Vercel/edge; heavy jobs on queue workers (Redis Streams → Kubernetes).

---

## 21. Common Anti-Patterns

| Anti-pattern | Why it hurts | Correct approach |
|---|---|---|
| Mixing auth credentials into `profiles` | Widens attack surface; couples GoTrue to app logic | Keep credentials in `auth.users`; mirror only non-sensitive fields |
| Hardcoded status strings scattered across code | Impossible to audit transitions | Enum + lookup table + trigger enforcement |
| Deleting rows outright | Breaks FKs, breaks audit, breaks GDPR reversibility | Soft delete + retention window + tombstone |
| Client-side validation only | Trivially bypassed | Zod at controller + CHECK constraints + triggers |
| No audit trail on privileged actions | Regulator-fail | Every admin mutation writes `audit_logs` via `log_audit()` |
| Public GET `/users/:id` returns full record | PII leak | `PublicProfileDTO` filtered by `privacy.profile_visibility` |
| Storing role flags on `profiles` (`is_admin`) | Privilege escalation | `user_roles` + `has_role()` (see project memory) |
| Cross-module writes to `profiles` from other modules | Coupling, invariant drift | Only `users` module writes; others consume events |
| Cascade-deleting billing history on user delete | Loses financial record | `RESTRICT` on billing; resolve before hard delete |
| Storing timezone as offset (`+05:30`) | Breaks DST | IANA zone string |

---

## 22. Enterprise Best Practices

- **Architecture** - single owner (this module) per aggregate; every consumer reads via API/event, never raw SQL.
- **Security** - default-deny RLS, PII tagging enforced in logger, secrets via Supabase Vault, MFA required for admin actions.
- **Performance** - cache-first for `me`, precomputed rollups for activity, keyset pagination everywhere.
- **Scalability** - partition hot tables early, plan replica routing before you need it.
- **Maintainability** - Clean Architecture layers, dependency direction inward, zero circular imports.
- **DX** - typed SDK generated from DTOs; contract tests block breaking changes.
- **Operational excellence** - runbooks per alert, blue/green migrations (add column → backfill → enforce), feature flags on risky endpoints.
- **Compliance** - GDPR/CCPA/DPDP-ready by construction (soft delete, export, erasure), SOC 2-ready audit trail.

---

## 23. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-2)
- Objectives: canonical profile, prefs, settings, status.
- Deliverables: `profiles` extension migration; `user_preferences`, `user_settings`, `user_metadata`, `user_status_history` tables; RLS + GRANTs; triggers for `handle_new_user`, status transition guard, updated_at.
- Dependencies: Auth module already live.
- Priority: P0. Complexity: M.
- Validation: RLS matrix pgTAP, `GET/PATCH /users/me`, status transition tests.

### Phase 2 - Lifecycle & Onboarding (Weeks 3-4)
- Objectives: deactivate / soft-delete / restore / onboarding checklist.
- Deliverables: `user_onboarding`, `deleted_accounts`, deletion.service, purge job, onboarding events.
- Priority: P0. Complexity: M.
- Validation: end-to-end deletion + restore; onboarding funnel metrics.

### Phase 3 - Admin & Moderation (Weeks 5-6)
- Objectives: admin endpoints, suspend/lock/ban, session revoke handoff.
- Deliverables: `/admin/users/*` controllers, event contract with Auth, audit hooks, admin UI wiring.
- Priority: P0. Complexity: M.
- Validation: authz matrix, audit log completeness.

### Phase 4 - Verification & Privacy (Weeks 7-8)
- Objectives: `user_verifications`, privacy controls, public profile DTO.
- Deliverables: verification flows (email verified is Phase 1; add phone + domain), privacy enforcement in read APIs.
- Priority: P1. Complexity: M.
- Validation: privacy read tests per persona.

### Phase 5 - Events & Cache (Weeks 9-10)
- Objectives: outbox pattern, event bus, Redis read cache.
- Deliverables: `user_events_outbox`, drain worker, cache layer with invalidation, event schemas in contracts package.
- Priority: P1. Complexity: L.
- Validation: at-least-once delivery, cache hit ratio > 80%.

### Phase 6 - Search & Directory (Weeks 11-12)
- Objectives: GIN FTS, directory endpoint, scaled search integration point.
- Deliverables: index migration, `/users?query=`, pluggable search adapter.
- Priority: P2. Complexity: M.
- Validation: query latency < 250 ms p95 at 1M rows.

### Phase 7 - Compliance (Weeks 13-14)
- Objectives: GDPR export, hard delete pipeline, retention jobs.
- Deliverables: `/users/me/export`, `purgeSoftDeleted.job`, `archiveDormant.job`.
- Priority: P1. Complexity: M.
- Validation: DPO sign-off, retention timing tests.

### Phase 8 - Scalability (Weeks 15-16)
- Objectives: partitioning, read replica routing, tenant_id rollout.
- Deliverables: monthly partitions on activity/history/outbox, replica-aware repos, `tenant_id` migration.
- Priority: P2. Complexity: L.
- Validation: load test to 10M rows.

### Phase 9 - Enterprise Readiness (Weeks 17-20)
- Objectives: SSO/SCIM hooks, delegated admin, service/AI account types.
- Deliverables: SCIM ingest adapter, delegated admin policy, service-account issuance flow.
- Priority: P2. Complexity: L.
- Validation: SCIM interop test with Okta/Azure AD.

### Phase 10 - Continuous Optimization (Ongoing)
- Objectives: retention analytics, anomaly detection on status transitions, auto-suspend policies.
- Priority: P3.

---

## 24. Future Readiness

- **Enterprise SSO** - `sso_configurations.domains[]` + `enforce=true` maps email domain → tenant → provider. Profile marks `sso_provisioned=true`.
- **SCIM** - `/scim/v2/Users` adapter maps SCIM `User` schema to `profiles`+`user_preferences`; supports create/update/deactivate/deprovision. Idempotent via `externalId`.
- **Multiple Organizations** - user can belong to N tenants; `workspace_members` already N:M. Add `user_tenants(user_id, tenant_id, primary bool)` for tenant switcher.
- **AI User Profiles** - `account_type='ai'` with mandatory `owner_user_id`; scoped to owner's permissions minus a deny-list; audit every action with both principals.
- **Marketplace Accounts** - `account_type='business'` with `marketplace_profile` sidecar (payout details, tax id) in a separate module.
- **Multi-region** - profile writes region-local via CDC; `country_code`/`locale` used to select primary region on signup.
- **Identity Federation** - support external IdPs beyond Google/Apple (Okta, Auth0, custom OIDC) by extending Auth module; user module unchanged.
- **Advanced Privacy** - per-field visibility (`{full_name:'members', bio:'public'}`) driven by JSON Schema; add opt-in "verified badge" tied to KYC.
- **Delegated Administration** - scope admin policies to tenant/workspace via `has_permission(_user, 'user.manage', _scope)`; module already policy-driven, only new permission slugs required.
- **Future SaaS features** - custom fields per tenant (`tenant_user_field_defs` + JSON Schema validator), configurable onboarding flows, per-plan profile-completion requirements.

The module is deliberately narrow so that every future capability plugs in as a sidecar table or an event consumer, never as a rewrite of `profiles`.
