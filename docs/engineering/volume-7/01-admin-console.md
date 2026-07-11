# Volume 7 | Admin Console

Owner: Platform Admin | Horizon: 2026-2030
Depends on: Volume 4 (authz), Volume 5 (CMS), Volume 6 (API)

## 1. Purpose

A single privileged surface for operators to run the platform: manage users +
roles, moderate content, edit CMS pages/blocks, toggle feature flags, view
audit + service logs, replay outbox, and inspect system health. Every action
is authz-gated by `requireCan`, audit-logged via `log_audit`, and (for state
changes) emits a `service_event` for downstream consumers.

## 2. Non-Goals

- End-user account settings (lives in profile UI, not admin).
- Billing operations UI (Volume 8).
- Direct SQL console (blocked; all ops go through service modules).

## 3. Surface Map

| Route | Capability | Permission |
|---|---|---|
| `/admin` | Landing dashboard | `admin.access` |
| `/admin/users` | List + edit users, assign roles | `user:manage` |
| `/admin/roles` | Role + permission matrix (read + toggle) | `role:manage` |
| `/admin/cms/pages` | List + edit CMS pages | `page:edit` |
| `/admin/cms/pages/:id` | Block editor + publish | `page:edit` / `page:publish` |
| `/admin/cms/blog` | Blog moderation | `content.moderate` |
| `/admin/cms/comments` | Comment moderation queue | `content.moderate` |
| `/admin/tools` | Tool catalog editor | `tool:edit` |
| `/admin/flags` | Feature flags + overrides | `flag:manage` |
| `/admin/audit` | Audit log viewer (filter, export) | `audit:read` |
| `/admin/logs` | Service logs tail | `logs:read` |
| `/admin/outbox` | Outbox replay + failure inspector | `outbox:manage` |
| `/admin/health` | System health snapshot | `admin.access` |

Guarded at the route boundary by `<RequirePermission slug="..." />` and again
inside each service call (defense in depth).

## 4. Service Contract

Admin operations live under `src/lib/admin/*`, each module thin and typed:

- `users.list/get/setRole/disable`
- `flags.list/upsert/override`
- `audit.query({ actor?, entity?, from?, to?, cursor })`
- `outbox.list({ status })`, `outbox.replay(id)`
- `health.snapshot()` -> wraps `get_public_status_snapshot`

Every write calls `requireCan(slug)` then `log_audit(action, entity_type,
entity_id, diff)` then emits `emit_service_event('admin.<action>', ...)`.

## 5. Data Sources

Reads come from existing tables (`user_roles`, `audit_logs`, `service_logs`,
`outbox_events`, `feature_flags`, `feature_flag_overrides`,
`cms_pages`, `tools`) via RLS. No admin bypass at the DB layer, RLS policies
scope to `has_role(auth.uid(),'admin')` / `super_admin` where appropriate.

## 6. Audit Contract

Every admin state change writes one row to `audit_logs`:

```
{ actor_id, action: 'admin.user.set_role',
  entity_type: 'user', entity_id: '<uuid>',
  diff: { before: {...}, after: {...} } }
```

Read routes are sampled 1:20 into `service_logs` for forensic replay.

## 7. Rate + Safety Rails

- Admin API bucket: 600 req/min per user.
- Destructive ops (`user:disable`, `outbox.replay`, `flags.upsert` with
  `kill_switch`) require confirmation modal + optional `reason` field stored
  on the audit row.
- Bulk mutations capped at 500 rows per call; larger batches go through
  workflow instances instead.

## 8. Observability

- `admin.action.<slug>` events -> outbox -> alerting.
- Weekly digest of `audit_logs` grouped by actor + action.
- SLO: admin p95 read < 500ms, write < 800ms.

## 9. UX Contract

- Every table paginated (cursor, 25 default, sticky filters in URL).
- Every mutation optimistic-then-reconcile with toast + undo where safe.
- Empty states + skeleton loaders per shadcn primitives.
- Dark theme first (`#0B1220` / `#5B8CFF`), Space Grotesk headings.

## 10. Security Notes

- No client-side role checks alone; every route + call revalidates via
  `requireCan`. Client guard is a UX affordance, not a boundary.
- No secrets rendered in UI (API keys shown once at creation only).
- CSV / JSON exports go through an edge function that re-applies RLS as
  the caller (never as service role).

## 11. Loop Gate 7 Checklist

- [x] Surface map + permission matrix locked
- [x] Service contract + audit contract documented
- [ ] `src/lib/admin/*` modules wired to `requireCan` + `log_audit`
- [ ] Route shells behind `<RequirePermission />`
- [ ] Admin outbox replay path tested
