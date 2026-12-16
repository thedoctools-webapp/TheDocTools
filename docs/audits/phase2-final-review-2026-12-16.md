# Phase 2 | Final security and operational review | 2026-12-16

Scope: reassess the 22 open findings, strengthen what can be strengthened without breaking anything, investigate the pending operational tasks, and report before any publish. Nothing was deleted, no schedule was changed, nothing was published. All 355 tools stay free and run in the browser; no tool file was touched.

Status words: Verified, Passed, Failed, Partially Verified, Not Tested, Requires Approval.

## 1. Security improvements made

| Area | Before | Now | Evidence | Status |
|---|---|---|---|---|
| Upload file types | Any type accepted; only the size was checked | One explicit list (PDF, Word, Excel, PowerPoint, OpenDocument, RTF, text, CSV, TSV, Markdown, JSON, XML, ZIP, PNG, JPEG, GIF, WebP, BMP, TIFF, HEIC, HEIF, AVIF). Checked three times: when the upload is requested (file name), by storage itself (content type list on the upload folders), and after upload (first bytes must match the type, otherwise the file is removed). Web pages, SVG, scripts and programs are refused | 4 rule tests; live visitor request refused | Partially Verified: no signed-in upload was made |
| Other upload folders | Previews and profile pictures accepted any type | Previews: PNG, JPEG, WebP. Profile pictures: PNG, JPEG, WebP, GIF | Setting confirmed by storage | Verified (setting) |
| Monitoring submissions | Unlimited body; any service name created a new totals row | Body limit 1 MB, counted while reading; unknown service names filed under "other"; size total taken from the real byte count | Live: 1.1 MB and 1.2 MB refused (413), 900 KB accepted, non-JSON refused | Verified |
| Same rule, other visitor submissions | Page-speed and visit tracking had no size limit; analytics trusted the declared size | 64 KB, 512 KB and 256 KB limits, counted while reading | Live: each refused over its limit, accepted under it | Verified |
| Oversized submissions hung | A large unread body got no answer for 40+ seconds | Refused in about 1 second | Live timing | Verified |
| Agent website fetching | Private addresses refused by spelling only; a public name pointing at a private address passed; unlimited read when no size declared | Name is looked up and refused if any answer is private (applies to all 13 handlers that call outside addresses); agent fetch only on the standard secure port, no sign-in details in the address, text pages only, read stops at 200 KB | 2 new rule tests; live look-up check returned 127.0.0.1 for a test name and refused it | Verified (look-up), Not Tested (a real agent run) |
| Download links | 60 seconds | 15 seconds for signed-in downloads. Shared-file page now asks for the link at the moment Download is pressed (15 seconds) instead of when the page opens | 2 page tests, 5 client tests | Passed (tests); Not Tested on screen, see 4.1 |
| Shared-file download count | Two requests at once could both take the last allowed download | Counted first, only if the share is still live and unchanged | Code read; live unknown-token requests refused | Partially Verified |
| Artifact links | Caller could ask for a 30-day link | 5 minutes at most | Code read | Not Tested |
| Webhook destinations | The organisation webhook screen checked only for "https" when saving | Private and internal addresses and addresses with sign-in details are refused when saved, as well as when sent; event lists validated | Live visitor refused | Partially Verified |
| Manual event publishing | Platform admin | Platform admin with two-step verification | Code read | Not Tested |
| Workspace invitations | Unlimited repeats to any address | One unanswered invitation per address, 20 unanswered per workspace | 1 rule test | Passed (test) |
| Organisation invitations | Repeats allowed | Repeats in a list dropped; an address already waiting is refused; 500 unanswered per organisation | Code read | Not Tested |

Admin authorisation was re-read in the AI gateway, admin email, webhook platform and directory handlers: each requires the admin role, and the first three also two-step verification.

## 2. The 22 open findings

| Group | Count | Result |
|---|---|---|
| Uploads lack size and type limits | 1 | Fixed, marked fixed |
| Public monitoring submissions (2) | 2 | Tightened (size limit, fixed service names, labels already verified). Still public by design: the app reports errors before sign-in. Request limiting waits for your answer |
| Download after revocation | 1 | Reduced from 60 to 15 seconds; cannot reach zero because a link, once issued, works until it runs out |
| Agent website fetching | 1 | Tightened; still allowed by design for agents an admin has given that tool |
| Webhook destinations and content (4) | 4 | Tightened; sending to an address the organisation chose is the purpose of the feature |
| Invitations (3) | 3 | Tightened (repeat and ceiling); inviting any address is the purpose. The "free plan seats" finding does not apply while everything is free |
| AI conversation roles (4) | 4 | Rechecked: only user and assistant turns are accepted and the last must be the user's; instructions come from the server. Accepted |
| Admin can set AI instructions / email anyone (3) | 3 | Rechecked: admin role plus two-step verification. Accepted as admin features |
| Newsletter confirmation | 1 | Unchanged, your decision of 15 December |
| Public subprocessor list, blog author names | 2 | Public information. Accepted |

No critical finding is open. Highest remaining risks are in section 6.

## 3. Pending operational tasks (nothing changed)

### 3.1 Scheduled-task history
- What it is: one record per run of every scheduled task. About 700,000 records, 584 MB of the 628 MB database.
- What deletion removes: the record of when each past run started, ended and whether the database call succeeded. It does not remove tasks, schedules, notifications, or any app data.
- Who uses it: nothing in the app, no screen, no database routine and no report reads it. It is only useful for looking back at an old failure.
- Impact: frees roughly 90% of the database. Cannot be undone. Deleting in batches avoids a long lock.
- Could not be inspected directly from here (the scheduler's records are closed to queries), so the exact row count is an estimate from table statistics.
- Status: Requires Approval. Recommended with it: keep 7 days and add a daily clean-up so it does not grow back (a new scheduled task, also needs approval).

### 3.2 Rollout-guard task (`execution-rollout-guard-5m`, every 15 minutes)
- Evidence: 22 of 22 runs between 08:15 and 14:00 UTC today answered "Unauthorized".
- Cause: the job accepts only the managed scheduler credential. The task was created before that credential existed and still sends an older one. Same cause as the notification task repaired on 15 December.
- What the guard does when it works: watches three per-tool rollout switches and sets one to 0% if errors rise, or raises it a step after 30 healthy minutes.
- Dependencies: three switches (two off at 0%, one on at 10%); no tool runs were recorded in the last 30 days, so a repaired guard would change nothing today (it needs 50 runs to roll back and 100 to step up).
- Repair: create a managed task with the same timing, confirm one accepted run, then pause the old one. This is a schedule change. Requires Approval.

### 3.3 Paused notification task (`notification-dispatch-every-minute`)
- Why paused: it was refused on every run (old credential). On 15 December it was replaced by `notification-dispatch-5m`, which is accepted. The old one was paused, not deleted, so it could be restored.
- Dependencies: none. Nothing refers to the old task by name; the replacement calls the same job.
- New observation: of about 70 runs of the replacement in six hours, 38 answered within the scheduler's 5-second wait and the rest exceeded it. Not a refusal; the queue was empty each time. Whether a slow run still completes is Not Tested.
- Deleting the old task removes only the schedule. Requires Approval.

### 3.4 Team page (dashboard)
Problems found, none repaired:
1. Adding, changing and removing members is refused for everyone: three access rules look up the same table they protect, which the database rejects.
2. The page saves the status "invited"; the table accepts only pending, active, removed.
3. The page writes the invitation itself, so no email is sent and the invitation handler (permission check, repeat and ceiling checks) is skipped.
4. Seat check: with no subscription the page allows 1 seat, so every workspace shows "all seats in use" and the invite button is disabled. This conflicts with the free model.
5. Once rule 1 is repaired, a workspace admin could change their own role or remove the owner unless a guard is added.

Required repair: replace the three rules with a helper that answers "is this person an owner or admin of this workspace"; add a guard so only an owner changes an owner or grants ownership and nobody changes their own role; make the page invite through the invitation handler and show "pending"; remove the seat check while everything is free; self-test with simulated sign-ins. Requires Approval (access-rule change).

## 4. Found, not changed

1. Shared-file pages cannot be opened. Two pages claim the same address pattern (`/s/...`): the short-link page comes first and sends visitors to the home page. No share exists yet. Fixing it changes an address. Requires Approval.
2. A signed-in user can still write straight into their own storage folder without going through the upload handler. The type list now applies there too, but the first-bytes check and the storage quota do not. Closing it is a permission change. Requires Approval.
3. The published site still runs the earlier pages until you publish: shared-file links requested by it keep 60 seconds, and a file whose browser label differs from the listed type (some CSV and Markdown files) is refused there.
4. Share passwords are stored as a plain fingerprint with no attempt limit.
5. Staff-only upload folders (media, tool screenshots) and server-only folders have no type list.
6. About 40 other handlers open to visitors (sign-in protocol, digests, pumps) were not re-read for size limits in this pass.

## 5. Code and database changes this pass

- New shared rules: allowed upload types, size-limited body reader, name look-up in the address guard, invitation repeat check.
- Handlers changed and deployed: upload request and completion, signed-in download, shared download, monitoring, page-speed, analytics and visit submissions, organisation webhooks, webhook platform, workspace and organisation invitations, artifact links, plus the 11 handlers that use the address guard.
- App: shared-file page and upload client. One new page test.
- Storage settings: type lists on five upload folders (all empty; no stored file affected).
- Database: no table, rule or record changed. No migration. No data-loss risk in this pass.
- Earlier in Phase 2: see the Stage 2A to 2E reports. No user data was deleted in any stage.

## 6. Build, tests, remaining risk

- Build: OK. Server rule tests: 58 passed. Page and client tests for the changed parts: 7 passed. The full app test suite was not re-run in this pass (last full run: 1,661 passed on 15 December).
- No critical finding open.
- High: (a) the scan results are marked not up to date, so a fresh deep scan is needed before sign-off; (b) about 146 admin tables accept changes from an admin sign-in without two-step verification when called directly (your decision of 15 December); (c) one admin account has no two-step verification.
- Medium: no request limiting on visitor submissions or share passwords; Team page broken; shared-file page unreachable; rollout guard not running; database 93% scheduled-task history.
- Not Tested anywhere in Phase 2: real signed-in sessions (simulated sign-ins only, by your choice), Safari, real phones, the published site.

## Addendum: request limits (approved by the owner, 16 December 14:29 UTC)

- Page-speed, monitoring, analytics and visit submissions: 120 requests per minute per sending address. Shared-file requests: 60 per minute per address.
- Shared-file passwords: 10 attempts per 10 minutes per shared file, counted for all senders together.
- The counter is the app's own (`check_rate_limit`), and refuses when it cannot be read.
- Verified live as a visitor: 130 requests in a burst gave 429 after the limit (a few extra passed under simultaneous sending); a typed `X-Forwarded-For` did not open a new counter (6 of 6 refused).
- Not tested: the password limit against a real shared file (no shared files exist).
- Trade-offs: visitors behind one shared address share a limit; someone can use up a shared file's 10 password attempts and make its real recipient wait up to 10 minutes; each submission now costs one extra database call.

### Same rule, other places (checked the same day)

Rule: anything a visitor can send without signing in is limited per visitor, counted by an address the visitor cannot type.

| Place | Before | Now |
|---|---|---|
| Quote form, newsletter sign-up, support chat (start and messages), help-article feedback (saved straight to the database) | no limit | refused over 5 / 5 / 10 / 60 / 30 per minute |
| Crash reports, help-article views, search log, tool-run counter, redirect counter | no limit | quietly not counted over 30 / 120 / 60 / 120 / 120 per minute |
| Passkey sign-in start, device sign-in start, pushed sign-in requests | no limit | 30 / 30 / 60 per minute |
| API gateway requests without a working key (each was logged) | no limit | logged up to 60 per minute, then refused |
| Log submissions, data requests, public API, tool suggestions, AI chat | already limited | unchanged; a typed address did not change the counter (tested on log submissions) |
| Third-party app token, token check and token withdrawal handlers; both unsubscribe handlers; newsletter confirm and unsubscribe | no limit | unchanged: they act only on a long random secret and save nothing otherwise |

- Database rules tested with 9 simulated-visitor checks (all passed, test data undone); handlers tested live as a visitor.
- Not tested: the forms on screen, the refusal message a visitor sees, the shared-file password limit on a real share.
- Found, not changed: the three-value search-log function writes to columns that do not exist and fails on every call.
