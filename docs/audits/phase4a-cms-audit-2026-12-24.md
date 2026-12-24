# Phase 4A CMS audit and local foundation report

## Scope and status

Audit of the uploaded Phase 4 brief against current code and Lovable Cloud data. No live schema, policies, permissions, media objects, article content, schedules or deployment changed. Phase 4A is partially implemented, not accepted; 4B-4H have not started. Existing Phase 3 tasks remain separate and unfinished where previously recorded.

## Delivered

- Architecture inventory and additive migration/rollback design: `docs/architecture/phase4-cms-foundation.md`.
- Local portable version-1 document validator: `src/lib/cms/articleDocument.ts`.
- Focused tests for stable identifiers, duplicate rejection, version/type/attribute rejection, image URL and alt validation, Unicode preservation, heading range and document bounds.
- Saved owner requirements and explicit production gates.

## Reused and proposed

Reuse existing blog posts/authors/categories/tags/series, CMS revisions, managed media and redirects. No duplicate article table, new global role, proprietary editor dependency or new storage bucket was created. Existing tables have RLS, but policy correctness is not yet accepted. The media bucket stays private; published asset delivery is not implemented. Core draft types are paragraph, heading, quote, list, code, image and divider. This is a data contract only, not a functioning editor or renderer.

## Findings requiring resolution before 4B

- Author policies do not constrain article ownership or protect publication fields.
- Soft-deleted published articles are not excluded by the current public article policy.
- Media metadata is public for all non-deleted assets, irrespective of publication state.
- CMS revisions are writable by staff; page publication is not transactional.
- Existing CMS page status names disagree between code and database.
- Generic blog CRUD sends a nonexistent body field and only filters its first 50 records.
- Legacy public Markdown links lack a protocol allow-list.
- Draft edits must be separated from the last published body.
- Blog/media landing destinations need repair after the foundation is accepted.

These are code/policy findings, not claims of successful exploit tests. The AAL2 role helper was read and confirmed; signed-in AAL1/AAL2, cross-author, publication, restoration and upload tests were not exercised this turn.

## Verified evidence

- Database snapshot: eight articles (five published, three drafts), one author, four categories, zero tags, zero managed assets, zero CMS pages and zero revisions.
- All 15 inspected content/media/redirect tables have RLS enabled.
- Nine private buckets; existing media cap is 25 MiB, with no bucket MIME allow-list.
- 23 active schedules listed; none is identifiable as a blog publisher. No schedules changed or due-article jobs invoked.
- Browser check `/tmp/browser/phase4-audit/check.py`: blog lists all five published articles; each article detail heading and canonical URL passes; guest CMS access shows sign-in and no CMS heading.
- Final full suite: 201 test files and 1,733 tests passed, including 20 article-document checks. Latest recorded application build passed. These tests do not prove live policy isolation or editor behavior.

## Not implemented or tested

No new CMS overview, article editor, autosave, uploads, taxonomy administration, review workflow, article status transitions, SEO editor, structured-data upgrade, RSS, publication scheduler, restoration, import/export or redirects. No article migration was run. No new performance results or complete accessibility audit. No full 355-tool browser processing regression this turn; existing automated tests were run. No live RLS simulations or isolated migration execution. These must not be reported as completed.

## Production requirements

Await explicit owner approval for audited additive Cloud changes; refresh backup evidence and test the full migration in isolation before application. Apply migration through the managed tool, verify actual schema/policies, then exercise guest/ordinary user/author/editor/admin AAL1/AAL2 paths. Only after 4A acceptance proceed to 4B. Publishing, deployment, schedule activation, content overwrites and deletions remain separately approval-gated. Two administrator exports and seven corrected summary jobs stay undeployed.
