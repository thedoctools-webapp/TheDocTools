# 2. RBAC & Permissions

## 1. Purpose & scope
Decide "may this actor perform this action on this resource?" for every request. Provide a permission catalog decoupled from hard-coded roles so features can be rebalanced without schema changes.

## 2. Non-goals
- Authentication (owned by module 1).
- Tenant isolation (owned by module 16; RBAC composes with tenant membership).
- Field-level redaction (handled inside individual RLS policies).

## 3. Domain model
```
app_role (enum): user | moderator | admin | super_admin
permissions (catalog)  ── role_permissions ──  app_role
user_roles: (user_id, role)  N:M via role → permissions
```
Invariants:
- Roles are additive; a user with `moderator` still has `user` implicit baseline.
- `super_admin` bypasses no RLS — it just holds every permission slug.
- Permission slugs are stable strings (`blog.publish`, `users.impersonate`); never renamed, only deprecated.

## 4. Data model
- `app_role` enum in Postgres.
- `permissions(id, slug UNIQUE, description, category, created_at)`.
- `role_permissions(role text, permission_slug text REFERENCES permissions(slug), PRIMARY KEY (role, permission_slug))`.
- `user_roles(id, user_id REFERENCES auth.users ON DELETE CASCADE, role app_role, UNIQUE(user_id, role))`.
Indexes: `user_roles_user_idx (user_id)`, `role_permissions_role_idx (role)`.

## 5. RLS & authorization
- `user_roles`: `SELECT` self or `has_role('admin')`; `INSERT/DELETE` admin only.
- `permissions`, `role_permissions`: `SELECT` authenticated; write super_admin only.
- SECURITY DEFINER functions:
  - `has_role(_user_id uuid, _role app_role) returns boolean`
  - `has_permission(_user_id uuid, _slug text) returns boolean`
Both `STABLE` + `search_path=public`, safe inside RLS (no recursion).

## 6. API surface
Client hook: `usePermissions()` returns `{ has(slug), roles, loading }`. Backed by a single query `select role from user_roles where user_id = auth.uid()` joined against `role_permissions` in a memoized SQL view `v_my_permissions`.

Admin edge function `POST /admin/roles/grant { user_id, role }` — requires `users.manage_roles` permission; writes to `user_roles`, audit-logged.

## 7. State & caching
`usePermissions` cached in React Query with `staleTime: 5min`, invalidated on `onAuthStateChange('SIGNED_IN'|'SIGNED_OUT'|'USER_UPDATED')` and after any admin grant response.

## 8. UX surfaces
- `<RequirePermission slug="...">` component wraps routes; renders `<Forbidden/>` if not.
- `<CanSee slug="...">` for inline visibility.
- Admin `/admin/roles` — matrix editor (roles × permissions) writing to `role_permissions`.

## 9. Background jobs
- Nightly `rbac_drift_check`: verifies every route file's declared permission slug exists in `permissions`; posts diff to `#eng-security`.

## 10. Observability
- `rbac.check{slug,result}` counter (sample 1%).
- `rbac.denied{slug,route}` counter (100%).
- Alert: sudden spike (>10× baseline) in `denied` for a single slug ⇒ likely regression.

## 11. Security & privacy
- Never trust client-provided role claims; always re-check via `has_role`/`has_permission` in RLS or edge function.
- Delegated admin: `admin` may grant `moderator` and below; only `super_admin` may grant `admin`.
- Self-demotion of last `super_admin` is blocked by trigger `prevent_last_super_admin_removal`.

## 12. Performance & scale targets
- `has_permission` < 1 ms (indexed, STABLE, plan-cached).
- Permission catalog < 500 entries expected; view rebuild < 50 ms.

## 13. Failure modes & recovery
| Failure | Mitigation |
|---|---|
| Permission slug typo in code | RBAC drift job flags; CI lint against `permissions` snapshot |
| Accidental mass revoke | audit-log-driven point-in-time restore via `audit_logs` diff replay |
| Recursive RLS | forbidden pattern; all checks route through SECURITY DEFINER |

## 14. Testing strategy
- SQL tests (pgTAP style via `supabase test db`): each policy asserted with fixture users.
- Component tests: `<RequirePermission>` renders/blocks correctly.
- E2E: moderator can approve comments, cannot access `/admin/enterprise`.

## 15. Rollout & migration
Additive-only: new permission slugs default to `super_admin` only, then explicitly granted to lower roles once shipped.

## 16. Cost model
Negligible — pure Postgres.

## 17. Open questions
- Do we need resource-scoped permissions (e.g., "edit this specific blog post")? Current answer: no — ownership handled via `user_id = auth.uid()` in RLS.
- ABAC layer (attributes on resources) — deferred until a concrete use case beyond ownership emerges.
