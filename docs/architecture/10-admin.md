# 10. Admin Panel

## 1. Purpose & scope
Unified operator UI for user management, role assignment, feature flags, audit log review, enterprise quotes, and tenant/branding management. Every action is permission-gated and audit-logged.

## 2. Non-goals
- Financial reconciliation UI (billing dashboards live inside module 7).
- CI/deploy management.

## 3. Domain model
Composes existing modules. New concept: `admin_action` = "any mutation performed via /admin/*". Recorded through `log_audit()`.

## 4. Data model
No new tables; leverages `user_roles`, `feature_flags`, `feature_flag_overrides`, `audit_logs`, `enterprise_quotes`, `tenants`, `tenant_themes`.

## 5. RLS & authorization
Route-level: `<RequirePermission slug="admin.access">` for the shell. Sub-pages check finer slugs (`users.manage_roles`, `flags.write`, `audit.read`, `enterprise.read`).

Impersonation: `POST /admin/users/:id/impersonate` mints a short-lived session for the target user via GoTrue admin API. Requires `users.impersonate`. Session capped at 30 min; banner visible in-app; audit-logged on start and stop; write actions forbidden during impersonation unless explicit `impersonate.write` slug held.

## 6. API surface
Edge functions (all require admin JWT + slug check):
- `POST /admin/users/:id/roles/{grant,revoke}`
- `POST /admin/flags` (create), `PATCH /admin/flags/:id`, `POST /admin/flags/:id/overrides`
- `GET /admin/audit?entity=...&actor=...&since=...`
- `PATCH /admin/quotes/:id { status, quoted_price_cents }`

## 7. State & caching
React Query, `staleTime: 0` on mutation-heavy screens; realtime on audit log tail.

## 8. UX surfaces
- `/admin` overview (KPIs).
- `/admin/users` — search, filter by role, bulk role assign.
- `/admin/roles` — permission matrix (module 2).
- `/admin/flags` — flag list, edit, overrides.
- `/admin/audit` — log viewer (module 11).
- `/admin/enterprise` — tenants/domains/branding/SSO/quotes (module 16).
- `/admin/system` — job status, queue backlog, feature flag rollout percentages.

## 9. Background jobs
None specific; the panel is an operator console.

## 10. Observability
- `admin.action{route,slug}` counter.
- Alert: `admin.action{slug='users.impersonate'}` > 10/day (anomaly).

## 11. Security & privacy
- MFA required for any user with `admin` or `super_admin` role (enforced at login).
- All admin routes served only over the app origin (no admin subdomain to avoid CORS traps).
- Impersonation banner cannot be dismissed.
- Session bound to admin IP range (optional, per-tenant setting).

## 12. Performance & scale
Admin panel is low-traffic; correctness > throughput.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Admin locks self out of roles | trigger prevents removing last super_admin |
| Bulk operation partial failure | use transactions; report per-row status |
| Impersonation session leaks | max lifetime enforced by GoTrue token exp |

## 14. Testing
- E2E per screen with a super_admin fixture and a plain user fixture.
- Auth negative tests: plain user hitting `/admin/*` → 403.

## 15. Rollout & migration
Existing `/admin/*` routes remain; add `admin.access` slug and back-fill grants for current admins.

## 16. Cost model
Negligible.

## 17. Open questions
- Break-glass procedure (temporary elevation) — proposal: `POST /admin/break-glass` requiring second admin approval, TTL 15 min, extra audit trail.
