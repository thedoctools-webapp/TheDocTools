# Verification and remediation round | 18 December 2026

Scope: verification and remediation only. Nothing deleted (no records, no task history, no tasks), no existing task rescheduled, app not published. Result labels: Verified, Passed, Failed, Partially Verified, Not Tested, Requires Approval.

## 1. Replacement rollout guard

| Check | Result |
|---|---|
| Accepted by the server at 19:45 UTC (answer 200 with the full check result, 4.1 s) | Verified |
| Cause of the earlier missing answers | The scheduler waits 5 seconds for any answer. A cold start plus five database reads take about 4 seconds, more when several tasks fire in the same second (:00, :15, :30). The job itself still finished each time; only the answer was lost |
| Safe acknowledgement added: the guard now answers "accepted" at once and finishes the check in the background, writing the outcome to its log. Timing unchanged | Verified at 20:00 UTC: answer 202 inside the wait; log line `guard_done` at 20:00:06 (status 200, 3 flags checked, 0 actions) |
| Outside callers | Verified refused (401), with and without the full-answer switch |
| Effect on tools | None: 3 roll-out flags, 0 tool runs, 0 changes made |

## 2. Replacement daily cost summary

First run is at 02:15 UTC on 19 December. Pending. Baseline to compare against: the cost table's last day is 16 November and the last forecast was written 17 November 02:15, which is when the old task stopped being accepted.

## 3. The ten report tasks, one by one

The definitions of tasks the platform did not create cannot be read (blocked for tasks and for their history), the scheduler keeps answers about 6 hours and request logs about 10 minutes. Evidence used: each job's code, its sign-in check, a visitor call, the secrets that exist, and what each job has actually written.

| Task (timing, UTC) | Sign-in check in the job | Depends on | What it has produced | Finding |
|---|---|---|---|---|
| web-vitals-rollup-daily (03:15) | platform scheduler credential, or an admin | page-speed events | Daily table holds one day only (10 October). 164 events from December are waiting and events older than 7 days are still there, which the job would have removed | Failed: not completing since 10 October. Cause (refused or crashing) Not Tested until 03:15 |
| analytics-rollup-daily (03:30) | older check: server key or the pump secret (exists) | analytics events | Daily table empty although events exist for October to December; last weekly marker 13 September | Failed: not completing since mid September. Cause Not Tested until 03:30 |
| restore-drill-monthly (1st, 03:00) | platform scheduler credential, or an admin | none | Drill table empty; the 1 December run left nothing | Failed: has never completed. Next run 1 January |
| content-stale-report-weekly (Mon 09:00) | platform scheduler credential, or an admin | a report file on the live site | Ticket table empty. The report file it downloads does not exist on the live site (404) | Failed on its dependency whatever the sign-in result: the job passes the 404 on and writes nothing |
| archive-audit-logs-daily (03:45) | if it calls the archive job: platform scheduler credential. If it is the database-only version: none needed | audit log, archive table, archive storage | Archive table empty, archive storage empty, 5 audit records (23 September) untouched | Not completing, and harmless today. Both versions stop before removing anything: the job's save step uses a call that does not exist, and the database version copies into a table with different columns. Note: the database version starts to apply to the 5 records on 22 December (90 days); it will fail and remove nothing |
| ai-agent-runs-digest-daily (03:00) | platform scheduler credential | AI runs; email key | No AI runs exist, so nothing to send. The email key (RESEND) is not set, so it can only write a log line, never an email | Not Tested (no data). A second copy could not double-send: no email key, and one digest per owner per day is enforced |
| error-groups-weekly-digest (Mon 09:00) | older check: server key or pump secret | error groups | No error groups, so nothing to send | Not Tested (no data) |
| webhook-health-digest-weekly (Mon 13:00) | older check | alert webhooks | No alert webhooks configured | Not Tested (no data) |
| ai-cost-monthly-digest (1st, 09:00) | older check | AI runs | No AI runs | Not Tested (no data) |
| marketplace-install-rollup-daily (01:15) | platform scheduler credential | listing installs | No installs | Not Tested (no data); answer visible after 01:15 |

All ten refuse an outside visitor (401, checked live). None was replaced, changed or paused. Tonight's answers (01:15, 03:00, 03:15, 03:30, 03:45 UTC) will show for five of them whether the cause is a refused sign-in or a crash.

## 4. All 26 scheduled tasks

- 23 active, 3 paused. Paused and still saved, recoverable by switching them back on: `execution-rollout-guard-5m` (32), `notification-dispatch-every-minute` (33), `finops-rollup-daily` (48). Verified in the task list.
- Each paused task has exactly one active replacement on the same timing (57, 56, 58). No other two active tasks share a name or target.
- Duplicate executions: Verified for server calls. At 19:45, 19:50, 19:55 the scheduler made one call per active task (notification: 1; guard: 1); at 20:00 two calls. Before the pause, 19:15 showed three (old guard refused, new guard, notification).
- Partially Verified for the 12 database-only tasks (self-test, purges, retention, metrics, outbox): their commands cannot be read, so the check is by name and timing only.
- Notification task: accepted (200) on every 5-minute run; on quarter hours its answer sometimes arrives after the 5-second wait (it takes about 3.8 s with nothing to send). The job still runs. Same remedy as the guard is available; not applied (outside the approved scope). Requires Approval.

## 5. Fresh security scan (finished 19:54 UTC)

Quick check: 1 note (blog author profiles, unchanged, assessed earlier). Comprehensive scan: 28 findings, 2 critical, 26 warnings; 9 are new, 19 carried over.

| New finding | Level | Result |
|---|---|---|
| Admin without two-step verification could read AI agent approvals directly | Critical | Fixed: viewing and deciding agent approvals, and viewing workflow approvals, now need two-step verification. Passed |
| Signed-in user can use AI without credits | Critical | Assessed, not a weakness as built: a first-time user is given 100 starter credits on first use and each run is deducted; at zero the request is refused. Also limited to 30 a minute and 200 a day. Left open; dismissing a critical finding Requires Approval |
| Signed-in user could learn the status of another person's agent run | Warning | Fixed: ownership is checked first; someone else's run answers exactly like a missing one. Visitor check Passed; signed-in path Not Tested (no runs exist) |
| Signed-in user could read another workspace's member count | Warning | Fixed, with the seat limit figure: answered only for one's own workspace, a platform admin or the server. Passed; the 5-seat limit still stops a sixth member (Passed) |
| Download link works 15 seconds after access is removed | Warning | Accepted: 15 seconds is the shortest practical life for a link (reduced from 60 on 16 December) |
| Public tracking endpoint reads sessions / anyone can add tracking events (2) | Warning | Accepted: visitor analytics must work without sign-in; size-limited, rate-limited, session mismatch dropped silently |
| Admin can email any address; workspace admin can invite any address (2) | Warning | Accepted: that is what sending and inviting are; admin two-step, repeat and ceiling checks already in place |

Same-rule sweep: two other handlers that return a record's state were read (`execution-run` scopes by owner; device sign-in uses the code as the secret) and are fine. One database function, `has_permission`, lets anyone who knows an account's internal ID ask whether it holds a permission; access rules depend on it, so it was not changed. Requires Approval.

## 6. Access checks with simulated sign-ins (19:49 UTC)

42 checks, 40 passed, 2 flagged, all test changes undone.

- Visitor: refused on 15 private tables and on 3 write attempts; reads the 355 published tools. Passed.
- Ordinary signed-in user: sees nothing in 14 private tables, cannot grant themselves a role, cannot change a roll-out flag or a tool; reads the 355 tools. Passed. Flag 1: sees the 3 active AI Summarize instruction templates, which the existing rule allows for signed-in users; not changed.
- Admin without two-step verification: cannot grant super admin, cannot change roll-out flags. Flag 2: can change tool records when calling the database directly. This is the known open decision (admin tables without the two-step condition); closing it stops asifvy1@gmail.com working as admin until two-step is set up. Requires Approval.
- Super admin with two-step verification: reads the audit log. Passed.
- Migration checks for this round: 9 of 9 passed.

## 7. The 355 tools

- Full test suite: 1,677 passed, 0 failed (194 files).
- Browser run of every tool with a sample input (desktop): 353 produced a result. 2 flagged by the checker, the same two as on 15 December and not faults: Emoji Picker and Font Pairing Visualizer are click-driven and have no text box for the checker to type into.
- 355 published tools readable by a visitor; no tool code was changed this round.
- Not Tested this round: phone, tablet, dark theme and Firefox runs (last passed 15 December, tool code unchanged since); Safari; real devices; the live site.

## 8. Changes made this round

| Change | Reversible | Data |
|---|---|---|
| Rollout guard answers first, works in the background | Yes | none |
| Agent resume step checks ownership before answering | Yes | none |
| Migration 0038: two-step condition on three approval rules; private seat counters; member count and seat limit answered only to members, admins and the server | Yes | no table, column or record added, changed or removed; member records 4 before and after |
| One result row added to the security test results table | n/a | added only |

Server handlers and database rules are shared with the live site, so these are already in force there. The app itself was not published.

## 9. Summary

- Successful: guard accepted and acknowledged; paused tasks saved; no duplicate server calls; 3 scan findings fixed; access checks; 1,677 tests; 353 of 355 tools in the browser.
- Failed (found, not repaired): web-vitals rollup, analytics rollup, restore drill, content stale report, audit archive (harmless).
- Pending: cost summary first run 02:15 UTC; overnight answers of five report tasks.
- Not Tested: four report tasks with no data; signed-in agent resume; phone/tablet/Firefox this round; live site.
- Requires Approval: delete task history; delete the three paused tasks; replace or repair any report task; same quick reply for the notification task; dismiss the AI-credits finding; two-step condition on all admin tables; `has_permission` restriction; publish.

## 10. Update | 19 December 2026, 18:15 UTC (overnight runs)

Read-only checks. Nothing was changed, deleted, rescheduled, deployed or published in this update.

| Item | Evidence | Result |
|---|---|---|
| Replacement daily cost summary (`finops-rollup-daily-managed`, 02:15 UTC) | A cost record for 18 December was written at 02:15:11 UTC. The previous record is dated 16 November (written 17 November), so the old task had been refused for a month | Verified |
| Cost summary gap | No records for 17 November to 17 December. All would be zero (no AI runs, no tool runs through the server). Filling the gap adds records and Requires Approval | Not done |
| Cost forecast | None written: the forecast needs three days inside the last 30 and only one exists. Expected | Verified as expected |
| Replacement rollout guard, 12:15 to 18:10 UTC | 24 runs, 16 answered "accepted" (202), 8 got no answer inside the scheduler's 5-second wait, 0 refused. The 18:00 run got no answer yet its log shows the check finished at 18:00:09 (3 flags, 0 actions) | Verified: work completes every time |
| Cause of the missing answers | The server starts the job about 4.5 to 6 seconds after the scheduler calls it (start-up recorded at 18:00:04.9 for a call made at 18:00:00.2). The delay is before the job's own code runs, so the quick reply cannot remove it. Runs that share a second with another task are affected most | Identified; no safe change available inside the job |
| Notification task (`notification-dispatch-5m`), same window | 72 runs, 22 answered 200 with nothing to send, 50 no answer inside the wait, 0 refused. Left unchanged by owner decision | Verified accepted; answers often late |
| Duplicate runs | 96 server calls in the window = 24 guard runs + 72 notification runs. No extra calls | Verified |
| Paused tasks | `execution-rollout-guard-5m` (32), `notification-dispatch-every-minute` (33), `finops-rollup-daily` (48) are all still listed, inactive | Verified |
| Task count | 26 listed: 23 active, 3 paused | Verified |
| Page-speed summary (03:15 UTC) | 2 page-speed events existed for 18 December; the daily table still ends at 10 October and 70 events older than 7 days are still present | Failed again |
| Analytics summary (03:30 UTC) | 3 analytics events existed for 18 December; the daily table is still empty and the weekly marker still reads 13 September. The job writes that marker on every successful run | Failed again |
| Cause of those two failures | Not observed. The scheduler keeps its replies for about six hours and the overnight wait was stopped, so the 03:15 and 03:30 replies were gone by the time of this check. Both behave exactly like the old cost summary did (no output at all), which points to a refused sign-in, but that is an inference | Not Tested |
| Marketplace summary (01:15), agent digest (03:00), audit archive (03:45) | No installs, no AI runs, no archive records. Nothing to tell an accepted run from a refused one | Not Tested (no data) |
| Audit archive risk | 5 audit records, all still present. They reach 90 days on 22 December; the job stops before removing anything | Verified unchanged |

## Update 20 December 14:30 UTC | scan fixes

Scan reloaded: 29 deep-scan findings (1 critical, by design: "AI without credits"), 1 note. No selection came with the request, so the two findings with a practical, reversible fix were repaired.

| Finding | Before | After | Result |
|---|---|---|---|
| Suspended administrators can still see alert credentials | Suspension changed only the profile; every staff check still passed for a signed-in suspended admin | `has_role`, `has_permission`, `can_inspect_user` and `authz_has_permission` refuse a suspended account; five handlers that read roles directly (`trust-api`, `compliance-bundle`, `ai-gateway`, `ai-agent-run`, `ai-workflow-approve`) use `_shared/active-roles` | Verified: 9 simulated checks in the migrations (rolled back), 1 Deno test |
| OAuth app can store arbitrary request fields | `oauth-par` stored every body field | Only nine standard parameters, as strings up to 2,048 characters; wrong shapes get 400 | Passed: type check, live 400/401 replies. Not Tested with a real OAuth app (none active) |

No account is suspended today, so nobody's access changed. No record, task or schedule was deleted or changed. Not published.

## Update 20 December 14:40 UTC | "fix all kinds of issues" sweep

Inventory: no build, type or preview errors; 0 Project monitoring findings; database checker 641 security-related items and 1,026 performance items; quick security scan 1 note; deep scan 28 open (1 critical by design).

| Item | Before | After | Result |
|---|---|---|---|
| Account-only database actions callable by visitors (11) | Executable by `anon`; each refused inside | `anon` and `PUBLIC` revoked, `authenticated` and `service_role` kept | Verified: in-migration privilege checks, live 401 for visitor |
| Trigger-only definer helpers callable directly (11) | Executable by `anon` and `authenticated` | Revoked from all browser roles | Verified in migration |
| Category statistics look-ups (2) | Callable by visitors; used only by the admin insights page | Sign-in required | Verified in migration |
| Duplicate indexes (5 of 6) | Two identical indexes on four tables | One kept; duplicates dropped after an identity check | Passed. The sixth (`execution_result_cache`) backs a constraint and was left |

Public look-ups still answer 200 for a visitor (status snapshot, leaderboard, feature flags, tool list).

Not changed, with reason:
- 491 GraphQL visibility items, 142 definer-function items for signed-in users: the remaining visitor-callable ones are public look-ups or helpers that access rules call; signed-in ones were not reviewed one by one.
- 555 access rules flagged for per-row evaluation, 250 overlapping rules, 215 foreign keys without an index: speed advice on a database of about 2,000 rows; rewriting 800 access rules carries more risk than benefit today.
- 3 extensions in the public schema: moving them breaks functions that call them.
- `blog_authors` note: one record, no account linked.
- Failing report tasks, cost-record gap, task history, paused tasks, publishing: still Requires Approval.

## Update 20 December 14:55 UTC | scan of 14:40 UTC (34 findings, 5 critical)

Fixed (Verified by simulated sign-ins inside the database changes, 17 checks, all rolled back; live visitor requests refused):

| Finding | Before | After |
|---|---|---|
| Upload completion can delete another user's file (critical) | A user could create or edit their own upload session and point it at any stored path | Sessions are written by the server only; the handler also refuses any path that is not the caller's own |
| Inactive support agents can reactivate (critical) | An agent could switch their own record back on | Only an administrator changes status, account or team |
| Org admin can create directory tokens (critical) | Org admins could write tokens directly | Direct writes and the token handler need a platform administrator with two-step verification; org admins can still list |
| AI models without second factor (critical) | Admin role only | Admin role and two-step verification |
| Activity summary without second factor | Admin role only | Admin role and two-step verification |
| Passkey check reveals registered IDs | 404 for unknown, 400 for known | One identical answer for every failure |
| Sign-in requests for another app | Any access could be requested | Only access the app registered (Partially Verified: public apps still need no secret, as the device standard allows) |

Same-rule sweep (a user editing a trusted field on their own record), 28 owner-editable tables read:

- Profiles: a user could lift their own suspension or change their plan. Fixed.
- Affiliate records: a user could approve themselves and set their commission. Fixed.
- Connected apps: a user could widen or re-enable an app's access. Fixed; disconnecting still works.
- Tool run records: owners can still edit their own run status. Left, because browser-side tools record their own results.

Not changed: 276 admin rules on 134 tables that check the admin role without two-step verification (Requires Approval, blocks asifvy1@gmail.com until two-step is set up); "AI without credits" (by design); 15-second download links after revocation; ten-year screenshot links (no tool has a screenshot); legacy 60-second share link (needed by the published page until the next publish).

Tests: 65 server rule tests pass, typecheck and build pass. Not run: full app suite (no app code changed).

## Update 20 December 15:00 UTC | continuation

Scan reloaded: 28 deep-scan findings (1 critical by design) and 1 database note. The remaining author-profile note had a safe, reversible fix.

| Finding | Before | After | Result |
|---|---|---|---|
| Signed-in users can read every author record and column | The direct table grant exposed the internal `user_id` alongside public profile fields | Whole-table read revoked for signed-in users; only id, slug, name, bio, picture and public social fields remain readable; `user_id` refused | Verified by migration privilege checks and a simulated signed-in read; visitor public fields 200 and visitor `user_id` 401 |

Rule sweep: an author's internal account identifier must not appear in any public author-profile path.

- App screens and flows: no source file outside generated types references `blog_authors`; no direct screen read exists. Checked by source search.
- Server handlers and background jobs: no function references `blog_authors`. Checked by source search.
- Database functions: none reference the table. Checked the routine definitions.
- Database views: none reference the table. Checked the view definitions.
- Direct database access: signed-in users and visitors can read public profile fields only; the account identifier has no read privilege. The single author record is unchanged.

Not changed: newsletter confirmation still returns its token as an explicit temporary substitute for marketing email delivery. Removing it without configuring a sender would make new sign-ups impossible to confirm, so it still Requires Approval and an email-delivery decision. AI conversation roles and public telemetry remain as designed; removing those inputs would break normal conversations and visitor measurement.

No record was changed or deleted, no task or schedule was changed, and the app was not published.

Fresh quick check: the informational `blog_authors` all-rows rule is still reported because public author profiles are intentionally readable. It no longer exposes the internal account identifier. The note is left active rather than dismissed as a false positive.

## Update 22 December 08:45 UTC | full findings audit

Scan loaded: 28 deep-scan findings (1 critical) and 1 database note. Every finding was read against the code and the database.

### Fixed this round (4 findings, including the critical one)

| Finding | Before | After | Result |
|---|---|---|---|
| AI without credits (critical) | The starter-credit step and the charge step in the AI summary handler wrote to a field that does not exist, failed silently, and the request went ahead. No account has ever held credits, so the handler served every signed-in caller without counting. Earlier reports called this "by design"; that was wrong. | Credits are taken before the model call through `_shared/ai-credits`; a charge that cannot be confirmed refuses the request (402 or 503); a failed model call hands the credits back. New database actions `ensure_ai_starter_credits` and `refund_ai_credits` are server-only. | Verified: 8 database self-test cases, 4 server rule tests. Not Tested with a real signed-in request. |
| AI summary message roles | Caller could send assistant turns | Only the user's own message is accepted | Verified by schema; page updated to send one message |
| Long AI run message roles | Same | Same | Verified by schema; no screen calls this handler |
| Claiming another visitor's activity | Any signed-in user could link any visitor identifier to their account | An identifier already linked to another account is not linked again | Partially Verified: read and deployed; not exercised with two accounts |

Same-rule sweep, "AI is served only when credits are charged":

- AI summary handler: fixed.
- Long AI run handler: same broken charge step; fixed.
- Queued AI summary (execution worker): checked for 5 credits but never charged them. Fixed: charges before the call, refunds on failure.
- Assistant chat, AI gateway, AI agents: read. They refuse an account with no credits and charge after the answer with a working database action. Several requests sent at the same moment on the last credit can each be answered; per-minute limits bound this. Not changed.
- Tool recommendations: signed-in, 10 per minute, no credits charged. A free helper by design. Not changed; listed for the owner.
- Knowledge ingest and prompt evaluation: administrator only. Not changed.
- AI summary page: blocks anyone with no credits before sending, so the 100 starter credits in the server code are never reached from the app. Left as is; owner decision requested.

The legacy AI summary request had been failing since the role restriction of 15 December because the page sent an instruction turn the server refuses. The page now sends the instruction and text as one user message. Reaches the live site at the next publish.

### Still open: 24 findings, 0 critical

| Group | Findings | Controls read in code | Why still listed |
|---|---|---|---|
| Chat conversation roles (assistant chat, AI gateway x2) | 3 | Only user and assistant turns, last turn must be the user's, instructions set by the server | A chat needs the earlier replies sent back; a user can only mislead their own conversation |
| Administrator-set AI instructions | 2 | Administrator role plus two-step verification | Used by the support and audit dashboards |
| Download links after access is withdrawn | 3 | Link lives 15 seconds (legacy share page 60 until publish) | A link already handed out cannot be recalled |
| Public measurement (monitoring x2, tracking x2) | 4 | Size cap, per-address limits, no trusted labels, other sessions dropped silently | Visitor measurement must accept visitors |
| Webhooks (publish, verify, deliver, test) | 4 | Administrator plus two-step for publish; every address checked against private ranges | Sending to a customer's chosen address is the feature |
| Email (admin send, invitations x2) | 3 | Role checks; one open invitation per address, 20 per workspace | Inviting by email is the feature |
| Free-plan seats | 1 | 5-seat cap enforced in the database | Owner decision: all features free, cap stays 5 |
| Newsletter confirmation | 1 | None effective | Needs an email sender; Requires Approval |
| App sign-in requests | 1 | Only registered access can be requested | Public apps have no secret by the device standard |
| AI agent web fetch | 1 | Private addresses refused, size and time caps | Fetching public pages is the tool's purpose |
| Old screenshot links | 1 | No tool has a screenshot | Needs links issued at view time; no data affected today |

No record was deleted, no task or schedule was changed, and the app was not published. Server changes are live; the page change is not.
