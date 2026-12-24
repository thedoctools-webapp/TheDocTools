# Phase 3 | Backend foundation

Assessment date: 23 December 2026. Status: Partially Verified. Phase 3 is not complete.

## Scope and safety

Reuse Lovable Cloud, the existing React application, optional accounts, permission registry, event gateway and admin dashboard. No duplicate database, conversion service, payment integration or tracking transport. Preserve 355 public tools and local file processing. This assessment and local code tranche changes no live schema, account role, authentication configuration, storage policy, schedule or retention rule, and deploys nothing.

The supplied `use-mobile.tsx` report contains the instruction “read file work on it”, not a compiler diagnostic. The actual hook imports React explicitly. The current platform code checks report build OK; no repair to that hook was warranted.

## 1. Verified baseline

Live read-only inspection:

| Area | Evidence | Result |
| --- | --- | --- |
| Database | Public tables, policies, functions and non-internal triggers | 385 tables, 658 policies, 414 functions, 277 triggers |
| RLS | Public tables with RLS disabled | 0 |
| Database footprint | `pg_database_size` | 660,376,723 bytes, approximately 660.4 MB or 629.8 MiB |
| Catalogue | Exact counts grouped by status | 355 published, 27 archived, zero premium flags in either group |
| Accounts | Exact profile count | 4 |
| Administrators | Roles and verified MFA factors | Primary account has admin + super_admin and one verified factor; asifvy1@gmail.com has admin and no verified factor |
| Storage | Bucket settings and exact object count | Nine private buckets, zero objects |
| Tasks | Safe scheduler metadata | 23 active, no paused tasks |
| Central events | Exact count and time range | One historical event, dated 2 August 2026; not evidence of current instrumentation coverage |
| Registry | Active definitions | 22 active names, including five tool events |
| Query sample | Read-only EXPLAIN ANALYZE on empty 30-day tool-usage table | Execution 0.476 ms; not a volume or load benchmark |

The task-history table's current size/count could not be queried: the tool refuses cron internals. The Phase 1 report's 584 MB / 5,172 rows is historical evidence only. Do not report that as a current measurement, retry through alternate credentials, or rebuild the table without approval.

## 2. Architecture and trust boundaries

```text
Guest or optional signed-in visitor
  |
  +-- Static tool registry -> browser engine -> local Blob download
  |     No Cloud dependency for local processing; no file-content analytics
  |
  +-- Theme / interface preferences
  |     Guest device settings; validated accent, density and motion
  |     Proposed optional account synchronization, not implemented in this tranche
  |
  +-- Consent -> existing tracking SDK -> track-ingest
  |     Registry validation, verified identity, trusted scopes, deduplication
  |       -> track_events / track_sessions -> existing aggregates
  |
  +-- Cloud Auth -> profiles + user_roles
  |       -> permission RPC / RLS -> protected dashboard modules
  |
  +-- Trusted scheduler / server handlers
          -> existing monitoring, summaries and audit records
```

A route guard is presentation, not authorization. RLS and verified server checks remain the data boundary. Publishing client code and changing Cloud schema are distinct operations; this instance serves preview and production together.

## 3. Existing versus proposed domains

| Domain | Existing reusable source | Proposed incremental work |
| --- | --- | --- |
| Identity | Auth users, profiles, user_roles, permissions, role_permissions | Keep existing identities; validate public edits; verify session and recovery flows |
| Interface preferences | PreferencesContext, next-themes | Validated local values added; consider a nullable/defaulted profile field only after owner profile decision and migration gates |
| Tool catalogue | tools, categories, category_nodes, built-in registry | Reconcile metadata only; preserve routes, 27 archived rows and browser fallback |
| Recent tools | recent_tools, recent_activity, useRecentTools | Review semantics before modifying; add explicit opt-out/clear only with safe owner-only controls |
| Notifications | notification_preferences, notification_digests | Keep existing system; verify categories/defaults and consent, no automatic promotional opt-in |
| Usage | track_event_defs, track_property_defs, track_events, track_sessions; existing legacy aggregates | Reuse central gateway; map existing call sites before migrating legacy transports |
| Administration | Existing /dashboard and /admin modules, audit_logs, site_settings | Verify module permissions, paginated queries, confirmations and error states |
| Monitoring | error_reports, web_vitals, sec_events, existing schedules and handlers | Verify actual task outcomes and alert destination; do not create duplicate recurring jobs |

Do not create every entity named in the brief. There is no public user_preferences or user_settings table in the inspected schema. For one-to-one preference data with profile access rules, prefer an additive profile column over a competing table. A separate table is appropriate only if its access rules genuinely differ.

## 4. Relevant existing table definitions and relationships

```text
Auth users
  +-- profiles(id PK/FK, email, full_name, avatar_url, bio,
  |            created_at, updated_at, plan_id, last_login_at, suspended_at)
  +-- user_roles(id PK, user_id FK, role enum, unique(user_id, role))
  +-- recent_tools(user_id FK, tool_slug, used_at, use_count,
  |                primary key(user_id, tool_slug))
  +-- notification_preferences(id PK, user_id FK, channel, category,
  |                            enabled, timestamps, unique(user_id,channel,category))
  +-- audit_logs(actor_id nullable FK with ON DELETE SET NULL)

categories <- tools(category_id nullable FK with ON DELETE SET NULL)
tools(slug UNIQUE, status, metadata and existing lifecycle fields)
```

Profiles and role rows reference Auth users with ON DELETE CASCADE. Existing account preference/history rows also cascade. Audit actor deletion preserves the audit record. None of these relationships were changed. Tool history currently stores a text slug, not a catalogue FK: validate and reconcile existing data before proposing a new constraint.

## 5. RLS and permission design

### Verified existing rules

- Profiles: own-row insert/update/read plus co-member read. A trigger blocks browser changes to identity, suspension and plan fields.
- User roles: own reads and admin-managed writes; inspect existing guard dependencies before changing role assignment.
- recent_tools and notification_preferences: authenticated owner-only management.
- Catalogue: published public read plus staff management. Published metadata must never gate browser tool availability.
- audit_logs: own-actor insert and administrative read; no ordinary update/delete policy.
- track_events: administrative read only. No client write policy. Handler uses verified identity and trusted scopes.
- track_sessions: administrative read plus own-session read.
- `has_permission`: staff permission list requires aal2 and refuses suspended users.
- `has_role`: refuses suspended users but does not itself enforce aal2. Thus not all role-based database rules have the same MFA guarantee as dashboard permission checks.

### Permission matrix to validate

| Surface | Guest | Registered | Support | Admin | Super Admin |
| --- | --- | --- | --- | --- | --- |
| 355 local tools | Yes | Yes | Yes | Yes | Yes |
| Own profile/preferences | No account | Own only | Own only | Own only | Own only |
| Own optional history | Local only | Own only | Own only | Own only | Own only |
| Support module | No | No | Granted permission + step-up | Granted permission + step-up | Granted permission + step-up |
| Catalogue/content/analytics/audit/settings | No | No | Only explicit grant | Permission + step-up | Permission + step-up |
| Role changes | No | No | No | Existing permission checks; audit | High-risk grant policy and audit |

This is a target verification matrix, not a claim that every cell was exercised. Do not assign roles or change other administrators' access during assessment.

### Security scan

Fresh quick scan: one error and one informational note. The screenshot policy is not an unconditional all-files grant: it binds `objects.name` to a published tool's `screenshot_url`, or permits an administrator. The scanner flags this intentional non-owner public-product access. Keep it listed pending direct permitted/refused object tests; zero current objects is not proof of future safety. Direct column-privilege checks confirm anon and authenticated can select the public name but cannot select the internal user_id. This narrows the informational note without proving every other author field safe. No finding was dismissed or marked fixed in this tranche. A fresh deep scan has been requested and remains pending.

## 6. Implemented local safeguards

1. Central analytics checks consent again before sending a queued batch, drops it on withdrawal and never replays it on later opt-in.
2. Both inspected legacy analytics paths now honor the same rule. The asynchronous legacy session lookup checks consent again before transport. This adds no tracking endpoint.
3. Persisted interface preferences accept only supported accent/density/motion values, default invalid fields, and discard unsupported or inherited keys. Valid existing preferences are preserved.

These changes neither add network events nor touch processing engines, downloads, routes or metadata.

## 7. Authentication and admin assessment

Existing pages cover registration, sign-in, forgotten password, reset password, profile, account and MFA. Existing dashboard navigation declares permission keys and route wrappers. Existing user management uses server search/pagination and audited role/suspension RPCs.

Confirmed gaps to resolve incrementally:

- Account settings passes only a new password for signed-in password changes; it does not collect the current password. Do not change recovery flows to require it.
- ResetPassword does not establish a recovery-only state from `type=recovery` before offering password update.
- AuthContext hydrates from getSession; privileged access must continue relying on server validation. Review verified-user hydration without breaking listener ordering.
- Account export queries three lists without complete pagination and ignores their read errors. This can produce an incomplete export. Review both export surfaces before a shared correction.
- AdminAnalytics computes totals from capped responses and reads profiles under owner/co-member policies. Do not treat these as complete registration metrics; use narrow authorized aggregates instead of opening profile reads.
- Catalogue management exposes existing lifecycle/pricing/delete controls. Refine approved metadata actions without deleting archived tools, changing availability, or enabling paid features.
- Interface preferences are device-local. No account synchronization was added while profile and migration choices are pending.

Resolved on 24 December 2026: the first, second and fourth items above (current password on signed-in change via `lib/security/currentPassword`, recovery-only reset page via `lib/security/recoveryState` marked solely by the sign-in service's PASSWORD_RECOVERY event, complete paginated export via `lib/accountExport`). Preference synchronization is closed as not required by the owner's "keep existing profile fields" decision.

These are code/schema observations, not outcomes from two real accounts. Authentication configuration and real email delivery were not verified.

## 8. Indexing strategy

Existing indexes cover unique tool slugs; tools(category_id,status); recent_tools(user_id,used_at DESC); unique notification_preferences(user_id,channel,category); audit timestamp/actor/entity; track event user/time, name/time, tenant/time, session/time and dedup key.

A unique index already covers tool slug while another simple slug index exists. Do not drop indexes in this tranche. Assess real EXPLAIN plans and write overhead first. For proposed preference fields queried only by profile primary key, no extra index is justified. Admin aggregates should execute in SQL across the full authorized set. Page ordering must include a unique tie-breaker.

## 9. Retention and monitoring strategy

Document each existing retention function, its actual cutoff, target rows, archive behavior and scheduler before changing it. Do not adopt new retention periods automatically. Keep security/admin records separate from optional tool history. Tool events must never include file contents, document text, names, tokens or sensitive URLs; use only registry-supported minimal properties.

The 23 tasks remain unchanged. The stale-content job next runs Monday 28 December at 09:00 UTC and is Not Tested. A scheduler list proves configuration, not accepted execution. Notification outcomes, five-second timeout behavior, alert delivery and recent task error rates require live log evidence. No notification task was disabled.

## 10. Migration and rollback gate

No migration executed.

Before any migration:

1. Confirm newest UTC backup in More -> Database -> Manage -> Backups; this session cannot read backup inventory.
2. Document exact table/function/policy dependencies and intended permitted/refused behavior.
3. Test on an isolated safe environment; main preview is not an isolated database.
4. Prefer nullable/defaulted additions; never recase/drop existing columns or tables.
5. Include reproducible owner/other-user/staff/guest policy tests and a reverse additive migration strategy.
6. Apply only with explicit approval for risky changes. No deployment is authorized by this brief.

Lovable Cloud documentation describes daily database backups with roughly 14 days retention, but that is not evidence a particular backup exists for this project. Backups exclude stored files. Restore is in-place, loses later writes, reverts schema and briefly interrupts availability. It is not a low-risk rollback or point-in-time recovery. User export is available through More -> Database -> Manage -> Settings -> Export data; do not run a full dump from the agent.

For a preference column, rollback is first to disable the new client write/read and return to validated device settings. Leave the added nullable column unused rather than destroy stored data. For an authorization change, prepare an exact reverse policy/function migration and verify it does not widen access. Backup restore requires a separate owner decision.

## 11. Incremental implementation order

1. Complete assessment and capture deep-scan results.
2. Confirm backup, profile scope and administrator MFA choice.
3. Design/test only required additive preference/aggregate migrations in isolation.
4. Repair account/recovery/session controls; preserve optional public use.
5. Synchronize validated preferences with owner-only access and explicit error handling.
6. Map tool lifecycle instrumentation to the existing registry, consent and privacy rules; benchmark without blocking processing.
7. Correct admin metrics/pagination and verify each module's permissions directly.
8. Verify monitoring/task outcomes; configure no new schedule or external recipient without approval.
9. Run full permission, authentication, privacy and all-tool output regression; report untested paths.

## 12. Verification and limitations

- Platform build check after code edits: Passed.
- Initial full suite after central-consent/preference changes: 1,698 Passed.
- Final suite including legacy-consent tests: 1,702 Passed across 197 files.
- Browser: light/dark JSON processing and lossless actual download with Cloud requests blocked; guest admin navigation redirects to sign-in. Passed.
- Browser: corrupted saved interface settings default safely while valid compact density survives. Passed.
- Lint: no errors; existing hook-import boundary warnings remain in analytics modules, now also present in the legacy module's consent import.
- Not Tested: actual sign-up/email/reset/MFA, two real accounts, full administrative permissions, migration rollback, synchronized preferences, large-volume analytics, every tool output, alert delivery, live published changes.
- Requires Approval/Evidence: backup timestamp, safe migration environment, administrator access changes, retention/schedule changes, deployment.
