# Comprehensive scan results and authorised repairs | 18 December 2026

Scope: fresh comprehensive scan, the two public-information warnings, the repairs authorised in the owner's file (security repairs, access tightening, Team page, refused scheduled tasks), regression tests.
Not done, by instruction: no record deleted, no existing scheduled task changed, paused or removed, the app not published.
Result labels: Verified, Passed, Failed, Partially Verified, Not Tested, Requires Approval.

## 1. Comprehensive scan (finished 18:55 UTC)

28 warnings, 0 critical. 18 were known from 15 December, 10 were new. The quick database check added 1 warning and 1 note.

| # | Finding | Status after this pass |
|---|---|---|
| 1 | Admin can run agents with another workspace's tool servers (crafted workspace identifier in a database filter) | Fixed. Verified by rule test; live visitor call refused |
| 2 | Removed workspace member still sees the workspace subscription | Fixed. Passed (simulated sign-ins) |
| 3 | Removed workspace member still sees the workspace invoices | Fixed. Passed (simulated sign-ins) |
| 4 | Admin without two-step verification can change AI instructions directly | Fixed, with prompt versions and experiments. Passed |
| 5 | Admin can mark their own payout as paid | Fixed (also creating or deleting their own). Passed |
| 6-8 | Unsafe field names copied into stored logs, tracking and monitoring records | Fixed in the three handlers. Rule test passed; deployed |
| 9 | Tracking submissions reveal whether a session identifier exists | Fixed: such events are dropped with no signal. Deployed. Partially Verified (no session exists to probe) |
| 10-11 | Workspace admin can make a webhook check call any public site | Unchanged: private addresses are refused by the address guard; calling a public address the admin saved is what a webhook is. Accepted |
| 12-28 | Known warnings from 15 December (AI conversation roles x5, admin AI instructions x2, admin email, webhooks x3, invitations x3, monitoring submissions, newsletter confirmation, shared-file link, agent website fetching) | Unchanged in this pass: tightened on 15-16 December; see `phase2-final-review-2026-12-16.md` |
| DB-1 | Anyone can read the service-provider table | Fixed. Passed and Verified live |
| DB-2 | Signed-in users can read blog author profiles | Unchanged (see 2.2) |

Open after this pass: 19 warnings and 1 note, none critical.

## 2. The two public-information warnings

### 2.1 Service-provider list (`subprocessors`)
- Where: database table; read by the admin compliance screen and by the public trust summary (`trust-api`), which returns name, purpose, region and website only. The Trust page shows a list written into the page.
- Why the warning: an access rule let anyone read every record and column.
- Intentional or weakness: the list is meant to be public; the weakness was that the internal planned-notice date was public too.
- Sensitive data exposed: none. The table is empty.
- Correction made: direct public read removed; admins keep access; the public trust summary is unchanged. Before: visitor read allowed. After: visitor read refused (401 live), trust summary 200.

### 2.2 Blog author profiles (`blog_authors`)
- Where: database table; no page reads it.
- Why the warning: every signed-in user can read every record. Visitors cannot.
- Intentional or weakness: name, bio and picture are public profile data; the internal account identifier is readable too, which is a minor weakness.
- Sensitive data exposed: none. One record ("DocTools Team") with no account linked.
- Recommendation: hide the account identifier from ordinary signed-in users when authors are linked to accounts. Not changed: no data is at risk today and hiding one column also affects editors' screens. Requires Approval if wanted now.

## 3. Team page repair

| Problem (before) | After | Test |
|---|---|---|
| Changing or removing members was refused for everyone (rules looked up their own table) | Owners and admins of a workspace can change and remove members | Passed |
| The page wrote invitations itself with a status the table rejects; no email, no checks | The page invites through the invitation handler (permission, repeat, ceiling, email); nobody can add a member directly | Passed (page test and simulated sign-ins) |
| "All seats in use" disabled the invite button for every workspace | Seat check and plan cards removed from the page; the database limit of 5 members and waiting invitations per workspace is unchanged | Page test passed |
| No guard against raising one's own access | Nobody changes their own membership; the owner cannot be changed or removed; only the owner changes roles or an admin; ownership cannot be granted; an invitation cannot be made active by hand or redirected | Passed |
| Found during repair: accepting an invitation was refused for every signed-in person | The invited person can accept; a visitor or another person cannot | Passed |
| Found during repair: the invitation page showed every link as invalid (it read the members table, which an invitee cannot read) | The page looks the invitation up by its secret link only; 30 look-ups per minute per visitor | Passed; page checked on screen with a wrong link at desktop and phone size |

Not Tested: the whole flow with real accounts (invite email received, link opened, accepted), by the owner's rule of simulated sign-ins only. The invitation email depends on the email handler, not exercised here.

## 4. Scheduled tasks

Existing tasks cannot have their credential renewed in place (the platform refuses to edit tasks it did not create and their definitions cannot be read). The repair is a replacement task with the same timing on the managed credential. No existing task was changed, paused or deleted.

| Task | Before | After |
|---|---|---|
| execution-rollout-guard-5m (every 15 minutes) | Refused on every run | Still running and still refused. Replacement `execution-rollout-guard-15m` created, same timing. Partially Verified: it uses the same managed credential and the same caller check as the notification task, which is accepted; at 19:15 UTC the old task got its usual instant refusal and the replacement did not (its answer took longer than the scheduler's 5-second wait, as the notification task's often does); at 19:00 and 19:30 all answers were late, so no clear accepted answer was recorded yet |
| finops-rollup-daily (02:15 UTC) | Set up with no credential (read in its definition); the job refuses a call without one (401, checked live) | Still running and still refused. Replacement `finops-rollup-daily-managed` created, same timing. First run 02:15 UTC: Not Tested |
| notification-dispatch-5m | Accepted | Unchanged. Verified (200 at 19:05 and 19:15) |
| notification-dispatch-every-minute | Paused since 15 December | Unchanged |
| content-stale-report-weekly, archive-audit-logs-daily, ai-agent-runs-digest-daily, error-groups-weekly-digest, webhook-health-digest-weekly, ai-cost-monthly-digest, restore-drill-monthly, marketplace-install-rollup-daily, web-vitals-rollup-daily, analytics-rollup-daily | Unknown: they run overnight, the scheduler keeps answers about 6 hours, their definitions and request logs cannot be read | Not Tested and not replaced. A replacement beside a task that works would run the job twice (some send digest emails) |
| Database-only tasks (self-test, retention, metrics, purges, outbox) | Not affected by this rule | Unchanged |

Rollout guard effect once accepted: none today. It only changes a tool's roll-out share after 50 or more tool runs in 15 minutes; there were none.

## 5. Database changes

Two migrations (`0036`, `0037`). Access rules, three small database functions and one trigger. No table or column added or removed, no record added, changed or deleted (row counts before and after: workspace members 4, service providers 0, payouts 0). Data-loss risk: none. Self-tests: 41 of 41 and 6 of 6 simulated sign-in checks, test data rolled back.

## 6. Tests

- Simulated sign-in checks: 47 passed, 0 failed.
- Server rule tests: 64 passed.
- Full app test suite: 1,677 passed (194 files), including 5 new Team page tests.
- Code check: passed.
- Live as a visitor: service-provider table 401; members table 401; accept invitation 401; wrong invitation link returns nothing; trust summary 200; four changed handlers answer as before (401, 400, 200).

## 7. Side effects to know

- Server handlers and database rules are shared by the preview and the live site, so the fixes in sections 1 to 4 are already in force for the live site. The Team and invitation pages on the live site are the old ones until you publish: there, inviting is still refused and invitation links still show as invalid.
- An admin without two-step verification can no longer change AI instructions directly (the screen already refused them).
- The two replaced tasks keep running beside their replacements and keep being refused; each refusal adds one history record. Pausing them Requires Approval.

## 8. Requires Approval

Delete scheduled-task history; pause or delete the replaced tasks and the paused notification task; replace the ten untested report tasks; hide the author account identifier; close direct storage writes; publish.

## Update 19:41 UTC | old refused tasks paused (owner answer: "Pause them")

- `execution-rollout-guard-5m` (id 32) and `finops-rollup-daily` (id 48) set to inactive with `cron.alter_job(..., active := false)`. Nothing deleted; reversible with `active := true`.
- Replacements `execution-rollout-guard-15m` (id 57) and `finops-rollup-daily-managed` (id 58) keep the same timing and stay active.
- Result: Verified for the pause (schedule list shows both inactive). Replacement acceptance stays Partially Verified until a reply arrives inside the scheduler's 5-second wait (guard) and after 02:15 UTC (cost summary).
