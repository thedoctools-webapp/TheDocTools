# Volume 4 | Permission Matrix

Status: Locked baseline for Identity & Access.

## Roles

Global roles (from `public.app_role` enum):
- `admin` | full platform control
- `moderator` | review + publish, no destructive ops
- `user` | authenticated end user

Org-scoped roles (stored per `org_id` in `org_memberships`):
- `owner` | full org control, billing
- `editor` | create/edit org content
- `viewer` | read-only org content

## Resource x Action Grid

Legend: A=admin, M=moderator, O=owner, E=editor, V=viewer, U=user, - =denied.

| Resource | view | create | edit | publish | archive | delete | export | impersonate |
|---|---|---|---|---|---|---|---|---|
| tool | all | A,O,E | A,M,O,E | A,M,O | A,O | A | A,O | A |
| category | all | A | A,M | A,M | A | A | A | - |
| collection | all | A,O,E | A,O,E | A,M,O | A,O | A | A,O | - |
| page | all | A,O,E | A,O,E | A,M,O | A,O | A | A,O | - |
| page_block | via page | A,O,E | A,O,E | via page | via page | A,O | via page | - |
| media_asset | own+org | A,O,E,U | owner+A | - | A,O | owner+A | A,O | - |
| blog_post | published:all | A,O,E | A,O,E | A,M,O | A,O | A | A,O | - |
| user | self+A | A | self+A | - | A | A | A,O (org only) | A |
| org | member | A,U | A,O | - | A,O | A,O | A,O | A |
| org_membership | member | A,O | A,O | - | A,O | A,O | A,O | - |
| api_key | owner+A | A,O,E | owner | - | - | owner+A | - | - |
| workflow_definition | A,M,O | A,O | A,O | - | A,O | A | - | - |
| workflow_instance | actor+approvers | system | actor | A,M,O | A,O | A | - | - |
| ai_run | owner+org admin | A,U | - | - | - | A | A,O | - |
| ai_prompt | A,M | A,M | A,M | A,M | A | A | - | - |
| billing_subscription | A,O | A,O | A,O | - | - | A | A,O | - |
| credits_ledger | A,O | system | - | - | - | - | A,O | - |
| notification_template | A,M | A | A,M | - | A | A | - | - |
| notification_dispatch | A,O (own org) | system | - | - | - | A | A,O | - |
| feature_flag | A | A | A | - | A | A | - | - |
| audit_log | A,O (own org) | system | - | - | - | - | A,O | - |

## Enforcement Rules

1. Every service method checks permission BEFORE any repository call. No permission checks in controllers or edge functions alone.
2. Org-scoped resources require both role check AND `org_id` match. `withTenant(orgId)` helper wraps every query.
3. RLS is defense-in-depth, not the primary gate.
4. `admin` (global) bypasses org-scope for read; write to another org's data still logs the actor org.
5. Impersonation opens a distinct session with `impersonated_by` recorded on every subsequent audit log entry.

## Permission Check API

```ts
// src/lib/authz/can.ts
can(actor, action, resource, context?) -> Promise<boolean>
requireCan(actor, action, resource, context?) -> Promise<void> // throws PermissionError
```

Actor shape: `{ user_id, global_role, org_memberships: { org_id, role }[] }`.

Resource shape: `{ type: 'tool'|'page'|..., id?, org_id?, owner_id? }`.

## Test Coverage Requirement

Every row in the grid above requires at least one positive test (allowed) and one negative test (denied) in `tests/authz/matrix.spec.ts`. Coverage tracked in CI.
