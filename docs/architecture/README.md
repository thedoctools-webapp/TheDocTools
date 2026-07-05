# DocTools | Enterprise Architecture Reference

Owner: Principal Architecture
Audience: Senior engineers, tech leads, security, SRE
Horizon: 2026 → 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase: Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | Lovable AI Gateway

Each module follows the same 17-section contract:

1. Purpose & scope
2. Non-goals
3. Domain model (ERD + invariants)
4. Data model (tables, columns, indexes)
5. RLS & authorization
6. API surface (client + server)
7. State & caching
8. UX surfaces & routes
9. Background jobs & schedules
10. Observability (metrics, logs, traces, alerts)
11. Security & privacy
12. Performance & scale targets
13. Failure modes & recovery
14. Testing strategy
15. Rollout & migration plan
16. Cost model
17. Open questions & future work

## Modules

| # | Module | File |
|---|--------|------|
| 1 | Authentication & Session | [01-auth-session.md](./01-auth-session.md) |
| 2 | RBAC & Permissions | [02-rbac.md](./02-rbac.md) |
| 3 | User & Team Management | [03-users-teams.md](./03-users-teams.md) |
| 4 | CMS | [04-cms.md](./04-cms.md) |
| 5 | File Management | [05-files.md](./05-files.md) |
| 6 | Analytics | [06-analytics.md](./06-analytics.md) |
| 7 | Billing | [07-billing.md](./07-billing.md) |
| 8 | Notifications | [08-notifications.md](./08-notifications.md) |
| 9 | Public REST API & API Keys | [09-public-api.md](./09-public-api.md) |
| 10 | Admin Panel | [10-admin.md](./10-admin.md) |
| 11 | Audit & Activity Logs | [11-audit.md](./11-audit.md) |
| 12 | Settings & Feature Flags | [12-settings-flags.md](./12-settings-flags.md) |
| 13 | Integrations & Webhooks | [13-integrations-webhooks.md](./13-integrations-webhooks.md) |
| 14 | Marketplace | [14-marketplace.md](./14-marketplace.md) |
| 15 | AI Module | [15-ai.md](./15-ai.md) |
| 16 | Multi-tenant / White-label | [16-multitenant.md](./16-multitenant.md) |
| 17 | Observability | [17-observability.md](./17-observability.md) |

## Cross-cutting invariants (apply to every module)

- Roles NEVER live on `profiles`. Always on `user_roles` with `has_role()` / `has_permission()` SECURITY DEFINER.
- Every `public` table ships with explicit `GRANT` + `ENABLE RLS` + `CREATE POLICY` in the same migration.
- Client-side processing stays client-side (privacy commitment). Server code only for auth, orchestration, billing, and integrations that require secrets.
- All secrets go through Lovable Cloud secrets, never `.env`.
- All time in UTC; store `timestamptz`; format at the edge.
- All monetary values in integer minor units (`_cents`) with ISO 4217 `currency`.
- All list endpoints paginate (cursor > offset for hot paths).
- All mutation endpoints are idempotent via `Idempotency-Key` header when they touch billing, payouts, or external systems.
- All background jobs are re-entrant and record `last_run_at` + `last_error`.
