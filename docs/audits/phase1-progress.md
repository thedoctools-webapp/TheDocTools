# Phase 1 audit | progress record

Last updated: 2026-12-22 (UTC). Audit-only phase: nothing in the app, database, schedules or live site was changed.

## Completed workstreams

| # | Workstream | Report section | Evidence |
|---|---|---|---|
| 1 | Source code and architecture | Report 2, appendix code | static analysis, knip, madge, bun audit |
| 2 | Database | Report 3 | read-only queries, advisor, task list, reply log |
| 3 | Security | Report 4 | scans of 2026-12-22, live visitor tests, handler probe, file-abuse sample |
| 4 | 355-tool inventory | Report 5, tool matrix | registry, catalogue, router, database, sitemap all at 355 |
| 5 | 355-tool testing | Report 5, tool matrix | 355 driven; 300 with output opened (desktop and phone size); 8 screen sizes; Firefox; WebKit |
| 6 | Front end and mobile | Report 6 | 3,152 Chromium checks, axe on 16 pages, live lab speed on 10 pages |
| 7 | SEO and indexing | Report 7, appendix SEO | live crawl, sitemap files, rendered-page comparison |
| 8 | Articles and redirects | Report 8 | database rows, source, live status codes |

## Remaining workstreams

None. Open gaps are listed below.

## Tools

- Tested: 355 of 355. PASS 300, PARTIAL 55, FAIL 0, BLOCKED 0, NOT TESTED 0.
- Not fully verified (PARTIAL): the 55 tools without an output check; see the matrix column "Status".

## Confirmed findings

Report 9 of `phase1-complete-audit-2026-12-22.md`: 0 P0, 4 P1 (SEO-01, SEO-02, SEO-03, DB-01), 19 P2, 26 P3, 6 informational.

## Unverified findings

- SEC-04: whether the unchecked `next` address can be exploited in practice.
- CODE-02: whether the CI type-check step really checks no files.
- TOOL-03: `split-pdf` offering a download for a damaged file.
- Scan warning 20 (extra free-plan seats): needs a real workspace to re-test.

## Blocked or not tested

- Two real accounts tested against each other (no test accounts).
- Search Console data (not connected).
- Real Safari, Edge as a separate browser, physical phones.
- Production build and chunk sizes (the build rewrites sitemap files, not allowed in this phase).
- Session expiry, password reset, sign-in throttling.
- Keyboard-only and screen-reader walkthroughs.
- First run of `content-stale-report-weekly` (due Monday 2026-12-28 09:00 UTC).
- Per-row task history (the platform blocks direct reads).
- Large-file memory and speed per tool.

## Evidence locations

- In the repository: `docs/audits/phase1-*.md`, `docs/audits/phase1-tool-matrix-2026-12-22.csv`.
- Raw test output was written to the sandbox's temporary folder (`/tmp/audit/reports/`) and is not kept after the session; the matrix and report carry the results. The test scripts are copies of `scripts/audit-tools-functional.mjs` and `scripts/audit-tools-output.mjs` plus a page-sweep script described in Report 5.
