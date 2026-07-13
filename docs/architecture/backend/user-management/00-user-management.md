# TheDocTools | Enterprise User Management Platform Blueprint

Status: Phase 2 | Prompt 05 deliverable
Owners: Enterprise Product Architect, IAM Architect, Platform Engineering, SRE, Compliance
Target stack: NestJS + TypeScript + Prisma + PostgreSQL 17 + Redis + BullMQ; managed Postgres via Lovable Cloud
Related blueprints: `auth/00-auth-platform.md` (identity/authN), `database/00-blueprint.md` (data), `backend/00-folder-structure.md` (module layout)

This document is the definitive design for the User Management platform: users, profiles, organizations, workspaces, teams, departments, groups, invitations, roles/permissions integration, preferences, activity, and lifecycle. Blueprint only. No source code, no placeholders.

---

## 1. Executive Summary

User Management is the authoritative store of who a user is, where they belong, and what shape their tenancy takes. It sits directly on top of the Authentication platform and directly under RBAC, Billing, AI, CRM, CMS, and Analytics. Every downstream module reads its notion of "user" and "org" from here.

Design pillars
- Identity (authN) and Identity Profile (this module) are separate concerns joined by `user_id`. Auth owns credentials and sessions; this module owns everything else about the person.
- Tenants > Orgs > Workspaces > Teams > Members. Each layer is optional for consumer users, mandatory for enterprise.
- Every state change is a domain event with an audit trail.
- Multi-tenant isolation via RLS, `tenant_id`, `org_id`, and `has_org_role()` SECURITY DEFINER helpers.
- Membership-driven authorization: role is never on the profile. Roles live in `authz.user_roles` and `tenancy.org_memberships`.

## 2. Business Requirements

- Consumer, team, and enterprise plans on the same schema. No forks.
- SSO tenants can enforce membership boundaries: users provisioned via IdP cannot leave the tenant.
- Bulk invite, SCIM 2.0 provisioning (roadmap), CSV import.
- Ownership transfer, org merges, org splits, and org deletion with audit and grace period.
- GDPR/CCPA compliance: export, rectify, delete, and restrict processing per user.

## 3. Functional Requirements

Users: register, activate, complete profile, suspend, reactivate, deactivate, soft delete, restore, hard delete via DSR.

Profiles: personal info, avatar, contact, bio, locale, timezone, country, region, social links, skills, preferences, notification prefs, privacy prefs, accessibility prefs, custom fields; profile visibility (public/tenant/org/team/private); profile revision history.

Organizations: create, brand, set quotas, transfer ownership, add domains, verify domains, enforce SSO, delete with grace period, undelete during grace.

Workspaces: 1..N per org; scope for content, tools, and billing subunits.

Teams: create/rename/delete, nest, add/remove members, promote leader, set team-level roles and permissions.

Departments: create/rename/delete, org-scoped hierarchy, department managers, cost centers, business units, reporting lines.

Groups: static (curated membership) and dynamic (rule-based). Groups grant permissions but never roles.

Invitations: single, bulk, org-scoped, team-scoped, tenant-scoped; accept, decline, expire, resend, revoke; SSO auto-provisioning path.

Roles & Permissions: read via RBAC module APIs; this module owns membership and role bindings, not the definition of roles.

Preferences: per-user, cross-device.

Activity Timeline: per-user, per-org, filterable, searchable.

Sessions & Login History: surfaced from the auth platform (read-through views, not duplicated storage).

## 4. Non-Functional Requirements

- Availability 99.95 percent read, 99.9 percent write.
- p95 read <= 60 ms tenant-scoped; p95 write <= 120 ms; bulk invite p95 <= 500 ms per 100 invitees.
- Scale: 10M users, 100k orgs, 1M teams, 10M memberships.
- Compliance: SOC 2, ISO 27001, GDPR, CCPA. HIPAA-adjacent controls in place.
- Zero-downtime schema evolution via Expand/Migrate/Contract.

---

## 5. Domain Model

Aggregates
- User (root): `user` + `profile` + `preferences` + `custom_fields` + soft `emails`.
- Organization (root): `org` + `org_settings` + `org_domains` + `org_quotas` + `workspaces`.
- Workspace (root): `workspace` + `workspace_members`.
- Team (root): `team` + `team_members`, may nest within org (parent_team_id).
- Department (root): `department` + hierarchy (parent_department_id) + managers.
- Group (root): `group` (static or dynamic) + `group_members` + `group_rules` (for dynamic).
- Invitation (root): scoped to `tenant | org | workspace | team`.
- Membership (root): binds `user` to `org | workspace | team | department | group` with role bindings.
- ActivityLog (append-only): per-entity timeline.
- ProfileRevision (append-only): profile change history.

Value objects
- `Email`, `Phone`, `Handle`, `Locale`, `Timezone`, `Country`, `Region`, `Avatar`, `Slug`, `Quota`, `PlanId`, `Role`, `Permission`.

Invariants (excerpt)
- A user has exactly one identity (auth) and exactly one profile.
- An organization has exactly one owner at all times. Ownership transfer is atomic.
- A team belongs to exactly one org; nesting depth <= 5.
- A user cannot be in more than one primary workspace per org, but may be in many secondary workspaces.
- Deleting an org soft-deletes children and starts a 30-day grace period.
- Removing a user's last remaining sign-in method is disallowed (integration point with auth).

## 6. User Lifecycle Architecture

States: `pending -> active -> suspended | deactivated -> archived -> soft_deleted -> deleted`.

Transitions
- Pending: created but email not verified or invitation not accepted. TTL 30 days.
- Active: normal. Emits `UserActivated`.
- Suspended: admin action, all sessions revoked, no login allowed, data retained.
- Deactivated: user self-initiated, sessions revoked, data retained, re-activation allowed.
- Archived: no login, no notifications, kept for reporting continuity. Automatic after N months inactive per tenant policy.
- Soft-deleted: `deleted_at` set, PII rectified, memberships removed, retained for 30 days.
- Deleted: hard delete after DSR erasure window.

Cross-module effects
- Auth: revoke all sessions on suspend/deactivate/delete.
- Billing: prorate seat on remove; block delete of an org's sole seat holder without transfer.
- Content: reassign or anonymize authored content per tenant policy.
- Audit: retain user_id references as hashed pseudonyms after erasure.

## 7. Organization Architecture

- `orgs` is the enterprise root. Each org belongs to a `tenant` (white-label boundary). For consumer plans, a personal org is auto-created and hidden in the UI.
- `org_settings`: SSO enforcement, session TTL cap, IP allow-list, MFA required, invite domain allow-list, seat cap, feature flags overrides.
- `org_domains`: verified domains for SSO and auto-join.
- `org_hierarchy` (optional): parent org for enterprise conglomerates; depth <= 3.
- `org_quotas`: seat count, storage GB, AI credits per month, API rate, custom domain count.
- `org_lifecycle`: `provisioning -> active -> suspended -> pending_deletion -> deleted`.

Ownership rules
- Exactly one owner. Transfer requires acceptance from target user.
- Owner cannot leave without transfer.
- Break-glass: platform admin can force transfer with audit and notification.

Multi-workspace
- `workspaces` under an org partition content and billing subunits (e.g. "Engineering", "Marketing"). Team boundaries and role bindings can be workspace-scoped.

## 8. Team & Department Architecture

Teams (collaboration primitive)
- Flat by default. Nested via `parent_team_id`. Nesting depth <= 5. No cycles (enforced by trigger).
- Members hold a `team_role` (lead, member, guest). Team-level permissions are additive to org-level.
- Cross-functional teams: a team may span workspaces via workspace scope on the team row (`workspace_id nullable`).

Departments (structural primitive)
- Owned by HR/admins. Represent reporting structure independent of collaboration teams.
- Hierarchy via `parent_department_id`. Depth <= 8. No cycles.
- Manager slot per department (0..1). Cost center and business unit codes for finance reporting.
- Departments never grant permissions directly. They can be referenced by dynamic groups.

## 9. Group Management Architecture

Static groups
- Manually curated `group_members`. Simple, auditable.

Dynamic groups
- `group_rules` JSONB defines membership predicates over user attributes and profile fields (e.g. `department = 'engineering' AND country = 'DE'`).
- Recomputed on: profile change, department change, org membership change, and hourly full recompute.
- Materialized into `group_members` for fast joins; source of truth is the rule.

Permissions from groups
- Groups can be granted permissions (via RBAC's grant table). They cannot be granted roles. This constraint is enforced by policy in RBAC.

## 10. Role & Permission Integration

- Roles are defined in the RBAC module (`app_role` enum + `role_templates`). This module owns bindings.
- `authz.user_roles` for global roles (admin, moderator).
- `tenancy.org_memberships(user_id, org_id, role, created_at)` for org-scoped roles.
- `tenancy.workspace_members(user_id, workspace_id, role)` for workspace-scoped roles.
- `teams.team_members(user_id, team_id, role)` for team-scoped roles.
- `group_permissions(group_id, permission_id, resource_scope)` for group-based ABAC.

Resolution order at read time
1. Global role via `has_role(auth.uid(), 'admin')` -> grants everywhere.
2. Org role via `has_org_role(auth.uid(), :org_id, :role)` -> grants inside org.
3. Workspace role -> grants inside workspace.
4. Team role -> grants inside team.
5. Group permissions -> narrow, resource-scoped.

Delegated permissions
- A user may grant a subset of their permissions to another user for a bounded time. Stored in `permission_delegations`. Requires MFA freshness.

Temporary permissions
- Any role or permission grant may carry `expires_at`. Expired grants are hidden by policy.

## 11. Database Schema & ERD

Proposed physical schema `tenancy`, `users`, `orgs`, `teams`, `groups` (today `public.*`).

Core tables
- `users.users` (id, auth_user_id fk auth.users unique, tenant_id, status enum, type enum{consumer, org_member, service}, classification enum{internal, external, guest}, plan_hint, created_at, updated_at, deleted_at, deleted_by, version).
- `users.profiles` (user_id pk fk, display_name, first_name, last_name, avatar_url, bio, headline, locale, timezone, country, region, phone, phone_verified_at, birthday, custom jsonb, visibility enum{public,tenant,org,team,private}, updated_at, version).
- `users.profile_revisions` (id, user_id, diff jsonb, changed_by, changed_at). Partitioned monthly.
- `users.social_links` (id, user_id, kind enum, url).
- `users.skills` (id, user_id, skill, level).
- `users.preferences` (user_id pk, theme, ui_density, dashboard_layout jsonb, ai_prefs jsonb, privacy jsonb, accessibility jsonb, feature_flags jsonb, defaults jsonb, updated_at).
- `users.notification_preferences` (user_id, channel enum, category enum, enabled bool, quiet_hours jsonb). Unique (user_id, channel, category).
- `users.custom_fields` (id, tenant_id, entity enum{user,org,team}, key, type, required, options jsonb).
- `users.custom_field_values` (id, entity_id, field_id, value jsonb).

Tenancy and orgs
- `tenancy.tenants` (already present).
- `tenancy.workspaces` (id, tenant_id, org_id, name, slug, created_at).
- `tenancy.workspace_members` (id, workspace_id, user_id, role, joined_at, unique(workspace_id, user_id)).
- `orgs.orgs` (id, tenant_id, parent_org_id nullable, name, slug unique per tenant, owner_user_id, status enum, plan_id, created_at, updated_at, deleted_at).
- `orgs.org_settings` (org_id pk, sso_required, mfa_required, session_ttl_minutes, ip_allowlist inet[], invite_domains text[], seat_cap int, ai_credit_cap int, custom jsonb).
- `orgs.org_domains` (id, org_id, domain citext unique, verified_at nullable, dns_token).
- `orgs.org_quotas` (org_id pk, seats_used, storage_bytes_used, ai_credits_used, updated_at).
- `orgs.org_memberships` (id, org_id, user_id, role enum, invited_by, joined_at, unique(org_id, user_id)).

Teams and departments
- `teams.teams` (id, org_id, workspace_id nullable, parent_team_id nullable, name, slug, description, created_at, deleted_at, unique(org_id, slug)).
- `teams.team_members` (id, team_id, user_id, role enum{lead, member, guest}, joined_at, unique(team_id, user_id)).
- `teams.departments` (id, org_id, parent_department_id nullable, name, code, cost_center, business_unit, manager_user_id nullable).
- `teams.department_members` (id, department_id, user_id, role enum{manager, member}, unique(department_id, user_id)).

Groups
- `groups.groups` (id, tenant_id, org_id nullable, name, kind enum{static,dynamic}, rules jsonb nullable, created_at).
- `groups.group_members` (id, group_id, user_id, source enum{static,dynamic}, unique(group_id, user_id)).
- `groups.group_permissions` (id, group_id, permission_id, resource_scope jsonb).

Invitations
- `invitations.invitations` (id, tenant_id, org_id nullable, workspace_id nullable, team_id nullable, email citext, role, invited_by, token_hash unique, expires_at, accepted_at nullable, accepted_by nullable, revoked_at, created_at).
- `invitations.bulk_batches` (id, org_id, created_by, csv_source, created_at, total, accepted, expired).

Activity
- `activity.activity_events` (id, tenant_id, actor_user_id, subject_kind enum, subject_id, action, meta jsonb, ip, ua, created_at). Partitioned monthly.

Indexes (excerpt)
- `users(auth_user_id)` unique.
- `org_memberships(org_id, user_id)` unique; `(user_id)` for fanout.
- `team_members(team_id, user_id)` unique; `(user_id)` for fanout.
- `invitations(token_hash)` unique; `(email)` partial where `accepted_at IS NULL AND revoked_at IS NULL`.
- `activity_events(actor_user_id, created_at desc)`, `(subject_kind, subject_id, created_at desc)`.
- `profiles USING gin (to_tsvector('simple', display_name || ' ' || coalesce(bio,'')))` for people search.

Constraints
- Prevent team cycles via BEFORE INSERT/UPDATE trigger.
- Prevent department cycles similarly.
- Enforce single owner per org via partial unique index `(org_id) WHERE role = 'owner'`.
- Soft-delete columns everywhere lifecycle applies.

GRANTs and RLS
- Every new `public.*` (today) table: GRANT SELECT/INSERT/UPDATE/DELETE to authenticated, GRANT ALL to service_role. `anon` only where truly public (none by default here).
- RLS policies scoped to `auth.uid()` and `has_org_role()`. Admin surfaces via `has_role('admin')`.

ERD in `docs/architecture/backend/user-management/erd.mmd`.

## 12. API Specification

Base: `/v1`. Problem+JSON errors, cursor pagination (`?cursor=&limit=`), filtering (`?filter[status]=active`), sorting (`?sort=-created_at`), search (`?q=`). Rate limits per endpoint. Idempotency-Key on all writes.

Users
- GET `/users/me`, PATCH `/users/me`.
- GET `/users/:id` (visibility-scoped).
- GET `/users` (admin, tenant-scoped).
- POST `/users/:id/suspend` | `/reactivate` | `/deactivate` (admin).
- DELETE `/users/:id` -> soft delete + revoke sessions.

Profiles
- GET `/users/:id/profile`, PATCH `/users/me/profile`.
- GET `/users/:id/profile/revisions` (admin or self).
- POST `/users/me/avatar` (signed upload URL).

Preferences
- GET/PATCH `/users/me/preferences`.
- GET/PATCH `/users/me/notification-preferences`.

Orgs
- POST `/orgs`, GET `/orgs`, GET `/orgs/:id`, PATCH `/orgs/:id`.
- POST `/orgs/:id/transfer-owner` (2-step accept).
- POST `/orgs/:id/domains`, POST `/orgs/:id/domains/:d/verify`.
- GET `/orgs/:id/quotas`.
- DELETE `/orgs/:id` -> pending_deletion; POST `/orgs/:id/restore` within grace window.

Workspaces
- POST `/orgs/:id/workspaces`, GET, PATCH, DELETE.
- POST `/workspaces/:id/members` (bulk), DELETE `/workspaces/:id/members/:user_id`.

Teams
- POST `/orgs/:id/teams`, GET tree, PATCH, DELETE.
- POST `/teams/:id/members`, DELETE `/teams/:id/members/:user_id`.
- POST `/teams/:id/lead/:user_id`.

Departments
- POST `/orgs/:id/departments`, GET tree, PATCH, DELETE.
- Members endpoints mirror teams.

Groups
- POST `/orgs/:id/groups`, GET, PATCH (rules for dynamic), DELETE.
- POST `/groups/:id/members` (static only).
- GET `/groups/:id/effective-members` (materialized view).

Invitations
- POST `/orgs/:id/invitations` (single or bulk CSV).
- GET `/orgs/:id/invitations`, POST `/invitations/:id/resend`, POST `/invitations/:id/revoke`.
- POST `/invitations/accept` body {token}.

Roles & permissions
- POST `/orgs/:id/members/:user_id/role` body {role}, DELETE to unassign.
- POST `/teams/:id/members/:user_id/role` body {role}.
- POST `/orgs/:id/members/:user_id/permissions` body {grants[], expires_at?}.
- POST `/permissions/delegations` body {grantee_id, scope, permissions[], expires_at}.

Activity & sessions
- GET `/users/me/activity`, GET `/users/:id/activity` (admin).
- GET `/users/me/sessions`, DELETE `/users/me/sessions/:id`.
- GET `/users/me/login-history` (via auth read-through).

Admin (behind stricter authz)
- GET `/admin/users`, GET `/admin/orgs`, GET `/admin/activity`.
- POST `/admin/users/:id/impersonate` (audited, short-lived).

All endpoints emit an activity event, an audit_log row, and where appropriate an outbox integration event.

OpenAPI spec generated into `packages/contracts`.

## 13. Service Architecture

Application services (use cases): `RegisterUserCommand`, `UpdateProfileCommand`, `SuspendUserCommand`, `TransferOrgOwnershipCommand`, `CreateOrgCommand`, `InviteMembersCommand`, `AcceptInvitationCommand`, `CreateTeamCommand`, `NestTeamCommand`, `PromoteTeamLeadCommand`, `AssignRoleCommand`, `GrantPermissionCommand`, `DelegatePermissionCommand`, `UpdatePreferencesCommand`, `ListActivityQuery`, `ListMembersQuery`, `SearchPeopleQuery`.

Domain services: `OrgOwnershipPolicy`, `MembershipPolicy`, `TeamHierarchyPolicy`, `DepartmentHierarchyPolicy`, `InvitationPolicy`, `GroupRuleEvaluator`, `VisibilityPolicy`, `LifecyclePolicy`, `QuotaPolicy`.

Infrastructure adapters: Prisma repositories, invitation email adapter (Lovable transactional email), search indexer adapter, activity writer adapter, quota counter adapter (Redis + Postgres for authoritative counts).

Interactions
- Application services never call each other. Effects propagate via domain events + handlers.
- Reads use dedicated query classes; heavy joins use read-optimized views.

## 14. Business Rules

- Org ownership: exactly one, transferable, non-departure without transfer.
- Membership: a user must be a member of an org to have an org-scoped role.
- SSO tenants: joining requires IdP domain match; leaving is admin-only.
- Invite policy: allow-listed domains only when set; role at most equal to inviter's role.
- Team hierarchy: no cycles, depth <= 5, cross-workspace disallowed unless team is workspace-null.
- Department hierarchy: no cycles, depth <= 8, one manager per department.
- Groups: dynamic groups cannot be granted roles.
- Quotas: soft warnings at 80 percent, hard block at 100 percent for seats and AI credits.
- Cross-org isolation: no read from user_A to user_B unless a shared org or public visibility.
- Deletion: sole owner cannot delete self before transfer; org deletion cascades soft-delete with 30-day grace.

## 15. Event-Driven Design

Domain events (past tense, outbox-published)
- `UserCreated`, `UserActivated`, `UserSuspended`, `UserReactivated`, `UserDeactivated`, `UserDeleted`, `UserRestored`.
- `ProfileUpdated`, `ProfileRevisionRecorded`.
- `OrganizationCreated`, `OrganizationUpdated`, `OrganizationOwnershipTransferred`, `OrganizationSuspended`, `OrganizationDeletionScheduled`, `OrganizationDeleted`, `OrganizationRestored`.
- `WorkspaceCreated`, `WorkspaceMemberAdded`, `WorkspaceMemberRemoved`.
- `TeamCreated`, `TeamRenamed`, `TeamDeleted`, `TeamMemberAdded`, `TeamMemberRemoved`, `TeamLeaderPromoted`.
- `DepartmentCreated`, `DepartmentUpdated`, `DepartmentDeleted`, `DepartmentManagerAssigned`.
- `GroupCreated`, `GroupRulesUpdated`, `GroupMembershipRecomputed`.
- `InvitationSent`, `InvitationResent`, `InvitationRevoked`, `InvitationAccepted`, `InvitationExpired`.
- `RoleAssigned`, `RoleRevoked`, `PermissionGranted`, `PermissionRevoked`, `PermissionDelegated`.
- `PreferencesUpdated`, `NotificationPreferencesUpdated`.

Publishers: this module. Subscribers: notifications, analytics, billing, RBAC cache, search indexer, audit.

Retry: 5 attempts exponential; DLQ; alert at 3 in 10 min. Outbox drains at least once per second at peak.

## 16. Background Jobs

- `invitation_email_send` (event-driven).
- `invitation_expire_sweep` (hourly).
- `dynamic_group_recompute` (event-driven + hourly full).
- `activity_partition_maintenance` (nightly).
- `profile_search_index` (event-driven; debounced 5 s per user).
- `quota_recompute` (nightly reconciliation vs event counters).
- `inactive_user_detector` (weekly; emits candidates for archival per tenant policy).
- `org_deletion_grace_sweep` (daily).
- `csv_bulk_invite_processor` (event-driven, chunked 500 per batch).
- `audit_archive` (nightly).

Idempotency via `ops.idempotency_keys` and per-job dedup keys.

## 17. Notifications

Channels: email (primary), in-app, webhooks (enterprise), push (roadmap), SMS (adapter, disabled).

Templates
- Welcome, invitation (org/workspace/team), invitation reminder, invitation accepted (to inviter), role assigned, role revoked, ownership transfer requested/accepted, team assignment, department change, profile updated (sensitive fields), org suspended, org deletion scheduled, org restored, quota warning, quota exceeded, permission delegated.

Per-tenant branding via `tenant_themes`. Localized to user locale. Sender via Lovable transactional email; custom domain per tenant supported.

## 18. Security Controls

- RLS on every table with `auth.uid()` and `has_org_role()` predicates.
- Explicit GRANTs on every public-schema table; service_role always granted; anon disallowed for member data.
- Column-level encryption for phone, birthday, and custom fields flagged `pii=true`.
- Sensitive fields masked in list endpoints; full read requires appropriate role.
- Rate limits per endpoint (higher for reads, stricter for writes and invites).
- Invitations: sha256 hashed tokens; IP+UA loose match; single-use.
- Bulk operations: max 5k rows per batch, per-tenant concurrency cap 3.
- Domain-based role grants require verified email + verified org domain (per email-domain-role-assignment guidance).
- Audit: every write emits audit_logs with actor, target, diff.
- OWASP ASVS mapping maintained in `docs/security/asvs-map.md`.

Zero Trust integration points
- Every mutation checks: authenticated (auth), tenant match (this module), role/permission (RBAC), risk (auth risk cache), quota (this module), rate limit.

## 19. Monitoring & Observability

Metrics
- Users active (DAU/WAU/MAU) per tenant.
- Org membership counts, team counts, invitation acceptance rate, invitation expiry rate.
- Group recompute duration and staleness.
- API latency and error rate per endpoint.
- Quota utilization per org.
- Sensitive-field access counters (for privacy monitoring).

Logs: structured with request_id, actor_user_id, tenant_id, org_id, target_kind, target_id.

Traces: OTel spans across command handlers, repositories, and event dispatch.

Dashboards: `ops/dashboards/users.json`. SLOs: `ops/slo/users.yml`.

Alerts
- Invitation acceptance rate drop > 30 percent WoW.
- Dynamic group recompute p95 > 60 s.
- Quota block rate spike.
- Bulk invite backlog > 10k pending.

## 20. Testing Strategy

- Unit: 95 percent lines, 100 percent branches on policies (hierarchy, ownership, invitation, quota, visibility).
- Integration: Testcontainers Postgres + Redis; every service exercised.
- API: supertest for every endpoint incl. error paths, pagination, filter, sort.
- Permission tests: matrix over role x scope x action.
- Team/department tests: cycle prevention, depth caps.
- Group tests: rule evaluator correctness + recompute idempotency.
- Session integration: sessions endpoints proxy to auth correctly.
- Security tests: cross-tenant read/write attempts, invite tampering, delegation escalation, dynamic group role escalation attempt.
- Load: k6 profile for membership fanout, bulk invite, search.
- E2E: Playwright flows for register->invite->accept->team-assign->role-assign->activity visibility.

## 21. Deployment Considerations

- Deployed as part of `apps/api`. Bulk jobs run in `apps/worker`.
- Migrations Expand/Migrate/Contract.
- Zero-downtime: new columns nullable and backfilled; renames via view aliases.
- Redis for quota counters (authoritative reconciliation nightly).
- Search index built from `activity_events` and `profiles`; rebuild coordinated per tenant.

## 22. Documentation

- Architecture overview (this doc).
- Sequence diagrams for: invitation, ownership transfer, org deletion + grace, dynamic group recompute, permission delegation.
- ERD.
- API reference (OpenAPI).
- Admin guide: tenant setup, SSO, quotas, custom fields.
- Developer guide: adding a scoped role, adding a custom field type, adding a dynamic group operator.
- User guide: profile privacy, notifications, sessions.
- Runbooks: bulk invite failure, dynamic group storm, org deletion recovery, SSO tenant lockout.
- Changelog: semver; breaking changes gated by contract tests.

## 23. Architecture Decision Records (index)

- ADR-UM-001: Roles never on profile; always in role tables.
- ADR-UM-002: Tenants > Orgs > Workspaces > Teams; departments orthogonal to teams.
- ADR-UM-003: Dynamic groups grant permissions, never roles.
- ADR-UM-004: Membership is the resolution unit for authorization scope.
- ADR-UM-005: Ownership is atomic and single-holder; transfer is 2-step.
- ADR-UM-006: Soft delete is the default; hard delete is the DSR path.
- ADR-UM-007: Invitations use hashed tokens with single use and expiry.
- ADR-UM-008: Custom fields are typed and per-tenant, not free-form JSONB.
- ADR-UM-009: Activity events are append-only and partitioned monthly.
- ADR-UM-010: Sessions and login history are proxied from Auth, not duplicated.

## 24. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Cross-tenant data leak | Low | Critical | RLS on every table + tenant-scoped composite indexes + integration tests |
| Privilege escalation via invite | Medium | High | Invite role bounded by inviter role; verified-email + verified-domain rules |
| Dynamic group runaway | Medium | Medium | Rate limits on rule changes, recompute isolation per tenant, alarms |
| Owner lockout | Low | Critical | Break-glass with audit; documented recovery runbook |
| Bulk invite abuse | Medium | Medium | Rate + concurrency caps, CAPTCHA on public invite pages, anti-abuse checks |
| GDPR erasure vs audit conflict | Medium | Medium | Pseudonymize user_id in audit after erasure |
| Team/department cycles | Low | Medium | Trigger-enforced cycle prevention + tests |
| Quota drift | Medium | Medium | Nightly reconciliation of counters against source of truth |
| SSO tenant sole-admin lockout | Low | High | Recovery via platform admin with audit and tenant notification |

## 25. Production Readiness Checklist

- [ ] All tables have GRANTs, RLS, and policies scoped to `auth.uid()` / `has_org_role()`.
- [ ] All public write endpoints require `Idempotency-Key`.
- [ ] All lifecycle transitions emit domain events via outbox.
- [ ] Bulk invite tested at 10k rows in staging with concurrency caps.
- [ ] Dynamic group recompute tested with 1M-member tenants.
- [ ] Cross-tenant isolation verified by red-team suite.
- [ ] Custom field schema validated at write time; migrations for type changes handled via Expand/Contract.
- [ ] Search index rebuild runbook tested.
- [ ] SLOs and dashboards live; alerts wired.
- [ ] DR drill within 90 days; PITR restore validated.
- [ ] SOC 2 evidence captured for access reviews and change management.
- [ ] Third-party pentest scheduled annually and findings tracked.
