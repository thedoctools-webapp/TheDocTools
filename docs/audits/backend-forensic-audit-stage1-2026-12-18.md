# The DocTools - Backend Forensic Audit, Stage 1 (read-only discovery)

Date: 18 December 2026 | Scope: brief "Complete Backend Forensic Audit, Security Assessment, Architecture Modernization and Controlled Rebuild", sections 3 to 9 and 18.
Nothing was changed, deleted, rescheduled or published during this stage. Every figure below was measured today unless a date is given.
Status labels: Verified | Passed | Failed | Partially Verified | Not Tested | Requires Approval.

Companion file: `backend-audit-table-inventory.csv` (all 385 tables: rows, size, keys, constraints, indexes, access rules, triggers, visitor grants, whether app code refers to it).

## 1. Executive summary

- The 355 tools run in the browser and do not depend on the backend. No tool file is stored: all 9 storage buckets hold 0 objects. (Verified)
- The backend is far larger than its use. 385 tables, 404 database functions, 271 triggers, 660 access rules, 1,037 indexes and 113 server handlers serve 4 accounts and 2,057 records in total. 300 of 385 tables are empty.
- The database is 628 MB. 584 MB (93%) is scheduled-task history (about 700,000 records). All application data together is 16 MB.
- That history is also the main performance cost: writing one history record averages 1.1 s and updating it 2.8 s, and it happens for every scheduled run.
- No critical security finding is open. 19 warnings remain from the 15 December deep scan (reviewed, tightened or accepted on 16 December); that scan predates this week's fixes and is marked not up to date.
- Open high-priority items: one scheduled task refused on every run, one administrator account without two-step verification, the Team page unable to add or remove members, and three credential schemes for scheduled callers.
- Recommendation: do not rebuild from scratch. Keep the working core, repair the scheduled-task layer, then retire unused modules in small, reversible, approved steps.

## 2. Existing system architecture (A. What currently exists)

```text
Browser (React, Vite, TypeScript)
  355 tools: all processing on the device (pdf-lib, PDF.js, Tesseract, libheif, SheetJS ...)
  256 routes, 223 page files, 2,098 source files, 195 test files
        |                                   |
        | Data API (row access rules)       | 113 server handlers (Deno)
        v                                   v
Lovable Cloud database (PostgreSQL 17.6) <--- service-role calls
  public: 385 tables, 5 views, 404 functions (223 run with owner rights), 271 triggers
  auth: 4 accounts | storage: 9 buckets, 0 objects | vault | realtime
        ^
        | 24 scheduled tasks (pg_cron) -> SQL, or HTTP via pg_net to handlers
        v
Outside services referenced in code: Lovable AI gateway, Resend (email), Twilio,
Stripe / PayPal / Paddle (inactive, pages hidden), external object storage, log drain
```

Inventory:

| Area | Measured |
|---|---|
| Database size | 628 MB (cron 584 MB, public 16 MB, net 3.5 MB, auth 1.5 MB) |
| Tables / empty / with data | 385 / 300 / 85 (2,057 records in total) |
| Largest application tables | tools 382, error_reports 352, web_vitals_events 164 |
| Tables never named in app or handler code | 74 (56 of them empty) |
| Access rules | 660; row security on for 385 of 385 tables; 5 tables have no rule (service only) |
| Functions with owner rights | 223; all pin their search path; 54 executable by visitors |
| Indexes | 1,037; 398 never used (4.3 MB); 18 duplicate sets; 215 of 435 foreign keys without a supporting index |
| Accounts | 4 (super admin 1, admin 2 role rows, 0 unconfirmed); two-step verification on 1 account |
| Storage | 9 buckets, none public by listing, 0 objects, 17 storage rules |
| Server handlers | 113, plus 60 shared modules; 49 skip the platform token check and verify in code |
| Scheduled tasks | 24 (23 active, 1 paused) |
| Migrations | 172 platform migrations, 37 project migration files |
| Connections | 18 of 60 in use; cache hit 99.87%; 0 long transactions; 0 deadlocks; 0 invalid indexes |
| Extensions | pg_cron, pg_net, pg_graphql, pg_trgm, pgcrypto, vector, vault, pg_stat_statements, uuid-ossp |

## 3. B. What is working correctly

| Item | Status |
|---|---|
| Row security enabled on every public table | Verified |
| No access rule lets visitors write without a condition | Verified |
| Every owner-rights function pins its search path | Verified |
| No service key or private key in browser code | Verified (search of `src`) |
| Only 3 backend values are shipped to the browser (address, publishable key, project id) | Verified |
| No user file stored anywhere | Verified (0 objects) |
| Super Admin account: confirmed email, two-step verification on | Verified 18 Dec |
| Notification task on its managed 5-minute schedule | Partially Verified: 44 accepted, 0 refused, about 20 exceeded the 5-second wait in 6 hours |
| Upload type list, size limits, private-address guard, per-visitor request limits | Verified 16 Dec as a visitor |
| Shared-file links at `/share/:token`, short links at `/s/:code` | Verified 17 Dec (missing-link path live, others with stand-in responses) |
| 355 tools open and run on desktop, tablet, phone | Verified 15 Dec; not re-run today |
| Database health: cache hit, connections, no bloat signals outside task history | Verified |

## 4. Findings register

No Critical finding is open.

### High

| ID | Component | Evidence | Root cause | Impact | Recommendation | Status |
|---|---|---|---|---|---|---|
| BA-01 | Scheduled-task history | 584 MB of 628 MB; about 700,000 records; history insert averages 1,105 ms over 20,154 calls, update 2,806 ms over 6,168 calls | No retention on task history; two tasks ran every minute for months | Slows every scheduled run, dominates backups and storage cost | Delete records older than 7 days in batches, then add a nightly retention step | Requires Approval (cannot be undone) |
| BA-02 | `execution-rollout-guard-5m` | 14 of 14 runs in the last 6 hours answered 401 "Unauthorized" | Task still sends a retired credential | Automatic rollback of a bad tool rollout would not happen. Today no tool execution uses it, so no live effect | Recreate as a managed schedule (same method as the notification task), pause the old one | Requires Approval |
| BA-03 | 11 report and roll-up tasks | Same calling scheme as BA-02; run daily to monthly, so no run seen in the retained 6-hour response window | Same as BA-02 | Reports and roll-ups may be silently refused | Check each on its next run, then migrate the refused ones | Not Tested |
| BA-04 | Administrator access | Two-step verification on 1 account; about 146 admin tables accept direct changes from an admin sign-in without it | Screens enforce it, table rules do not | A stolen admin password without the second step can change admin data directly | Require it in table rules once asifvy1@gmail.com has it set up | Requires Approval (owner decision of 15 Dec keeps this open) |
| BA-05 | Team page (workspace members) | Access rule on `workspace_members` refers to itself; every add, change or remove is refused | Self-referring rule; page also saves a status the table rejects | Feature unusable for everyone | Replace the rule with an owner-rights membership check, send invites through the handler | Requires Approval |
| BA-06 | Scheduled-caller credentials | Three schemes in code: `_shared/cron-auth.ts`, `_shared/cronAuth.ts`, and a pump secret used by 4 handlers | Layers added over time, never unified | Direct cause of BA-02 and BA-03; easy to break again | One guard for every scheduled handler, managed schedules only | Open |

### Medium

| ID | Component | Evidence | Impact | Recommendation | Status |
|---|---|---|---|---|---|
| BA-07 | Unused platform modules | 300 empty tables; 74 tables never named in code; modules for CRM, support desk, payments ledger, marketplace, SCIM, OAuth server, FinOps, DR drills with 0 records | Large attack surface, slow admin tooling (schema listing averages 3.5 s), hard to maintain | Classify each module keep / park / retire; retire only with approval and a backup | Open |
| BA-08 | Outgoing-request cleanup | Largest consumer of database time: 14,689 calls averaging 5,166 ms (75,877 s total) | Root cause not confirmed; table has 326 rows and 12,082 full scans, so lock waits or bloat are likely | Recheck after BA-01; fewer HTTP schedules reduce it | Partially Verified |
| BA-09 | Webhook fan-out | `enqueue_webhook_deliveries_from_outbox` averages 1,274 ms over 6,624 calls while the outbox is empty | Wasted work every 5 minutes | Return early when nothing is waiting; recheck after BA-01 | Open |
| BA-10 | Notification task timing | About 20 of 66 runs in 6 hours exceeded the 5-second wait | Outcome of those runs is unknown to the scheduler | Raise the wait, record each run's result in a small run log | Open |
| BA-11 | Visitor grants | Visitor role holds insert permission on 249 tables and read on 104; 42 rules allow visitor writes, 115 visitor reads | Access rules are the only barrier; one loose rule exposes a table | Remove grants from tables visitors never use | Open |
| BA-12 | Owner-rights functions open to visitors | 54 executable by visitors; 11 have no caller check. Of 4 read in full, 3 are trigger functions and `get_underperforming_categories` returns category statistics to anyone. The other 7 look like trigger functions by name; not read | Minor data exposure; unnecessary surface | Revoke visitor execution on trigger and admin functions | Partially Verified |
| BA-13 | Input checks in handlers | 19 of 113 handlers use schema validation; the rest check by hand | Inconsistent rejection of bad input | One shared request parser with size cap and schema | Not Tested per handler |
| BA-14 | Dangling references | Code calls 4 handlers that do not exist (`file-virus-scan-callback`, `notify-push`, `seo-engine`, `track`) and names 8 tables not present in `public` (`compliance`, `dsr`, `executions`, `openapi_specs`, `service_logs`, `service_slos`, `tool`, `tool_usage`; some may be storage folders, not confirmed) | Those paths fail when reached | Trace each; fix or remove the caller | Open |
| BA-15 | Known broken paths (found earlier, unchanged) | Three-value search log function fails on every call; blog comments fail; audit-archive task crashes before its delete step; system-events store missing; newsletter confirmation by link only | Features silently not working | Repair individually | Requires owner decision (asked 15 to 16 Dec) |
| BA-16 | Security scan currency | Deep scan of 15 Dec: 19 warnings, 0 critical, marked not up to date; quick scan: 1 warning, 1 informational | No scan covers the 16 to 17 Dec changes | Run a fresh deep scan before sign-off | Open |

### Low and informational

| ID | Component | Evidence | Recommendation |
|---|---|---|---|
| BA-17 | Indexes | 398 unused (4.3 MB), 18 duplicate sets, 215 foreign keys without an index | Clean up with module retirement; no effect at 2,057 records |
| BA-18 | Buckets without a type list | `tool-screenshots`, `project-files`, `media`, `audit-archives` accept any type (all empty) | Add type lists |
| BA-19 | Page security header | Scripts allow inline and eval | Needed by some in-browser engines; tighten per route later |
| BA-20 | Payment code | Stripe, PayPal, Paddle keys referenced by 2 handlers; pages hidden | Keep inactive; no payment work without approval |
| BA-21 | Background refresh | 26 source files poll on a timer; 3 use live channels | Measure, then lengthen intervals |
| BA-22 | Handlers with no caller named in code | 47 (mostly scheduled or protocol endpoints) | Confirm each has a schedule or outside caller; retire the rest |
| BA-23 | Tables with row security and no rule | `ai_workflow_queue`, `oauth_dpop_nonces`, `webhook_pending_events`, `oauth_refresh_tokens`, `oauth_par_requests` | Correct as is: service-only |

## 5. D to H in short

- D. Insecure: BA-04, BA-11, BA-12, and the 19 accepted scan warnings (AI conversation roles, administrator-sent email and webhooks, invitations, public monitoring submissions, 15-second download links after revocation, newsletter confirmation).
- E. Inefficient: BA-01, BA-08, BA-09, BA-10, BA-17, BA-21.
- F. Redesign: scheduled-task layer (one credential, managed schedules, a small run log with retention); workspace membership rules; one request parser for handlers.
- G. Preserve: all 355 tools and their URLs, on-device processing, the tool catalogue, accounts and roles, role and permission tables, access rules, the 16 December protections, site settings, blog and docs content, the 27 archived tool records.
- H. Remove, only with approval and never as a first step: old task history (BA-01); the paused notification task; later, modules confirmed unused (BA-07).

## 6. I. Recommended target architecture

```text
Browser tools (unchanged, on device)
      |
Data API with row rules  <- visitor grants only where a public page needs them
      |
Handlers: one shared entry (size cap -> schema check -> caller check -> request limit -> structured log)
      |
Database: core modules only (catalogue, accounts and roles, content, feedback, telemetry, files, notifications)
      |
Scheduler: managed HTTP schedules, one credential, run log table with 30-day retention, alert on 3 refusals
```

No new service is needed. No file processing moves to the server.

## 7. J and L. Phased roadmap, complexity, dependencies

| Phase | Work | Complexity | Depends on | Approval |
|---|---|---|---|---|
| 1 | Scheduled tasks: repair rollout guard, check the 11 report tasks, one credential guard, run log | Medium | None | Yes (schedule changes) |
| 2 | Task history: delete older than 7 days in batches, add retention | Low | Backup confirmed; Phase 1 preferred first | Yes (irreversible) |
| 3 | Access tightening: visitor grants, function execution, two-step verification in table rules | Medium | Second admin sets up two-step verification | Partly |
| 4 | Repairs: Team page, search log function, blog comments, audit archive, dangling references | Medium | None | Team page yes |
| 5 | Handler standardisation: shared parser and validation across 113 handlers, in groups | High | Phase 1 | No, reversible |
| 6 | Module review: keep / park / retire for the 300 empty tables and their handlers | High | Phases 1 to 4; owner decisions per module | Yes per module |
| 7 | Verification: fresh deep scan, full test run, all 355 tools on three sizes, signed-in flows | Medium | All above | No |
| 8 | Publish and monitor | Low | Phase 7 | Yes |

## 8. K. Backup and rollback

- A recoverable backup could not be confirmed from this workspace. Not Tested. Before Phase 2 or 6, export the data from More -> Database -> Manage -> Settings -> Export data.
- Every schema change goes in a migration with a written reverse step. Tables are parked (grants removed) before any removal.
- Schedules are paused, not deleted, when replaced.
- Deleting task history has no reverse step; nothing in the app reads it.

## 9. Not covered in this stage

| Item | Status |
|---|---|
| Each of 113 handlers exercised with valid, invalid, unauthorised and repeated requests | Not Tested |
| Signed-in flows on screen (upload, share, admin pages, passkeys) | Not Tested |
| Load testing | Not Tested (must not run against the live database) |
| Per-task last success, duration and failure rate | Not Tested: scheduler internals are not readable from here; only the last 6 hours of HTTP responses are retained |
| Each of 660 access rules read individually | Partially Verified (structural checks today, targeted reviews 15 to 16 Dec) |
| Secret values and rotation dates | Not Tested (names only were listed) |
| Full test suite and 355-tool browser run today | Not Tested today; last passed 15 to 16 Dec |
| Published site | Not Tested; it still runs the version from before the 15 to 17 Dec changes |
