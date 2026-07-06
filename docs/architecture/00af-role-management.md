# 00af. Role Management Architecture

> Enterprise-grade Role Management module for the DocTools SaaS platform. Roles are **named containers of permissions** with scope, hierarchy, and lifecycle. Strictly separated from Authentication (01), Users (00ae), Permissions (future 00ag), and Teams (03). Roles carry no business logic - they answer only "which permissions apply to this principal in this scope?".

---

## 1. Role Management Overview

### 1.1 Purpose
Own the definition, assignment, hierarchy, scoping, and lifecycle of **roles** across the platform. Provide a single, cacheable answer to: given `(user, scope)`, what is the effective set of role identifiers to expand into permissions?

### 1.2 Business Goals
- Ship enterprise-grade RBAC on day one: system roles, custom roles per tenant, delegated administration.
- Enable per-workspace / per-project role granularity for collaboration.
- Reduce time-to-value for security reviews (SOC 2, ISO 27001) with a first-class audit trail.
- Support future ABAC / PBAC evolution without breaking the RBAC contract.

### 1.3 Technical Goals
- **Single authority** for role definitions and assignments.
- **Zero coupling** to permission slugs (permissions are late-bound via `role_permissions`).
- **Sub-10 ms** effective-role lookup at p95 via cache.
- **Hierarchical**, cycle-free, deterministic role expansion.
- **Multi-tenant safe** by construction: no role from tenant A leaks into tenant B.
- **Versioned**: every role change is auditable and reversible.

### 1.4 Responsibilities
| Owned | Not owned |
|---|---|
| Role definitions (system + custom) | Permission definitions (Permissions module) |
| Role hierarchy (parent/child, inheritance) | Permission enforcement at endpoints (RBAC middleware) |
| Role assignments (user × scope × role) | Session issuance / MFA (Auth module) |
| Role lifecycle (draft → active → archived) | Team membership (Teams module) |
| Delegated admin (who can manage which roles) | Billing entitlements (Billing module) |
| Assignment expiry & scheduled roles | Feature flags (Settings module) |

### 1.5 Module Boundaries
```
┌──────────────────────────────────────────────────────────┐
│  Auth (01)                                               │
│  auth.users → session with jwt claims                    │
└──────────────┬───────────────────────────────────────────┘
               │ user_id
               ▼
┌──────────────────────────────────────────────────────────┐
│  Users (00ae)                                            │
│  profiles                                                │
└──────────────┬───────────────────────────────────────────┘
               │ user_id
               ▼
┌──────────────────────────────────────────────────────────┐
│  Roles (this module - 00af)                              │
│  roles, role_hierarchy, role_assignments, role_scopes,   │
│  role_versions, role_metadata, archived_roles            │
│                                                          │
│  Exposes: expandRoles(user_id, scope) -> Set<role_id>    │
└──────────────┬───────────────────────────────────────────┘
               │ role_id (late-bound)
               ▼
┌──────────────────────────────────────────────────────────┐
│  Permissions (00ag - future)                             │
│  permissions, role_permissions                           │
│  Exposes: expandPermissions(role_ids) -> Set<perm_slug>  │
└──────────────┬───────────────────────────────────────────┘
               │ permission_slug
               ▼
┌──────────────────────────────────────────────────────────┐
│  RBAC middleware / policies (used by every module)       │
│  has_role(), has_permission(), can(action, resource)     │
└──────────────────────────────────────────────────────────┘
```

### 1.6 Integration Strategy
- **Contract**: `role.service.ts` exposes `assign`, `revoke`, `expand`, `list`, `canManage`. No caller queries `role_*` tables directly.
- **DB contract**: existing `has_role(uid, app_role)` and `has_permission(uid, slug)` remain the SQL boundary; this module extends them with `has_role_in_scope(uid, role, scope)`.
- **Events**: `role.*` topic drains via the shared outbox pattern (see Users module) so downstream projections (cache, audit, notifications) update reliably.

---

## 2. Role Domain Model

```
Role (aggregate root)
├── Identity        (id, slug, name, description)
├── Category        (platform | tenant | workspace | project | api | system)
├── Kind            (system | custom)
├── Scope Template  (allowed scope types + inheritance rules)
├── Metadata        (color, icon, ui_hints, tags, custom fields)
├── Status          (draft, active, deprecated, archived, deleted)
├── Version         (semver-ish integer + parent version)
├── Hierarchy       (parents[], children[], inheritance mode)
└── DelegationRules (who may assign / edit this role)

RoleAssignment (aggregate)
├── principal   (user_id | team_id | api_key_id | service_id)
├── role_id
├── scope       (scope_type + scope_id)
├── validity    (starts_at, expires_at)
├── grant_meta  (granted_by, reason, source: 'ui'|'scim'|'system'|'api')
└── status      (active | scheduled | expired | revoked)
```

| Entity | Responsibility |
|---|---|
| **Role** | Immutable-by-version definition; enforces name/slug uniqueness within a scope namespace. |
| **SystemRole** | Ships with the platform (owner, admin, moderator, user, guest, super_admin). Cannot be renamed, deleted, or have parents changed. |
| **CustomRole** | Tenant/workspace owned; mutable within delegation rules. |
| **RoleAssignment** | Binds a principal to a role within a scope; carries validity window. |
| **RoleHierarchy** | Directed acyclic graph of parent→child relationships. |
| **RoleScope** | Domain (`global`, `tenant`, `workspace`, `project`, `module`, `api`, `env`, `resource`, `ai`) + concrete id. |
| **RoleMetadata** | Non-authoritative display + governance data. |
| **RoleStatus** | Lifecycle state machine. |
| **RoleCategory** | Coarse taxonomy for UI + delegation policies. |
| **RoleVersion** | Snapshot of role definition; supports rollback and audit diff. |

### 2.1 Invariants
- `roles.slug` unique per `(tenant_id, scope_type)`.
- System roles have `kind='system'`, `tenant_id IS NULL`, and are immutable except for `metadata`.
- Role hierarchy is a DAG - cycles rejected by trigger.
- An assignment's scope must be in the role's `allowed_scope_types`.
- Only one active version per role; older versions retained read-only.

---

## 3. Role Types (canonical catalogue)

Slugs are stable and referenced by permission mappings. Category determines default UI and delegation. All roles are `kind='system'` unless noted.

| Slug | Category | Typical scope | Purpose |
|---|---|---|---|
| `super_admin` | platform | global | Break-glass DocTools staff; MFA + audit required. |
| `platform_admin` | platform | global | Platform operations (feature flags, incident tooling). No customer-data mutation without ticket. |
| `support_agent` | platform | global (read-mostly) | Read customer data with time-boxed elevation. |
| `billing_manager` | platform | tenant | Manage plans, invoices, credits within a tenant. |
| `moderator` | platform | global/tenant | Community + content moderation. |
| `org_owner` | tenant | tenant | Full control of a tenant; single-owner invariant. |
| `org_admin` | tenant | tenant | Manage tenant settings, SSO, domains. |
| `workspace_admin` | workspace | workspace | Full control of a workspace. |
| `manager` | workspace | workspace/project | Manage members + content within scope. |
| `editor` | workspace | workspace/project | Create + edit content. |
| `author` | workspace | workspace/project | Create own content; edit own only. |
| `viewer` | workspace | workspace/project | Read-only. |
| `guest` | workspace | project/resource | Time-boxed external collaborator. |
| `developer` | api | tenant/workspace | Manage API keys, webhooks, apps. |
| `api_consumer` | api | api_key | Non-human principal attached to an API key. |
| `user` | platform | global | Baseline authenticated user; auto-assigned. |
| `custom:*` | tenant/workspace | any allowed | Tenant-defined; slug prefixed. |
| `ai_agent` (future) | ai | ai_resource | AI principal delegated by a human owner. |
| `ai_owner` (future) | ai | ai_resource | Human owner of an AI agent; audits agent actions. |

Responsibilities and use cases are captured on each role row in `metadata.description` and rendered in the admin UI.

---

## 4. Role Lifecycle

### 4.1 State Machine
```
draft ──validate──► pending_approval ──approve──► active
  │                          │                     │
  │                          └── reject ──► draft  ├── modify (creates new version)
  │                                                │
  │                                                ├── deprecate ──► deprecated
  │                                                │                    │
  │                                                │                    └── archive ──► archived
  │                                                │                                        │
  └── discard ──► deleted (draft only, hard)       └── archive (bypass) ──► archived        └── restore ──► active
                                                                                                            │
                                                             archived ──hard_delete (admin)──► deleted ─────┘
```

| Transition | Trigger | Actor |
|---|---|---|
| draft → pending_approval | submit; only if tenant policy requires approval | role editor |
| pending_approval → active | approve | delegated admin |
| pending_approval → draft | reject with reason | delegated admin |
| draft → deleted | discard (hard, draft only) | role editor |
| active → deprecated | mark for phase-out; still assignable to existing users but hidden in UI | admin |
| deprecated → archived | no active assignments OR grace elapsed | job / admin |
| active → archived | force archive (revokes all assignments) | admin |
| archived → active | restore within retention window | admin |
| archived → deleted | hard delete (compliance) | super_admin |

Rules:
- **System roles** cannot enter `draft`; ship as `active`. They can only be `deprecated` by platform release, never deleted.
- **Modifications** to an active role create a new `role_versions` row; the role's `current_version_id` bumps atomically.
- **Archiving** an active role queues a job that revokes assignments and emits `role.assignment.revoked` events per assignment.

---

## 5. Role Hierarchy

### 5.1 Model
- `role_hierarchy(parent_role_id, child_role_id, inheritance_mode)` - DAG.
- `inheritance_mode`:
  - `permissions_only` (default) - child inherits parent permissions, not delegation rights.
  - `full` - child inherits permissions AND delegation rights.
  - `deny_override` - child may `deny` specific permissions inherited from parent (used sparingly; requires deny support in Permissions module).

### 5.2 Evaluation
Effective roles for a principal in a scope:
```
1. R0 = direct assignments (active, scope matches, within validity window)
2. R1 = R0 ∪ ancestors(R0)         // via role_hierarchy
3. R2 = R1 ∪ scope_ancestors(R1)   // e.g. workspace_admin implies workspace member reads
4. Cache key: sha1(user_id | scope_type | scope_id | roles_version)
```
`ancestors()` computed via a recursive CTE and materialised in `role_hierarchy_closure` (transitive closure table) refreshed on hierarchy change.

### 5.3 Conflict Resolution (priority)
1. Explicit `deny` beats allow (permissions layer).
2. Higher-priority role wins on metadata conflicts (`priority` int on role).
3. More specific scope wins (project > workspace > tenant > global) when the same permission arrives from multiple scopes.
4. Time-bounded (temporary) assignments never elevate above the granting principal's own effective roles.

### 5.4 Cycle Prevention
- `BEFORE INSERT` trigger on `role_hierarchy` runs a recursive check; rejects if inserting `(P,C)` would create a cycle.
- `role_hierarchy_closure` rebuild is transactional.

---

## 6. Role Scoping

Every role declares `allowed_scope_types` (array). Every assignment carries `(scope_type, scope_id)`.

| Scope | scope_id refers to | Typical roles | Notes |
|---|---|---|---|
| `global` | null | super_admin, platform_admin, user | Platform-wide. |
| `tenant` | tenants.id | org_owner, org_admin, billing_manager | Multi-tenant boundary; RLS-enforced. |
| `workspace` | workspaces.id | workspace_admin, manager, editor | Most common collaboration scope. |
| `team` | teams.id | manager, editor | Nested inside workspace when teams enabled. |
| `project` | projects.id | editor, author, viewer | Fine-grained project ACL. |
| `module` | modules.slug | moderator (forum), developer (api) | Feature-module scoping. |
| `api` | api_keys.id | api_consumer | Non-human principal scope. |
| `env` | env.slug (dev/stage/prod) | developer | For deployment-scoped roles. |
| `resource` | (resource_type, resource_id) | viewer, editor | Row-level scope for specific items. |
| `ai_resource` (future) | ai_agents.id | ai_agent, ai_owner | AI principal scope. |

Scope resolution helper: `resolve_scope(scope_type, scope_id)` returns a canonical tuple used in cache keys and RLS predicates. `current_setting('app.scope', true)` optionally pins the request scope for scoped queries.

---

## 7. Role Assignment

### 7.1 Types
| Type | Description |
|---|---|
| **User** | `principal_type='user', principal_id=user_id`. |
| **Team** | `principal_type='team'`; expands to members at evaluation time. |
| **Organization / Tenant** | `principal_type='tenant'`; grants baseline role to every member. |
| **Bulk** | API accepts an array; single transaction, single audit envelope. |
| **Temporary** | `expires_at` set; job auto-revokes. |
| **Time-based / scheduled** | `starts_at` in the future; assignment `status='scheduled'` until start. |
| **Inherited** | Not stored - derived via team/org membership at eval time. |
| **Delegated** | Assigned by a delegated admin under `delegation_grants`. |

### 7.2 Assignment record
```
role_assignments(
  id uuid PK,
  role_id uuid FK,
  role_version_id uuid FK,          -- pin to version at grant time
  principal_type text,              -- 'user' | 'team' | 'tenant' | 'api_key' | 'service' | 'ai_agent'
  principal_id uuid,
  scope_type text,
  scope_id text,                    -- text to accommodate composite ids
  status text,                      -- scheduled | active | expired | revoked
  starts_at timestamptz,
  expires_at timestamptz,
  granted_by uuid,
  grant_source text,                -- 'ui' | 'api' | 'scim' | 'system' | 'invite'
  reason text,
  created_at timestamptz,
  UNIQUE (role_id, principal_type, principal_id, scope_type, scope_id)
)
```

### 7.3 Rules
- Assignments respect delegation: granter must hold `role.manage` permission for that role in that scope.
- Elevation blocked: granter cannot assign a role whose effective permissions exceed their own (checked in `assign` service).
- Time-based: hourly job promotes `scheduled → active` and demotes `active → expired`; emits events.

---

## 8. Relationships

| Module | Relationship | Cascade |
|---|---|---|
| Users | `role_assignments.principal_id` when `principal_type='user'` → `profiles.id` | ON user hard-delete: assignments cascade-delete |
| Permissions | `role_permissions.role_id` → `roles.id` | ON role delete: role_permissions cascade |
| Teams | `principal_type='team'` → `teams.id`; membership resolved at eval | ON team delete: revoke team assignments |
| Organizations / Tenants | scope `tenant`; tenant-scoped role rows | ON tenant delete: archive + purge scoped roles |
| Workspaces | scope `workspace` | ON workspace delete: revoke workspace assignments |
| Projects | scope `project` | ON project delete: revoke project assignments |
| Modules | scope `module` | Static reference; no cascade |
| Developer APIs | `principal_type='api_key'` scope `api` | ON key revoke: assignments revoked |
| Audit Logs | assignment mutations logged via `log_audit()` | 7-year retention |
| Notifications | consumers of `role.*` events for admin alerts | - |

---

## 9. REST API Architecture

Base: `/api/v1/roles`. Every endpoint enforces delegation via `role.manage` permission in the target scope. Response envelope + problem+json error contract same as Users module.

| Method & Path | Purpose |
|---|---|
| `POST /roles` | Create custom role (draft). |
| `GET /roles` | List roles visible in caller's scopes; supports filters `scope_type`, `category`, `status`, `q`. |
| `GET /roles/:id` | Role detail with hierarchy + current version. |
| `PATCH /roles/:id` | Update (creates new version). |
| `POST /roles/:id/activate` | draft/pending_approval → active. |
| `POST /roles/:id/deprecate` | active → deprecated. |
| `POST /roles/:id/archive` | * → archived. |
| `POST /roles/:id/restore` | archived → active. |
| `DELETE /roles/:id` | Hard delete (super_admin only; archived only). |
| `GET /roles/:id/versions` | Version history. |
| `POST /roles/:id/versions/:v/rollback` | Rollback to prior version. |
| `GET /roles/:id/hierarchy` | Parents + children graph. |
| `POST /roles/:id/parents` | Add parent (DAG check). |
| `DELETE /roles/:id/parents/:parentId` | Remove parent. |
| `POST /roles/:id/assign` | Assign to principal(s) in scope; supports bulk + temporary. |
| `POST /roles/:id/revoke` | Revoke assignment. |
| `GET /roles/:id/assignments` | Paginated assignments. |
| `GET /users/:id/roles` | Effective roles for a user (optional `scope` query). |
| `GET /scopes/:type/:id/roles` | All roles/assignments in scope. |
| `GET /roles/effective?user_id=&scope_type=&scope_id=` | Cache-friendly resolver, returns role slugs + version. |

All mutations audit-logged. Bulk endpoints capped at 1000 items per call.

---

## 10. Database Design

Aligned with existing project convention: GRANT first, RLS second, policies third.

### 10.1 Tables
| Table | Purpose |
|---|---|
| `roles` | Role definitions (system + custom). |
| `role_versions` | Immutable snapshots per change. |
| `role_metadata` | Sidecar for UI + governance (kept separate for cache friendliness). |
| `role_hierarchy` | Directed parent/child edges. |
| `role_hierarchy_closure` | Transitive closure (materialised). |
| `role_scopes` | Allowed scope types per role (array in `roles` mirrored here for FK). |
| `role_assignments` | Bindings (see §7.2). |
| `role_assignment_history` | Append-only mutations of assignments. |
| `role_delegations` | Who may manage which role in which scope. |
| `archived_roles` | Tombstones after archive with retention info. |

### 10.2 Key columns (excerpt)
```
roles(
  id uuid PK,
  slug text NOT NULL,
  name text NOT NULL,
  description text,
  kind text NOT NULL CHECK (kind IN ('system','custom')),
  category text NOT NULL,
  tenant_id uuid REFERENCES tenants(id),        -- NULL for system/global
  allowed_scope_types text[] NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  current_version_id uuid,
  priority int NOT NULL DEFAULT 100,
  created_by uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (tenant_id, slug)
);

role_versions(
  id uuid PK, role_id uuid FK, version int NOT NULL,
  definition jsonb NOT NULL,     -- full snapshot: name, hierarchy hint, metadata
  created_by uuid, created_at timestamptz,
  UNIQUE (role_id, version)
);

role_hierarchy(parent_role_id uuid, child_role_id uuid,
               inheritance_mode text DEFAULT 'permissions_only',
               PRIMARY KEY (parent_role_id, child_role_id));

role_hierarchy_closure(ancestor_id uuid, descendant_id uuid, depth int,
                       PRIMARY KEY (ancestor_id, descendant_id));

role_assignments( ... see §7.2 ... );

role_assignment_history(id uuid PK, assignment_id uuid, action text,
                        diff jsonb, actor_id uuid, created_at timestamptz);

role_delegations(id uuid PK, role_id uuid, scope_type text, scope_id text,
                 delegate_role_id uuid, can_assign bool, can_edit bool,
                 UNIQUE(role_id, scope_type, scope_id, delegate_role_id));

archived_roles(role_id uuid PK, archived_at timestamptz,
               retention_until timestamptz, reason text);
```

### 10.3 Indexes
- `roles(tenant_id, status)`
- `roles USING gin(allowed_scope_types)`
- `role_assignments(principal_type, principal_id, scope_type, scope_id) WHERE status='active'`
- `role_assignments(role_id, scope_type, scope_id) WHERE status='active'`
- `role_assignments(expires_at) WHERE status IN ('active','scheduled')` (jobs)
- `role_hierarchy_closure(descendant_id)` for ancestor lookups
- Partition `role_assignment_history` by month.

### 10.4 RLS matrix (excerpt)
| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| roles | tenant members + global | delegated admin | delegated admin (creates version) | super_admin |
| role_versions | same as roles | trigger only | none | none |
| role_hierarchy | same as roles | delegated admin | delegated admin | delegated admin |
| role_assignments | self OR admin in scope | delegated admin | delegated admin | delegated admin |
| role_delegations | admin in scope | super_admin / org_owner | super_admin / org_owner | super_admin |
| archived_roles | admin | system | none | super_admin |

Existing helpers `has_role(uid, app_role)` and `has_permission(uid, slug)` extended with `has_role_in_scope(uid, role_slug, scope_type, scope_id)` (SECURITY DEFINER).

### 10.5 Triggers
- `enforce_role_status_transition`
- `prevent_hierarchy_cycle` (BEFORE INSERT/UPDATE on `role_hierarchy`)
- `refresh_hierarchy_closure` (AFTER INSERT/DELETE)
- `write_role_version` (AFTER UPDATE OF definition-columns)
- `record_assignment_history` (AFTER INSERT/UPDATE/DELETE on `role_assignments`)
- `emit_role_event` → `role_events_outbox`
- `system_role_guard` - blocks mutations to `kind='system'` outside allowed fields

---

## 11. Folder Structure

```
src/modules/roles/
├── config/                     # enums, reserved slugs, delegation defaults
├── controllers/
│   ├── role.controller.ts
│   ├── assignment.controller.ts
│   ├── hierarchy.controller.ts
│   └── admin/delegation.controller.ts
├── services/
│   ├── role.service.ts         # CRUD + lifecycle
│   ├── assignment.service.ts   # assign/revoke, bulk, scheduled
│   ├── hierarchy.service.ts    # parents, DAG, closure
│   ├── expansion.service.ts    # effective roles resolver
│   ├── delegation.service.ts   # who can manage what
│   └── version.service.ts      # version + rollback
├── repositories/
│   ├── role.repo.ts
│   ├── assignment.repo.ts
│   ├── hierarchy.repo.ts
│   ├── version.repo.ts
│   └── delegation.repo.ts
├── entities/
│   ├── role.entity.ts
│   ├── assignment.entity.ts
│   ├── scope.vo.ts
│   └── status.vo.ts
├── dto/                        # zod schemas for wire contracts
├── validators/                 # cross-field (e.g. scope compatible with role)
├── middleware/                 # rate-limit, scope resolver, audit envelope
├── policies/                   # canManageRole(), canAssign(), canElevate()
├── events/                     # role.*, assignment.* definitions + publisher
├── jobs/
│   ├── expireAssignments.job.ts
│   ├── promoteScheduled.job.ts
│   ├── purgeArchivedRoles.job.ts
│   └── rebuildClosure.job.ts
├── routes/
├── config/
└── tests/
    ├── unit/
    ├── integration/            # DB + RLS
    ├── authz/                  # role × scope × permission matrix
    └── perf/
shared/
├── db/, errors/, events/, logger/, result/, types/    # cross-module
```

Purpose:
- **services** are the only place transactions and cross-repo orchestration happen.
- **policies** are pure predicates consumed by RBAC middleware anywhere.
- **expansion.service** is the hot-path resolver; heavily unit-tested and cached.
- **jobs** are idempotent; single-row locks via `SELECT ... FOR UPDATE SKIP LOCKED`.

---

## 12. Validation Rules

Zod at controller boundary; CHECK/triggers at DB.

| Field | Rules |
|---|---|
| `slug` | `^[a-z][a-z0-9_.-]{2,63}$`, reserved-list check (`super_admin`, `admin`, `user`, `owner`, `system`, `root`, `platform`, `api`), unique per tenant. Custom roles must be prefixed `custom:` in UI (server enforces). |
| `name` | 2..80, trimmed, no control chars. |
| `description` | ≤ 500 chars. |
| `category` | enum (`platform`, `tenant`, `workspace`, `project`, `api`, `system`, `ai`). |
| `allowed_scope_types` | non-empty subset of scope enum; must include at least one scope matching category. |
| `parent_role_id` | must be same tenant OR system; cycle check; inheritance_mode enum. |
| `metadata.color` | hex; `metadata.icon` allow-list. |
| `metadata.custom_fields` | validated against per-tenant JSON Schema. |
| `role_version.definition` | JSON Schema; monotonically increasing `version`. |
| assignment `scope_type` | must be in role's `allowed_scope_types`. |
| assignment `expires_at` | if set, > `starts_at`, > now(). |

Duplicate-name detection is warning-level; slug is authoritative.

---

## 13. Security

- **Privilege escalation prevention** - `assign` service computes the granter's effective permission set and rejects if the target role's effective permissions are not a subset. Same check on `edit` of a role's hierarchy.
- **Reserved role guard** - `system_role_guard` trigger blocks slug/parent/kind changes for `kind='system'`.
- **Delegation** - `role_delegations` explicitly enumerates which role can manage which. Absence = deny.
- **RBAC enforcement** - every mutation hits `has_permission(auth.uid(), 'role.manage', scope)` before service logic runs.
- **Audit** - every role and assignment mutation calls `log_audit()` with old→new diff.
- **Sensitive operations** - hard delete, hierarchy edits on system roles, and self-assignment require step-up (recent MFA within 5 min) enforced by Auth module.
- **Session revocation** - `role.assignment.revoked` triggers session token refresh so subsequent requests re-evaluate.
- **RLS default-deny** - tables ship with policies day one; no `service_role` bypass in edge functions except explicitly-marked admin flows.
- **OWASP** - authorization tested per role×scope in CI; broken access control blocked by matrix tests.

---

## 14. Performance

- **Effective role cache** - Redis key `roles:{user_id}:{scope_type}:{scope_id}` → JSON of role slugs + version, TTL 60 s, invalidated by `role.*` and `role.assignment.*` events.
- **Closure table** - `role_hierarchy_closure` precomputed to avoid recursive CTE per request.
- **Indexes** - see §10.3.
- **Bulk operations** - `assign` accepts arrays; single transaction, single event batch.
- **Lazy hierarchy** - detail view fetches hierarchy on demand, not on list.
- **Query budgets** - p95: `expandRoles` < 10 ms cached / < 40 ms cold; list roles < 120 ms; assign < 150 ms.
- **Read replicas** - list/get from replica; writes to primary with read-your-writes token.
- **Prepared statements** - hot paths use pgBouncer transaction mode with prepared queries.

---

## 15. Monitoring

Metrics:
- `roles.created.total{kind,category,tenant_id}`
- `roles.updated.total`, `.failed`
- `roles.assignments.active` (gauge, per role)
- `roles.assignments.granted.total{grant_source}`
- `roles.assignments.revoked.total{reason}`
- `roles.expansion.latency` p50/p95/p99
- `roles.expansion.cache.hit_ratio`
- `roles.hierarchy.cycles_rejected.total` (should stay 0)
- `roles.authorization.denied.total{permission,scope_type}`
- `roles.api.latency{route}`

Alerts:
- `hierarchy.cycles_rejected > 0` for 5 min → investigate.
- Assignment error rate > 2% for 10 min.
- Cache hit ratio < 70% for 30 min.
- Sudden spike in `super_admin` assignments.

---

## 16. Logging & Auditing

| Stream | Contents | Retention |
|---|---|---|
| Role logs | Structured JSON per request: `event`, `role_id`, `actor_id`, `latency_ms`. | 30 d hot / 1 y cold |
| Assignment logs | grant/revoke with diff (principal, scope, validity, reason). | 1 y |
| Security logs | Delegation edits, super_admin grants, hierarchy edits on system roles. | 2 y |
| Privilege changes | Every effective-permission change per user materialised for compliance. | 2 y |
| Audit logs | Canonical `audit_logs` via `log_audit()`. | 7 y |
| Compliance logs | SoD reviews, access reviews, orphan-role reports. | 7 y |

Logger redacts principal PII (email, phone) - only ids and hashes are logged.

---

## 17. Event-Driven Architecture

Outbox: `role_events_outbox`. Drained to bus (Realtime → Kafka).

| Event | Payload | Consumers |
|---|---|---|
| `role.created` | `{role_id, slug, tenant_id, category, kind, actor_id}` | Audit, Analytics, Cache warmer |
| `role.updated` | `{role_id, version, diff, actor_id}` | Cache invalidator, Search indexer |
| `role.deleted` | `{role_id, mode: soft/hard}` | Cache invalidator, dependent modules |
| `role.archived` | `{role_id, reason}` | Assignment revoker, Notifications |
| `role.activated` | `{role_id}` | Cache warmer, UI feed |
| `role.hierarchy.updated` | `{role_id, added[], removed[]}` | Closure rebuilder, Cache invalidator |
| `role.delegation.updated` | `{role_id, scope, delegates[]}` | Audit, Cache invalidator |
| `role.assignment.granted` | `{assignment_id, role_id, principal, scope, validity, actor_id}` | Cache invalidator, Notifications, Auth (rehydrate) |
| `role.assignment.revoked` | `{assignment_id, reason, actor_id}` | Cache invalidator, Auth (session revoke), Notifications |
| `role.assignment.expired` | `{assignment_id}` | Cache invalidator, Notifications |
| `role.assignment.scheduled` | `{assignment_id, starts_at}` | Notifications (reminder) |

Idempotency via `outbox_id`. Schemas versioned in `packages/contracts/events/role/`.

---

## 18. Integration Strategy

| Module | Contract |
|---|---|
| **Users (00ae)** | On `user.created` → default `user` role assignment (existing `handle_new_user_role`). On `user.deleted (hard)` → cascade revoke. |
| **Permissions (00ag)** | Late-binds role → permission slugs via `role_permissions`. Roles module never reads permission slugs directly; exposes only role ids. |
| **Teams (03)** | Team-scoped assignments; team deletion revokes. Team membership resolved at expansion time. |
| **Organizations / Tenants (16)** | Tenant boundary enforced on role rows and assignments; custom roles scoped to tenant. |
| **Workspaces (03)** | Workspace-scoped assignments; workspace admin role auto-provisioned on creation. |
| **Authentication (01)** | Consumes `role.assignment.*` events to rehydrate session claims; MFA step-up requested for sensitive role ops. |
| **Administration (10)** | Admin UI + delegated admin surfaces. |
| **Audit Logs (11)** | Every mutation `log_audit()`; retained 7 y. |
| **Developer APIs (09)** | API-key principals with `api` scope; `api_consumer` baseline role auto-assigned per key. |
| **Analytics (06)** | Role usage aggregates; effective-permission changes fed into governance dashboards. |

Public interface: `role.service.ts` exports `assign`, `revoke`, `expand`, `canManage`, `listForPrincipal`, `listForScope`. No cross-module SQL.

---

## 19. Testing Strategy

- **Unit** - state machine, DAG cycle check, scope compatibility, delegation predicate, expansion algorithm (with cache stubbed).
- **Integration** - repo + Postgres with RLS on; assignment cascades; trigger enforcement.
- **Authorization matrix** - generated from `(role, scope, action)` triples; runs in CI and blocks merges.
- **Hierarchy tests** - graph fuzzing to hit cycle cases; deep hierarchies (depth 20) for closure correctness.
- **Security tests** - privilege-escalation attempts (assign role > granter), reserved-slug bypass, cross-tenant assignment attempts.
- **Performance tests** - k6: 1k RPS `expandRoles`, 100 RPS bulk assign; assert p95 budgets; cache hit ratio > 90% steady state.
- **Regression** - snapshot of production role graph replayed nightly against staging.
- **Chaos** - kill outbox drain mid-flight; assert at-least-once + idempotent projection.

---

## 20. Scalability

- **Data volume** - `role_assignments` is the hot table; expected 5× user count. Partition `role_assignment_history` by month. Keep live table hot with partial index `WHERE status='active'`.
- **Tenants** - `tenant_id` on all mutable role rows; RLS predicate `tenant_id = current_setting('app.tenant_id')::uuid OR tenant_id IS NULL` (nulls = system).
- **Multi-region** - roles/assignments replicate globally with logical replication; reads local, writes to primary. Cache layer regional.
- **Horizontal scaling** - services stateless; jobs single-tenant per run; queue workers pull from Redis Streams.
- **Microservices migration** - contract already narrow (`role.service.ts`); extraction path: publish events → move writes behind API → move `role_*` tables to owned DB via CDC.
- **Effective-role resolution** - designed to survive at 10M active assignments with cache hit ratio ≥ 90%.

---

## 21. Common Anti-Patterns

| Anti-pattern | Why it hurts | Correct approach |
|---|---|---|
| Hardcoded role checks (`if (user.role === 'admin')`) | Brittle, ignores hierarchy + scope | `has_permission(uid, slug, scope)` |
| Business logic inside role definitions | Roles conflate authorization with domain rules | Roles carry only permissions; logic lives in services |
| Flat role list without hierarchy | Explosion of role count, drift | DAG + inheritance |
| Duplicate roles per tenant | Impossible to govern globally | System-role catalogue + custom overlays |
| Assigning permissions directly to users | Bypasses roles, unauditable | Always via role assignment |
| No versioning of roles | Cannot rollback, audit is opaque | `role_versions` snapshots |
| Storing role flags on `profiles` (`is_admin`) | Privilege-escalation risk (memory rule) | Separate `role_assignments` + RBAC helpers |
| Missing scope on assignment | Global grants leak into every tenant | `(scope_type, scope_id)` mandatory |
| Deleting active roles | Breaks assignments, breaks audit | Deprecate → archive → delete (with retention) |
| No cycle protection | Infinite recursion in expansion | Trigger + closure table |
| Long-lived elevated roles | Standing privilege | Time-boxed assignments + access reviews |
| Client-side role UI trust | Trivially bypassed | Server-authoritative `/roles/effective` |

---

## 22. Enterprise Best Practices

- **RBAC first, ABAC ready** - keep roles simple; expose attributes via a policy layer later.
- **Least privilege by default** - every custom role starts with zero permissions; explicit grants only.
- **Separation of duties** - platform roles cannot grant tenant-owner roles without a two-person approval flow.
- **Just-in-time elevation** - support break-glass with automatic revocation and mandatory ticket reference.
- **Access reviews** - quarterly job produces per-tenant CSV of assignments for owner review.
- **Immutable audit** - `audit_logs` + append-only `role_assignment_history`.
- **DX** - typed SDK generated from DTOs; `can(action, resource)` helper for React; storybook for role-scoped UI.
- **Ops** - runbooks for common incidents (accidental super_admin grant, closure corruption, orphan assignments).
- **Compliance** - SoD checks encoded as policies; failed checks surfaced in admin UI.

---

## 23. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-2)
- Objectives: canonical role catalogue + assignments + `has_role_in_scope`.
- Deliverables: `roles`, `role_assignments`, `role_versions`, seeds for system roles, RLS + GRANTs, expansion service (no cache), `/users/:id/roles`, `/roles/effective`.
- Dependencies: Users module live. Priority P0. Complexity M.
- Validation: pgTAP RLS matrix; authz matrix baseline; system roles immutable.

### Phase 2 - Hierarchy (Weeks 3-4)
- Objectives: parent/child DAG + closure table.
- Deliverables: `role_hierarchy`, `role_hierarchy_closure`, cycle-prevention trigger, closure rebuild job, hierarchy endpoints.
- Priority P0. Complexity M.
- Validation: cycle fuzz tests; expansion correctness at depth 20.

### Phase 3 - Custom Roles + Delegation (Weeks 5-6)
- Objectives: tenant-owned custom roles + delegated administration.
- Deliverables: draft/pending/active lifecycle, `role_delegations`, admin UI, privilege-escalation guard.
- Priority P0. Complexity M.
- Validation: elevation attempts blocked; delegation matrix tests.

### Phase 4 - Assignment Enhancements (Weeks 7-8)
- Objectives: temporary + scheduled + bulk assignments; team/tenant principals.
- Deliverables: `expireAssignments.job`, `promoteScheduled.job`, bulk API, principal expansion for teams.
- Priority P1. Complexity M.
- Validation: expiration accuracy < 60 s drift; bulk 1000 items < 2 s.

### Phase 5 - Events + Cache (Weeks 9-10)
- Objectives: outbox pattern, Redis cache, session-revoke integration with Auth.
- Deliverables: `role_events_outbox`, drainer, cache layer, Auth consumer.
- Priority P1. Complexity L.
- Validation: cache hit ratio ≥ 90%; at-least-once delivery.

### Phase 6 - Versioning + Rollback (Weeks 11-12)
- Objectives: full role versioning, diff view, rollback API.
- Deliverables: `role_versions` snapshots, `/versions/:v/rollback`, diff UI.
- Priority P2. Complexity M.
- Validation: rollback restores permissions exactly.

### Phase 7 - Governance (Weeks 13-14)
- Objectives: access reviews, SoD policies, deprecation flow.
- Deliverables: quarterly review job, SoD ruleset, deprecated → archived pipeline.
- Priority P1. Complexity M.
- Validation: DPO/security sign-off.

### Phase 8 - Scale (Weeks 15-16)
- Objectives: partitioning, replica routing, tenant_id enforcement everywhere.
- Deliverables: monthly partitions on history + outbox, replica-aware repos.
- Priority P2. Complexity L.
- Validation: 10M assignments load test at target p95.

### Phase 9 - Enterprise (Weeks 17-20)
- Objectives: SCIM role provisioning, delegated admin UI, break-glass elevation.
- Deliverables: SCIM group→role mapper, elevation flow with MFA + ticket ref.
- Priority P2. Complexity L.
- Validation: SCIM interop test with Okta/Azure AD.

### Phase 10 - Continuous (Ongoing)
- Objectives: ABAC/PBAC seam, AI resource roles, anomaly detection on assignments.
- Priority P3.

---

## 24. Future Readiness

- **ABAC** - add `attribute_predicates` sidecar to role definitions; evaluator runs `attribute AND role` at authz time. Roles table unchanged.
- **PBAC** - policies stored as OPA/Cedar documents referencing role ids; policy engine consumes `expandRoles` output.
- **Dynamic roles** - roles computed from attributes (e.g. "on-call engineer") via rule engine; expressed as virtual roles with `kind='dynamic'` and no assignment rows.
- **Enterprise SSO** - SAML/OIDC group claims mapped to role slugs via `group_role_mappings(tenant_id, group_claim, role_id, scope)`.
- **SCIM Provisioning** - `/scim/v2/Groups` maps 1:1 to roles; membership syncs to `role_assignments`.
- **Delegated Administration** - already first-class via `role_delegations`; extend UI to compose delegation policies.
- **Marketplace Roles** - listing publishers get scoped roles per listing; roles module receives a new scope `listing`.
- **AI Resource Roles** - `ai_agent`, `ai_owner` roles + `ai_resource` scope; every AI action inherits owner's effective permissions minus a deny-list.
- **Multi-region** - closure table + assignments replicate; region-local reads with global writes.
- **Future SaaS** - per-tenant role customisation, plan-gated role catalogue, temporary elevation with automatic expiry - all expressible without schema changes.

The module is designed so that RBAC remains the stable base while ABAC/PBAC evolve as additive layers above `expandRoles`.
