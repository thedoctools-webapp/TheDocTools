# DocTools | Phase 1 Complete Audit

Audit run: 2026-12-22, 14:22 to 16:09 UTC. Audit-only: no source code, database record, schema, access rule, server handler, scheduled task, URL, redirect, article or SEO tag was changed, and nothing was published. The only files added are this report, its appendices and the progress record under `docs/audits/`.

How to read results: **Verified** means I ran the check in this audit and saw the result. **Historical** means a figure from an earlier report that I did not re-measure. **Not tested** means exactly that.

Companion files:

- `phase1-tool-matrix-2026-12-22.csv`: one row for each of the 355 tools.
- `phase1-appendix-code-2026-12-22.md`: full source, dependency and build review.
- `phase1-appendix-seo-2026-12-22.md`: full SEO, article and redirect review.
- `phase1-progress.md`: progress record (done, remaining, blocked, evidence).

---

## Report 1 | Executive summary

| Area | State | One-line reason |
|---|---|---|
| Overall | Works, with real weaknesses outside the tools | The 355 tools work and stay on the device; SEO delivery, the scheduler's leftover disk use and build hygiene need work |
| Critical risks (P0) | None confirmed | No path found that exposes private data or lets a visitor take over an account |
| Tools | 300 PASS, 55 PARTIAL, 0 FAIL, 0 BLOCKED, 0 NOT TESTED | 300 tools had their real output file opened and checked; 55 were only driven to a result on screen |
| Free access | Verified | All 355 tools are marked free, 0 premium flags in the database, pricing, checkout, credits and billing pages redirect to the tool list |
| On-device processing | Verified | 0 file uploads in 355 tool runs; largest request body sent by any tool page was 0 bytes |
| Database | Healthy but oversized on disk | 629 MB, of which 584 MB is empty space left in the task-history table after the clean-up |
| Security | No critical finding; 20 warnings, 1 scanner error (by design), 1 note | Deep scan of 2026-12-22 13:59 UTC; historical 47 findings and 5 critical are no longer present |
| Front end and mobile | Good | 0 sideways scroll and 0 page errors in 3,152 Chromium checks at 8 screen sizes; 3 accessibility rule failures |
| SEO | Tool pages good, everything else weak | 119 of 474 sitemap URLs are served as the homepage shell with the homepage as canonical; unknown and retired URLs return 200 |
| Articles and redirects | Thin | 5 published articles of 254 to 406 words; docs pages are 4 to 11 words; no real (HTTP) redirect exists |

Top ten things to address before Phase 2, in order:

1. Non-tool pages (categories, converters, workflows, blog, marketing) tell search engines they are the homepage (SEO-01).
2. Retired and unknown URLs answer 200 instead of redirecting or returning 404 (SEO-02).
3. Tool pages carry two different titles, descriptions and headings: one before the page script runs, one after (SEO-03).
4. 584 MB of the 629 MB database is dead space in the task-history table (DB-01).
5. About 30% of scheduler calls hit the 5-second reply limit; work still completes (DB-02).
6. One of the two administrator accounts has no two-step verification, and most admin rules do not require it (SEC-01).
7. Newsletter sign-up can be confirmed by the person who typed the address, not its owner (SEC-02).
8. The page security policy allows inline and evaluated scripts and the site can be framed by other sites (SEC-03).
9. Build chain: stale npm lockfile used by one CI job, type checking switched off, 91 advisories in build tooling (CODE-01 to CODE-03).
10. An older copy of the site is live at `thedoctools.vercel.app` and talks to the same backend (OPS-01).

---

## Report 2 | Technical architecture

Full detail: `phase1-appendix-code-2026-12-22.md`.

**Stack (Verified from source).** React 18.3 with Vite 5 and TypeScript, Tailwind 3, shadcn/Radix components, TanStack Query, react-router 7 (`BrowserRouter`), Lovable Cloud (database, sign-in, storage, 114 server handlers). No Redux or similar.

**Size.** 3,141 tracked files. `src/` has 2,101 files and 181,483 code lines: tools 69,530, pages 41,176, components 19,959, lib 13,098, hooks 8,130. Server handlers: 223 files, 27,106 lines. 172 database migration files.

**Routing.** All routes are in `src/App.tsx` (669 lines): 251 hand-written routes plus 355 tool routes generated from `src/tools/registry.ts`, about 606 in total. 27 hand-written routes are retired tool addresses that redirect to `/tools`. 72 routes use the admin guard, 35 the sign-in guard, 24 a permission guard.

**Tool pattern.** Every tool is a folder `src/tools/<slug>/` with `tool.config.ts` (data), `engine.ts` (pure logic) and `Tool.tsx` (screen on the shared `ToolShell`). 355 configs, 355 screens, 353 engines; `speech-to-text` and `text-to-speech` use browser speech features and have no engine. No legacy tool pages remain under `src/pages`. Registry, catalogue file, router, database and sitemap all list the same 355 tools (Verified, see Report 5).

**Data flow, user side.**

```text
User -> tool page (ToolShell) -> file read in the browser -> engine.ts
     -> (PDF.js / Tesseract / engine worker where used) -> result in memory
     -> object URL -> download.  No network hop carries the file.
```

**Data flow, backend side.**

```text
Browser --(public key, visitor or signed-in session)--> Data API   : catalogue, ratings, translations, blog
Browser --(session token)--> server handlers                        : AI, teams, invites, admin, exports
Browser --(no session)--> 8 public handlers                         : sitemap, API description, sign-in discovery, status
Scheduler (23 tasks) --(scheduler secret)--> server handlers / database functions
Server handlers --(service key, server only)--> database, storage
```

**Trust boundaries (Verified).**

| Boundary | What crosses | Evidence |
|---|---|---|
| Tool page to backend | Tool slug lookups, ratings, translations (GET only) | 355 tool runs: only `tools`, `tool_ratings`, `i18n_strings`, `i18n_translations`, `i18n_locales` requests |
| Tool page to third party | Google Fonts on `font-pairing-visualizer`; browser speech services on `speech-to-text` and `text-to-speech` | Network capture; the three tools declare this in their config (`privacy: hybrid`) |
| File bytes to storage | Only the admin screenshot upload (`useToolCatalog.ts:164`) | Source review; storage holds 0 objects in 9 buckets |
| Text to AI | AI summary, assistant, admin AI pages (sign-in and credits required) | Source review; 0 AI runs recorded |
| Device storage | Workspace canvas keeps dropped files in the browser's own database until closed | `src/workspace/canvasStore.ts:88` |

No `service_role` key, private key or secret appears in `src/`, `public/`, `index.html`, the extensions or the SDK folders (Verified by search). `.env` holds only the public backend address, public key and project id.

**Architectural weaknesses** (detail and evidence in the appendix, IDs in Report 9): eager loading of the full tool catalogue on first visit (CODE-04), about 207 unused files including modules the project notes describe as current (CODE-05), three overlapping global error reporters (CODE-06), telemetry consent applied to one of several pipelines (CODE-07), inconsistent library versions across server handlers (CODE-08), 369 of 385 database tables empty (DB-06).

**Dependencies.** 98 runtime and 38 development packages. `bun.lock` is current; `package-lock.json` is stale (react-router 6 vs 7, pdfjs 3 vs 4, zod 3 vs 4) and npm refuses the manifest, yet one CI job and the Playwright config use npm. 102 packages are behind, 35 by a major version. 91 published advisories in 30 packages (5 critical, 48 high): all in build, test or lint tooling; none found in code shipped to visitors. Licences: 77 MIT, 10 Apache-2.0, 4 OFL, 3 BSD, 1 ISC; `libheif-js` is LGPL-3.0 (already known).

**Build and tests.** Latest platform build entry: build OK (2026-12-22 09:35 UTC, no source change since). Unit tests: 1,677 of 1,677 pass in 194 files (Verified 15:24 UTC). TypeScript strict mode is off for `src`. I did not run a production build, because the build step rewrites the sitemap files in `public/`, which this phase forbids; chunk sizes below are measured from the live site instead.

---

## Report 3 | Database (Lovable Cloud)

All figures Verified by read-only queries on 2026-12-22 unless marked.

**Inventory.**

| Object | Count |
|---|---|
| Schemas with tables | public 385, auth 27, storage 10, realtime 10, net 2, cron 2, vault 1, migration history 2 |
| Public tables | 385 (all with a primary key) |
| Functions | 414 (229 run with owner rights; all 229 pin their search path) |
| Triggers | 277 |
| Access rules (policies) | 658: SELECT 310, ALL 232, INSERT 56, UPDATE 41, DELETE 19 |
| Indexes | 1,032 |
| Foreign keys / unique / check constraints | 435 / 190 / 135 |
| Views | 5 (all run with the caller's rights); materialized views 0 |
| Sequences | 4 |
| Extensions | pg_cron 1.6.4, pg_graphql 1.5.11, pg_net 0.20.0, pg_stat_statements 1.11, pg_trgm 1.6, pgcrypto 1.3, supabase_vault 0.3.1, uuid-ossp 1.1, vector 0.8.0 |
| Enum types | 42 |

Purpose by table family: tool catalogue (`tools`, `categories`, `category_*`), content (`blog_*`, `doc_*`, `cms_*`), accounts and access (`profiles`, `user_roles`, `authz_*`, `workspace_*`, `org_*`, `invitations`), files (`file_*`), AI (`ai_*`), execution engine (`execution_*`), notifications (`notif_*`, `notification_*`), support and CRM (`cs_*`, `crm_*`), payments scaffold (`pay_*`, `subscriptions`, `invoices`), SEO (`seo_*`, `redirects`), measurement (`analytics_*`, `web_vitals_*`, `track_*`, `error_reports`), compliance (`dsr_*`, `evidence_artifacts`, `legal_holds`, `audit_*`), integrations (`oauth_*`, `webhook_*`, `wh_*`, `scim_*`).

**Size.**

| Item | Now (Verified) | Historical |
|---|---|---|
| Database | 629 MB | 627 MB |
| Task history table (`cron.job_run_details`) | 584 MB on disk (567 MB table, 17 MB indexes), 5,172 rows | 584 MB, about 700,000 rows |
| Scheduler reply log (`net._http_response`) | 3.4 MB, 96 rows (6-hour window) | |
| Everything in `public` | under 6 MB; largest `tools` 560 kB, `error_reports` 528 kB | |
| Rows in `public` | about 1,359 live rows; 369 of 385 tables are empty | 300 empty, 2,057 rows |

The clean-up removed the rows but the table still occupies 584 MB, because deleting rows frees space for reuse and does not return it. Returning it needs a one-off rebuild of that table (a brief lock on task history only). This is a change, so it was not done (DB-01).

**Performance.** With 1,359 rows, application queries are not a concern. What the statistics show:

- The costliest statements since statistics began are all scheduler bookkeeping: purge of the reply log (17,438 calls, mean 4.35 s), insert into task history (22,800 calls, mean 0.98 s), status updates (mean 0.56 to 2.8 s). These means include the period when the table held 700,000 rows; they should be re-measured after a rebuild.
- `net._http_response` has been scanned in full 12,085 times and by index 61 times.
- Advisor: 215 foreign keys without an index, 552 access rules that re-evaluate the signed-in user for each row, 247 cases of several permissive rules for the same role and action, 1 duplicate index (`execution_result_cache`), 383 never-used indexes totalling 4 MB. None matters at today's row counts; all would matter at scale.
- Autovacuum and autoanalyze ran today on the busy tables.

**Access rules.** Row-level security is on for all 385 public tables. 5 tables have it on with no rule, which means browser access is fully closed: `ai_workflow_queue`, `oauth_dpop_nonces`, `oauth_par_requests`, `oauth_refresh_tokens`, `webhook_pending_events` (server-only, correct). 16 rules use an always-true condition: 4 for the server role only, 12 are public read on reference data (`badges`, `blog_authors`, `blog_categories`, `blog_series`, `blog_tags`, `features`, `i18n_namespaces`, `i18n_strings`, `personas`, `persona_tools`, `search_stopwords`, `search_synonyms`). Visitor-writable tables are limited to support chat, article feedback, quote requests, error reports and experiment assignment, each with field checks.

Visitor read test (Verified, live, public key only, 35 tables): `profiles`, `user_roles`, `api_keys`, `audit_logs`, `ai_credits`, `newsletter_subscribers`, `error_reports`, `workspace_members`, `invitations`, `subscriptions`, `invoices`, `feature_flags`, `subprocessors`, `security_test_runs` and 14 more refused with permission denied. `blog_posts` returned published posts only (drafts: 0 rows), `tools` returned published tools only (archived: 0 rows), `blog_authors` refused the internal account column. `file_assets`, `file_shares`, `scim_tokens`, `mfa_recovery_codes`, `redirects`, `seo_metadata` answered with 0 rows (tables are empty; rules filter by owner).

Cross-user isolation was not re-tested with two real accounts in this audit; earlier simulated sign-in checks (historical: 47 and 17 checks, December 18 to 20) passed.

**Storage.** 9 buckets, all private, 0 objects, 0 bytes. Size limits 2 MB to 100 MB; 5 buckets restrict file types, 4 do not (`audit-archives`, `media`, `project-files`, `tool-screenshots`). Rules: owners read and write only their own folder in the four file buckets; avatars owner-only; media staff-only; screenshots admin-write, readable only while their tool is published. The app does not store visitor files (0 objects, 0 `file_assets` rows).

**Server handlers.** 114 folders. Gateway token checking is off for 49 of 60 configured handlers, so each must check the caller itself. Visitor probe (Verified, one GET each, public key only): 76 answered 401, 21 answered 405 (wrong method), 6 answered 400, 1 answered 410 (`scim`, retired), 1 answered 503 (`billing-webhook`, not configured), 8 answered 200. The 8 are public by design: `oauth-discovery`, `oauth-jwks`, `oauth-protected-resource`, `openapi-spec`, `rest-v1` (health reply), `sitemap`, `trust-api` (public evidence list, empty), `webauthn-auth-options`. The 21 that answered 405 were not probed with POST, to avoid writing data; earlier probes (historical, December 18) showed them refusing visitors.

**Scheduled tasks.** 23 active, 0 paused (Verified from the task list).

| Group | Tasks |
|---|---|
| Every 5 minutes | `outbox-fanout-every-minute` (name is historical; it runs every 5 minutes), `notification-dispatch-5m` |
| Every 15 minutes | `execution-rollout-guard-15m` |
| Daily | 14 tasks between 01:15 and 03:45 UTC (purges, roll-ups, retention, audit archive, cost summary, digests) |
| Weekly | `p11_rls_self_test_weekly`, `purge-error-reports-weekly`, `error-groups-weekly-digest`, `webhook-health-digest-weekly`, `content-stale-report-weekly` |
| Monthly | `ai-cost-monthly-digest`, `restore-drill-monthly` |

The notification task that used to fail every minute: the old every-minute task no longer exists. Its replacement runs every 5 minutes. In the last 6 hours the scheduler made 96 calls: 50 answered 200, 17 answered 202, 29 got no reply within 5 seconds, 0 were refused. Earlier log checks (historical, December 19) showed the timed-out runs still completing; the 5-second limit is the scheduler's, and slow starts of an idle handler exceed it. The notification queue tables are all empty, so the task currently has nothing to deliver. I cannot read the task-history table directly (the platform blocks it), so per-task success counts come from the reply log only.

Outputs seen today: cost summary has a row for every day; page-speed summary latest 2026-12-21; activity summary has its first row (2026-12-21); audit archive holds 1 batch. `content-stale-report-weekly` has still never run (first run Monday 28 December 09:00 UTC): Not tested.

**Database security.** No credential in the repository. All 229 owner-rights functions pin their search path. 31 owner-rights functions can be called by visitors and 76 by signed-in users; the 31 are lookup helpers and public features (`has_role`, `get_public_*`, `search_query`, `subscribe_newsletter`, `confirm_newsletter`, `report_client_error`, `increment_tool_usage`, `seo_resolve_redirect`, and similar). `confirm_newsletter` is the one with a real weakness (SEC-02). Three extensions live in the `public` schema (`pg_net`, `pg_trgm`, `vector`). The data API's GraphQL endpoint lists 979 type names to visitors, and 103 tables carry a visitor read grant; rows remain protected by the rules above, so this exposes names, not data (SEC-08).

---

## Report 4 | Security

**Summary.** No P0 and no P1 security finding. The historical "47 findings, 5 critical" was re-checked against today's scan and the live system: 0 critical remain.

**Coverage.**

| Test | Method | Result |
|---|---|---|
| Platform deep scan | Latest run 2026-12-22 13:59 UTC, complete | 20 warnings, 0 critical |
| Platform database scan | 2026-12-22 09:38 UTC | 1 error (by design, SEC-09), 1 note |
| Database advisor | Today | 606 security-category notes: 109 + 382 schema-visibility, 31 + 76 callable functions, 5 no-rule tables, 3 extensions |
| Visitor read test | 35 tables, live | No private row returned |
| Visitor handler probe | 114 handlers, live | No private data returned |
| Browser code review | Search of `src/` | 4 raw-HTML insertions (1 sanitised user content, 3 developer data), 0 `eval`, 0 secrets |
| Damaged, empty, wrong-type and oversized-when-unpacked files | 17 runs on 14 tools | 0 crashes, 0 page errors, page stayed responsive; clear error message captured in 9 runs |
| XML external entity | `xml-formatter` with an external entity | 0 outside requests made |
| Two real accounts against each other | | Not tested (no test accounts; earlier simulated checks only) |
| Session expiry, password reset flow, sign-in throttling | | Not tested |
| Penetration test with intercepting proxy | | Not tested |

**OWASP Top 10 assessment.**

| Category | Assessment | Basis |
|---|---|---|
| A01 Broken access control | No confirmed break; residual risk in admin rules without two-step (SEC-01) and an unguarded admin screen whose data is still protected (SEC-07) | Visitor tests, rule review |
| A02 Cryptographic failures | None found; HSTS present; PDF locking uses AES-256 in the browser | Headers, source |
| A03 Injection | No SQL built from input in handlers reviewed earlier; user Markdown is sanitised; JSON-LD not escaped for `</script>` but fed by static data (CODE-10) | Source |
| A04 Insecure design | Newsletter confirmation (SEC-02); visitor-writable measurement endpoints accept made-up data within rate limits (SEC-05) | Scan, source |
| A05 Security misconfiguration | Page security policy permits inline and evaluated scripts; no anti-framing header; `public/_headers` is not applied by the host (SEC-03); schema names visible (SEC-08) | Live headers |
| A06 Vulnerable components | 91 advisories, all in build tooling; none in shipped packages (CODE-03) | `bun audit` |
| A07 Authentication failures | Sign-up open, email confirmation required, Google and email only, passkeys off; 1 of 2 admins has two-step (SEC-01) | Live settings, database |
| A08 Integrity failures | No third-party script at runtime; fonts, PDF and OCR assets self-hosted | Network capture |
| A09 Logging and monitoring | Three overlapping error reporters send raw error text (CODE-06); 5 client errors in 7 days, all backend hiccups (5xx or dropped request) | `error_reports` |
| A10 Server-side request forgery | Admin and AI fetch features guarded by public-address checks (historical fixes); scan still lists them as warnings (SEC-06) | Scan |

**File-processing security (Verified by test).** Files are filtered by name ending and size before an engine runs (`ToolShell.tsx:112-135`): limits are 1 MB (183 text tools), 20 to 100 MB (128 tools), 200 to 500 MB (22 tools). There is no check of the file's leading bytes at this stage; engines detect wrong content themselves, and did so in every test ("is not a Word document, whatever its name says"). A Word-shaped archive that unpacks from 60 kB to 60 MB was rejected without freezing the page. There is no explicit cap on unpacked size for Office files (SEC-10). Object URLs: 23 created, 23 revoked across 22 files (counts compared, paths not traced).

One observation to re-check: `split-pdf` given 4 kB of random bytes with a PDF header showed a download control and no error text in my capture. I did not open the result, so this is Unverified (TOOL-03).

**Historical findings.** Of the 47 findings and 5 critical reported on 2026-12-15, the scan now lists 20 warnings. The five critical items and their state today:

| Historical critical | State today |
|---|---|
| AI usable without credits | Fixed 2026-12-20 (charge before use); not in today's scan |
| Upload session rows editable by owner | Fixed; not in scan |
| Support agent self-promotion | Fixed; not in scan |
| Directory tokens readable without two-step | Fixed; not in scan |
| AI model and daily summary access | Fixed; not in scan |

The 20 current warnings, each re-read against code today:

| # | Finding | Still present | Genuine weakness? | Severity | Note |
|---|---|---|---|---|---|
| 1 | Platform admins can send chosen content to webhook subscribers | Yes | By design (admin + two-step required) | P3 | Trusted-admin feature |
| 2 | Admins can trigger requests to arbitrary public URLs | Yes | By design, private addresses blocked | P3 | |
| 3 | Organization admins can send test requests to arbitrary sites | Yes | By design, private addresses blocked | P3 | |
| 4 | Webhook delivery sends event data to a caller-set URL | Yes | By design (that is what a webhook is) | P3 | |
| 5 | Any signed-in user can fetch any public website (AI agent) | Yes | Limited: public addresses only, size and time caps, credits required | P3 | No account has credits today |
| 6-9 | Signed-in user can choose AI chat roles / spoof chat turns (`ai-gateway`, `ai-chat`) | Yes | Partly: affects only the caller's own conversation | P3 | `ai-run` already restricted to the user's own message |
| 10-11 | Platform admin can set AI instructions | Yes | By design | Informational | |
| 12 | Platform admin can email arbitrary people | Yes | By design; no mail sender configured | Informational | |
| 13 | Anyone can confirm someone else's newsletter signup | Yes | **Yes** | P2 | SEC-02 |
| 14 | Anyone can start sign-in requests for another app (device flow) | Yes | Standard for this flow; scopes limited to registered ones | P3 | |
| 15-16 | Anyone can inject monitoring data / change monitoring totals | Yes | Yes, within 120 requests per minute per address | P3 | SEC-05 |
| 17-18 | Tracking endpoint reads sessions / visitor can change tracking records | Yes | Limited after the 2026-12-20 fix | P3 | SEC-05 |
| 19 | Workspace admin can invite arbitrary people | Yes | By design; 20 open invites per workspace, one per address | P3 | |
| 20 | Workspace admin can invite extra teammates on the free plan | Yes | Seat limit of 5 is enforced by trigger; scan disagrees | Informational | Re-test with a real workspace: Not tested |

**Security issues found in this audit** (all in Report 9): SEC-01 to SEC-10.

Scores where a standard score is supportable: SEC-02 CVSS 3.1 5.3 (AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:L/A:N); SEC-03 framing 4.3 (AV:N/AC:L/PR:N/UI:R/S:U/C:N/I:L/A:N); SEC-04 4.7 (AV:N/AC:L/PR:N/UI:R/S:C/C:N/I:L/A:N), exploitation Unverified. Others are hardening items without a meaningful score.

---

## Report 5 | 355-tool verification

Row-by-row results: `phase1-tool-matrix-2026-12-22.csv` (24 columns per tool).

**Inventory (Verified).** 355 in the registry, 355 in the catalogue file, 355 routes, 355 published rows in the database (plus 27 archived), 355 sitemap entries. 0 duplicates, 0 missing in any list. All 355 are `tier: free`; 352 are fully on-device, 3 declare an outside service.

**What was run.**

| Run | Scope | Result |
|---|---|---|
| A. Drive every tool (desktop, Chromium 159) | 355 tools: open, feed a sample file or text, wait for a result, record page errors, console errors and every network request | 353 reached a result; 2 not drivable by the generic script (`emoji-picker` has no input field; `font-pairing-visualizer` shows a preview, not a file); 0 page errors, 0 console errors |
| B. Open the real output (desktop) | 301 checks on 300 tools: download the result and inspect it (page counts, file signatures, picture sizes and pixels, spreadsheet cells, text content) | 301 of 301 pass |
| C. Open the real output (phone size, 390 wide) | Same 301 checks | 301 of 301 pass |
| D. Page load at 8 screen sizes (Chromium) | 355 tools x 8 sizes = 2,840 checks, plus 39 site pages x 8 | 2,840 of 2,840 clean (status 200, one visible heading, no page error, no sideways scroll); one page (`css-loader-generator` at 430x932) crashed the test browser during the busy first run and loaded cleanly when repeated on its own |
| E. Firefox 157.0 | 355 tools at 1440x900 and 390x844 | 710 of 710 clean. A first attempt that reused one browser tab produced aborted navigations in about 20% of loads; these came from my test method (the app reloads itself when a page is left mid-load) and disappeared with a fresh tab per page |
| F. WebKit 27.2 (Safari's engine) | 355 tools at 1440x900 and 390x844 | 710 of 710 clean, run against the published site with every write request blocked (0 were attempted). The in-sandbox preview cannot be used with WebKit because the page security policy upgrades its plain-http requests |
| G. Unit tests | 1,677 tests in 194 files; 116 of 353 engines have their own test file | 1,677 pass |

**Totals.**

| | Count |
|---|---|
| Tools identified | 355 |
| Tools tested (at least runs A and D) | 355 |
| PASS (output file opened and correct, page clean at all sizes) | 300 |
| PARTIAL (result appeared on screen and page clean, but output file not independently opened) | 55 |
| FAIL | 0 |
| BLOCKED | 0 |
| NOT TESTED | 0 |
| Successfully verified end to end | 84.5% |

Why 55 are PARTIAL rather than PASS: no output check exists for them yet. They are mostly PDF report and mark-up tools (`pdf-link-extractor`, `highlight-pdf`, `annotate-pdf`, `compare-pdf`, `redact-pdf`), six JSON converters, `hmac-generator`, `xor-encrypt`, and the two speech tools, which need a microphone or speaker and cannot be verified by a headless browser. The matrix lists each one.

**Limits of this testing, stated plainly.**

- Run A's generic script feeds one sample and looks for a result area; on its own it does not prove correct output. Only run B does.
- At phone size the generic script reports "no visible output" for 167 tools because it never presses the tool's run button and the desktop layout happens to show the word "download" elsewhere. This is a script limitation, identical to the 2026-12-15 run, not a tool failure; run C is the real phone-size evidence.
- Unsupported-format, empty-input, reset and large-file behaviour were tested on a 14-tool sample, not on all 355.
- Edge was not tested separately (it uses the same engine as Chromium). Real Safari on a Mac or iPhone and physical phones were not available: WebKit in a Linux test browser is the nearest substitute.
- Tests ran against the in-sandbox preview server, not the published site, to avoid writing visitor measurements to the live system.
- Per-tool memory use and processing time for large files were not measured.

**Network behaviour (Verified).** Across 355 tool runs the pages made only GET requests to the backend for the catalogue entry, ratings and translations. No request carried a file. The only third-party hosts contacted were `fonts.googleapis.com` and `fonts.gstatic.com`, by `font-pairing-visualizer`.

**Performance.** Page-ready time on the test server was 1.6 s (phone sizes) to 2.2 s (desktop sizes) at the median; the test server sends unbundled code, so the live measurements in Report 6 are the meaningful ones. 25 tools run PDF.js in a worker, 1 runs Tesseract in a worker, and tools using the shared engine worker are marked in the matrix; the rest run on the main thread, which is acceptable for text tools and should be reviewed for the picture tools on large inputs (TOOL-02).

---

## Report 6 | Front end and mobile

**Responsive (Verified).** 3,152 Chromium checks at 1920x1080, 1440x900, 1024x768, 768x1024, 430x932, 390x844, 375x812 and 360x800: 0 pages with sideways scroll, 0 controls cut off at the edge, 0 page errors, every tool page shows exactly one main heading. No reproducible visual defect was found, so there are no screenshots to attach.

**Site pages.** 39 non-tool pages checked at all 8 sizes. Findings:

- `/login`, `/register`, `/forgot-password` and `/newsletter` have no main heading (FE-02).
- 9 pages keep the generic site title instead of their own: `/community`, `/marketplace`, `/developers`, `/forgot-password`, `/ai/summarize`, `/newsletter`, `/bugs`, `/feature-requests`, `/system-status` (FE-03).
- Heading levels skip on `/about`, `/contact`, `/roadmap`, `/help`, `/security`, `/ai/summarize`, `/bugs`, `/system-status`.
- `/pricing`, `/checkout`, `/credits`, `/billing` correctly land on the tool list.
- An unknown address shows a "not found" page marked noindex, but only after the page script runs (see SEO-02).

**Accessibility (WCAG 2.x A and AA rules, axe checker, 16 pages x 2 sizes).** 10 pages clean, including the homepage, tool list, blog, article, contact and category pages. Three rule failures, all rated serious:

| Rule | Where | Meaning |
|---|---|---|
| nested-interactive | File drop zone on every file tool (`ToolShell`) | A button-like area contains another control; some screen readers announce it badly (FE-01) |
| color-contrast | Inactive tabs on `password-generator` | Text too faint |
| link-in-text-block | "Sign up" / "Sign in" links on `/login` and `/register` | Link told apart from text by colour only |

Also measured: every form field on tool pages has a label, every picture has alt text, page language is set. Small touch targets: breadcrumb and footer text links are 20 px tall (the guideline minimum is 24 px unless spaced apart) (FE-04). Keyboard-only walkthroughs, screen-reader runs and dialog focus handling were Not tested.

**Performance, laboratory (live site, Chromium, no network throttling).**

| Page | Desktop LCP | Desktop CLS | Phone (4x slower CPU) LCP | Phone CLS | Phone blocking time |
|---|---|---|---|---|---|
| `/` | 2.53 s | 0 | 2.13 s | 0 | 2623 ms |
| `/tools` | 1.04 s | 0 | 2.48 s | 0 | 1481 ms |
| `/merge-pdf` | 0.34 s | 0.026 | 0.35 s | 0 | 720 ms |
| `/compress-pdf` | 0.28 s | 0.009 | 0.38 s | 0 | 704 ms |
| `/pdf-to-word` | 1.04 s | 0 | 0.26 s | 0 | 791 ms |
| `/image-compressor` | 0.27 s | 0.009 | 0.43 s | 0 | 781 ms |
| `/word-counter` | 0.23 s | 0 | 0.24 s | 0 | 747 ms |
| `/json-formatter` | 0.26 s | 0 | 0.39 s | 0 | 901 ms |
| `/blog` | 2.07 s | 0.165 | 2.87 s | 0.449 | 667 ms |
| `/blog/reduce-pdf-file-size` | 2.29 s | 0.328 | 3.00 s | 0.264 | 1142 ms |

First load transfers about 490 to 555 kB of script (1.76 to 1.94 MB once unpacked) in 11 to 34 files on every page. Homepage blocking time is 1.2 s on desktop and 2.6 s on the slowed phone profile, which points at the eager catalogue (CODE-04). Blog index and article shift layout while loading (CLS 0.17 to 0.45; over 0.25 is rated poor) (FE-05). The blog index loads a fallback picture from `images.unsplash.com`.

**Performance, field (visitors, from the app's own collection).** Desktop only, very small samples (11 to 46 per measure, 2026-10-10 to 2026-12-21) and including test visits: LCP p75 averaging 5.1 s, FCP 3.5 s, TTFB 2.9 s, CLS 0.0. Too few samples to draw a conclusion; there is no phone field data. Interaction (INP) has had no sample since October.

**UX observations from source and tests.** "Back to all tools" on a tool page goes to the homepage, not the tool list. The category crumb on a tool page links to `/tools`, not the category. Docs article links lead to a not-found page (ART-03). The app offers installation but removes its offline support on every load (CODE-11).

---

## Report 7 | SEO and indexing

Full detail: `phase1-appendix-seo-2026-12-22.md`. Live checks used about 330 plain requests to the published site.

**Search Console.** Not connected to this project, so there is no index-coverage, query, click or mobile-usability data in this report. The verification tag is present in the page head.

**Crawl files (Verified live).** `robots.txt` 200, allows the public site, blocks dashboard, admin, sign-in and tracking parameters, lists the sitemap. `sitemap.xml` is an index of 5 files with 474 URLs: 355 tools, 69 category, 27 marketing, 20 converter, 3 workflow. 0 duplicates, 0 off-host, all 213 sampled URLs answer 200. `lastmod` is the build date for 453 of 474 URLs (SEO-06). `llms.txt` links 18 tools through redirecting addresses and says "380+ tools" (SEO-07).

**What a crawler gets before the page script runs.**

- Tool pages (95 fetched): good. Own title, description, self canonical, one H1, 390 to 920 words, valid structured data.
- Everything else (119 of 119 sitemap URLs): the same empty shell with the homepage title and `canonical` pointing at the homepage (SEO-01).
- Unknown and retired addresses: 200 with the same shell (SEO-02). Only `http` to `https` is a real redirect.

**After the page script runs (Verified in a browser on the test server).** All 355 tool pages have a self canonical, a unique title, a description (96 are under 70 characters), no robots restriction and 3 structured-data blocks. On the live site (Verified on 5 tool pages, writes blocked) the pre-rendered blocks stay in place next to the ones the script adds, so each tool page ends up with two SoftwareApplication, two BreadcrumbList and two FAQPage blocks, and its title changes after loading (for example "Compress PDF Online Free | No Signup | DocTools" becomes "Compress PDF – Reduce PDF File Size Online") (SEO-03). Non-tool pages do get their own title, heading and self canonical once the script has run. `/Merge-PDF` renders the tool with a canonical in capitals, a second address for the same page.

**Structured data.** Organization and WebSite on every page; SoftwareApplication, BreadcrumbList and FAQPage on tools; Article on posts (no image, no publisher logo); CollectionPage and ItemList on hubs; HowTo on workflows. All blocks in live HTML parse. No rating or review markup anywhere. Offer price 0 matches the free model.

**Internal linking.** In the HTML crawlers receive, the only internal links on the whole site are 3 related-tool links per tool page. Category, legacy-category, workflow and converter pages (93 sitemap URLs) are linked only from inside their own section. 18 tools receive no related-tool link (SEO-04).

**Duplicate intent.** 13 `/convert/x-to-y` pages share a slug with a tool page and both self-canonicalise; three parallel category systems exist; about 30 clusters of near-identical tools (compressors, format converters, hash generators and others) are listed in the appendix. Whether they compete in practice cannot be confirmed without Search Console data (SEO-05).

**Second host.** `https://thedoctools.vercel.app/` answers 200 with an older build ("380+" in its title). Its canonical points at the main site, which limits SEO harm, but it is a live, unmanaged copy using the same backend (OPS-01).

---

## Report 8 | Articles and redirects

**Article inventory (Verified from the database).** 8 blog rows: 5 published, 3 drafts. Drafts are not readable by visitors.

| Slug | Title | Status | Published | Updated | Category | Author | Words | Meta title / description length | Cover | Internal / external links | In sitemap |
|---|---|---|---|---|---|---|---|---|---|---|---|
| reduce-pdf-file-size | How to Compress a PDF Without Losing Quality | published | 2026-10-05 | 2026-10-09 | Tutorials | DocTools Team | 406 | 55 / 135 | yes | 4 / 0 | yes |
| pdf-to-word-guide | How to Convert a PDF to an Editable Word Document | published | 2026-10-06 | 2026-10-09 | Tutorials | DocTools Team | 276 | 44 / 117 | yes | 5 / 0 | yes |
| ocr-explained | OCR Explained: How to Make Scanned PDFs Searchable | published | 2026-10-07 | 2026-10-09 | Tutorials | DocTools Team | 328 | 54 / 119 | yes | 5 / 0 | yes |
| merge-pdf-files-guide | How to Merge PDF Files Into One Document | published | 2026-10-08 | 2026-10-09 | Tutorials | none | 254 | 42 / 127 | no | 5 / 0 | yes |
| compress-images-for-web | How to Compress JPG, PNG and WebP Images for the Web | published | 2026-10-09 | 2026-10-09 | Tutorials | none | 272 | 62 / 129 | no | 7 / 0 | yes |
| batch-processing-pro | New Feature: Batch Processing for Pro Users | draft | | 2026-10-09 | Product Updates | DocTools Team | 8 | 0 / 0 | yes | 0 / 0 | no |
| pdf-security-2026 | PDF Security Best Practices for 2026 | draft | | 2026-10-09 | Tips & Tricks | DocTools Team | 10 | 0 / 0 | yes | 0 / 0 | no |
| ai-and-pdfs | The Future of Digital Documents: AI and PDFs | draft | | 2026-10-09 | Industry News | DocTools Team | 9 | 0 / 0 | yes | 0 / 0 | no |

No article has a stored canonical (the page sets a self canonical after the script runs) or a share image of its own. Article structured data is emitted but lists the organisation as author and has no image. Before the script runs, every article URL is the homepage shell (SEO-01).

**Quality matrix.**

| Article | Verdict | Reason |
|---|---|---|
| reduce-pdf-file-size | Improve | 406 words, good internal links, no outside reference |
| ocr-explained | Improve | 328 words |
| pdf-to-word-guide | Improve | 276 words (thin) |
| compress-images-for-web | Improve | 272 words (thin), no author, no cover, title 62 characters |
| merge-pdf-files-guide | Improve | 254 words (thin), no author, no cover |
| 3 drafts | Further review | Placeholder text of 8 to 10 words; the "Pro Users" draft contradicts the free model and should not be published as written |

All 26 internal link targets inside the five articles are current tool addresses (0 broken). No duplicate titles. No two articles target the same query. The article renderer does not support pictures inside the body. Topic coverage is PDF (4) and images (1); there is nothing for developer, text, data or security tools, which make up over half the catalogue.

**Docs.** 9 published doc pages in 3 sections, each 4 to 11 words (placeholders), no descriptions. The links on `/docs` go to `/docs/<section>/<page>`, an address with no page behind it, so every docs article link ends on the not-found page (ART-03).

**Other content.** Changelog, FAQ and CMS page tables are empty; the changelog page uses built-in text.

**Redirect inventory.** There is no HTTP redirect apart from `http` to `https`. All others happen in the browser after the page script loads:

| Source | Destination | Count | Before the script runs |
|---|---|---|---|
| Retired tool addresses | `/tools` | 27 | 200, homepage shell |
| `/all-tools`, `/categories` | `/tools` | 2 | 200, homepage shell |
| `/workflow` | `/workflows` | 1 | 200 |
| `/help-center` | `/help` | 1 | 200 |
| `/tools/<category>/<tool>` | `/<tool>` | pattern | 200 |
| Unknown category, workflow | hub page | pattern | 200 |
| Unknown converter | `/404` (not a real page; lands on not-found) | pattern | 200 |
| Paid pages (`/pricing`, `/checkout`, `/credits`, `/billing`, and 4 more) | `/tools` | 8 | 200 |
| `/s/<code>` short links | decoded internal address | pattern | Not tested live |

The 27 retired tools match the 27 archived rows in the database exactly. Both redirect tables in the database (`redirects`, `seo_redirects`) are empty, and the dashboard screen that writes to `seo_redirects` has no effect because nothing reads that table (SEO-08). Chains: `/tools/<category>/<retired tool>` takes two hops. Loops: none. Retired addresses in the sitemap: none. Three retired tools still have stored page descriptions in `seoConfig.ts`.

---

## Report 9 | Prioritised master issue register

Severity follows the brief: P0 critical, P1 high, P2 medium, P3 low. "Verify" says how to confirm a fix.

### P0

None confirmed.

### P1

| ID | Area | Issue | Evidence | Impact | Recommended fix | Verify |
|---|---|---|---|---|---|---|
| SEO-01 | SEO | 119 of 474 sitemap URLs are served as an empty shell with the homepage title and homepage canonical | Live fetch of all 119; `index.html:41`; pre-render covers tools only (`scripts/prerender-tools.ts`) | Categories, converters, workflows, blog and marketing pages declare themselves duplicates of the homepage to any crawler that does not run scripts, and may be dropped by those that do | Pre-render every indexable page, or at least remove the fixed canonical and `og:url` from the shell | `curl` of `/category/pdf` shows its own title, canonical and H1 |
| SEO-02 | SEO | Unknown and retired addresses answer 200; no real redirects exist | Live: `/this-page-does-not-exist-xyz`, 27 retired tools, `/blog/<missing>` all 200 with the shell; missing article page sets no noindex (`BlogPost.tsx:98-112`) | Unlimited indexable duplicates; retired tools never leave the index | Establish whether the host can return 301 and 404; otherwise mitigate with SEO-01 plus noindex on missing articles | Status code check returns 404 / 301 |
| SEO-03 | SEO | Tool pages have two sets of title, description, H1 and structured data (pre-rendered vs after script) | `toolContent.ts:605-624` vs `seoConfig.ts:267-275`; 95 of 95 fetched pages differ from the client values; 5 of 5 live pages checked in a browser show duplicated structured-data blocks and a changed title | Search results may alternate between versions; duplicate FAQ data can be flagged | One source for both | Rendered-page test shows one FAQPage block and the same title as raw HTML |
| DB-01 | Database | 584 MB of 629 MB is empty space in the task-history table | Table size query: 567 MB table for 5,172 rows | 93% of the database is dead weight; slower scheduler bookkeeping; storage cost | One-off rebuild of that table in a quiet window (needs approval; brief lock on task history only) | Database size falls to about 45 MB |

### P2

| ID | Area | Issue | Evidence | Impact | Recommended fix |
|---|---|---|---|---|---|
| DB-02 | Scheduler | 29 of 96 scheduler calls in 6 hours got no reply within 5 seconds | Reply log by hour | Runs complete but are recorded as timed out; failures would be hard to tell apart | Raise the reply timeout on the two frequent tasks or keep handlers warm (schedule change, needs approval) |
| SEC-01 | Access | 1 of 2 admin accounts has no two-step verification, and most admin rules do not require it | 1 verified factor for 2 admins; historical count of 276 rules on 134 tables | A stolen admin password is enough for most admin data | Enrol the second admin, then require two-step in admin rules |
| SEC-02 | Access | Newsletter sign-up returns the confirmation token to the caller | Scan finding 13; `subscribe_newsletter` returns `confirm_token`; `confirm_newsletter` is callable by visitors | Anyone can subscribe and confirm someone else's address | Send the token only by email (needs a mail sender, none configured) |
| SEC-03 | Headers | Page security policy allows inline and evaluated scripts; no anti-framing protection; `public/_headers` is ignored by the host | Live headers show only HSTS, nosniff, referrer policy; policy is a meta tag (`index.html:35`) | Weak second line of defence against script injection; site can be embedded in a hostile page | Tighten the meta policy; add framing protection the host will honour |
| SEC-04 | Redirect | Two-step page follows an unchecked `next` address; marketplace listing opens an unchecked launch address | `TwoFactor.tsx:25,89,168`; `ListingDetail.tsx:101-107` | Phishing through a trusted "Continue" button (exploitation Unverified) | Reuse the check already in `Login.tsx:22-24` |
| CODE-01 | Build | Stale `package-lock.json`; npm rejects the manifest; one CI job and Playwright use npm | Appendix 4.1 | CI job cannot install, or would test different library versions | Keep `bun.lock` only; switch those two to bun |
| CODE-02 | Build | Type checking is off for `src`; the CI type-check step may check no files | `tsconfig.app.json`; `ci.yml:27` (second claim Unverified) | Null and wrong-shape bugs reach production unseen | Build-mode check with a pinned compiler; enable null checks folder by folder |
| CODE-03 | Dependencies | 91 advisories (5 critical, 48 high) in build and test tooling; audit step cannot fail CI | `bun audit`; `ci.yml:53` | Developer machines and CI exposed, not visitors | Upgrade vite, vitest, rollup; make the audit fail on runtime packages |
| CODE-04 | Performance | First load carries the whole 355-tool catalogue | 530 kB of config source in the eager path; live homepage: 555 kB script, 1.2 s blocking (desktop), 2.6 s (slow phone) | Slow first interaction on phones | Slim route table up front; load full config with each tool |
| CODE-06 | Privacy | Three global error reporters send raw error text | `errorReporter.ts:80`, `logger.ts:51`, `sentry.ts:15` | A library error quoting a file name or input would be stored server-side | One reporter with the existing message scrubber |
| CODE-07 | Privacy | Telemetry consent gates one pipeline; the consent banner is never shown | `analytics.ts:5` vs `analytics/track.ts`, `webVitals.ts`, `monitoring`; banner component unused | Visitors measured without being asked; funnel data near-empty | One consent gate for all pipelines; show the banner |
| OPS-01 | Hosting | Older copy of the site live at `thedoctools.vercel.app`, using the same backend | Live fetch 200; error report from that host on 2026-12-22 | Unmanaged duplicate; visitors may use outdated tools | Decide: remove it or redirect it to the main site |
| SEO-04 | SEO | Hub sections orphaned; raw HTML has almost no internal links | 93 URLs linked only within their section; 3 links per tool page | No discovery path besides the sitemap | Link hubs from header, footer and breadcrumb; pre-render link lists |
| SEO-05 | SEO | Duplicate-intent address sets with self canonicals | 13 converter pages equal tool slugs; three category systems | Pages compete with each other | Choose one winner per intent |
| ART-01 | Content | 3 of 5 published articles under 300 words; none cites an outside source; 2 lack author and cover | Database | Weak topical authority | Expand, add bylines and pictures |
| ART-03 | Content | Docs links lead to a not-found page; doc pages are placeholders | `Docs.tsx:126`, no `/docs/*` route; 4 to 11 words each | Help content unusable | Add the route and real content, or hide the links |
| FE-01 | Accessibility | File drop zone nests a control inside a button-like area on every file tool | axe `nested-interactive` on `ToolShell` | Screen-reader users may not find the file picker | Restructure the drop zone |
| FE-05 | Performance | Blog pages shift layout while loading | CLS 0.17 to 0.45 | Poor rating for those pages | Reserve space for covers and article body |
| TOOL-01 | Testing | 55 tools have no check of the real output; 237 of 353 engines have no unit test of their own | Matrix; appendix 5.6 | Regressions in those tools would go unnoticed | Add output checks, starting with security and Office tools |

### P3

| ID | Area | Issue | Evidence |
|---|---|---|---|
| SEC-05 | Abuse | Visitor measurement endpoints accept made-up data within rate limits | Scan findings 15 to 18 |
| SEC-06 | Abuse | Admin and AI fetch features remain listed by the scan although private addresses are blocked | Scan findings 2, 3, 5 |
| SEC-07 | Access | `/admin/compliance` screen has no admin guard; its data is still protected by rules | `App.tsx:614`; policies on `evidence_artifacts`, `dsr_requests`, `legal_holds` checked |
| SEC-08 | Exposure | Visitors can list 979 schema type names; 103 tables carry a visitor read grant | Live introspection; grants query |
| SEC-10 | Files | No leading-byte check at intake; no cap on unpacked Office file size | `ToolShell.tsx:112-135` |
| DB-03 | Database | 3 extensions in the `public` schema | Advisor |
| DB-04 | Database | 215 unindexed foreign keys, 552 per-row rule evaluations, 247 overlapping rules, 383 unused indexes, 1 duplicate index | Advisor, index statistics |
| DB-05 | Database | Reply-log purge scans the whole table each run | 12,085 full scans vs 61 index scans |
| DB-06 | Architecture | 369 of 385 tables are empty | Row estimates |
| DB-07 | Naming | Task `outbox-fanout-every-minute` runs every 5 minutes | Task list |
| CODE-05 | Code | About 207 unused files (roughly 20,000 lines), including modules the project notes describe as current | knip and import-graph, 205 files in both lists |
| CODE-08 | Server | Mixed library versions and duplicate helpers across handlers | Appendix R13 |
| CODE-09 | Config | Backend address and public key hard-coded in 4 places | `analytics/track.ts:2-3`, `webVitals.ts:62`, `AdminAuditExport.tsx:61,119` |
| CODE-10 | Code | Structured data inserted without escaping `<` | `AutoBreadcrumbs.tsx:148` (static data today) |
| CODE-11 | PWA | Install offered while offline support is removed on each load | `main.tsx` |
| CODE-12 | Code | 9 circular imports (1 static), 4 duplicate route definitions, 149 `as any` | Appendix 3.10, SEO appendix C2 |
| SEO-06 | SEO | Sitemap `lastmod` is the build date for 453 URLs | `generate-sitemap.ts:27` |
| SEO-07 | SEO | `llms.txt` uses 18 redirecting links and a wrong tool count; counts differ across the site (350+, 380+, 355) | Live file |
| SEO-08 | SEO | Dashboard redirect and sitemap-override screens write to tables nothing reads | `dash/seo/Redirects.tsx`, `dash/seo/Sitemap.tsx` |
| SEO-09 | SEO | 96 client descriptions under 70 characters; 7 pre-rendered titles cut with an ellipsis; awkward "Free Sign PDF online" headings; shared share image; share-card tags left at homepage values on tool pages | Appendix B2, P2-4 |
| ART-02 | Content | 3 placeholder drafts; one promotes a paid feature | Database |
| FE-02 | Accessibility | No main heading on `/login`, `/register`, `/forgot-password`, `/newsletter` | Sweep |
| FE-03 | UX | 9 pages keep the generic site title | Sweep |
| FE-04 | Accessibility | 20 px text links in breadcrumb and footer; faint tabs on `password-generator`; colour-only links on sign-in pages | Sweep, axe |
| TOOL-02 | Performance | Picture tools without a worker run on the main thread; large-file behaviour not measured | Matrix "Worker use" |
| TOOL-03 | Tools | `split-pdf` appeared to offer a download for a damaged file | One capture, result not opened: Unverified |

### Informational

- SEC-09: the database scan's one error ("whoever signs up can download files in tool-screenshots") describes the rule added on 2026-12-22 that lets visitors see screenshots of published tools. That is the intended behaviour, the bucket is empty, and unpublished screenshots stay closed.
- Uncommitted change in `supabase/functions/mcp/index.ts`: a generated file re-created by the dev server with older library versions than the committed copy (8 lines). Left untouched; it should not be committed as is.
- 5 client errors in the last 7 days, all backend replies of 5xx or dropped requests on catalogue lookups; none from tool logic.
- AI summary remains blocked for every account (no credits granted, by owner decision).
- `libheif-js` is LGPL-3.0; its notice is on the licences page.
- Search Console is not connected.

---

## Report 10 | Phase 1 completion scorecard

| Audit area | Status | Coverage | Findings |
|---|---|---|---|
| Source code and architecture | Complete | All of `src/`, dependencies and build config by static analysis; production build and type check not run | 0 P0, 0 P1, 6 P2, 6 P3 |
| Database | Complete | Full inventory, sizes, rules, storage, handlers, schedules; task-history rows not readable; two-account isolation not re-tested | 0 P0, 1 P1, 1 P2 (plus OPS-01 hosting), 5 P3 |
| Security | Complete with stated gaps | Scans, live visitor tests, source review, file-abuse sample; no two-account test, no proxy-based penetration test | 0 P0, 0 P1, 4 P2, 5 P3 |
| 355 tools | Complete with stated gaps | 355 of 355 driven; 300 with output opened on desktop and at phone size; 8 screen sizes; Chromium, Firefox and WebKit page loads; no real Safari, no physical devices | 0 FAIL, 55 PARTIAL; 1 P2, 2 P3 |
| Front end and mobile | Complete with stated gaps | 8 sizes x 394 pages; axe on 16 pages; live lab speed on 10 pages; no physical devices, no screen-reader run | 0 P0, 0 P1, 2 P2, 3 P3 |
| SEO and indexing | Complete with stated gaps | Live crawl of 331 requests, all sitemap files, source review; no Search Console data | 0 P0, 3 P1, 2 P2, 4 P3 |
| Articles and redirects | Complete | All 8 articles, 9 doc pages and every redirect in source and database | 0 P0, 0 P1, 2 P2, 1 P3 |

Phase 1 is complete in the sense the brief sets: all seven workstreams were assessed and their coverage is stated. Items marked Not tested or Unverified above are the honest remainder.

**Safe ways to close the gaps** (none performed): a temporary pair of test accounts for cross-account checks; a production build in a scratch copy of the project for chunk sizes; connecting Search Console for index data; a real iPhone and Mac for Safari; reading the 28 December run of the stale-content task.
