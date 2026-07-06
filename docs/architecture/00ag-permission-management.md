# Permission Management Architecture

Owner: Principal Architecture | Security
Audience: Senior engineers, platform, security, SRE
Horizon: 2026 → 2030
Stack: React 18 + TS + Tailwind (Lovable) | Supabase (Postgres 15, PostgREST, GoTrue, Edge Functions on Deno) | Future: Redis, Event Bus (NATS/Kafka), Kubernetes

Companion to `00af-role-management.md` and `02-rbac.md`. Roles are *bundles*; this document specifies the atomic units they bundle, how they are named, scoped, evaluated, cached, audited, and evolved into ABAC/PBAC without breaking callers.

---

## 1. Permission Management Overview

### Purpose
Provide the platform's single, canonical vocabulary for *what an actor may do to what resource in what scope*. Every authorization check in DocTools — UI guard, RLS policy, edge function, public API — resolves against this catalog.

### Business goals
- Ship features without renegotiating security semantics per module.
- Enterprise-grade least-privilege by default; sellable on SOC 2, ISO 27001, HIPAA control mappings.
- Delegated admin, temporary access, and break-glass — required to close deals with regulated buyers.
- Zero downtime when permissions are added, renamed (via deprecation), or re-scoped.

### Technical goals
- **Additive-only** permission catalog; slugs are stable forever.
- Sub-millisecond `has_permission()` at p99 for the hot path.
- Deterministic evaluation: same inputs → same decision → same audit trail.
- Ready to graduate from RBAC → ABAC → PBAC by adding evaluators, not rewriting policies.

### Module responsibilities
1. Own the **permission catalog** (`permissions` table, slugs, categories, metadata).
2. Own the **evaluation engine** (`has_permission`, `authorize()`, policy decision point).
3. Own **assignment surfaces** attached to principals (roles, users, groups, API keys, service accounts).
4. Own **scope resolution** (global → tenant → workspace → resource).
5. Emit **audit and events** on every mutation and every deny.

### Module boundaries
| In scope | Out of scope |
|---|---|
| Permission slugs, catalog, evaluation | Authentication (module 01) |
| Assignment via roles/direct/API keys | Role hierarchy semantics (module 00af — this consumes it) |
| PDP + PEP contracts | Business logic (ownership rules live *in* policies, never as slugs) |
| Audit of authz decisions | Application-level workflows |

### Integration strategy
- **PDP (Policy Decision Point):** SECURITY DEFINER SQL functions in Postgres + an Edge Function `authz-check` for cross-module and cross-service calls.
- **PEP (Policy Enforcement Point):** RLS policies, edge-function guards, React `<CanSee/>` + `<RequirePermission/>`, API gateway middleware.
- **PIP (Policy Information Point):** `user_roles`, `role_permissions`, `direct_permission_grants`, resource ownership columns, tenant membership, contextual attributes (device, IP, MFA-age).

---

## 2. Permission Domain Model

```
PermissionCategory 1──N Permission
Permission N──N PermissionGroup       (bundle catalog)
Permission 1──N PermissionVersion     (immutable snapshot)
Permission ── PermissionScope (enum)
Permission ── PermissionAction (verb)
Permission ── PermissionResource (noun)
Permission ── PermissionMetadata (jsonb: risk, compliance tags, docs URL)
Permission ── PermissionStatus (active|deprecated|reserved|retired)
Principal (Role|User|APIKey|ServiceAccount) 1──N PermissionAssignment ── Permission
```

Entity responsibilities:

| Entity | Responsibility |
|---|---|
| **Permission** | Atomic authz statement. Immutable slug + mutable metadata. |
| **PermissionGroup** | Named bundle for UX (e.g., "Content Editor pack"). Groups are *not* roles; they are catalog aids. |
| **PermissionCategory** | Taxonomy for admin UI + reporting (System, Users, Billing, AI…). |
| **PermissionScope** | Enum declaring the *widest* scope where this permission is meaningful. |
| **PermissionAction** | Verb component of the slug (`create`, `read`, `manage`, `impersonate`). |
| **PermissionResource** | Noun component of the slug (`users`, `files`, `ai.runs`). |
| **PermissionMetadata** | Risk score, compliance tags (SOC2, GDPR), docs URL, deprecation pointer. |
| **PermissionStatus** | Lifecycle state. `reserved` = defined but unassignable; `retired` = catalog-only, always denies. |
| **PermissionVersion** | Immutable historical snapshot for audit/replay. |
| **PermissionAssignment** | Binding: `(principal, permission, scope_type, scope_id, condition?, expires_at?)`. |

Invariants:
- Slug is `^[a-z][a-z0-9_]*(\.[a-z0-9_]+){1,3}$` (2–4 dot-segments).
- Slug NEVER changes. Rename = new slug + deprecate old + `deprecated_by` pointer.
- Every permission has exactly one *category* and one *maximum scope*.
- Assignments cannot exceed a permission's declared max scope.

---

## 3. Permission Structure

### Naming convention

`<domain>.<resource>[.<subresource>].<action>`

Rules:
- Lowercase, snake_case segments, dot-separated.
- 2 segments minimum (`billing.view`), 4 segments maximum (`ai.models.embeddings.invoke`).
- Verbs are drawn from a controlled vocabulary: `create, read, update, delete, list, manage, assign, revoke, invoke, export, import, approve, publish, impersonate, admin`.
- `manage` = `create + read + update + delete` on that resource (expanded server-side; no free-form supersets).
- `admin` = `manage` + policy administration (grant/revoke that resource's permissions).

Example catalog aligned to the prompt:

| Slug | Category | Max scope | Notes |
|---|---|---|---|
| `users.create` | Users | Tenant | |
| `users.read` | Users | Tenant | |
| `users.update` | Users | Tenant | |
| `users.delete` | Users | Tenant | High-risk, requires MFA |
| `roles.assign` | Roles | Tenant | Delegated-admin gated |
| `permissions.manage` | Permissions | Global | Super-admin only |
| `billing.view` | Billing | Tenant | |
| `billing.manage` | Billing | Tenant | |
| `dashboard.view` | Analytics | Workspace | |
| `files.upload` | Files | Workspace | |
| `files.download` | Files | Resource | Ownership + share ACL |
| `api.create` | Developer APIs | Tenant | |
| `analytics.view` | Analytics | Workspace | |
| `system.settings` | System | Global | Super-admin |
| `ai.generate` | AI | Workspace | Budget-gated (see 00ad) |
| `ai.manage` | AI | Tenant | Model config, prompts |

### Organization & extension
- Permissions are declared in **migration files** (`permissions_seed_YYYYMMDD.sql`), never invented at runtime.
- Adding a permission is a PR: (1) migration inserts row with `status='active'` + metadata, (2) code annotation `@requires('ai.generate')`, (3) RBAC drift job verifies the pair.
- Deprecation is a PR: `status='deprecated'`, `deprecated_by='new.slug'`, deadline in metadata. Evaluator continues honoring both until deadline; then old becomes `retired` and always denies.

---

## 4. Permission Categories

Fixed top-level taxonomy (extensible via migration, never at runtime):

`system, administration, users, roles, permissions, teams, organizations, billing, files, media, analytics, developer_api, notifications, settings, modules, ai`

Each category carries:
- `display_name`, `description`, `icon`, `sort_order`
- `default_risk` (low | medium | high | critical)
- `requires_mfa` boolean default for permissions in this category (individual perms may override)

Categories drive: admin UI grouping, risk-based approval workflows, compliance report grouping.

---

## 5. Permission Scopes

Enum `permission_scope`:

`global, organization, tenant, workspace, team, project, module, api, environment, resource, own_resource, shared_resource, ai_resource`

Semantics:
- **Declared max scope** on the permission = the *widest* level at which the permission is meaningful.
- **Assignment scope** = the *actual* scope at which a principal receives it; must be ≤ declared max.
- **Effective scope at check time** = intersection of (assignment scope) and (requested scope).

Scope precedence (narrower wins in conflict, deny wins on tie):
```
resource < own_resource < shared_resource < project < team
        < workspace < module < api < environment
        < tenant/organization < global
```

`own_resource` and `shared_resource` are *contextual* scopes evaluated against the resource row (ownership column, ACL).

---

## 6. Resource-Based Authorization

Resource-level checks compose the RBAC decision with resource attributes:

- **Ownership** — resource row exposes `owner_id`; policy `USING owner_id = auth.uid()` combined with permission slug.
- **Shared resources** — `resource_shares(resource_type, resource_id, principal_id, permission_slug, granted_by, expires_at)`; time-boxed shares.
- **Public resources** — `visibility='public'` bypasses RBAC for `read`, never for write.
- **Private** — default; requires explicit permission + ownership/share.
- **Inherited permissions** — folder → child files, project → child tasks; walked via closure tables in the resource module, not the permission module.
- **Delegated access** — `delegations(delegator, delegatee, permission_slug, scope, expires_at, revocable)`; delegator must currently hold the permission at that scope.
- **Temporary access** — every assignment supports `expires_at`; evaluator ignores expired rows.
- **Conditional access** — `condition jsonb` on assignment: `{ "mfa_age_minutes": 15, "ip_cidr": ["10.0.0.0/8"], "hours": "08:00-20:00" }`. Conditions are ANDed at the PDP.

---

## 7. Permission Evaluation Engine

### Decision flow

```
1. Authenticate           → subject_id, session_claims (MFA, IP, device_id)
2. Resolve principal      → user + effective roles (with hierarchy expansion)
3. Load permissions       → role_permissions ∪ direct_permission_grants
4. Filter by status       → drop retired; honor deprecated + successor
5. Resolve scope          → intersect declared, assigned, requested
6. Resource attributes    → ownership, ACL, visibility, tenant match
7. Evaluate conditions    → MFA age, IP, time-of-day, device trust
8. Policy layer (future)  → OPA/Cedar evaluator invoked for ABAC/PBAC rules
9. Conflict resolution    → explicit DENY > explicit ALLOW > default DENY
10. Emit decision         → return + audit + metrics
```

### Conflict resolution rules
- **Deny-overrides.** Any DENY at any layer wins.
- **Explicit > inherited.** A direct grant on the user overrides an inherited role grant of the same slug at the same scope.
- **Narrower scope wins.** A workspace-scoped DENY beats a tenant-scoped ALLOW when checking within that workspace.
- **Newest version wins** for a given (principal, permission, scope) tuple.

### Contract

```
authorize(subject, action_slug, resource_ref?, context?) → Decision {
  effect: 'allow' | 'deny',
  reason_code: string,          // e.g. 'ok', 'no_role', 'scope_mismatch', 'mfa_required'
  matched_assignment_id?: uuid,
  obligations?: string[],       // e.g. ['log_high_risk','require_reauth_in_5m']
  evaluated_at: timestamptz,
  latency_us: int
}
```

`obligations` let the PEP enforce follow-up requirements without leaking policy back to the client.

### Implementations
- **Fast path (Postgres):** `has_permission(_user_id, _slug, _scope_type?, _scope_id?)` — STABLE, SECURITY DEFINER, plan-cached. Used in RLS.
- **Rich path (Edge Function `authz-check`):** returns full Decision, evaluates conditions and policies. Called by edge functions and the public API gateway.

---

## 8. Relationships

| Related module | Relationship |
|---|---|
| Users | Principal source; direct grants attach to `user_id`. |
| Roles | Primary grant channel; `role_permissions(role_slug, permission_slug, scope_type)`. |
| Teams | Team membership expands into effective principals; team-scoped grants. |
| Organizations/Tenants | Every assignment carries `tenant_id`; cross-tenant grants forbidden. |
| Workspaces | Scope container; per-workspace overrides. |
| Modules | Feature flags gate *availability*; permissions gate *action*. Both must pass. |
| Files | Ownership + `resource_shares`; permissions like `files.download` combined with ACL. |
| API Keys | Keys are principals with a subset of the issuing user's permissions (attenuation). |
| Billing | Plan → entitlement → permission enablement (e.g., `ai.generate` only on paid plans). |
| Audit Logs | Every mutation and every DENY logged with correlation id. |
| Developer APIs | Gateway consults `authz-check` per request; caches per key+route for 30s. |

---

## 9. REST API Architecture

All endpoints authenticated; admin surfaces require `permissions.manage` (catalog) or `roles.assign` (assignments).

| Method | Path | Purpose | Permission |
|---|---|---|---|
| POST | `/permissions` | Register new permission | `permissions.manage` |
| PATCH | `/permissions/:slug` | Update metadata (never slug) | `permissions.manage` |
| DELETE | `/permissions/:slug` | Soft-retire only | `permissions.manage` |
| GET | `/permissions/:slug` | Details + versions | `permissions.read` |
| GET | `/permissions?category=&scope=&q=` | Search | `permissions.read` |
| GET | `/permission-groups` | List curated bundles | `permissions.read` |
| POST | `/assignments` | Grant to principal at scope | `roles.assign` or delegated |
| DELETE | `/assignments/:id` | Revoke | `roles.assign` |
| POST | `/authorize` | PDP call `{subject, action, resource, context}` | Any authenticated |
| GET | `/matrix?principal_type=role` | Role × permission matrix | `permissions.read` |
| POST | `/permissions:bulkEvaluate` | Batch of up to 100 checks | Any authenticated |

Conventions:
- Cursor pagination.
- `Idempotency-Key` required on assignment writes.
- Responses include `evaluated_at` and `catalog_version` (ETag).

---

## 10. Database Design

```sql
-- Catalog
permissions (
  slug             text PRIMARY KEY,
  category         text NOT NULL REFERENCES permission_categories(slug),
  action           text NOT NULL,
  resource         text NOT NULL,
  max_scope        permission_scope NOT NULL,
  status           text NOT NULL DEFAULT 'active',  -- active|deprecated|reserved|retired
  deprecated_by    text REFERENCES permissions(slug),
  risk             text NOT NULL DEFAULT 'medium',
  requires_mfa     boolean NOT NULL DEFAULT false,
  metadata         jsonb NOT NULL DEFAULT '{}',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

permission_categories (
  slug text PRIMARY KEY,
  display_name text NOT NULL,
  description text,
  default_risk text NOT NULL DEFAULT 'medium',
  sort_order int NOT NULL DEFAULT 100
);

permission_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text
);
permission_group_members (
  group_id uuid REFERENCES permission_groups ON DELETE CASCADE,
  permission_slug text REFERENCES permissions(slug),
  PRIMARY KEY (group_id, permission_slug)
);

-- Assignment channels
role_permissions (
  role_slug text NOT NULL,
  permission_slug text NOT NULL REFERENCES permissions(slug),
  scope_type permission_scope NOT NULL DEFAULT 'global',
  condition jsonb,
  PRIMARY KEY (role_slug, permission_slug, scope_type)
);

direct_permission_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_type text NOT NULL,        -- 'user'|'api_key'|'service_account'|'team'
  principal_id uuid NOT NULL,
  permission_slug text NOT NULL REFERENCES permissions(slug),
  scope_type permission_scope NOT NULL,
  scope_id uuid,                       -- null for global
  tenant_id uuid,
  condition jsonb,
  granted_by uuid NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  reason text
);

-- Versioning + audit
permission_versions (
  id bigserial PRIMARY KEY,
  slug text NOT NULL,
  snapshot jsonb NOT NULL,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now()
);

authz_decisions (                       -- sampled / high-risk only
  id bigserial PRIMARY KEY,
  subject_id uuid,
  action text NOT NULL,
  resource_type text,
  resource_id text,
  effect text NOT NULL,
  reason_code text NOT NULL,
  scope_type permission_scope,
  scope_id uuid,
  latency_us int,
  correlation_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
```

Indexes:
- `direct_permission_grants (principal_id, permission_slug) WHERE revoked_at IS NULL`
- `direct_permission_grants (tenant_id, scope_type, scope_id)`
- `role_permissions (permission_slug)`
- Partial index on `permissions (category) WHERE status='active'`
- BRIN on `authz_decisions(created_at)`

Every table follows the project's `CREATE TABLE → GRANT → ENABLE RLS → CREATE POLICY` contract.

---

## 11. Folder Structure

```
modules/
  permissions/
    controllers/          # HTTP handlers (edge functions)
    services/             # PermissionCatalogService, EvaluationService, AssignmentService
    repositories/         # SQL access, no business logic
    entities/             # Permission, Assignment, Decision domain types
    dto/                  # Request/response schemas (zod)
    validators/           # Slug regex, scope compat, reserved-word checks
    middleware/           # requirePermission(), attachPrincipal()
    policies/             # ABAC/PBAC evaluators (OPA/Cedar adapters)
    authorization/        # PDP core: authorize(), conflict resolution
    events/               # Outbox producers + consumers
    jobs/                 # rbac_drift_check, expired_grants_sweeper, cache_warmer
    routes/               # Route table + slug annotations
    config/               # Catalog seed loader, feature toggles
    tests/                # Unit + policy fixtures
shared/
  authz/                  # React <RequirePermission/>, <CanSee/>, hooks
  types/                  # Generated permission slug enum (build-time)
```

Purpose of each dir is standard Clean Architecture: controllers depend inward on services, services on repositories, entities depend on nothing.

---

## 12. Authorization Middleware

Layered PEPs:

1. **Edge middleware** `attachPrincipal(req)` → hydrates subject, roles, MFA age, IP.
2. **`requirePermission(slug, opts)`** → PDP call, short-circuits with 403 including `reason_code`.
3. **Scope resolver** `resolveScope(req)` → extracts `tenant_id`, `workspace_id`, `resource_id` from route params.
4. **Resource loader** → fetches resource row for ownership/ACL evaluation; injects into context.
5. **Ownership guard** → composes with permission (`files.download` + `owner_id = auth.uid()` OR share exists).
6. **Policy evaluator** (future) → invokes ABAC/PBAC policies for conditional rules.
7. **API gateway guard** → for public REST API, checks API key attenuation + rate limits + permission.

All middleware emits `authz.check{result, reason_code, slug}` metrics.

---

## 13. Validation Rules

| Rule | Enforcement |
|---|---|
| Slug regex (`^[a-z][a-z0-9_]*(\.[a-z0-9_]+){1,3}$`) | zod + Postgres CHECK |
| Category must exist | FK |
| Action ∈ controlled vocab | CHECK |
| Reserved slugs (`system.*`, `permissions.*`) grantable only to super_admin | Trigger |
| Assignment scope ≤ declared max scope | Trigger `validate_assignment_scope` |
| Duplicate detection | Unique index on `(principal_id, permission_slug, scope_type, scope_id) WHERE revoked_at IS NULL` |
| Metadata schema | JSON Schema validated on write |
| No cycles in `deprecated_by` | Trigger |
| `retired` permissions cannot receive new assignments | Trigger |

---

## 14. Security

- **Least privilege.** Every new permission defaults `status='reserved'` and is granted only after explicit assignment migration.
- **Privilege escalation prevention.** Delegated admins can only grant permissions that are a *strict subset* of their own effective set at the same or narrower scope. Enforced in `AssignmentService` and re-checked by trigger.
- **Tampering.** All catalog writes require `permissions.manage`; direct SQL writes blocked by revoking `INSERT/UPDATE` on `permissions` from `authenticated`, granted only to `service_role`.
- **Zero Trust.** No implicit trust from network or session age; conditions (MFA age, device trust) evaluated per call.
- **Audit.** Every DENY logged with `reason_code`. Sensitive slugs (`*.delete`, `*.impersonate`, `billing.manage`, `permissions.manage`) log every ALLOW too.
- **Sensitive operations.** Require step-up: `obligations: ['require_reauth_in_5m']`.
- **OWASP.** ASVS 4.0 V4 coverage: broken access control mitigations (deny-by-default, server-side checks, IDOR prevention via ownership guard).
- **Break-glass.** `permissions.emergency_override` is `reserved`; granting it requires two super_admin approvals and auto-expires in 15 minutes.

---

## 15. Performance

- **In-Postgres fast path.** `has_permission()` uses a plan-cached STABLE function backed by a materialized view `mv_principal_permissions(principal_id, permission_slug, scope_type, scope_id)` refreshed on assignment change via trigger.
- **Redis cache.** `authz:{principal_id}:{permission_slug}:{scope}` → decision, TTL 60s, invalidated by outbox consumer on `permission.assignment.changed`.
- **Bulk evaluation.** `POST /permissions:bulkEvaluate` fans out to a single SQL call returning a bitmap; used by UI to pre-compute button visibility.
- **Role expansion cache.** Uses closure table from `role_hierarchy_closure` (module 00af).
- **Indexing.** See §10.
- **Lazy loading.** UI hydrates permissions on first authenticated route hit, not on app boot.
- **Targets:** p50 `has_permission` < 0.5 ms; p99 < 2 ms; PDP edge call p99 < 20 ms.

---

## 16. Monitoring

Metrics (Prometheus + platform analytics):
- `authz.check_total{result,slug,reason_code}`
- `authz.denied_total{slug,route}` (100% sampled)
- `authz.latency_us` (histogram)
- `authz.cache_hit_ratio`
- `permissions.catalog_size`
- `permissions.assignments_total{principal_type}`
- `permissions.deprecated_in_use{slug}`

Alerts:
- Deny spike > 10× baseline for single slug → likely regression.
- ALLOW on `permissions.emergency_override` → immediate page.
- Deprecated slug still receiving grants → weekly digest.
- Cache hit ratio < 80% sustained → investigate invalidation storm.

---

## 17. Logging & Auditing

Log streams:
- **authz_decisions** — sampled 1% ALLOW, 100% DENY, 100% high-risk.
- **permission_assignment_log** — every grant/revoke with actor, target, scope, reason, correlation id.
- **catalog_change_log** — schema/metadata changes with diff.
- **privilege_change_log** — subset used by SOC 2 reports: any change to `roles.assign`, `permissions.manage`, super_admin membership.
- **compliance_log** — mapped events for GDPR (data-access permissions), HIPAA (PHI-tagged resources).

All logs include `correlation_id`, `tenant_id`, `subject_id`, and `catalog_version`. Retention: 90 days hot, 7 years cold (S3 Object Lock).

---

## 18. Event-Driven Architecture

Outbox topic `permissions.events` — events with schema versioning:

| Event | Payload highlights | Consumers |
|---|---|---|
| `permission.created` | slug, category, max_scope | Catalog cache, docs generator |
| `permission.updated` | slug, diff | Cache invalidator |
| `permission.deprecated` | slug, deprecated_by, deadline | Drift check, admin UI banner |
| `permission.retired` | slug | Assignment sweeper (revokes remaining) |
| `permission.assigned` | principal, slug, scope, expires_at | Redis invalidation, audit, notifications |
| `permission.revoked` | assignment_id, reason | Same |
| `permission.group.updated` | group_id, members | Admin UI |
| `authz.denied` | subject, slug, reason_code | Security analytics, anomaly detector |
| `policy.changed` | policy_id, version | PDP reload, drift check |

Delivery: transactional outbox → NATS/Kafka (future) → at-least-once with idempotent consumers keyed on event id.

---

## 19. Integration Strategy

| Module | Integration point |
|---|---|
| **Users (00ae)** | Emits `user.status.changed` → this module revokes assignments on suspend/delete. |
| **Roles (00af)** | Roles bundle permissions via `role_permissions`; hierarchy expansion feeds `mv_principal_permissions`. |
| **Teams / Orgs** | Team membership creates *transitive* principals; team-scoped grants supported. |
| **Auth (01)** | Session claims (MFA age, aal) feed the condition evaluator. |
| **Admin (10)** | UI for catalog, matrix, assignment; every action passes `permissions.manage` / `roles.assign`. |
| **Developer APIs (09)** | API keys are attenuated principals; gateway calls `authz-check`. |
| **Billing (07)** | Plan → entitlement flags → conditional permission enablement (`ai.generate` requires `plan.ai_enabled=true`). |
| **Files (05)** | `resource_shares` consulted by ownership guard. |
| **Analytics (06)** | Reads `authz.denied` stream for security dashboards. |
| **Audit (11)** | Consumes all assignment/decision events. |

---

## 20. Testing Strategy

- **Unit.** Slug validator, scope compatibility, conflict resolution rules, deprecation successor chain.
- **Integration (pgTAP).** Every RLS policy asserted with fixture principals covering: owner, admin, moderator, plain user, cross-tenant intruder, expired grant, deprecated slug, retired slug.
- **Authorization matrix.** Golden CSV of `(role, permission, scope, expected)` regenerated per release; diff fails CI.
- **Permission evaluation.** Property-based tests (fast-check): "deny-overrides", "narrower-scope-wins", "expired-grants-ignored" as invariants.
- **Security.** OWASP ASVS V4 test suite; IDOR fuzzing on resource routes.
- **Performance.** k6 scenario: 10k RPS `has_permission` on warm cache, must hold p99 < 2 ms.
- **Regression.** Every `authz.denied` alert that turned out to be a bug becomes a test case.

---

## 21. Scalability

- **Millions of users / permissions.** Catalog stays small (<10k). Assignments partitioned by `tenant_id` when > 100M rows.
- **Enterprise customers.** Per-tenant catalog *extensions* supported via `permissions.tenant_id` nullable column; global rows have null, tenant-custom rows have tenant id.
- **Multi-tenancy.** RLS enforces `tenant_id = current_setting('app.tenant_id')::uuid` on all assignment tables.
- **Global regions.** Catalog is read-mostly → replicated read-only to edge Postgres regions. Writes go to primary. Redis cache regional with pub/sub invalidation.
- **Horizontal scaling.** PDP is stateless; scales with edge function concurrency.
- **Microservices migration.** PDP already exposed as `authz-check` service contract; swappable to standalone OPA/Cedar service without client changes.

---

## 22. Common Anti-Patterns

| Anti-pattern | Why it's bad | Avoid by |
|---|---|---|
| **Hardcoded permissions in code** | Silent drift, no audit, no delegation | Slugs in migrations + catalog; annotate routes with slug, lint against catalog |
| **Business logic in permissions** (`can_publish_if_word_count_over_500`) | Explodes catalog, unmaintainable | Keep business rules in domain services; permissions gate the *action*, not the *criteria* |
| **No scoping** (global-only slugs) | Overprivileged users, breaks multi-tenancy | Every permission declares `max_scope`; assignment scope required |
| **Weak naming** (`canDoStuff`, `admin2`) | Ambiguity, duplicates | Enforced regex + controlled verb list |
| **Privilege escalation** (any admin can grant super_admin) | Insider risk | Subset-only delegation, enforced in service + trigger |
| **Poor caching** (unbounded TTL, no invalidation) | Stale allow after revoke | Outbox-driven invalidation, TTL ceiling 60s |
| **Weak audit** (deny logs only) | Can't answer "who could have done this?" | Log high-risk ALLOWs; retain assignment history |
| **No resource validation** (permission but no ownership check) | IDOR | Resource loader + ownership guard middleware mandatory for `resource`-scoped slugs |

---

## 23. Enterprise Best Practices

- **Authorization:** Deny by default. Never rely on UI hiding. Every check server-side.
- **Security:** Step-up auth via `obligations`; MFA-age checks on high-risk slugs; break-glass with dual approval.
- **Architecture:** PDP/PEP/PIP separation; catalog immutable slugs; additive migrations.
- **Performance:** Cache with strict invalidation; bulk eval endpoint; STABLE SQL functions.
- **Scalability:** Partition assignments by tenant; regional read replicas; stateless PDP.
- **Maintainability:** Slug catalog is the API — treat like a public contract with SemVer notes.
- **Developer experience:** Auto-generated TS enum of slugs, `<RequirePermission slug="…">` component, `usePermissions().has(slug)` hook, storybook of denied states.
- **Operational excellence:** SLOs on PDP latency; runbooks for cache flush, catalog rollback, break-glass; quarterly access reviews driven by the assignment log.

---

## 24. Implementation Roadmap

### Phase 1 — Foundation (current)
- **Objectives:** Catalog table, `has_permission`, `<RequirePermission/>`, RLS policies for existing modules.
- **Deliverables:** `permissions`, `role_permissions`, `has_permission()`, drift job.
- **Dependencies:** Users (00ae), Roles (00af).
- **Priority:** P0. **Complexity:** M.
- **Checklist:** All routes annotated; drift job green; RLS coverage 100%.

### Phase 2 — Assignment surfaces
- Direct grants, expirations, revocation, assignment audit log.
- Admin UI matrix editor.
- **Priority:** P0. **Complexity:** M.

### Phase 3 — Scope & resource authz
- Scope enum, scope validation trigger, ownership guard middleware, `resource_shares`.
- **Priority:** P0. **Complexity:** L.

### Phase 4 — Performance layer
- `mv_principal_permissions`, Redis cache, bulk eval endpoint.
- **Priority:** P1. **Complexity:** M.

### Phase 5 — Delegated admin & subset check
- Subset validator, delegations table, super_admin protections.
- **Priority:** P1. **Complexity:** M.

### Phase 6 — Conditional access
- Condition JSON evaluator (MFA age, IP, time), obligations pipeline.
- **Priority:** P1. **Complexity:** M.

### Phase 7 — Event & outbox
- `permissions.events` outbox, consumers for cache + audit + notifications.
- **Priority:** P1. **Complexity:** M.

### Phase 8 — Deprecation & versioning
- `permission_versions`, deprecation UI, retired-slug sweeper.
- **Priority:** P2. **Complexity:** S.

### Phase 9 — Public API & attenuation
- `authz-check` edge function, API-key attenuation, gateway integration.
- **Priority:** P2. **Complexity:** M.

### Phase 10 — ABAC / PBAC readiness
- Policy adapter (OPA/Cedar), context-aware evaluator, tenant-custom permissions, AI-resource slugs, SCIM permission provisioning.
- **Priority:** P3. **Complexity:** L.

Validation checklist for every phase: pgTAP coverage, drift job green, load test met, security review sign-off, docs updated.

---

## 25. Future Readiness

- **ABAC.** Condition JSON on assignments already provides an attribute layer; graduating to full ABAC means moving from JSON evaluator to Rego/Cedar policies without changing slug semantics.
- **PBAC.** Policies stored in `authz_policies(id, name, version, source_lang, source, status)`; PDP loads and evaluates alongside RBAC.
- **Context-aware.** `context` object (device posture, geo, risk score) already accepted by `authorize()`.
- **Dynamic permissions.** Tenant-custom slugs via `permissions.tenant_id`; namespaced to prevent global collision (`t_<tenant>.custom.action`).
- **Enterprise SSO.** Groups from IdP mapped to roles → permissions unchanged.
- **SCIM.** Group → role mapping table; SCIM PATCH updates assignments via outbox.
- **AI resource permissions.** `ai.models.*`, `ai.prompts.*`, `ai.runs.*` slugs; budget integration through obligations (`obligations: ['charge_credits:5']`).
- **Marketplace.** Third-party apps request permission scopes at install; user consents; grants stored as `direct_permission_grants` with `principal_type='installed_app'`.
- **Multi-region.** Catalog replicated; assignment writes region-pinned by tenant.
- **Future SaaS features.** New modules add slugs via migration; PDP unchanged.

---

*End of module 00ag | Permission Management.*
