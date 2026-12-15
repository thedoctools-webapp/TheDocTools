# Phase 2 Stage 2B | Remaining scan warnings

Date: 15 December 2026. Baseline: the deep scan of the same day (47 findings). Stage 2A closed the 5 critical findings and 1 warning. This stage covers the other 41 warnings.

Scope: security rules only. No tool was changed. No record, account, role, password or schedule was changed or deleted. Nothing was published. Tests use simulated sign-ins only, as chosen by the owner.

Status words: Fixed and tested, Tightened, Left as designed, Requires Decision, Not Tested.

## 1. Result

| Group | Count |
|---|---|
| Fixed and tested | 26 |
| Tightened, a remainder is part of how the feature works | 8 |
| Partly fixed | 1 |
| Left as designed (read, judged intended) | 4 |
| Requires Decision | 2 |
| Total | 41 |

The scanner's own list now shows 15 open warnings (the 26 fixed ones were marked fixed). A fresh deep scan is still due before final sign-off, because the list only updates when a scan runs.

## 2. What changed

Database rules (one change, self-tested, cancels itself if any test fails):
- Looking up another person. A signed-in user or a visitor can no longer ask whether another person holds a role, a permission, or belongs to an organisation or workspace. Still allowed: asking about yourself, platform admins, server code, and members of the same organisation or workspace. Covers 8 lookup functions.
- System events. Only staff sign-ins and server code can emit them.
- Webhook endpoints. They can only be added or changed through the webhook service, which verifies the address. Organisation members can still view them.
- Files. A user cannot register a file as already scanned; it always starts as "pending".
- Workflow approvals. The person who started a run cannot approve it (they may reject it). Enforced in the database and in the approval service.
- Security test results are no longer readable by visitors.

Server handlers:
- AI chat refuses system and tool turns from a caller; every AI conversation must end with the caller's own turn.
- AI runs are recorded before the model is called, so the daily limit always counts. A made-up tool label is dropped instead of cancelling the record.
- AI gateway: admin-only powers (own instructions, tenant scope, draft prompts) need the admin role and a two-factor session. Switched-off prompts are refused for ordinary users.
- Admin email sending needs a two-factor session.
- Category analytics rollup: admin or scheduler only. Execution engine health: admin only.
- File download: an expired grant is refused. Download links last 60 seconds instead of 300.
- Checkout reads only plans that are switched on.
- Passkey sign-in no longer looks up an account by email and no longer returns its passkey identifiers.
- Visit tracking and monitoring intake: a user label is kept only for the verified caller, an organisation or tenant label only when that caller belongs to it. A signed-out visit session continues only for the visitor who started it.
- Upload completion measures the stored file; one larger than declared or over the ceiling is removed and refused, and the measured size is what is recorded.
- Every request the server sends to a saved or user-supplied address now goes through the private-address guard (agent web fetch, agent MCP servers, workflow HTTP steps, SIEM push, category webhooks, log alert webhooks, alert retry, tool health checks, Slack/Discord/webhook notifications).

## 3. Test evidence

### 3.1 Database rules: 48 of 48 passed (simulated sign-ins)

Each test acts as a specific kind of user inside the live database with that user's identity and two-factor level. Refused cases have allowed counterparts. Test data is undone when the run ends (verified: 0 test organisations, workspaces, comments, files or keys remain; the comment notice is switched back on). Stored in `security_test_runs`, suite `stage2b-warnings-2026-12-15`.

| Test | Who tries what | Expected | Result |
|---|---|---|---|
| R-1 | ordinary user asks whether the Super Admin holds the super_admin role | false | false |
| R-2 | ordinary user asks whether another account is an admin | false | false |
| R-3 | signed-out visitor asks whether an account is an admin | false | false |
| R-4 | ordinary user asks about their own role | true | true |
| R-5 | admin asks whether another account is Super Admin | true | true |
| R-6 | server code checks an account's role | true | true |
| R-7 | ordinary user asks whether an admin holds the admin-access permission | false | false |
| R-8 | admin with two-factor checks their own admin-access permission | true | true |
| R-9 | admin without two-factor checks their own admin-access permission | false | false |
| R-10 | ordinary user reads their own roles | Allowed | Allowed, 1 record |
| R-11 | ordinary user reads the Super Admin's roles | Refused | Refused, 0 records |
| R-12 | admin still reads an admin-only list (a rule that uses the role check) | Allowed | Allowed, 1 record |
| R-13 | ordinary user reads the same admin-only list | Refused | Refused, 0 records |
| R-14 | ordinary user asks whether another account is support staff | false | false |
| R-15 | admin asks whether they are support staff | true | true |
| O-1 | outsider asks whether a user belongs to an organisation | false | false |
| O-2 | outsider asks for a user's role in an organisation | false | false |
| O-3 | outsider asks whether a user administers an organisation | false | false |
| O-4 | member asks about their own organisation membership | true | true |
| O-5 | organisation admin checks their own role | true | true |
| O-6 | fellow member of the same organisation asks who administers it | true | true |
| O-7 | platform admin asks whether a user belongs to an organisation | true | true |
| W-1 | outsider asks whether a user belongs to a workspace | false | false |
| W-2 | member asks about their own workspace membership | true | true |
| W-3 | outsider lists another user's workspaces | Refused | Refused, 0 records |
| W-4 | user lists their own workspaces | Allowed | Allowed, 1 record |
| E-1 | ordinary user emits a system event | Refused | Refused (42501): system events can only be emitted by staff |
| E-2 | signed-out visitor emits a system event | Refused | Refused (42501): permission denied |
| E-3 | admin passes the staff rule for system events | Passes the rule | Passes the rule; then fails because the event store does not exist (existing defect, section 5) |
| H-1 | organisation admin marks their own webhook endpoint as verified directly | Refused | Refused (42501): permission denied |
| H-2 | organisation admin adds an already-verified webhook endpoint directly | Refused | Refused (42501): permission denied |
| H-3 | organisation member still sees their organisation's webhook endpoints | Allowed | Allowed, 1 record |
| F-1 | user registers a file as already scanned clean | stored as pending | pending |
| F-2 | user marks their own file as scanned clean afterwards | Refused | Refused (42501) |
| F-3 | file scanner marks the file clean | clean | clean |
| A-1 | user approves a step of a run they started themselves | Refused | Refused (42501): the person who started a workflow run cannot approve it |
| A-2 | a different assigned approver approves a step | Allowed | Allowed |
| A-3 | user rejects a step of their own run | Allowed | Allowed |
| A-4 | approval service records the run's own starter as approver | Refused | Refused (42501) |
| A-5 | approval service records a different person as approver | Allowed | Allowed |
| B-1 | user posts a comment already marked approved | stored as pending | pending |
| B-2 | user approves their own comment afterwards | stays pending | pending |
| B-3 | user edits their comment and marks it approved in the same change | stays pending | pending |
| B-4 | admin approves the comment | approved | approved |
| K-1 | user raises the request limit and scope of their own API key | limit stays 60 | 60 |
| K-2 | user renames their own API key | Allowed | Allowed |
| L-1 | user back-dates a run record so it falls outside the daily limit | stamped with the current time | current time |
| T-1 | signed-out visitor reads the security test results | Refused | Refused (42501) |

The first attempt of this change failed its own tests on 6 of 48 and was cancelled before anything was saved. One was a real flaw in the new rule (a visitor's lookup returned "unknown" instead of "no"; corrected). The others exposed two existing defects (section 5).

### 3.2 Live requests to the deployed backend (signed-out visitor)

| Request | Expected | Result |
|---|---|---|
| Run the category analytics rollup, no sign-in / visitor key | Refused | 401 / 401 |
| Read execution engine health, no sign-in / visitor key | Refused | 401 / 401 |
| Passkey sign-in options for the owner's email address | No account details | 200 with a challenge only; no passkey identifiers |
| AI chat with a system turn, visitor key | Refused | 401 |
| AI run, visitor key | Refused | 401 |
| Send email, visitor key | Refused | 401 |
| File download, visitor key | Refused | 401 |
| Checkout, visitor key | Refused | 401 |
| Workflow approval, visitor key | Refused | 401 |
| Ask whether the owner is Super Admin | false | false |
| Ask whether the owner holds admin access | false | false |
| Ask whether the owner is support staff | false | false |
| Ask about organisation membership | Refused | 401 permission denied |
| Emit a system event | Refused | 401 permission denied |
| Read the security test results | Refused | 401 permission denied |
| Change a webhook endpoint | Refused | 401 permission denied |
| Tool list, public feature switches, blog posts, leaderboard | Allowed | 200 (all four) |

### 3.3 Other checks

- Server rule tests: 47 of 47 passed (10 new: two-factor level, conversation ending, verified labels, visit sessions, own-run approval, upload size, grant expiry, run recording).
- Signed-out pages after the changes: home, tools, Merge PDF, Blog, Leaderboard, Image Upscaler all opened; 0 refused backend calls; 0 page errors.
- App build after the changes: OK.

### 3.4 Not Tested

- The changed handlers with a real signed-in session (AI chat and runs, AI gateway, admin email, approval, upload, download). Their decisions are unit-tested and the database side is tested above; the full signed-in request was not sent.
- Visit tracking and monitoring intake with live writes: not sent, to avoid leaving test rows in the analytics data. The label and session rules are unit-tested.
- Admin screens after the change (Category insights "run rollup", Execution engine health). Both send the admin's sign-in, which the handlers now require; read in code, not opened.
- Passkey sign-in end to end (0 passkeys are registered).

## 4. The 15 warnings still open

| Finding | Status | Why |
|---|---|---|
| AI runs accept caller-selected assistant roles | Tightened | A chat needs the earlier replies sent back. System and tool turns are refused and the last turn must be the caller's |
| Any signed-in user can choose AI run message roles | Tightened | Same |
| Heavy AI runs accept caller-selected message roles | Tightened | Same |
| Any platform admin can change the AI's instructions | Tightened | An admin feature; now also needs a two-factor session |
| Any platform administrator can set AI gateway instructions | Tightened | Same |
| Any platform admin can email arbitrary people | Tightened | An admin feature (stored templates only); now also needs a two-factor session |
| Any signed-in user can make your agents fetch websites | Tightened | Only agents an admin gave the web tool. Private addresses in every spelling and redirects are now refused; there is no list of allowed sites |
| Anyone with a download link can keep accessing a revoked file | Tightened | A link cannot be recalled once issued; it now lasts 60 seconds instead of 300 |
| Upload tokens do not enforce the claimed file size or type | Partly fixed | Size is now measured and enforced when the upload is completed. File type is not restricted (the feature accepts any file type) |
| Admins can trigger requests to arbitrary public URLs | Left as designed | This is the webhook address check: organisation admins only, public addresses only, 8 KB limit |
| Any workspace admin can invite arbitrary people | Left as designed | Inviting by email is the feature; limited to workspace owners and admins |
| Any workspace admin can invite extra teammates on the free plan | Left as designed | All features are free in this phase; 5 seats per workspace |
| Anyone can skew private monitoring totals | Left as designed | Signed-out pages must be able to report errors; the totals are counts only |
| Anyone can confirm someone else's newsletter signup | Requires Decision | Sign-up shows the confirmation link on screen instead of emailing it. Fixing it needs a real confirmation email |
| Anyone can view other users' reputation | Requires Decision | The public leaderboard page shows names and points by design (0 entries today) |

## 5. Unexpected findings (not changed)

1. System events have never been stored. The table they are written to does not exist, so every emit fails, silently on the admin, content and compliance screens. Forged events were therefore not possible, and real ones were never recorded either. Requires Decision: create the store or remove the calls.
2. Blog comments cannot be posted. All 8 blog posts name an author who is not an account, and the "new comment" notice to that author fails, which cancels the comment. 0 comments exist. A small correction would skip the notice when the author is not an account. Requires Decision.
3. AI runs failed after a successful model call. Both run handlers used a pattern that crashes at the moment the usage is recorded (0 runs are recorded). Corrected in the lines that were being changed anyway.
4. The audit archive job contains the same crash pattern right before it deletes the archived audit entries. Not changed: correcting it would let a scheduled job start deleting records, which needs approval. Not Tested whether it is failing today.
5. Seventeen type errors already existed in the AI handlers' use of their library; none come from this work and they do not stop deployment.

Impact on existing behaviour:
- asifvy1@gmail.com (admin, no two-factor): account and role unchanged. Admin powers in the AI gateway and admin email sending now need a two-factor session; the screens that use them already required it.
- Passkey sign-in now relies on passkeys saved on the device. None are registered today.
- Tool health checks treat a redirect as unhealthy.
- A download link must be used within 60 seconds.

## 6. Same-rule sweep

Rule 1: nobody looks up another person's role, permission or membership.
- Checked every database function a browser can call that takes a person's id (14). Fixed 8. Unchanged: the two admin actions and role assignment (they act as the caller and check it), the public profile (public by design), newsletter confirm and unsubscribe (token based).
- Noted: workspace seat counts can be read by any signed-in user who knows a workspace id (a number, no names). Left; it is used by the seat rule.

Rule 2: a handler anyone can reach checks the caller before privileged work.
- The Stage 1 read of all 114 handlers found 3 without a check. Two are now admin only; monitoring intake stays open by design with verified labels.

Rule 3: who a record belongs to is never taken from the request.
- Checked every handler that stores a user, organisation or tenant label from a request: visit tracking and monitoring intake (fixed); notification send (server only), webhook management and workspace invites (check the caller's role first) follow the rule.

Rule 4: the server never contacts an internal address on someone's behalf.
- Checked every outgoing request (19 places). 9 went to saved or user-supplied addresses without the guard: all now use it. The rest go to fixed service addresses or already used the guard.

Rule 5: a conversation sent to a model carries no caller-written instructions.
- Checked all 11 handlers that call a model: 4 take a caller's conversation (fixed); the others build the conversation themselves.

Rule 6: links to private files.
- Checked all 7 places that issue links. The two that visitors or grantees reach are now 60 seconds and check expiry. The others are owner or admin links (scanner 15 minutes, compliance bundle 1 hour, data export 5 minutes): left.

Rule 7: admin powers need two-factor.
- 34 handlers decide "is admin" from the role alone. Two were scan findings and are tightened. Extending this to all of them (and to the 146 admin tables from Stage 2A) is one decision, still open, because it changes what asifvy1@gmail.com can do.

## 7. Waiting for the owner

1. Two-factor for every admin action (34 handlers and 146 tables).
2. Newsletter: send a real confirmation email, or leave as is.
3. Leaderboard: keep public, limit to signed-in users, or hide.
4. System events store: create it or remove the calls.
5. Blog comments: apply the small correction or leave.
6. Audit archive job: correct it (it will then archive and delete old audit entries as designed) or leave.
7. From earlier: scheduled-task history, asifvy1@gmail.com two-factor or role, publishing.

Remaining stages: 2C scheduled tasks, 2D catalogue, 2E free access, 2F licences page, 2G regression, 2H final deliverables.
