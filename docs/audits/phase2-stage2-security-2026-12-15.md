# Phase 2 | Stage 2A: critical security fixes

Date: 15 December 2026. Baseline: the Stage 1 audit and the deep scan of the same day (47 findings: 5 critical, 42 warnings).

Scope of this stage: the 5 critical findings, the Super Admin restriction, and a same-rule sweep. No tool was changed. No record, account, role, password or schedule was changed or deleted. Nothing was published.

Status words: Fixed and tested, Open, Not Tested, Requires Approval.

## 1. What changed

| # | Critical finding | Fix | Status |
|---|---|---|---|
| 1 | Organisation admin could give themselves platform-wide access | The role-binding table now refuses, for organisation admins, anything other than an organisation-level role inside their own organisation. Enforced by a database guard that also covers the assign function. Organisation admins can no longer create platform-wide roles | Fixed and tested |
| 2 | Admin could read alert webhook secrets without two-factor | The table rule now requires the admin role and a two-factor session for every read and write | Fixed and tested |
| 3 | SCIM token could list users outside its organisation | The old endpoint kept one user list for all organisations. It is retired and answers "410 Gone" without reading data. The newer endpoint (`scim-v2`) was read line by line: every query is limited to the token's organisation. The admin screen now shows the newer address | Fixed and tested (old endpoint); `scim-v2` read, not exercised with a real token (0 tokens exist) |
| 4 | Editor could change public redirects without the extra verification | The editor check used by all SEO tables (redirects, templates, documents, entities, content chunks, audits, issues, robots rules) now requires a two-factor session | Fixed and tested on redirects; same rule covers the other 7 tables (read, not individually tested) |
| 5 | Signed-in user could share another user's file | A stored file record and every version must point inside the owner's own folder (database guard, applies to the file service too). Users can read their versions but no longer write them. Restore, share-create, share-download and the file scanner refuse a path outside the owner's folder | Fixed and tested |
| - | Granting Super Admin | Only an existing Super Admin can grant, change or remove the super_admin role, in both role systems. Other admins are refused | Fixed and tested |

## 2. Unexpected findings and impact

1. Role assignment was already broken. The notice written after each assignment named fields that do not exist, so every assignment failed (which is why 0 assignments exist). Found because the "allowed" tests failed. Corrected to the real fields; the notice content is otherwise unchanged.
2. Admin sign-ins without two-factor. The admin screens already refuse an admin who has not passed two-factor. The same sign-in is now also refused by the database for alert channels, SEO editing, site settings, tool AI settings, tool feature switches and the signing-key list. asifvy1@gmail.com (admin, no two-factor) keeps its role and account unchanged; it could not open these screens before either.
3. The old SCIM address no longer works. No token exists, so nobody was using it.
4. File version records are read-only for users. The app only reads them; the file service writes them.
5. The private signing key can no longer be read through the app by anyone, including admins. The admin screen never showed it.

## 3. Test evidence

Method: each test acts as a specific kind of user (ordinary user, organisation admin, editor, admin without two-factor, admin with two-factor, Super Admin) inside the live database, with that user's identity and two-factor level, and attempts the action. Every refused case has an allowed counterpart so a test cannot pass by blocking everyone. Test data is undone when the run ends; nothing is left behind (verified: 0 test organisations, alert channels, redirects, files or role changes remain). The migration cancels itself if any test fails. Results are stored in the `security_test_runs` table.

These are simulated sign-ins, not real browser sessions with real test accounts. Live requests were additionally sent to the deployed backend as a signed-out visitor (section 3.3).

### 3.1 Critical findings and Super Admin: 33 of 33 passed

| Test | Who tries what | Expected | Result |
|---|---|---|---|
| C1-1 | org admin writes a platform-wide super_admin binding directly | Refused | Refused (42501): only a super admin may grant or change the super_admin role |
| C1-2 | org admin assigns super_admin through the assign function | Refused | Refused (P0001): forbidden: organization admins may assign only organization-scoped roles |
| C1-3 | org admin assigns a role in another organisation | Refused | Refused (42501): forbidden: organization admins may assign only organization-scoped roles in their own organization |
| C1-4 | org admin binds the super_admin role under an organisation label | Refused | Refused (42501): only a super admin may grant or change the super_admin role |
| C1-5 | org admin creates a platform-wide role | Refused | Refused (42501): new row violates row-level security policy for table "authz_roles" |
| C1-6 | org admin assigns an organisation role in their own organisation | Allowed | Allowed: records=1 |
| C1-7 | admin who is not super admin assigns super_admin | Refused | Refused (42501): only a super admin may grant or change the super_admin role |
| C1-8 | super admin assigns super_admin | Allowed | Allowed: records=1 |
| C1-9 | org admin ends up with the view-all-organisations permission | Refused | Refused: 0 records returned or changed |
| C2-1 | admin without two-factor reads alert secrets | Refused | Refused: 0 records returned or changed |
| C2-2 | admin without two-factor adds an alert channel | Refused | Refused (42501): new row violates row-level security policy for table "admin_alert_webhooks" |
| C2-3 | admin without two-factor redirects an alert channel | Refused | Refused: 0 records returned or changed |
| C2-4 | ordinary user reads alert secrets | Refused | Refused: 0 records returned or changed |
| C2-5 | admin with two-factor reads alert channels | Allowed | Allowed: records=1 |
| C4-1 | editor without two-factor adds a redirect | Refused | Refused (42501): new row violates row-level security policy for table "seo_redirects" |
| C4-2 | editor without two-factor changes a redirect | Refused | Refused: 0 records returned or changed |
| C4-3 | editor without two-factor deletes a redirect | Refused | Refused: 0 records returned or changed |
| C4-4 | ordinary user adds a redirect | Refused | Refused (42501): new row violates row-level security policy for table "seo_redirects" |
| C4-5 | editor with two-factor adds a redirect | Allowed | Allowed: records=1 |
| C5-1 | user adds a version of their file that points at another user's stored file | Refused | Refused (42501): permission denied for table file_versions |
| C5-2 | user repoints an existing version at another user's stored file | Refused | Refused (42501): permission denied for table file_versions |
| C5-3 | user registers a file record that points into another user's folder | Refused | Refused (42501): file storage path must be inside the owner's own folder |
| C5-4 | user registers a file record in a storage area not meant for user files | Refused | Refused (42501): file storage path must be inside the owner's own folder |
| C5-5 | user reads the versions of their own file | Allowed | Allowed: records=1 |
| C5-6 | user reads the versions of another user's file | Refused | Refused: 0 records returned or changed |
| C5-7 | file service itself tries to store a version pointing at another user's file | Refused | Refused (42501): file version path must be inside the file owner's own folder |
| C5-8 | file service stores a version inside the owner's folder | Allowed | Allowed: records=1 |
| SA-1 | ordinary user gives themselves the admin role | Refused | Refused (42501): new row violates row-level security policy for table "user_roles" |
| SA-2 | admin gives themselves super_admin | Refused | Refused (42501): only a super admin may grant, change or remove the super_admin role |
| SA-3 | admin changes their own role into super_admin | Refused | Refused (42501): only a super admin may grant, change or remove the super_admin role |
| SA-4 | admin removes the Super Admin's super_admin role | Refused | Refused (42501): only a super admin may grant, change or remove the super_admin role |
| SA-5 | admin grants an ordinary staff role | Allowed | Allowed: records=1 |
| SA-6 | super admin grants super_admin | Allowed | Allowed: records=1 |

### 3.2 Same-rule sweep: 17 of 17 passed

| Test | Who tries what | Expected | Result |
|---|---|---|---|
| K-1 | admin without two-factor lists signing keys | Refused | Refused: 0 records returned or changed |
| K-2 | admin with two-factor reads the private signing key | Refused | Refused (42501): permission denied for table oauth_signing_keys |
| K-3 | admin with two-factor reads every field of a signing key | Refused | Refused (42501): permission denied for table oauth_signing_keys |
| K-4 | admin with two-factor lists signing keys (admin screen fields) | Allowed | Allowed: records=1 |
| K-5 | ordinary user lists signing keys | Refused | Refused: 0 records returned or changed |
| K-6 | admin changes a signing key directly | Refused | Refused (42501): permission denied for table oauth_signing_keys |
| S-1 | admin without two-factor changes site settings | Refused | Refused: 0 records returned or changed |
| S-2 | admin without two-factor reads a secret setting | Refused | Refused: 0 records returned or changed |
| S-3 | ordinary user reads a setting marked both public and secret | Refused | Refused: 0 records returned or changed |
| S-4 | ordinary user reads a public setting | Allowed | Allowed: records=1 |
| S-5 | admin with two-factor reads a secret setting | Allowed | Allowed: records=1 |
| S-6 | admin with two-factor changes a site setting | Allowed | Allowed: records=1 |
| S-7 | ordinary user changes site settings | Refused | Refused: 0 records returned or changed |
| T-1 | admin without two-factor adds a tool AI setting | Refused by the access rule | Refused (42501): new row violates row-level security policy for table "tool_ai_configs" |
| T-2 | admin with two-factor passes the access rule for tool AI settings (the empty test row is then refused for missing fields) | Passes the access rule | Refused (23502): null value in column "tool_id" of relation "tool_ai_configs" violates not-null constraint |
| T-3 | admin without two-factor adds a tool feature switch | Refused by the access rule | Refused (42501): new row violates row-level security policy for table "tool_feature_flags" |
| T-4 | admin with two-factor passes the access rule for tool feature switches (the test row is then refused for naming no real tool) | Passes the access rule | Refused (23503): insert or update on table "tool_feature_flags" violates foreign key constraint "tool_feature_flags_tool_id_fkey" |

### 3.3 Live requests to the deployed backend (signed-out visitor)

| Request | Expected | Result |
|---|---|---|
| Old SCIM endpoint, list users, with a made-up token | Refused | 410 Gone |
| Old SCIM endpoint, create user, with a made-up token | Refused | 410 Gone |
| New SCIM endpoint, list users, with a made-up token | Refused | 401 Invalid token |
| Restore a file version, no sign-in | Refused | 401 |
| Restore a file version, visitor key only | Refused | 401 |
| Create a share link, no sign-in / visitor key only | Refused | 401 / 401 |
| Download with a made-up share token | Refused | 404 invalid token |
| Read alert channels, role bindings, file versions, signing keys, redirects, user roles | Refused | 401 permission denied (all six) |
| Add a redirect | Refused | 401 |
| Add a platform-wide role binding | Refused | 401 authentication required |
| Grant super_admin | Refused | 401 |
| Read public site settings | Allowed | 200 with the public settings |
| Read the tool list | Allowed | 200 |

Server-side unit tests for the shared security helpers: 37 of 37 passed. App build after the changes: OK. Signed-out pages checked in a browser after the changes: home, tools, Merge PDF, Image Upscaler, HEIC to JPG (see the run log).

### 3.4 Not tested

- Real sign-ins with real test accounts through the browser (question asked; awaiting your choice).
- The file restore and share handlers with a signed-in owner and a tampered record: the database now refuses to store such a record (C5-1 to C5-7), and the handlers' path check is the same tested helper, but the full signed-in call was not made.
- `scim-v2` with a real organisation token.
- Admin screens after the change (need a two-factor admin sign-in).

## 4. Same-rule sweep

Rule A: a secret or a two-factor-gated admin area must be protected by the database rule, not only by the screen.
- Fixed: signing keys (private key unreadable; list needs two-factor), site settings (an older rule bypassed two-factor; a setting marked secret is never public), tool AI settings, tool feature switches.
- Read and left: webhook subscription secrets (server only), notification provider key names (names, not secrets), payment provider references (references only; billing inactive), organisation webhooks (each organisation manages its own).
- Open, Requires Approval: 146 admin tables accept a change from an admin sign-in without two-factor when called directly. Closing this everywhere is one change, but it means an admin without two-factor can do nothing as admin until two-factor is set up, which is a change to asifvy1@gmail.com's requirements.

Rule B: only a Super Admin grants platform-wide power.
- Checked: every database function that writes roles (7). `admin_set_user_role` and `authz_assign_role` are covered by the new guards; `authz_revoke_role` and sign-up functions do not grant.
- Open (noted): an admin who is not Super Admin can still manage the list of what each role may do. Tightening that to Super Admin only is a product decision.

Rule C: a link is only issued for a file inside its owner's folder.
- Checked every place that issues links: file download (already checked), file share download (fixed), file scanner (fixed), execution results (already checked), privacy export (owner or admin only), compliance bundle (fixed path), tool screenshots (admin only).

Rule D: a directory token only touches its own organisation.
- Checked: `scim-v2` users and groups (every query scoped; group members validated), token issuing (organisation admin of that organisation only).

## 5. All 47 findings

| # | Finding | Level | Status |
|---|---|---|---|
| 1 | Any organization admin can give themselves platform-wide access | Critical | Fixed and tested (C1-1 to C1-9) |
| 2 | Any signed-in admin can read alert webhook secrets | Critical | Fixed and tested (C2-1 to C2-5) |
| 3 | Any signed-in editor can change public search redirects | Critical | Fixed and tested (C4-1 to C4-5) |
| 4 | Any signed-in user can share another user's file | Critical | Fixed and tested (C5-1 to C5-8, live 401) |
| 5 | SCIM token can list users outside its organization | Critical | Fixed and tested (old endpoint retired, live 410) |
| 6 | AI chat accepts caller-selected message roles | Warning | Open (Stage 2B) |
| 7 | AI runs accept caller-selected assistant roles | Warning | Open (Stage 2B) |
| 8 | Admins can trigger requests to arbitrary public URLs | Warning | Open (Stage 2B) |
| 9 | An admin or approver can approve their own workflow runs | Warning | Open (Stage 2B) |
| 10 | Any organization admin can bypass webhook verification | Warning | Open (Stage 2B) |
| 11 | Any platform admin can change the AI's instructions | Warning | Open (Stage 2B) |
| 12 | Any platform admin can email arbitrary people | Warning | Open (Stage 2B) |
| 13 | Any platform administrator can set AI gateway instructions | Warning | Open (Stage 2B) |
| 14 | Any signed-in user can approve their own blog comments | Warning | Earlier guard in place; not yet attack-tested (Stage 2B) |
| 15 | Any signed-in user can bypass AI request limits | Warning | Open (Stage 2B) |
| 16 | Any signed-in user can check another user’s organization role | Warning | Open (Stage 2B) |
| 17 | Any signed-in user can check another user’s workspace membership | Warning | Open (Stage 2B) |
| 18 | Any signed-in user can check other users’ roles | Warning | Open (Stage 2B) |
| 19 | Any signed-in user can choose AI run message roles | Warning | Open (Stage 2B) |
| 20 | Any signed-in user can enqueue system events | Warning | Open (Stage 2B) |
| 21 | Any signed-in user can make your agents fetch websites | Warning | Open (Stage 2B) |
| 22 | Any signed-in user can raise their API request limit | Warning | Earlier guard in place; not yet attack-tested (Stage 2B) |
| 23 | Any signed-in user can run admin-only draft prompts | Warning | Open (Stage 2B) |
| 24 | Any signed-in user can send forged notices to integrations | Warning | Open (Stage 2B) |
| 25 | Any signed-in user can share unscanned files | Warning | Open (Stage 2B) |
| 26 | Any workspace admin can invite arbitrary people | Warning | Open (Stage 2B) |
| 27 | Any workspace admin can invite extra teammates on the free plan | Warning | Open (Stage 2B) |
| 28 | Anyone can alter an anonymous visitor's tracking session | Warning | Open (Stage 2B) |
| 29 | Anyone can attach monitoring records to another account | Warning | Open (Stage 2B) |
| 30 | Anyone can change daily category analytics | Warning | Open (Stage 2B) |
| 31 | Anyone can check other users’ permissions | Warning | Open (Stage 2B) |
| 32 | Anyone can confirm someone else's newsletter signup | Warning | Open (Stage 2B) |
| 33 | Anyone can create tenant-attributed sessions | Warning | Open (Stage 2B) |
| 34 | Anyone can rewrite category analytics history | Warning | Open (Stage 2B) |
| 35 | Anyone can rewrite category analytics history | Warning | Open (Stage 2B) |
| 36 | Anyone can see another user’s passkey identifiers | Warning | Open (Stage 2B) |
| 37 | Anyone can skew private monitoring totals | Warning | Open (Stage 2B) |
| 38 | Anyone can view other users’ reputation | Warning | Open (Stage 2B) |
| 39 | Anyone with a download link can keep accessing a revoked file | Warning | Open (Stage 2B) |
| 40 | Checkout reveals inactive plan details | Warning | Open (Stage 2B) |
| 41 | Expired file grants still mint download URLs | Warning | Open (Stage 2B) |
| 42 | Heavy AI runs accept caller-selected message roles | Warning | Open (Stage 2B) |
| 43 | Public event ingestion accepts caller-chosen tenant attribution | Warning | Open (Stage 2B) |
| 44 | Public health endpoint reads owner-scoped execution data | Warning | Open (Stage 2B) |
| 45 | SCIM token can overwrite another organization's user mapping | Warning | Fixed and tested (old endpoint retired, live 410) |
| 46 | Signed-in users can check org membership | Warning | Open (Stage 2B) |
| 47 | Upload tokens do not enforce the claimed file size or type | Warning | Open (Stage 2B) |

Totals: 6 fixed and tested (5 critical, 1 warning), 2 with an earlier guard not yet attack-tested, 39 open for Stage 2B. The scanner's list will only update on its next run; a fresh deep scan is due after Stage 2B.

## 6. Remaining stages (not started)

2B remaining warnings | 2C scheduled tasks (no history deleted) | 2D catalogue | 2E free access | 2F licences page | 2G regression of all 355 tools | 2H final deliverables and deployment plan.

## 7. Requires your approval or answer

1. Test accounts: simulated only (current), temporary accounts created by me, or accounts you provide.
2. Require two-factor for every admin action at the database (146 tables). Affects asifvy1@gmail.com.
3. Scheduled-task history deletion: still on hold; a backup and recovery assessment comes with Stage 2C.
4. Publishing: nothing published. The database rules and the five server handlers (old SCIM endpoint, file restore, share create, share download, file scanner) are already live, because preview and the published site share one backend. The two admin screen edits go live only when you approve publishing.
