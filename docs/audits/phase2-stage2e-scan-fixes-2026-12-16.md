# Phase 2 | Stage 2E | Fixes from the 15 December security scan

Date: 2026-12-16. Source: deep scan of 2026-12-15 16:43 UTC (25 warnings, 0 critical) and quick database check (1 warning, 1 info). The scan is marked not up to date. Nothing was published, no record was deleted, no scheduled task was changed.

## 1. Fixed and tested

| Finding | What changed | Result |
|---|---|---|
| Any organisation admin can give themselves more access (2 findings) | An organisation admin can still give organisation roles to other people, but not to themselves: neither by writing the record, by the assign action, nor by re-pointing someone else's role. Platform admins and server jobs unchanged. | Passed: 8 simulated sign-in tests (B-1 to B-8) |
| Any admin can change automated agent schedules without two-step verification | Reading, creating, changing and deleting an agent schedule needs an admin signed in with two-step verification. | Passed: 9 simulated sign-in tests (S-1 to S-9) |

## 2. Same rule, other places

Rule A: nobody may raise their own access or take over the top role of a group they only help administer.

| Place | Follows the rule? | Action |
|---|---|---|
| Role assignments table and assign action | Now yes | Fixed (section 1) |
| Organisation ownership transfer (`admin-directory`) | No: an organisation admin could transfer ownership to themselves | Fixed: only the owner or a platform admin. Passed 1 shared unit test (11 cases); live call as a visitor refused. Signed-in call Not Tested |
| Change a member's organisation role (`admin-directory`) | No: an organisation admin could demote the owner | Fixed, same check |
| Remove an organisation member (`admin-directory`) | No: an organisation admin could remove an owner when two exist | Fixed, same check |
| Accept an invitation (`invitation-accept`) | No: an invitation record carrying the owner role would have made its recipient an owner | Fixed: refused; ownership moves only by transfer |
| Create an invitation (`admin-directory`) | Yes: owner is not an accepted role | Read, unchanged |
| Organisation memberships table, direct writes | Yes: owners and platform admins only | Read, unchanged |
| Revoke a role, expire roles, rebuild permissions | Yes: they only remove access or run as server jobs | Read, unchanged |
| Permissions attached to an organisation's own roles | Yes within the organisation: such permissions only apply inside that organisation | Read, unchanged |
| User provisioning (`scim-v2`) | Yes: always adds people as ordinary members | Read, unchanged |
| Workspace members table (dashboard Team page) | Cannot be broken today: every add, change and removal by a signed-in person is refused by a faulty access rule (it refers to itself). The Team page also saves a status the table does not accept | Not changed. Needs owner decision (section 4) |

Rule B: an admin table behind the two-step-verification screen must ask for it in the database too.

| Place | Follows the rule? | Action |
|---|---|---|
| Agent schedules | Now yes | Fixed (section 1) |
| AI agents (instructions and allowed tools) | No | Fixed. Passed 3 tests (A-1 to A-3). Signed-in users still see active agents |
| Connected tool servers (hold access tokens) | No | Fixed. Passed 6 tests (A-4 to A-9) |
| The other admin tables (about 146) | No | Not changed: the owner chose "Leave as it is" on 15 December |

Upload size: the upload handlers declared a 500 MB ceiling while storage refuses anything over 100 MB. Both now say 100 MB. Not marked fixed: file types are still not restricted to a list.

## 3. Evidence

- `security_test_runs`: `stage2e-scan-fixes-2026-12-16` 17 passed, 0 failed; `stage2e-same-rule-sweep-2026-12-16` 9 passed, 0 failed. All by simulated sign-in; test data rolled back.
- Shared handler tests: 14 passed.
- Live requests as a visitor to the four redeployed handlers: refused.
- Not Tested: the changed handlers with a real signed-in session; the admin agent screens on screen.

## 4. Left open

Kept as designed or already limited (22 findings): AI chat history roles (user and assistant only, last turn from the user), admin-set AI instructions (admin with two-step verification), admin emails and workspace invitations to chosen addresses, webhooks to customer-chosen addresses (private addresses refused), agent web requests (private addresses refused), public monitoring submissions, download links that live 60 seconds after a share is withdrawn, free-plan seat count (all features are free), public subprocessor list, public blog author profiles, newsletter confirmation (owner chose to leave it).

Needs owner decision:
- Community leaderboard: visitors can see names, points, trust level and badge count.
- Dashboard Team page: adding and removing workspace members does not work at all. A repair must include the owner protection from Rule A.
