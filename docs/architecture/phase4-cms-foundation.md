# Phase 4A | CMS architecture and migration design

24 December 2026. Status: audited; local document contract implemented; live migration pending owner approval. This document supersedes conflicting assumptions in older CMS blueprints, not their unrelated requirements. No production readiness claim.

## Verified current architecture

- React/Vite application, React Router, TanStack Query, shared dashboard navigation and existing authentication. `use-mobile.tsx` already imports React; the supplied text is an instruction, not a compiler diagnostic.
- `/blog` and `/blog/:slug` are current public routes. Five published articles and three drafts exist. All five public articles and their canonical links were checked in the running preview without signing in.
- `/dashboard/admin/cms` is an existing administrator console using generic JSON CRUD; `/admin/blog-calendar` is a protected calendar. `/dashboard/content/blog` and `/dashboard/content/media` are link-only landing screens, not editors or upload libraries. Guest access to `/dashboard/admin/cms` redirects to sign-in.
- `blog_posts` has 26 fields, including Markdown body, title/excerpt, cover, author/category/series references, status, schedule/publication time, SEO title/description/image/canonical, counts, deletion timestamp, version and latest published revision number.
- Reuse `blog_authors`, `blog_categories`, `blog_tags`, `blog_series`, `cms_revisions`, `media_assets`, `media_folders`, `media_tags` and `redirects`. There are 1 author, 4 categories, 0 tags, 0 managed media assets, 0 CMS pages and 0 CMS revisions at audit time. Counts are a snapshot, not dashboard constants.
- `cms_pages` and `cms_page_blocks` model other pages; do not turn the blog into duplicate CMS pages or move public article URLs. `cms_revisions.aggregate_type` already accepts `blog_post`.
- RLS is enabled on all 15 inspected blog/CMS/media/redirect tables. Enabled RLS does not establish correct authorization.
- `has_role` enforces AAL2 for administrative/editorial roles and suspension checks. Existing role checks remain the source of truth; no global roles or grants will be changed without permission.
- Existing `media` bucket is private with a 25 MiB cap and no MIME allow-list. Its object policies grant staff access, not public reads. Nine private buckets exist. Do not make this bucket public.
- The 23 listed active schedules include no identifiable blog publication job. Historical documentation claiming `scheduled_publisher` is installed is not proof. Inspect actual command/handler ownership before activating any publisher.

## Confirmed gaps and risks

1. `blog_posts` author write policy has no ownership predicate. Any qualifying author can target other authors' posts. It also has no separate publish/status protection. The only non-internal trigger on this table updates `updated_at`. Fix this before connecting a new editor.
2. Public blog policy checks status/time but not `deleted_at`. Public article hooks also omit that filter. Public read and editor read policies must remain separate so authors can see their own drafts without exposing drafts to guests.
3. `media_assets` publicly exposes every non-deleted metadata row irrespective of publication. Private bytes alone do not keep metadata private. Add publication visibility before media intake.
4. `cms_revisions` permits staff UPDATE; immutable history needs a write boundary and restoration must create a new revision rather than mutate history.
5. `pages.publish` uses separate snapshot, status update and event calls, not a transaction. Its comment claiming workflow enforcement is misleading. It must not be reused as an atomic publisher.
6. `cms_pages` database statuses are `draft`, `review`, `published`, `archived`; the TypeScript service uses `in_review`. This discrepancy is for the existing pages subsystem, not permission to rename database values.
7. Generic CMS blog creation submits `content`, which is not a blog column; comments display `content`, while the actual field is `body`. Replace with typed editing after the security foundation passes.
8. Generic CRUD fetches at most 50 rows and filters only those rows. Blog/category hooks have unbounded single-response reads. New lists require database filtering, deterministic pagination and exact counts.
9. The public Markdown renderer does not execute raw HTML but allows unchecked link schemes. The new document contract refuses unsafe URLs; that does not repair the legacy renderer by itself.
10. Published article renderer uses live `body_mdx` and metadata, not a revision pointer. Editing a published row can overwrite the only live version. Keep draft working content separate.
11. Blog/media landing screens link to `/admin/blog` and `/admin/cms`; the verified calendar/CMS paths differ. Navigation needs correction in 4B, without introducing replacement public article URLs.
12. Legacy CMS documentation mentions `blog_revisions`, compiled `body_html`, full-text search and publisher jobs not established by this audit. Treat as proposals, not installed features.

## Target architecture

```text
Existing protected dashboard
  -> typed article queries/mutations with caller session + MFA
  -> validated draft JSON (schema version + stable block IDs)
  -> database author ownership and action permissions
  -> immutable cms_revisions snapshots
  -> atomic publication/review/restore boundary
  -> existing blog_posts public row + last published snapshot
  -> existing /blog/:slug with safe rendering

Private media intake -> validated managed assets -> approved publication delivery
Publication transaction -> existing outbox -> notification/search/feed invalidation
```

## Proposed additive database scope | not applied

- Keep `blog_posts` public fields and all eight existing rows untouched. Add nullable `draft_document jsonb`, nullable `draft_metadata jsonb`, and a defaulted draft edit version on the same entity. Do not backfill published bodies automatically. A separate working status may be needed to review an edit while the published status remains published; resolve it in the migration design, rather than changing live public status during autosave.
- Use existing `cms_revisions` for complete article snapshots (body, metadata, taxonomy, author, actor, timestamp). Add a published revision pointer only if the existing revision number cannot satisfy the public contract. Verify unique revision allocation under row locking.
- Add article/category and article/tag junctions only for actual many-to-many requirements. Preserve `category_id` as the primary category for old callers. Do not invent `blog_post_tags` as already present.
- Add separate editorial notes/reviews and publication logs because their private access rules differ from public articles. Add import jobs/records only in 4H, not preemptively.
- Add default-private publication visibility on `media_assets`; no object bytes or arbitrary base64 in JSON fields. Reuse bucket and asset checksum/index infrastructure.
- Keep the existing `redirects` concept. Add chain/loop validation before enabling redirect edits; do not rewrite any route or activate redirects in 4A.
- Use one permissive policy per command/role list. Anonymous reads must require published, non-deleted and due content; authenticated reads combine that public condition with own drafts and authorized staff access. Author ownership maps through `blog_authors.user_id`, not a comparison between author ID and user ID.
- AAL2 is required for staff and author administrative actions. Reuse existing permission keys (`blog.view`, `blog.publish`, `content.edit`, `content.review`, `media.manage`, `seo.manage`); audit grants before adding or assigning keys. Contributor capability remains a proposed mapping, not a new global role.
- Ordinary writes cannot alter public body, publication timestamps, counters, ownership or moderation state. Enforce protected-column/status changes in server/database boundaries, independently of frontend buttons.
- Use `(select auth.uid())` for constant-user policy checks. Index owner foreign keys and lists with equality column first then date/ID. Existing indexes cover slug, category, schedule, series and status/publication; new indexes must avoid duplication.

## Local draft contract delivered

`src/lib/cms/articleDocument.ts` is an isolated, unused-by-production validation contract for schema version 1: paragraph, heading H1-H6, quote, list, code, image and divider. It requires UUID block IDs, rejects duplicates/unknown types/attributes, validates image URLs and requires alt text (empty is explicitly decorative). Text remains literal Unicode. It bounds block count, individual text and overall serialized length. These bounds protect the future editor; they are not tool usage caps. JSON round trips remain portable. No HTML renderer, editor or draft persistence is claimed. Remaining block types belong to 4C.

## Migration, backup and rollback gate

No live changes while the approval card is unanswered. Lovable Cloud serves preview and production with one database. A migration is therefore a live change even if the website is not published.

Before applying: refresh backup evidence (the last owner-provided timestamp is 25 December 2026 21:33:25 UTC, reported 26 December 2026), enumerate dependencies/grants and existing rows, capture current policy/function definitions, review complete SQL and test it in an isolated environment. Use the migration tool only; do not hand-write platform migration history. Avoid destructive SQL and automatic article conversion. Do not revoke valid access accidentally, remove MFA, or broaden anonymous reads.

Acceptance: no article data changed, all five public articles still readable at the same URLs; guest and ordinary-user draft read denied; AAL1 staff denied; AAL2 staff permitted; authors restricted to own drafts; direct status/published-body edits refused; snapshots immutable; publication idempotent and transactional. Tests must exercise database policies, not only browser predicates. Signed-in cross-user tests and isolated migration tests remain outstanding.

Rollback: stop using new editor/write path first; leave additions intact, retain all snapshots; revert application reads to existing body fields. Reverse only the specific new policy/function behavior with a reviewed follow-up migration while retaining MFA and ownership safety. Never restore the entire shared database over newer user data automatically.

## Ordered acceptance gates

- 4A: architecture audit and local contract done; approved and independently tested database/security changes still required. Do not advance to 4B yet.
- 4B: exact content overview, paginated typed article lists and working taxonomy/author navigation; no invented statistics.
- 4C: structured block editor, keyboard reorder plus drag, undo/redo, autosave conflict handling, protected published snapshot, safe preview.
- 4D: managed media validation, draft/public separation, permissions, safe variants and actual upload/download checks.
- 4E: private review notes, permission-controlled transitions and actor history.
- 4F: safe public rendering, measured SEO recommendations, metadata/schema/feed/sitemap checks while preserving URLs.
- 4G: UTC scheduling, idempotent publication and restoration as new revisions; activation needs owner approval and isolated scheduling tests.
- 4H: format-specific preview/import confirmation, duplicates and rollback report, security and all-355-tool regression.

No external CMS, paid editor or new AI dependency is needed for 4A. No media was generated or uploaded. Seven summary jobs and two administrator exports remain undeployed as previously instructed.
