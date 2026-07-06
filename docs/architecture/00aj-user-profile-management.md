# 00aj. User Profile Management Architecture

Owner: Principal Architecture | Identity, Privacy, Platform
Audience: Senior engineers, tech leads, security, privacy, SRE
Horizon: 2026 → 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 | Lovable Cloud (Supabase: Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | Redis (future) | Queue workers (future) | Event bus (future) | Kubernetes (future)

This document specifies the User Profile Management module. It is intentionally decoupled from Authentication (00ae), RBAC (00af), Permissions (00ag), Teams (00ah), Credits (00ai), Billing (07), Notifications (08), and the AI platform (15/00v). Profiles hold identity-adjacent data | never credentials, never authorization state.

---

## 1. User Profile Overview

### 1.1 Purpose
Own every piece of user-facing, user-owned data that is not a credential and not an entitlement. The profile is the canonical source of truth for who the user is, how they want the product to behave, and what other users may see about them.

### 1.2 Business goals
- Deliver a personalized, localized, accessible experience out of the box.
- Reduce time-to-value: profile completeness drives activation, retention, and upsell.
- Enable public discoverability (creator, developer, marketplace) without leaking PII.
- Support enterprise directory needs (employee profiles, org charts, verification).
- Meet privacy regulations (GDPR, CCPA, LGPD, UK-DPA, PIPEDA, DPDP) as a first-class product surface.

### 1.3 Technical goals
- Strict separation of identity, authorization, and profile.
- Composition over inheritance for profile types (personal, business, creator, developer, enterprise, org).
- Field-level privacy, versioning, and audit.
- Read-heavy, cache-friendly, RLS-safe.
- API-first, event-driven, ready to extract into a microservice.

### 1.4 Module responsibilities
- Store and serve personal, professional, contact, localization, preference, accessibility, and privacy data.
- Manage avatars and profile media (metadata; bytes live in Storage 05).
- Enforce field visibility according to privacy settings.
- Emit lifecycle events for downstream consumers.
- Provide export (DSAR) and deletion (right to erasure) workflows.

### 1.5 Module boundaries (what profiles do NOT own)
| Concern | Owner module |
|---|---|
| Passwords, sessions, MFA, OAuth linking | 01 Auth |
| Roles, entitlements | 02/00af RBAC |
| Permission grants | 00ag Permissions |
| Team/workspace membership | 03/00ah Teams |
| Billing identity, tax IDs, invoices | 07 Billing |
| Notification delivery channels config values | 08 Notifications (profile stores *preferences*, not transport secrets) |
| Audit storage | 11 Audit |

### 1.6 Integration strategy
Profiles publish **events** and expose **read models** (views, RPCs). Other modules never write to profile tables directly; they subscribe to events or read from `v_public_profile` / `v_profile_self`. Profiles never call other modules synchronously except through published, versioned interfaces.

---

## 2. Profile Domain Model

```text
                    ┌─────────────────────────┐
   auth.users ────► │       profiles          │  (1:1 with auth.users; PK = user_id)
                    │  core envelope + status │
                    └────┬────────┬────────┬──┘
                         │        │        │
     ┌───────────────────┘        │        └────────────────────────┐
     ▼                            ▼                                 ▼
profile_personal          profile_professional              profile_contact
profile_localization      profile_preferences               profile_accessibility
profile_privacy           profile_social_links              profile_custom_fields
profile_avatars           profile_versions                  profile_audit
```

### 2.1 Entities and responsibilities

| Entity | Responsibility |
|---|---|
| **UserProfile (`profiles`)** | Envelope: `user_id`, `handle`, `display_name`, `type`, `status`, `visibility`, `completeness`, `version`, timestamps. Single row per user. |
| **PersonalInformation** | Legal-ish personal fields: legal_name (optional), pronouns, gender (optional), date_of_birth (optional), nationality (optional), primary language. Sensitive. |
| **ProfessionalInformation** | Company, department, job_title, industry, seniority, years_experience, portfolio_url, resume_url. |
| **ContactInformation** | Verified primary email (mirror of auth), secondary emails, phones (E.164), address, region, city, postal_code, country (ISO 3166-1 alpha-2). |
| **Avatar** | Metadata only: object key, mime, width, height, checksum, moderation_status, current flag. History kept. |
| **Biography** | Rich-text (Markdown, sanitized) short_bio (<= 280), long_bio (<= 4000), headline (<= 120). |
| **SocialLinks** | Typed list: platform enum, handle, url (validated), verified flag. |
| **Preferences** | Theme, density, date/time format, first_day_of_week, default_workspace_id, dashboard layout token, per-channel notification prefs. |
| **Localization** | ui_language (BCP-47), content_languages[], time_zone (IANA), locale, currency_display (ISO 4217), measurement_system, number_format. |
| **AccessibilitySettings** | reduce_motion, high_contrast, font_scale, dyslexic_font, screen_reader_hints, caption_prefs. |
| **PrivacySettings** | Per-field visibility map, discoverability, search_indexable, contact_channel, activity_visibility, consent flags. |
| **CustomFields** | Tenant-defined JSONB keyed by `field_definition_id`; schema-validated. |
| **ProfileMetadata** | System-owned: source, provider hints, completeness_score, verification badges, risk flags. |
| **ProfileStatus** | Enum: `pending` \| `active` \| `suspended` \| `archived` \| `soft_deleted` \| `purged`. |
| **ProfileVersion** | Append-only snapshots for compliance and undo. |

### 2.2 Invariants
- Exactly one `profiles` row per `auth.users` row.
- `handle` globally unique, case-insensitive, reserved-name blocked, immutable window of 30 days after change.
- `type` composition is additive; entities join by `user_id`.
- `visibility` on a field is authoritative | RLS and view logic honor it.
- No credential material may enter any profile table.

---

## 3. Profile Types

Composition, not subclassing. `profiles.type` is a discriminator that unlocks optional sub-tables; every profile still has a base row.

| Type | Adds | Notes |
|---|---|---|
| **Personal** | none beyond base | Default on signup. |
| **Business** | `profile_business` (company, size, industry, billing_contact_ref) | Individual acting on behalf of a business. |
| **Organization** | `organization_profiles` (legal_name, registration_no, domain, logo, verified) | Owned by a workspace, not a user. Lives in Teams module (00ah) but shares schema conventions. |
| **Creator** | `profile_creator` (channels, follower counts cache, monetization opt-in) | Public by default. |
| **Developer** | `profile_developer` (github, npm, api_keys_ref, sandbox_ref) | Links to Public API (09). |
| **Enterprise Employee** | `profile_employment` (org_id, employee_id, manager_id, cost_center, start_date) | Provisioned via SCIM (16). |
| **Public** | visibility bundle | Not a physical type | a `visibility` preset. |
| **Private** | visibility bundle | Preset. |
| **AI Profile (future)** | `profile_ai_persona` (persona, tone, memory_scope, safety_tier) | For agent-as-user scenarios. |

A user may hold multiple type facets simultaneously (e.g., personal + creator + developer). The base row's `type` reflects the primary; facet tables are keyed independently.

---

## 4. Profile Lifecycle

```text
        signup / SCIM
             │
             ▼
        [pending] ──complete──► [active] ──verify──► [active + verified]
             │                     │
             │                     ├── suspend ──► [suspended] ── reinstate ──► [active]
             │                     ├── archive ──► [archived]  ── restore   ──► [active]
             │                     └── soft_delete ─► [soft_deleted] ── restore (≤30d) ─► [active]
             │                                                       └── purge (>30d) ──► [purged]
             └── abandon (>30d, no verify) ──► [purged]
```

### 4.1 Transitions
- **Creation**: trigger `handle_new_user` (already in DB) creates `profiles` row with `status='pending'`. Extend to create empty sub-rows lazily on first write.
- **Completion**: `completeness_score` recomputed on every write; crosses 60% => `status='active'`.
- **Verification**: email/phone/domain/org verification set badges in `profile_metadata.verified`.
- **Updates**: every write goes through service layer, produces a `profile_versions` snapshot when material fields change.
- **Versioning**: monotonic `profiles.version`; snapshots keyed by `(user_id, version)`.
- **Archiving**: user- or admin-initiated; profile hidden from search/public, data retained.
- **Soft delete**: PII pseudonymized in read views; row retained 30 days; auth account may remain (Auth module decides).
- **Restoration**: within 30 days, restores prior version.
- **Permanent deletion (purge)**: hard delete + tombstone (`user_id`, `purged_at`) for referential integrity across events.

---

## 5. Personal Information

Fields, all optional unless noted:

| Field | Type | Notes |
|---|---|---|
| full_name (display) | text | required for `active`, <=120 |
| display_name | text | shown in UI; defaults to full_name |
| handle | citext | unique, 3-30, `^[a-z0-9_.-]+$` |
| gender | text | free-form + suggested enum; user-controlled |
| date_of_birth | date | age gate only; never exposed |
| nationality | char(2) | ISO 3166-1 alpha-2 |
| languages | text[] | BCP-47 |
| biography_short | text | <=280 |
| biography_long | text (md) | <=4000, sanitized |
| avatar_id | uuid | fk to `profile_avatars` |
| pronouns | text | <=32 |
| custom_fields | jsonb | validated against tenant schema |

Data class: **PII / sensitive**. Encrypted at rest via Postgres TDE; DoB and nationality additionally column-encrypted (pgsodium) in Phase 4.

---

## 6. Professional Information

| Field | Type | Notes |
|---|---|---|
| company | text | free-form or fk to `organizations` |
| department | text | |
| job_title | text | |
| industry | text | controlled vocabulary |
| seniority | enum | intern..executive |
| years_experience | int2 | |
| skills | text[] | tag-normalized |
| certifications | jsonb[] | {name, issuer, issued_at, expires_at, url} |
| portfolio_url | text | validated URL, http(s) only |
| website | text | validated URL |
| resume_object_key | text | Storage 05 reference |
| professional_metadata | jsonb | seniority signals, verified employer id |

---

## 7. Contact Information

| Field | Type | Notes |
|---|---|---|
| primary_email | citext | mirror of `auth.users.email`, read-only for user through profile API |
| secondary_emails | jsonb[] | {email, verified, label} |
| phones | jsonb[] | {e164, verified, label} |
| emergency_contact | jsonb | {name, relation, phone_e164}; encrypted |
| address_lines | text[] | encrypted |
| city, region, postal_code | text | |
| country | char(2) | ISO |
| time_zone | text | IANA |

All secondary contacts go through a verification workflow (token + rate limit). Emergency contact and address are column-encrypted.

---

## 8. Preferences & Personalization

| Field | Type | Notes |
|---|---|---|
| ui_language | text | BCP-47 |
| theme | enum | system\|light\|dark\|hc |
| density | enum | compact\|comfortable |
| date_format | text | ICU pattern token |
| time_format | enum | 12h\|24h |
| first_day_of_week | int2 | 0-6 |
| notification_prefs | jsonb | per-channel per-category map; mirrors `notification_preferences` table in 08 |
| communication_prefs | jsonb | marketing opt-ins, product updates, digest cadence |
| dashboard_prefs | jsonb | layout token, widget order |
| default_workspace_id | uuid | fk (nullable) |
| accessibility | jsonb | see §2.1 |
| ai_prefs (future) | jsonb | tone, verbosity, memory opt-in, model preference |

Preferences are **client-cacheable** and **write-through**; server is authoritative.

---

## 9. Privacy Settings

Model: **per-field visibility** plus **global toggles**.

```text
visibility ∈ { public, authenticated, org, team, connections, private }
```

| Setting | Default | Notes |
|---|---|---|
| profile_visibility | authenticated | applies to base profile page |
| field_visibility | jsonb map | per-field override; missing => inherits profile_visibility |
| search_indexable | false | opt-in to appear in global search |
| discoverable_by_email | false | reverse-lookup toggle |
| discoverable_by_phone | false | |
| contact_channel | in_app | in_app\|email\|none |
| activity_visibility | connections | who sees my activity feed |
| consents | jsonb | GDPR consent registry: {purpose, granted_at, source, version} |
| data_retention_days | null (=policy default) | user may shorten but not extend below policy floor |
| dsar_last_export_at | timestamptz | |

Enforcement points: RLS on tables, SECURITY DEFINER view `v_public_profile`, API serializers, and search indexer.

---

## 10. Relationships

| Related module | Relationship | Direction |
|---|---|---|
| Users / Auth | 1:1 by `user_id` | Auth ⇒ Profile (create), Profile never mutates Auth |
| Roles | Profile referenced by `user_roles.user_id` | Read-only |
| Permissions | Not referenced directly | Enforced via `has_permission()` |
| Teams / Orgs | Profile referenced by `workspace_members.user_id` | Read-only; team may show cached display name |
| Notifications | Preferences source of truth for opt-ins | Notifications reads |
| Billing | Profile provides display name; billing has its own tax/legal identity | Read-only |
| Analytics | Emits `profile.*` events; anonymized aggregates | Write via events |
| Audit | Every mutation writes `audit_logs` via `log_audit()` | Write |
| Developer APIs | Developer facet + public profile | Read |
| AI Platform | Preferences + AI persona facet | Read (future) |

---

## 11. REST API Architecture

Base path: `/api/v1/profiles`. All routes JSON, ETag'd, cursor-paginated where applicable.

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/me` | user | Full self profile (all facets user is entitled to see). |
| PATCH | `/me` | user | Partial update to base + owned facets. Idempotency-Key required. |
| PUT | `/me/preferences` | user | Full replace of preferences object. |
| PATCH | `/me/privacy` | user | Update privacy settings. |
| POST | `/me/avatar` | user | Multipart upload; returns signed URL + processing job id. |
| DELETE | `/me/avatar` | user | Reverts to initials avatar. |
| GET | `/me/versions` | user | List profile versions (paginated). |
| POST | `/me/restore/:version` | user | Restore prior version (creates new version). |
| POST | `/me/export` | user | DSAR: enqueue full export; returns job id. |
| DELETE | `/me` | user | Soft delete; body `{ reason? }`. |
| POST | `/me/restore` | user | Restore soft-deleted (≤30d). |
| GET | `/:handle` | public/auth | Public projection per privacy settings. |
| GET | `/search?q=` | auth | Only over `search_indexable=true` profiles. |
| GET | `/:user_id` | admin/team | Admin/team-scoped view; RLS-enforced. |
| POST | `/admin/:user_id/suspend` | admin | Requires `profiles.admin.suspend`. |
| POST | `/admin/:user_id/purge` | admin | Hard delete; two-person rule; audit. |

Response contract: envelope `{ data, meta: { version, etag, visibility_context }, links }`.

Errors follow RFC 7807. Rate limits: `/me` writes 30/min, `/search` 60/min, `/avatar` 6/hour.

---

## 12. Database Design

### 12.1 Tables (public schema unless noted)

```text
profiles(
  user_id uuid PK REFERENCES auth.users(id) ON DELETE CASCADE,
  handle citext UNIQUE NOT NULL,
  display_name text,
  type text NOT NULL DEFAULT 'personal',
  status text NOT NULL DEFAULT 'pending',
  visibility text NOT NULL DEFAULT 'authenticated',
  completeness int2 NOT NULL DEFAULT 0,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  soft_deleted_at timestamptz,
  purged_at timestamptz
)

profile_personal(user_id PK/FK, full_name, legal_name, gender, dob, nationality,
                 pronouns, biography_short, biography_long, avatar_id, custom jsonb)

profile_professional(user_id PK/FK, company, department, job_title, industry,
                     seniority, years_experience, skills text[], website, portfolio_url,
                     resume_key, meta jsonb)

profile_contact(user_id PK/FK, secondary_emails jsonb, phones jsonb,
                emergency_contact_enc bytea, address_enc bytea, city, region,
                postal_code, country char(2), time_zone text)

profile_localization(user_id PK/FK, ui_language, content_languages text[],
                     locale, currency_display char(3), measurement_system,
                     number_format, first_day_of_week int2)

profile_preferences(user_id PK/FK, theme, density, date_format, time_format,
                    dashboard_prefs jsonb, notification_prefs jsonb,
                    communication_prefs jsonb, default_workspace_id uuid,
                    ai_prefs jsonb)

profile_accessibility(user_id PK/FK, reduce_motion bool, high_contrast bool,
                      font_scale numeric, dyslexic_font bool, extras jsonb)

profile_privacy(user_id PK/FK, profile_visibility, field_visibility jsonb,
                search_indexable bool, discoverable_by_email bool,
                discoverable_by_phone bool, contact_channel, activity_visibility,
                consents jsonb, data_retention_days int)

profile_social_links(id PK, user_id FK, platform, handle, url, verified bool,
                     display_order int2)

profile_avatars(id PK, user_id FK, object_key text, mime, width, height,
                checksum, moderation_status, is_current bool, created_at)

profile_custom_field_defs(id PK, tenant_id, key, label, schema jsonb,
                          scope text, required bool)
profile_custom_field_values(user_id, field_id, value jsonb, PK(user_id,field_id))

profile_versions(user_id, version int, snapshot jsonb, changed_by uuid,
                 reason text, created_at, PK(user_id,version))

profile_verifications(id PK, user_id, kind, target, code_hash, expires_at,
                      verified_at)

profile_handle_history(user_id, handle_prev, handle_new, changed_at)

profile_tombstones(user_id PK, purged_at, region)
```

### 12.2 Indexes
- `profiles(handle)` unique; `profiles(status, updated_at)`; partial `profiles(status) WHERE status='active'`.
- `profile_professional USING GIN (skills)`; `profile_personal USING GIN (custom)`.
- `profile_privacy(search_indexable) WHERE search_indexable`.
- Full-text: `tsvector` generated column over `display_name, handle, biography_short, skills, company, job_title` (only for `search_indexable=true`), GIN.
- `profile_social_links(user_id, display_order)`.
- `profile_versions(user_id, version DESC)`.

### 12.3 Grants & RLS (pattern for every table)
`GRANT SELECT ON public.profiles TO anon;` (only handles/public projection via view) is **not** granted directly; instead we grant on the view `v_public_profile`. All base tables:
```
GRANT SELECT, INSERT, UPDATE, DELETE ON public.<t> TO authenticated;
GRANT ALL ON public.<t> TO service_role;
ALTER TABLE public.<t> ENABLE ROW LEVEL SECURITY;
```
Policies:
- Self access: `user_id = auth.uid()`.
- Admin: `public.has_permission(auth.uid(), 'profiles.admin.read'|'.write')`.
- Team visibility: `EXISTS (SELECT 1 FROM workspace_members wm WHERE wm.user_id = profiles.user_id AND wm.workspace_id IN (my active workspaces))` gated by `profile_privacy.profile_visibility`.
- Public view: served by `v_public_profile` (SECURITY INVOKER) that masks fields per privacy map; `GRANT SELECT ON v_public_profile TO anon, authenticated`.

### 12.4 Triggers
- `update_updated_at_column` on all tables.
- `profile_bump_version` on material updates: increments `profiles.version`, writes `profile_versions`.
- `profile_compute_completeness` recalculates score.
- `profile_audit_trigger` calls `log_audit('profiles.update', 'profile', user_id, diff)`.
- `profile_handle_reserve` inserts into `profile_handle_history`, enforces 30-day cool-down.

### 12.5 Forbidden
- No CHECK constraints depending on `now()`; use triggers.
- No storage of tokens, passwords, session ids.
- No FKs from profile tables to `auth.users` other than `profiles.user_id` (avoid fanout on account deletion; use `ON DELETE CASCADE` from `profiles` only).

---

## 13. Folder Structure

```text
src/modules/profiles/
  controllers/          # Edge Function handlers (Deno) + client-side route controllers
    me.controller.ts
    public.controller.ts
    admin.controller.ts
  services/             # Use cases (application layer)
    UpdateProfile.ts
    UploadAvatar.ts
    ExportProfile.ts
    RestoreProfile.ts
    ChangeHandle.ts
  repositories/         # Data access (Supabase client, SQL, RPC)
    ProfileRepo.ts
    PreferencesRepo.ts
    PrivacyRepo.ts
    AvatarRepo.ts
    VersionRepo.ts
  entities/             # Pure domain objects + invariants
    Profile.ts
    Preferences.ts
    Privacy.ts
    Avatar.ts
    Handle.ts
  dto/                  # Request/response schemas (zod)
    UpdateProfileDto.ts
    PreferencesDto.ts
    PrivacyDto.ts
  validators/           # zod schemas + reusable field validators
    fields.ts
    handle.ts
    urls.ts
  middleware/           # Auth, rate-limit, idempotency, ETag
    requireAuth.ts
    rateLimit.ts
    idempotency.ts
  policies/             # Authorization guards mapped to permissions
    profilePolicy.ts
    adminPolicy.ts
  events/               # Outbox producers + typed event contracts
    events.ts
    outbox.ts
  jobs/                 # Background workers
    avatarProcessing.ts
    completenessRecompute.ts
    dsarExport.ts
    softDeletePurge.ts
    searchReindex.ts
  routes/               # Route table for API gateway
    v1.routes.ts
  config/               # Feature flags, limits, allowed hosts
    limits.ts
    reserved-handles.ts
  tests/
    unit/
    integration/
    contract/           # OpenAPI contract tests
shared/
  privacy/              # Field visibility utils, redactors
  i18n/                 # BCP-47 helpers, tz utils
  media/                # Signed URL helpers, image pipeline glue
  crypto/               # pgsodium client wrappers
```

Purpose:
- **controllers**: I/O adapters, no business logic.
- **services**: orchestrate repos, emit events, enforce transactions.
- **repositories**: only DB/storage calls; no domain rules.
- **entities**: invariants (handle format, visibility combinations).
- **policies**: single source of authorization decisions, backed by `has_permission()`.
- **events/outbox**: reliable publish (Phase 3+).
- **jobs**: idempotent, re-entrant, record `last_run_at`.

---

## 14. Validation Rules

All validation via `zod` on client and server; server rules are authoritative.

| Field | Rule |
|---|---|
| handle | `^[a-z0-9](?:[a-z0-9_.-]{1,28}[a-z0-9])$`, not in reserved list, unique |
| display_name | 1..120, no control chars |
| full_name | 1..120 |
| email | RFC 5322, lower-cased, MX-check on secondary emails |
| phone | E.164 via libphonenumber; verify before use |
| url | http/https only, host not on blocklist, max 2048 |
| biography_short | <=280, sanitized text |
| biography_long | <=4000, Markdown then HTML sanitized (allowlist), no scripts |
| avatar | mime in {png, jpeg, webp, avif}, <=5 MB, <=4096px each side, virus-scanned |
| dob | age >= regional minimum (13 US, 16 EU, 14 KR, etc.); no future dates |
| country | ISO 3166-1 alpha-2 |
| time_zone | must resolve in IANA tz db |
| ui_language | must be in supported locales set |
| skills | <=50 entries, each <=40 chars, kebab-normalized |
| custom fields | validated against `profile_custom_field_defs.schema` (JSON Schema) |

Cross-field: cannot set `discoverable_by_email=true` when `profile_visibility='private'`.

---

## 15. Security

- **Data classification**: Public, Internal, PII, Sensitive-PII (dob, nationality, address, emergency contact). Sensitive-PII column-encrypted with pgsodium; keys managed via Supabase Vault; rotated annually.
- **Privacy controls**: field-level visibility enforced at DB (view), API (serializer), and index (search excludes non-indexable).
- **RBAC integration**: every write path checks `has_permission(auth.uid(), 'profiles.<action>')`; admin actions gated by `profiles.admin.*` slugs (00ag).
- **Avatar security**: uploaded to quarantine bucket, ClamAV scan job, image re-encode via `sharp`-equivalent in worker, EXIF stripped, moderation (Rekognition-class) before promotion to public bucket. Signed URLs, 1h TTL.
- **Audit logging**: `log_audit()` on every mutation with before/after diff; sensitive fields diffed as `{changed: true}` not values.
- **GDPR / DSAR**: export via job; deletion within 30 days of request; consent registry per purpose; DPA-ready records.
- **OWASP**: input validation, output encoding, SSRF-safe URL fetching (no fetching user URLs server-side except through allowlisted preview service), CSRF via SameSite + double-submit for cookie flows, rate limits, brute-force protection on handle enumeration.
- **Handle enumeration**: public `/:handle` returns 404 uniformly for non-existent and private; search only over `search_indexable=true`.

---

## 16. Performance

- **Caching**:
  - Client: React Query keyed by `user_id` + `etag`; SW cache for avatars.
  - Edge: CDN cache for `v_public_profile` responses keyed by `handle+version`, purge on `profile.updated` event.
  - Redis (Phase 3): `profile:self:{user_id}` TTL 5m, invalidated by event.
- **Avatar pipeline**: multi-size WebP/AVIF (32, 64, 128, 256, 512), stored under content-addressed keys, served via CDN with immutable cache.
- **Lazy loading**: sub-tables joined only when requested; base `/me` returns envelope + top-used fields; other facets via `?expand=` param.
- **Pagination**: cursor by `(updated_at desc, user_id)` for admin lists.
- **Search**: Postgres FTS in Phase 2; move to OpenSearch/Meilisearch in Phase 5 for >5M profiles; indexer subscribes to `profile.updated` events.
- **Indexes**: see §12.2; add BRIN on `profile_versions.created_at` once table > 10M rows.
- **Background jobs**: completeness recompute, avatar processing, search reindex, DSAR export, purge sweeper, cache warmup.

Targets:
- p95 GET `/me`: <120 ms.
- p95 GET `/:handle` (CDN miss): <200 ms.
- Avatar first-byte: <50 ms (CDN).

---

## 17. Monitoring

Metrics (Prometheus naming):
- `profile.updates.total{field, type}`
- `profile.avatar.uploads.total{result}`
- `profile.avatar.processing.duration.ms` (histogram)
- `profile.preferences.change.total{key}`
- `profile.privacy.change.total{setting}`
- `profile.softdelete.total`, `profile.purge.total`
- `profile.api.latency.ms{route, method, status}`
- `profile.completeness.score` (gauge, per-percentile)
- `profile.search.qps`, `profile.search.latency.ms`

Alerts:
- Avatar processing failure rate > 2% (10 min).
- DSAR export job age > 24h.
- Purge sweeper not run in >48h.
- Unusual spike in `profile.privacy.change` (possible mass-scrape).
- Handle change rate anomaly (impersonation attempts).

Traces: OTel spans for every service; correlation id propagated from API to jobs.

---

## 18. Logging & Auditing

Streams:
- **Profile logs**: mutation events with actor, target, diff hash, correlation id.
- **Preference logs**: high-volume; sampled; aggregated hourly.
- **Privacy logs**: full retention, no sampling.
- **Security logs**: auth-adjacent (handle change, secondary email verified, deletion requested).
- **Audit logs**: canonical via `log_audit()` into `audit_logs` (module 11); retained 90d hot, 2y warm, 7y cold.
- **Compliance logs**: consent registry snapshots on every change; export daily to compliance bucket.

Log data never contains raw sensitive-PII values | only field names, sizes, and hashes.

---

## 19. Event-Driven Architecture

Transport: Postgres outbox (`profile_events_outbox`) → dispatcher (Edge Function or worker) → bus (Phase 5: NATS/Kafka). At-least-once, idempotency keys, ordered per `user_id`.

Events (v1 contract, JSON, `type` in reverse-dns):
| Event | Payload highlights | Consumers |
|---|---|---|
| `profile.created` | user_id, type, source | Analytics, Notifications (welcome), CRM |
| `profile.updated` | user_id, version, changed_fields[] | Search indexer, CDN purger, Teams (display refresh), Analytics |
| `profile.avatar.uploaded` | user_id, avatar_id, moderation_status | Search, CDN, Moderation queue |
| `profile.preferences.updated` | user_id, keys[] | Notifications, i18n cache, AI persona |
| `profile.privacy.updated` | user_id, keys[] | Search reindex (may drop from index), CDN purge |
| `profile.softdeleted` | user_id, at | Teams (mark inactive), Billing (proration), Notifications (cancel) |
| `profile.restored` | user_id | Reverse of above |
| `profile.purged` | user_id, region | All modules: hard-delete FK-referenced denorm |
| `profile.exported` | user_id, job_id, size | Compliance |
| `profile.handle.changed` | user_id, old, new | Public URL redirector, search, links table |

Consumers must be idempotent on `(event_id)`.

---

## 20. Integration Strategy

| Module | Contract |
|---|---|
| **Auth (01)** | Provides `user_id` and email; profile subscribes to `auth.user.created`, `auth.email.changed`. |
| **RBAC (02/00af)** | Profile consumes `has_role` for admin gates only; profile visibility never depends on role beyond admin. |
| **Permissions (00ag)** | Profile calls `has_permission()` for every write; publishes no permissions. |
| **Teams (00ah)** | Team pages read `v_public_profile` and cached display fields; on `profile.updated`, Teams purges its cache. |
| **Organizations** | Enterprise profiles reference `org_id`; SCIM writes go through Teams → Profile via signed internal API. |
| **Notifications (08)** | Reads `profile_preferences.notification_prefs`; profile emits preference-change events. |
| **Analytics (06)** | Consumes all `profile.*` events; profile never queries analytics. |
| **Billing (07)** | Billing owns tax/legal identity; reads display_name only. |
| **Developer APIs (09)** | Developer facet is source of truth for public developer page; API key issuance stays in 09. |
| **Admin (10)** | Admin console uses admin routes with two-person rule for destructive ops. |
| **AI Platform (15)** | Reads preferences and (opt-in) memory scope; consumes `profile.preferences.updated` to invalidate persona caches. |
| **Multi-tenant (16)** | Profile scoped by `tenant_id` where applicable (enterprise employees); custom fields per tenant. |

Rule: **no cross-module joins in application code**. Cross-module data is read via views or events, never by reaching into another module's tables.

---

## 21. Testing Strategy

- **Unit**: entities (handle rules, visibility combinations), validators, redactors.
- **Integration**: repo ↔ Postgres, RLS matrices (self/other/admin/anon × visibility), trigger correctness (version bump, audit, completeness).
- **Contract**: OpenAPI spec pinned; PR fails on breaking changes; client codegen verified.
- **Validation**: property-based tests (fast-check) for handle, url, phone, custom-field schemas.
- **Privacy**: golden tests | for each visibility preset, assert exact set of fields returned to each viewer class (owner, admin, team, connection, authenticated, anon).
- **Security**: SSRF tests on URL fields, XSS on bio, upload fuzzing on avatar, IDOR on `/:user_id`, enumeration timing tests on `/:handle`.
- **Performance**: k6 load tests | `/me` at 5k rps, `/:handle` at 20k rps CDN-miss.
- **Regression**: snapshot tests on `v_public_profile` outputs across privacy permutations.
- **Migration tests**: shadow-run against production-shaped dataset; verify version snapshots created.

Coverage floor: 85% lines, 100% on policies/, validators/, privacy/.

---

## 22. Scalability

- **Scale envelope**: 50M profiles, 500M `profile_versions`, 5k profile writes/sec peak.
- **Partitioning**: `profile_versions` by month (RANGE on `created_at`); `profile_events_outbox` by day, dropped after dispatch + retention.
- **Sharding path**: `user_id` hash; profile module is naturally partitionable because writes are per-user.
- **Multi-tenancy**: tenant-scoped custom fields; tenant id denormalized into `profiles` for enterprise; RLS gates by tenant.
- **Global regions**: profile home region stored on `profiles.home_region`; reads route to nearest replica; writes route to home; async replication to read replicas; CDN in front of public.
- **Microservices migration**: module already has bounded context (own schema, own events, own API). To extract: move tables to `profile_*` schema, replace direct DB joins in other modules with view/event contracts (already the rule), deploy service, front with API gateway; no consumer code change beyond DNS.
- **Horizontal scaling**: stateless Edge Functions; workers scale by queue depth; DB scaled with read replicas + PgBouncer.

---

## 23. Common Anti-Patterns

| Anti-pattern | Why bad | Avoidance |
|---|---|---|
| Mixing auth with profile (passwords, MFA seeds on profile) | Blast radius, GDPR nightmare | Keep in `auth` schema; profile only stores user-owned data |
| Storing roles on profile | Privilege escalation via profile update | Roles live in `user_roles`, checked via `has_role/has_permission` |
| Sensitive PII in application logs | Compliance breach | Log field names and hashes, never values; use redactors |
| Hardcoded profile fields in code | Impossible to evolve for enterprise | Custom fields with schema-defined definitions |
| Single fat `profiles` table with 60+ columns | Update contention, wide rows, poor cache | Split into facets, join on demand |
| No versioning | Can't undo, can't audit | `profile_versions` snapshot on material changes |
| No audit trail | Can't answer regulator | `log_audit()` on every mutation |
| Weak validation (client-only) | Trivially bypassed | zod on server; DB constraints; triggers |
| Ad-hoc privacy checks scattered in UI | Leaks are guaranteed | Single serializer + DB view honoring privacy map |
| Direct cross-module joins | Breaks bounded contexts, blocks extraction | Views + events only |
| Deleting rows on account close | Breaks references, regulator wants proof of deletion | Soft delete → purge with tombstone |
| Public search over everything | Scraping, doxxing | Opt-in `search_indexable`, uniform 404s |
| Storing avatar bytes in DB | Bloats WAL, kills backups | Storage bucket + metadata row |
| Free-form country / timezone | Data quality disaster | ISO 3166 / IANA validation |

---

## 24. Enterprise Best Practices

- **Privacy by Design**: default private-ish (`authenticated` visibility), opt-in to public; every field ships with a visibility default; DSAR and deletion are first-class APIs.
- **Architecture**: bounded context, own schema, own events, thin controllers, fat services, dumb repos.
- **Security**: least-privilege RLS; column-level encryption for sensitive PII; two-person rule for admin destructive ops; signed URLs for media; strict CSP.
- **Performance**: read model separation (`v_public_profile`), CDN for public, Redis for self, background pipelines for heavy work.
- **Scalability**: partitioned versions, event-driven fanout, region-aware routing.
- **Maintainability**: OpenAPI as source of truth; codegen for client; zod schemas shared between client and server (isomorphic).
- **Developer experience**: fixtures and factories; local Supabase; contract tests in PR.
- **Operational excellence**: runbooks for purge, DSAR export, handle-conflict resolution, avatar moderation backlog.
- **Compliance**: consent registry, retention policies, DPA-ready reports, per-region data residency.

---

## 25. Implementation Roadmap

### Phase 1 | Foundation (Weeks 1-3)
- **Objectives**: base tables, RLS, self CRUD, handle uniqueness, avatar upload MVP.
- **Deliverables**: `profiles`, `profile_personal`, `profile_contact`, `profile_localization`, `profile_preferences`, `profile_privacy`, `profile_avatars`, `v_public_profile`, `/me` GET/PATCH, avatar upload edge function, zod validators, audit trigger.
- **Dependencies**: 00ae Users, 00ag Permissions, 05 Files, 11 Audit.
- **Priority**: P0. **Complexity**: M.
- **Validation**: RLS matrix tests pass; `/me` p95 < 150ms; audit rows on every write.

### Phase 2 | Personalization & Search (Weeks 4-6)
- Preferences UI, theme/i18n/tz plumbing, FTS index over indexable profiles, public `/:handle`, CDN caching.
- Deliverables: `v_public_profile` productionized, search API, preferences hooks.
- Priority: P0. Complexity: M.
- Validation: privacy golden tests; CDN hit ratio > 90%.

### Phase 3 | Versioning, Events, Jobs (Weeks 7-9)
- `profile_versions`, `profile_events_outbox`, dispatcher, avatar processing worker, completeness recompute, Redis cache.
- Priority: P1. Complexity: M.
- Validation: event delivery >= 99.9%; version snapshot on every material change.

### Phase 4 | Privacy, Encryption, DSAR (Weeks 10-12)
- Column encryption for sensitive PII, consent registry, DSAR export job, soft delete + purge sweeper, GDPR admin tools.
- Priority: P0 for GA. Complexity: L.
- Validation: DSAR completes < 24h; purge sweeper idempotent; regulator drill passes.

### Phase 5 | Enterprise & Directory (Weeks 13-16)
- Enterprise employee facet, SCIM ingestion via Teams, org profiles, verified badges, custom fields per tenant.
- Priority: P1. Complexity: L.
- Validation: SCIM conformance suite; tenant isolation tests.

### Phase 6 | Scale & Regionalization (Weeks 17-20)
- Partitioning, read replicas, region-aware routing, external search engine, image CDN tuning.
- Priority: P1. Complexity: L.
- Validation: load test at 5k writes/s and 20k reads/s.

### Phase 7 | Marketplace & Creator (Weeks 21-24)
- Creator facet, developer facet, public profile pages with SEO, verification workflows.
- Priority: P2. Complexity: M.
- Validation: SEO audit; verification abuse-tests.

### Phase 8 | AI Personalization (Weeks 25-28)
- AI persona facet, preference-driven prompt hints, opt-in memory scope, safety tiers, event hooks into AI platform.
- Priority: P2. Complexity: M.
- Validation: opt-in enforced end-to-end; preference change invalidates AI caches < 60s.

### Phase 9 | Microservice Extraction (Weeks 29-32, optional)
- Move to dedicated service, API gateway front, contract freeze, blue/green cutover.
- Priority: P3. Complexity: L.
- Validation: zero consumer changes; error budget preserved.

---

## 26. Future Readiness

- **Multiple profile types**: composition already supports adding facets without schema breakage.
- **Enterprise employee directories**: SCIM-ready; org hierarchy via Teams; manager chains queryable.
- **Organization profiles**: shared schema conventions; verification via DNS/email domain.
- **Verified profiles**: `profile_metadata.verified` badges (email, phone, domain, employer, government-ID via third party).
- **AI-powered personalization**: preferences + AI persona facet + event stream give AI platform a clean, opt-in read surface.
- **Marketplace profiles**: creator/developer facets + public pages + reputation hooks.
- **Public profile pages**: SEO-friendly, CDN-cached, per-locale.
- **Multi-region deployment**: `home_region`, region-aware writes, replicated reads, per-region purge.
- **Privacy regulations**: consent registry versioned by policy revision; retention policies per region; DSAR/erasure workflows productized.
- **Future SaaS features**: custom-field engine allows tenant-defined extensions without code changes; event contracts versioned to protect consumers.

---

**End of module 00aj | User Profile Management.**
