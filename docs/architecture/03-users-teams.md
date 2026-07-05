# 3. User & Team Management

## 1. Purpose & scope
Profiles, workspaces (teams), workspace members, and invite lifecycle. Anchors collaboration and per-workspace billing.

## 2. Non-goals
- Auth credentials (module 1).
- Cross-tenant branding (module 16).
- Billing plan enforcement (module 7 consumes workspace).

## 3. Domain model
```
auth.users 1──1 profiles
             1──N workspaces (as owner)
             N──N workspaces via workspace_members
workspace_members: (workspace_id, user_id, role, status, invited_by)
```
Invariants:
- Every user gets a personal workspace on signup (`handle_new_user_workspace`).
- Exactly one `owner` per workspace; ownership transfer is a two-phase transaction.
- A `pending` member row exists per outstanding invite; accepting flips it to `active`.

## 4. Data model
- `profiles` — see module 1.
- `workspaces(id, name, owner_id REFERENCES auth.users, created_at)`.
- `workspace_members(id, workspace_id, user_id, role text CHECK IN ('owner','admin','member'), status text CHECK IN ('pending','active','removed'), invited_by, invited_email citext, created_at, UNIQUE(workspace_id, user_id))`.
Indexes: `(workspace_id, status)`, `(user_id, status)`, `(invited_email) WHERE status='pending'`.

## 5. RLS & authorization
- `workspaces`: `SELECT` if `is_workspace_member(id, auth.uid())` or owner; `UPDATE` owner/admin; `DELETE` owner only.
- `workspace_members`: `SELECT` if member of same workspace; `INSERT` owner/admin; `UPDATE` (role change) owner only; user may `UPDATE` own row to `status='removed'` (leave).
- SECURITY DEFINER `is_workspace_member(_ws, _uid)` prevents recursion.

## 6. API surface
Edge functions:
- `POST /workspaces/:id/invites { email, role }` → creates `pending` row, sends templated email with signed token (JWT, 7-day expiry) linking to `/invite/:token`.
- `POST /invites/accept { token }` → validates JWT, marks row `active`, requires session email == invite email (or explicit re-consent).
- `POST /workspaces/:id/transfer-ownership { new_owner_id }` → two-step: initiate + confirm within 24h.

## 7. State & caching
`useWorkspace()` provides `{ currentWorkspace, members, myRole }`. Current workspace id persists in `localStorage['ws.current']` and is validated against membership on hydrate.

## 8. UX surfaces
- `/settings/workspace/general` — rename, danger zone.
- `/settings/workspace/members` — list, invite, role change, remove.
- `/settings/workspace/invites` — pending, resend, revoke.
- Workspace switcher in top nav.

## 9. Background jobs
- Daily `invite_expiry`: mark invites older than 7 days as `expired` (adds column) and notify inviter.
- Weekly `orphan_workspace_sweep`: workspaces with 0 active members flagged for deletion after 30 days.

## 10. Observability
- `workspace.invite.sent/accepted/expired`.
- `workspace.member.added/removed`.
- Funnel: invite_sent → email_delivered → accepted.

## 11. Security & privacy
- Invite tokens signed with `INVITE_JWT_SECRET` (rotate quarterly).
- Email confirmation required before role elevation.
- Removing a member revokes their API keys scoped to that workspace and cancels in-flight background jobs owned by them.
- GDPR delete: `auth.users` deletion cascades to `profiles`, `workspace_members`; owner deletion triggers ownership transfer prompt.

## 12. Performance & scale targets
- Workspace switcher hydrate < 100 ms.
- Members list p95 < 300 ms up to 500 members; paginated beyond.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Duplicate invite | UNIQUE partial index on `(workspace_id, invited_email) WHERE status='pending'` |
| Owner deletes self | trigger blocks; forces transfer first |
| Email delivery fails | retry queue in `email_logs` with backoff |

## 14. Testing
- SQL: pgTAP for RLS matrix (owner/admin/member/outsider × read/write).
- Playwright: full invite flow with two browser contexts.

## 15. Rollout & migration
Feature already GA. Next: nested teams (deferred; adds `parent_workspace_id`).

## 16. Cost model
Postgres rows dominate; ~200 bytes/member. 1M members ≈ 200 MB, negligible.

## 17. Open questions
- SCIM provisioning for enterprise? Planned in module 16 SSO track.
- Guest role (read-only cross-workspace)? Deferred pending demand.
