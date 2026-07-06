# 00ah. Team Management Architecture

Owner: Principal Architecture | Collaboration Platform
Audience: Backend, platform, security, and SRE leads
Horizon: 2026 → 2030
Stack of record: Lovable (React 18 + Vite 5 + TS 5 + Tailwind) | Supabase (Postgres 15, PostgREST, GoTrue, Storage, Edge Functions) | Redis (planned) | Event Bus (planned) | K8s (planned)

Related modules: `00ae-user-management`, `00af-role-management`, `00ag-permission-management`, `03-users-teams`, `16-multitenant`, `11-audit`, `08-notifications`.

---

## 1. Team Management Overview

### 1.1 Purpose
A **Team** is a first-class collaborative unit that groups principals (users, service accounts, future AI agents) inside an Organization/Workspace for the purpose of shared ownership, access delegation, resource collaboration, and reporting. Team Management owns the lifecycle, membership graph, invitation workflow, and settings of every team on the platform.

### 1.2 Business Goals
- Enable frictionless collaboration for individuals, SMBs, and enterprises on a single deployment.
- Provide a stable primitive that Billing, Projects, AI, and Marketplace can attach quotas, ownership, and revenue-share to.
- Support enterprise procurement patterns: SSO onboarding, SCIM-driven membership, delegated admin, audit-grade traceability.
- Reduce "seat sprawl" through explicit membership state, invitation expiry, and inactivity policies.

### 1.3 Technical Goals
- Deterministic authorization: every team-scoped action resolves through `has_permission()` + team membership in O(1) amortized.
- Zero recursive RLS. All membership checks route through `SECURITY DEFINER` helpers.
- Additive schema: nested teams, matrix orgs, AI agent members can land later without breaking migrations.
- Event-first: every state change emits an outbox event; downstream modules never poll.

### 1.4 Module Responsibilities
| In scope | Out of scope |
|---|---|
| Team CRUD, slug, metadata, settings | Auth credentials (`01-auth-session`) |
| Membership graph + roles-in-team | Global RBAC catalog (`00ag`) |
| Invitations (email + link + join request) | Billing seat counting (`07-billing` consumes) |
| Ownership transfer, archive, soft delete | Cross-tenant identity federation (`16-multitenant`) |
| Team activity feed + audit hooks | Real-time chat / doc-editing (separate product surface) |

### 1.5 Module Boundaries
- **Upstream deps:** Users, Roles, Permissions, Organizations/Workspaces.
- **Downstream consumers:** Projects, Files, Notifications, Billing, Analytics, Audit, Marketplace, AI (agent membership).
- Contract exposed through: (a) SQL views (`v_team_members`, `v_my_teams`), (b) SECURITY DEFINER helpers (`is_team_member`, `has_team_role`), (c) REST endpoints under `/teams`, (d) outbox events (`team.*`).

### 1.6 Integration Strategy
- **Inbound:** consume `user.status.changed`, `user.hard_deleted`, `role.assignment.revoked`, `workspace.deleted`, `tenant.suspended` to cascade membership state.
- **Outbound:** emit `team.created`, `team.member.joined`, `team.ownership.transferred`, etc. via `team_events_outbox` → event bus (today: Postgres LISTEN/NOTIFY; tomorrow: NATS/Kafka).
- **Sync surface:** PostgREST for CRUD; Edge Functions for invitations, ownership transfer, SCIM ingress (require secrets / multi-step transactions).

---

## 2. Team Domain Model

```
Organization ──1:N── Workspace ──1:N── Team ──N:M── Principal (User | Service | AI Agent)
                                        │
                                        ├── TeamSettings (1:1)
                                        ├── TeamMetadata (1:1 JSONB)
                                        ├── TeamAvatar (0..1)
                                        ├── TeamTag (N:M)
                                        ├── TeamCategory (N:1)
                                        ├── TeamInvitation (1:N)
                                        ├── TeamActivity (1:N)
                                        └── TeamHierarchy (self-ref, optional nesting)
```

| Entity | Responsibility |
|---|---|
| **Team** | Aggregate root. Owns identity (id, slug), lifecycle status, tenant/workspace anchor, category, and pointer to owner. |
| **TeamMember** | Association object binding a principal to a team with `team_role`, `status`, `joined_at`, `expires_at`, `invited_by`. |
| **TeamRole** | Enum-backed role inside a team (`owner`, `admin`, `manager`, `editor`, `contributor`, `viewer`, `guest`). Maps to permission slugs via `team_role_permissions`. |
| **TeamOwner** | Denormalized `owner_id` on Team + invariant "exactly one active owner"; enforced by trigger. |
| **TeamSettings** | Visibility, join policy, default role, notification prefs, localization. 1:1 to keep the hot Team row narrow. |
| **TeamMetadata** | Flexible JSONB bag: external ids, HR system references, custom fields. Never queried in RLS. |
| **TeamStatus** | Enum: `active`, `pending`, `suspended`, `archived`, `soft_deleted`. |
| **TeamInvitation** | Pending offer to a principal (email or user_id) with signed token, role, expiry, status. |
| **TeamMembership** | View combining `team_members` + `profiles` + effective role for API consumption. |
| **TeamActivity** | Append-only feed of member-visible events (joined, role changed, project added). |
| **TeamAvatar** | Storage-backed image reference + variants. |
| **TeamTag / TeamCategory** | Discovery and taxonomy; tags are freeform N:M, category is a curated N:1. |

Invariants:
- A team has exactly **one** active `owner` member. Transfer is a two-phase transaction.
- Personal teams are auto-created per user and cannot be deleted while the user is active.
- Every team belongs to exactly one workspace; workspace belongs to exactly one tenant.
- `slug` unique within `(tenant_id, workspace_id)`.

---

## 3. Team Types

Encoded as `team_type` enum plus a `team_category_id` FK. Type drives lifecycle defaults; category drives UI grouping.

| Type | Description | Default visibility | Auto-created |
|---|---|---|---|
| `personal` | Single-owner sandbox per user | private | Yes, on signup |
| `business` | SMB-standard collaboration unit | workspace | No |
| `organization` | Top-level org container inside enterprise tenant | tenant | Provisioned via SSO/SCIM |
| `workspace` | Mirrors a workspace for coarse ACLs | workspace | Yes, per workspace |
| `department` | HR-aligned grouping (Eng, Sales, Ops) | tenant | Optional via SCIM |
| `project` | Bound to a `projects.id` lifecycle | workspace | Optional on project create |
| `support` | Cross-workspace access to support staff | workspace | Manual |
| `development` / `marketing` / `operations` | Functional teams | workspace | Manual |
| `cross_functional` | Members drawn from multiple departments | workspace | Manual |
| `custom` | Escape hatch for tenant-specific naming | workspace | Manual |
| `ai_agent` (future) | Members include AI agent principals | private | Feature-flagged |

Type is immutable after creation to keep downstream integrations stable; changing category is free.

---

## 4. Team Lifecycle

State machine on `teams.status`:

```
        ┌────────────┐   approve   ┌──────────┐
create→ │  pending   │────────────▶│  active  │◀──restore── archived
        └────┬───────┘             └────┬─────┘                ▲
             │ reject                    │ archive              │
             ▼                            ▼                     │
        soft_deleted ◀──────── suspended ─────────── admin ─────┘
             │
        hard_delete (after retention window, 30d default)
```

Transitions and guards:
| From → To | Trigger | Guard |
|---|---|---|
| ∅ → `pending` | `POST /teams` with `approval_required=true` in settings | Creator has `teams.create` |
| ∅ → `active` | `POST /teams` (default) | Creator has `teams.create` |
| `pending` → `active` | Approver action | Approver has `teams.approve` |
| `active` → `suspended` | Admin/policy | `teams.suspend`; billing/compliance flag |
| `active`/`suspended` → `archived` | Owner/admin | `teams.archive`; no active billing hold |
| `archived` → `active` | Restore | `teams.restore` within 90d |
| `archived` → `soft_deleted` | Owner/admin or job | `teams.delete`; not last team of a user |
| `soft_deleted` → hard delete | Retention job | Age > `retention_days` and no legal hold |

Membership sub-lifecycle (`team_members.status`): `invited` → `active` → (`suspended` | `left` | `removed`) → `expunged`.
Ownership transfer: `initiate` (owner) → `confirm` (new_owner) within 24h, otherwise auto-rollback.

---

## 5. Team Membership

`team_members.role` (enum `team_role`) drives capabilities inside a team; global `app_role` is orthogonal.

| Role | Purpose | Can invite | Can remove | Can change roles | Can delete team |
|---|---|---|---|---|---|
| `owner` | Ultimate accountability, single per team | ✅ | ✅ (except self) | ✅ | ✅ |
| `admin` | Delegated administration | ✅ | ✅ (below admin) | ✅ (below admin) | ❌ |
| `manager` | People/process lead | ✅ | ✅ (contrib/viewer) | ✅ (contrib/viewer) | ❌ |
| `editor` | Read/write on team resources | ❌ | ❌ | ❌ | ❌ |
| `contributor` | Scoped write on assigned items | ❌ | ❌ | ❌ | ❌ |
| `viewer` | Read-only | ❌ | ❌ | ❌ | ❌ |
| `guest` | External read-only, time-boxed | ❌ | ❌ | ❌ | ❌ |
| `temporary` (flag, not role) | Any role with `expires_at` | inherit | inherit | inherit | inherit |
| `external_collaborator` | Cross-tenant with explicit shared scope | ❌ | ❌ | ❌ | ❌ |
| `pending_invitation` | Row exists in `team_invitations`, no `team_members` row yet | n/a | n/a | n/a | n/a |

Effective permission = union of (a) global user permissions, (b) team-role permissions from `team_role_permissions`, (c) resource-scope grants. RBAC composition documented in `00ag-permission-management`.

---

## 6. Team Settings

`team_settings` (1:1) with typed columns for hot fields and JSONB for extensions.

| Group | Fields |
|---|---|
| Visibility | `visibility ENUM(private, workspace, tenant, public)` |
| Privacy | `discoverable`, `member_list_visibility`, `activity_visibility` |
| Invitations | `invite_policy ENUM(owners, admins, managers, members)`, `allow_link_invites`, `link_expiry_days` |
| Approval workflow | `join_approval_required`, `approver_roles text[]` |
| Default roles | `default_member_role team_role`, `default_guest_role team_role` |
| Notifications | `notify_on_join`, `notify_on_role_change`, `digest_frequency` |
| Localization | `locale`, `timezone`, `week_starts_on` |
| Branding | `avatar_url`, `banner_url`, `accent_color` (per-team, does not override tenant theme) |
| Metadata | `metadata JSONB` — HR ids, cost center |
| Custom settings | `custom JSONB` — tenant-defined schema, validated by JSON Schema stored on `tenants` |

Settings changes are audited and emit `team.settings.updated`.

---

## 7. Team Relationships

| Related | Cardinality | Mechanism |
|---|---|---|
| Users | N:M via `team_members` | FK `user_id → auth.users` |
| Roles | N:M (team role → permission slugs) via `team_role_permissions` | Joins `permissions` catalog |
| Permissions | consumed | `has_team_permission(_uid, _team, _slug)` |
| Organizations / Workspaces | N:1 | `team.workspace_id`, workspace→tenant chain |
| Projects | 1:N | `projects.team_id` nullable; enforced consistency via trigger |
| Modules | N:M | `team_module_access(team_id, module_key)` — feature-gating |
| Files | 1:N | `files.owner_team_id` optional; access via `is_team_member` in RLS |
| API Keys | 1:N | `api_keys.team_id` scopes issued keys |
| Billing | N:1 to workspace | Team does NOT own subscription; seats aggregate to workspace |
| Notifications | 1:N | `notifications.team_id` for team-scoped events |
| Audit Logs | 1:N | `audit_logs.entity_type='team'` |
| Analytics | 1:N daily rollups | `team_activity_daily` |

---

## 8. Collaboration Features

- **Member Invitations** — invite by email (creates `team_invitations` row + email) or by user_id (internal).
- **Invitation Links** — signed short-lived URL, single-use or capped-use, revocable. Backed by `team_invitation_links` with hashed token.
- **Email Invitations** — templated via `email_templates`, delivered through `send-email` edge fn; retryable with `email_logs`.
- **Join Requests** — `POST /teams/:id/join-request` for `discoverable` teams; enters `join_requests` queue if `join_approval_required`.
- **Approval Workflow** — approver roles configurable; approval action transitions to `active` and creates `team_members` row.
- **Member Removal** — soft (`status=removed`) with 30-day grace for re-invite without losing history.
- **Ownership Transfer** — two-phase; both parties must be active members; audit + notification mandatory.
- **Activity Feed** — server-materialized from `team_activity` filtered by `activity_visibility`.
- **Announcements** — pinned entries in activity feed, authorized to `admin+`.
- **Future** — shared inbox, task boards, real-time presence, AI agent participation, cross-tenant guest sessions.

---

## 9. REST API Architecture

Base: `/api/v1/teams`. All endpoints tenant-scoped via JWT claim; support pagination, `Idempotency-Key` on mutations, cursor pagination on lists.

| Method | Path | Purpose | Permission |
|---|---|---|---|
| POST | `/teams` | Create team | `teams.create` |
| GET | `/teams` | List/search teams in workspace | `teams.read` |
| GET | `/teams/:id` | Fetch team | member OR `teams.read.any` |
| PATCH | `/teams/:id` | Update team | `teams.update` in team |
| POST | `/teams/:id/archive` | Archive | `teams.archive` |
| POST | `/teams/:id/restore` | Restore archived | `teams.restore` |
| DELETE | `/teams/:id` | Soft delete | `teams.delete` |
| POST | `/teams/:id/invitations` | Invite member | `teams.invite` |
| POST | `/invitations/accept` | Accept token | authenticated |
| POST | `/invitations/reject` | Reject token | authenticated |
| DELETE | `/teams/:id/invitations/:invId` | Revoke | `teams.invite` |
| GET | `/teams/:id/members` | List | member |
| PATCH | `/teams/:id/members/:uid` | Change role | `teams.members.manage` |
| DELETE | `/teams/:id/members/:uid` | Remove | `teams.members.manage` |
| POST | `/teams/:id/transfer-ownership` | Initiate/confirm | `owner` |
| GET | `/teams/search?q=` | Discover discoverable teams | authenticated |
| GET | `/teams/:id/activity` | Activity feed | member |

Errors: RFC 7807 problem+json. Rate limits per principal + per team.

---

## 10. Database Design

Additive to existing `workspaces`/`workspace_members`. Introduces first-class `teams`.

```
teams(
  id uuid PK,
  tenant_id uuid NOT NULL REFERENCES tenants,
  workspace_id uuid NOT NULL REFERENCES workspaces,
  parent_team_id uuid NULL REFERENCES teams,        -- nesting, DAG-guarded
  slug citext NOT NULL,
  name text NOT NULL,
  description text,
  team_type team_type NOT NULL,
  category_id uuid NULL REFERENCES team_categories,
  status team_status NOT NULL DEFAULT 'active',
  owner_id uuid NOT NULL REFERENCES auth.users,
  visibility team_visibility NOT NULL DEFAULT 'workspace',
  member_count int NOT NULL DEFAULT 0,              -- denormalized, trigger-maintained
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  deleted_at timestamptz,
  UNIQUE (workspace_id, slug)
);

team_members(
  id uuid PK,
  team_id uuid NOT NULL REFERENCES teams ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  role team_role NOT NULL,
  status membership_status NOT NULL DEFAULT 'active',
  invited_by uuid,
  joined_at timestamptz,
  expires_at timestamptz,                            -- temporary members
  created_at timestamptz DEFAULT now(),
  UNIQUE (team_id, user_id)
);

team_role_permissions(role team_role, permission_slug text REFERENCES permissions(slug), PRIMARY KEY(role, permission_slug));

team_invitations(
  id uuid PK, team_id uuid, invited_email citext, invited_user_id uuid,
  role team_role NOT NULL, token_hash text NOT NULL, status invitation_status,
  invited_by uuid, expires_at timestamptz, accepted_at timestamptz, revoked_at timestamptz,
  created_at timestamptz DEFAULT now()
);

team_invitation_links(id uuid PK, team_id, token_hash, max_uses int, used int, expires_at, created_by);

team_settings(team_id PK REFERENCES teams, ...typed columns..., metadata jsonb, custom jsonb);
team_metadata(team_id PK REFERENCES teams, data jsonb);
team_activity(id uuid PK, team_id, actor_id, action text, target jsonb, visibility, created_at);
team_categories(id, tenant_id, slug, name);
team_tags(team_id, tag citext, PRIMARY KEY(team_id, tag));
team_module_access(team_id, module_key, granted_at);
team_events_outbox(id bigserial, event_type, payload jsonb, created_at, processed_at);
team_archives(...same shape as teams for restore/audit)
```

Indexes:
- `team_members(user_id, status)`, `team_members(team_id, role, status)`.
- `teams(workspace_id, status)`, `teams(tenant_id, status)`, partial `teams(slug) WHERE deleted_at IS NULL`.
- `team_invitations(invited_email, status)` partial `WHERE status='pending'`.
- GIN on `team_metadata.data`, `teams.name gin_trgm_ops` for search.

Enums: `team_type`, `team_role`, `team_status`, `team_visibility`, `membership_status`, `invitation_status`.

Constraints:
- Cycle guard trigger on `parent_team_id`.
- Trigger `exactly_one_active_owner_per_team`.
- Trigger `prevent_delete_last_personal_team_of_active_user`.
- Denorm `member_count` maintained by `AFTER INSERT/UPDATE/DELETE` triggers.

RLS (representative):
```
-- SELECT: member of the team OR public/tenant visibility rules
CREATE POLICY teams_read ON teams FOR SELECT USING (
  visibility = 'public'
  OR (visibility IN ('tenant','workspace') AND tenant_id = current_setting('app.tenant_id', true)::uuid)
  OR is_team_member(id, auth.uid())
);

-- Mutations gated by has_team_permission
CREATE POLICY teams_update ON teams FOR UPDATE
  USING (has_team_permission(auth.uid(), id, 'teams.update'))
  WITH CHECK (has_team_permission(auth.uid(), id, 'teams.update'));
```
`is_team_member`, `has_team_permission`, `has_team_role` are all `SECURITY DEFINER STABLE SET search_path=public` to prevent recursion.

GRANTs (mandatory, same migration): `GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams TO authenticated; GRANT ALL ON public.teams TO service_role;` — repeat per table, add `SELECT` to `anon` only for `public`-visibility discovery view.

---

## 11. Folder Structure

```
supabase/
  migrations/
    2026xxxx_teams_core.sql
    2026xxxx_teams_rls.sql
    2026xxxx_teams_functions.sql
  functions/
    teams-invite/
    teams-accept-invite/
    teams-transfer-ownership/
    teams-scim/                     # future
src/
  modules/
    teams/
      controllers/                  # thin HTTP handlers (edge fn adapters)
      services/                     # application services: TeamService, InvitationService, MembershipService, OwnershipService
      repositories/                 # PostgREST/SQL access, one repo per aggregate
      entities/                     # domain types (Team, TeamMember, Invitation)
      dto/                          # request/response contracts
      validators/                   # Zod schemas for names, slugs, emails
      middleware/                   # tenant resolver, membership guard
      policies/                     # authz predicates composing has_team_permission
      events/                       # emit + subscribe: team.*, membership.*
      jobs/                         # invite expiry, hard-delete, activity rollup
      routes/                       # route registration
      config/                       # constants, feature flags
      tests/                        # unit + integration
      hooks/                        # React: useTeam, useTeamMembers, useInvitations
      components/                   # TeamCard, InviteDialog, MemberList (UI shells only)
  shared/
    authz/  events/  errors/  logging/  telemetry/
```
Purpose per directory:
- `controllers` — request/response translation, no business rules.
- `services` — orchestrate repositories, enforce invariants, emit events.
- `repositories` — only place that speaks SQL/PostgREST.
- `entities` — pure TS domain models, no I/O.
- `policies` — authorization predicates centralized for reuse in UI + API.
- `events` / `jobs` — async surface.
- `hooks` / `components` — React surface consuming services via generated client.

---

## 12. Validation Rules

| Field | Rule |
|---|---|
| `name` | 2–80 chars, unicode letters/numbers/space/`-_.`, trimmed, no leading/trailing whitespace |
| `description` | ≤ 500 chars, plain text or restricted markdown |
| `slug` | lowercase `[a-z0-9-]{2,40}`, unique per workspace, reserved list (`admin`, `api`, `settings`, ...) |
| `invitation.email` | RFC 5322, DNS MX check on edge fn, blocklist of disposable domains configurable per tenant |
| `invitation.role` | Must be ≤ inviter's role in that team |
| Membership | Cannot demote last owner; cannot add same user twice active; guest role requires expiry ≤ 90d |
| Ownership transfer | Target must be `active` member for ≥ 24h in the team; both accounts must be `active` (module `00ae`) |
| Metadata | JSONB size ≤ 16 KiB; keys `[a-z_][a-z0-9_]{0,63}`; validated against tenant JSON schema if configured |
| Visibility | `public` requires tenant flag `allow_public_teams` |

All validation runs client-side (Zod), edge-side (Zod), and DB-side (CHECKs/triggers) — defense in depth.

---

## 13. Security

- **Membership validation:** every team-scoped query goes through RLS + `is_team_member`. No client-side gating.
- **Invitation security:** JWT tokens signed with rotating `TEAM_INVITE_JWT_SECRET`; token *hash* stored (raw token never persisted). Single-use links tracked in `team_invitation_links.used`. Constant-time comparison; enforced expiry.
- **Ownership validation:** trigger prevents any state that leaves a team without exactly one active owner; ownership transfer requires two-phase confirmation and audit entry.
- **Role validation:** privilege-escalation guard — inviter/updater cannot grant role higher than their own effective role in the team.
- **RBAC integration:** `has_team_permission(_uid, _team, _slug)` composes global `has_permission` OR team-role→permission mapping.
- **Data privacy:** `member_list_visibility` filters `v_team_members`; PII (`invited_email`) redacted for non-admins.
- **Audit logging:** every mutation calls `log_audit('team.<action>', 'team', team_id, diff)`.
- **OWASP:** IDOR blocked by RLS; CSRF n/a (bearer tokens); rate limiting via `check_rate_limit`; SSRF n/a; injection prevented by parameterized SQL; secrets in Supabase Vault, never `.env`.
- **Cross-tenant:** `external_collaborator` role requires explicit `tenant_shares` record; blocked by default.

---

## 14. Performance

- **Caching:** Redis keyed `team:{id}` (settings + owner) TTL 5m; `mem:{user}:{team}` (membership + role) TTL 60s with outbox-driven invalidation.
- **Member lookup:** `team_members(user_id, status)` index + materialized view `mv_user_team_map(user_id, team_id, role)` refreshed via triggers for O(1) join.
- **Pagination:** cursor pagination on `members`, `activity`, `search` (keyset on `created_at, id`).
- **Bulk operations:** batch invite endpoint accepts up to 500 emails; enqueued into `jobs.bulk_invite` with per-tenant concurrency cap.
- **Query optimization:** avoid N+1 in list views by returning aggregate `member_count` from denorm column.
- **Search:** `pg_trgm` on `teams.name`, GIN on tags; escalate to Meilisearch when tenant > 100k teams.
- **Indexing:** covered indexes for hot RLS predicates.
- **Background jobs:** activity rollup, invite expiry sweep, hard-delete sweep, avatar variant generation.

Targets: `has_team_permission` < 1 ms p95; team detail p95 < 150 ms; member list (100 rows) p95 < 250 ms.

---

## 15. Monitoring

Metrics (Prometheus namespace `teams_*`):
- `teams_created_total{type,tenant}`
- `teams_active_gauge{tenant}` from daily rollup
- `teams_deleted_total{soft|hard}`
- `team_invitations_sent_total{channel}` + `_accepted_total` + `_expired_total`
- `team_membership_changes_total{action}`
- `team_api_latency_seconds` histogram per route
- `team_ownership_transfers_total{status}`

Dashboards: creation funnel, invitation funnel, active-teams trend, top tenants by team count, latency SLOs. Alerts on invite acceptance rate < 30% (24h window), ownership transfer failures > 1%, RLS denial spikes.

---

## 16. Logging & Auditing

- **Team logs:** structured `{tenant_id, workspace_id, team_id, action, actor_id, request_id}`.
- **Membership logs:** every add/remove/role-change → `audit_logs` + `team_activity` (member-visible summary).
- **Invitation logs:** create, resend, revoke, accept, reject, expire.
- **Ownership logs:** initiate + confirm + rollback with both principals.
- **Security logs:** RLS denials sampled 100%; failed invitation validations; token abuse.
- **Compliance logs:** GDPR export/erasure hooks — teams provide participation records per subject.
- Retention: hot 90 days in `audit_logs`, warm 2 years in `audit_log_archives`, cold 7 years in object storage (parquet).

---

## 17. Event-Driven Architecture

Outbox table `team_events_outbox` written in same transaction as state change. Publisher drains to bus.

| Event | Payload | Consumers |
|---|---|---|
| `team.created` | team snapshot | Analytics, Notifications, Billing (seat forecast), Search indexer |
| `team.updated` | diff | Search indexer, Analytics |
| `team.archived` / `team.restored` | ids, actor | Projects, Files, Notifications |
| `team.deleted` (soft/hard) | ids, retention | Files (release), Billing (seat release), Audit |
| `team.member.invited` | invitation | Notifications (email), Analytics |
| `team.member.joined` | member | Notifications, Billing (seat), AI (agent onboarding), Analytics |
| `team.member.role_changed` | before/after | Authz cache invalidation, Audit |
| `team.member.removed` / `left` | member | Files (revoke), API Keys (revoke team-scoped), Notifications |
| `team.ownership.transferred` | old/new owner | Notifications, Audit, Billing (owner-on-record) |
| `team.invitation.accepted` / `rejected` / `expired` | invitation | Analytics, Notifications |
| `team.settings.updated` | diff | Cache invalidation |

Delivery: at-least-once; consumers idempotent via `event.id`.

---

## 18. Integration Strategy

| System | Contract |
|---|---|
| **Users** (`00ae`) | Consume `user.hard_deleted` → cascade `team_members` to `expunged`; personal team hard-deleted with retention. |
| **Roles** (`00af`) | `team_role` values map into role catalog; global admins get `teams.*` slugs. |
| **Permissions** (`00ag`) | Team-role→permission slugs stored in `team_role_permissions`. |
| **Organizations/Workspaces** | Team FK to workspace; `workspace.deleted` cascades to teams (archive then delete). |
| **Projects** | Projects may declare `team_id`; RLS via `is_team_member`. |
| **Files** | `files.owner_team_id` optional; storage RLS uses same helper. |
| **Notifications** (`08`) | Consumes `team.member.*` events for in-app + email. |
| **Billing** (`07`) | Seats aggregated at workspace; team events feed seat forecasting but do not change price. |
| **Developer APIs** (`09`) | API keys scoped to team; scopes gated by team-role permissions. |
| **Analytics** (`06`) | Daily rollups: teams active, invitations funnel, avg members/team. |
| **Administration** (`10`) | Super-admin console can cross-tenant read; writes audited. |
| **Audit Logs** (`11`) | Every mutation writes via `log_audit`. |

---

## 19. Testing Strategy

- **Unit** — services and policies with fake repos; enum + validation exhaustive.
- **Integration** — pgTAP for RLS matrix (owner/admin/manager/editor/contributor/viewer/guest/outsider × read/write/delete on teams, members, invitations).
- **Invitation tests** — token expiry, replay, revocation, email/user_id parity, wrong-tenant rejection.
- **Membership tests** — last-owner guard, ownership transfer two-phase, temporary member auto-expiry job.
- **Authorization tests** — every REST route asserted against unauthorized/forbidden/allowed principals.
- **Performance tests** — k6 profiles at 1k, 10k, 100k members per team; ensure indexes hold.
- **Security tests** — IDOR, privilege escalation attempts, token brute-force, invitation email spoof.
- **Regression tests** — snapshot public API contracts; migration `--dry-run` gates in CI.

Coverage target: services ≥ 90%, policies 100%, RLS 100% branch.

---

## 20. Scalability

- **Data volume:** teams sharded implicitly by `tenant_id`; partition `team_activity` by month; partition `team_events_outbox` by day.
- **Millions of members:** membership fetch backed by `mv_user_team_map` + Redis; server-side pagination mandatory > 200 rows.
- **Multi-tenancy:** tenant-aware GUC + RLS ensures single-DB isolation; per-tenant Redis namespace.
- **Global regions:** teams primary in home region; read replicas per region for member lookups; writes via Cloud Run/edge geo-router.
- **Horizontal scaling:** edge functions stateless; heavy jobs (bulk invite, activity rollup) run in queue workers (BullMQ→NATS JetStream migration path).
- **Microservices migration:** module boundary already Clean; extraction path — repositories become gRPC clients, events already bus-ready.
- **Nested teams (future):** DAG with transitive closure table mirroring role hierarchy pattern.

---

## 21. Common Anti-Patterns

| Anti-pattern | Impact | Avoidance |
|---|---|---|
| Hardcoded membership logic in UI | Bypassable authz | All checks in `policies/` + RLS |
| Weak invitation security (predictable tokens, no expiry) | Account takeover | Signed JWT + hashed store + expiry + single-use |
| No ownership validation | Orphan teams, escalation | DB trigger enforces exactly one owner |
| No soft deletes | Irrecoverable data loss, broken audits | `status=soft_deleted` + retention window |
| Poor membership modeling (roles on `profiles`) | Privilege escalation | Roles live only in `user_roles` + `team_members.role` |
| Weak audit trail | Compliance failure | `log_audit()` on every mutation + activity feed |
| No team isolation across tenants | Data leak | RLS + tenant GUC + external collaborator explicit share |
| Improper RBAC integration (bespoke checks) | Drift, bugs | Route everything through `has_team_permission` |
| Storing raw invite tokens | Token theft via DB dump | Hash on write, compare in constant time |
| Cascading hard deletes | Lost audit context | Soft delete + archives table + retention job |

---

## 22. Enterprise Best Practices

- **Collaboration:** default team templates, discoverable directory with privacy controls, activity feeds with filters.
- **Security:** defense in depth (client + edge + DB), least privilege team roles, mandatory MFA for `owner`/`admin` on enterprise tenants.
- **Performance:** denormalize hot counters, keep RLS predicates trivial, cache membership.
- **Scalability:** additive migrations, partitioning ready, event-bus adapters.
- **Maintainability:** Clean Architecture folders, one repository per aggregate, DTOs decoupled from persistence.
- **Developer experience:** OpenAPI generated from DTOs, SDKs auto-generated, seeded fixtures for local dev.
- **Operational excellence:** golden dashboards, SLOs (invite delivery < 60s p95, ownership transfer < 5s p95), runbooks per alert.
- **Compliance:** SOC 2 audit fields on every table, GDPR erasure hook, exportable participation records, data residency tagging.

---

## 23. Implementation Roadmap

### Phase 1 — Foundation (Weeks 1-3)
- Objectives: core team CRUD, membership, RLS, personal + business types.
- Deliverables: `teams`, `team_members`, `team_settings`, `team_role_permissions` migrations with GRANTs; `is_team_member`, `has_team_role`, `has_team_permission`; REST routes; React hooks; audit hooks.
- Dependencies: Users, Roles, Permissions modules live.
- Priority: P0. Complexity: M.
- Validation: pgTAP RLS matrix green; create/join/leave flow E2E; audit entries present.

### Phase 2 — Invitations (Weeks 4-5)
- Objectives: email + link invitations, accept/reject/revoke, expiry job.
- Deliverables: `team_invitations`, `team_invitation_links`, `teams-invite` + `teams-accept-invite` edge functions, email template, expiry cron.
- Dependencies: Notifications, `send-email`.
- Priority: P0. Complexity: M.
- Validation: token replay blocked; expiry sweep works; funnel metrics emit.

### Phase 3 — Ownership + Lifecycle (Week 6)
- Objectives: ownership transfer two-phase, archive, restore, soft-delete, hard-delete job.
- Deliverables: triggers, `team_archives`, retention job, endpoints.
- Priority: P0. Complexity: M.
- Validation: last-owner guard, restore path within window.

### Phase 4 — Settings + Activity Feed (Weeks 7-8)
- Objectives: settings surface, categories, tags, activity feed, discovery search.
- Deliverables: `team_settings`, `team_categories`, `team_tags`, `team_activity`, search view.
- Priority: P1. Complexity: M.
- Validation: visibility filters honored; search latency SLO met.

### Phase 5 — Event Outbox + Downstream Integration (Weeks 9-10)
- Objectives: outbox, publisher, consumer contracts, Redis cache with invalidation.
- Deliverables: `team_events_outbox`, publisher worker, cache layer, Notifications wiring.
- Priority: P1. Complexity: M.
- Validation: at-least-once + idempotency verified; cache invalidation drills.

### Phase 6 — Scale + Performance (Weeks 11-12)
- Objectives: `mv_user_team_map`, partitioning, bulk invite, cursor pagination everywhere.
- Priority: P1. Complexity: M.
- Validation: k6 tests at 10k members/team pass SLOs.

### Phase 7 — Nested Teams + Delegated Admin (Weeks 13-14)
- Objectives: `parent_team_id`, DAG guard, closure table, delegated admin.
- Priority: P2. Complexity: L.
- Validation: cycle prevention; hierarchical permission expansion correct.

### Phase 8 — External Collaborators + Guest Sessions (Weeks 15-16)
- Objectives: cross-tenant shares, guest role, time-boxed access.
- Priority: P2. Complexity: L.
- Validation: cross-tenant leak tests; guest expiry.

### Phase 9 — SCIM + Enterprise SSO Provisioning (Weeks 17-19)
- Objectives: SCIM 2.0 ingress for teams+members, department teams auto-provisioned.
- Dependencies: Multi-tenant (16), Auth SSO.
- Priority: P2. Complexity: L.
- Validation: SCIM RFC test suite; drift reconciliation.

### Phase 10 — AI Agent Teams + Automation (Weeks 20+)
- Objectives: agent principals, team templates, automation rules (auto-add on hire, auto-archive on inactivity).
- Priority: P3. Complexity: L.
- Validation: agent permissions bounded; template idempotency.

---

## 24. Future Readiness

- **Enterprise Organizations** — `organizations` table above workspaces; teams gain optional `organization_id` without schema break.
- **Nested Teams** — already reserved `parent_team_id` + closure table plan.
- **Matrix Organizations** — many-to-many `team_relationships(team_id, related_team_id, relation_type)` for dotted-line reporting.
- **Team Templates** — `team_templates(id, tenant_id, spec jsonb)` + `POST /teams?from_template=`; roles, settings, initial members applied atomically.
- **Team Automation** — rules engine subscribing to platform events → team mutations (e.g., new hire in HRIS → auto-join team).
- **AI Team Members** — `principal_type` enum extended with `ai_agent`; policies enforce budget + tool scopes; auditable action attribution.
- **Cross-Organization Collaboration** — `federated_teams` referencing shared identity via OIDC federation; per-team data residency tags.
- **Enterprise SSO / SCIM** — already scheduled Phase 9.
- **Multi-region Deployment** — teams table region-tagged; membership caches per region; write-forwarding to home region.
- **Future SaaS Collaboration** — real-time presence, shared inboxes, tasks, docs; all bind to team_id primitive shipped in Phase 1.

The Team Management module ships as a stable primitive: everything above is purely additive to the schema, events, and API surface designed here.
