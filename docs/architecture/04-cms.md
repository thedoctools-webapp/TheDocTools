# 4. CMS (Tools, Blog, Docs)

## 1. Purpose & scope
Structured content management for three surfaces:
- **Tools** — catalog of DocTools utilities (name, slug, category, screenshots, FAQs).
- **Blog** — long-form MDX with authors, categories, tags, series, comments.
- **Docs** — hierarchical spaces → sections → pages with revisions and cross-links.

## 2. Non-goals
- Client-side rendering of user-generated JS (docs MDX runs a curated component allow-list).
- Real-time collaborative editing (planned; not in scope now).

## 3. Domain model
```
tools ──N:M── categories
tools 1──N tool_screenshots, tool_faqs, tool_versions, tool_related, tool_ratings
blog_posts N:1 blog_authors, blog_categories; N:M blog_tags; 1:N blog_revisions, blog_comments, blog_post_likes
doc_spaces 1:N doc_sections 1:N doc_pages 1:N doc_page_links, doc_feedback
```
Invariants:
- `slug` unique within scope (globally for tools/blog, per-space for docs).
- Publishing writes a `blog_revisions` snapshot atomically with the post update.
- Deleting a tool cascades screenshots/FAQs but soft-deletes ratings (retain aggregate).

## 4. Data model (highlights)
- `tools(id, slug UNIQUE, name, tagline, description, category_id, status, hero_image_url, config jsonb, seo jsonb, ...)`.
- `blog_posts(id, slug UNIQUE, author_id, title, excerpt, body_mdx, status ENUM(draft,scheduled,published,archived), published_at, seo jsonb, reading_time_seconds, ...)`.
- `blog_revisions(id, post_id, body_mdx, editor_id, created_at)` — immutable audit of edits.
- `doc_pages(id, section_id, slug, title, body_mdx, order_index, status, seo jsonb)` — `UNIQUE(section_id, slug)`.

Full-text: `tsvector` generated column on `blog_posts.body_mdx || title || excerpt`; GIN index. Docs use the same pattern.

## 5. RLS & authorization
- Reads: `status='published'` visible to anon; drafts visible to author + `content.review` permission holders.
- Writes: `content.author` may create drafts; `content.publish` required to flip to `published`; `content.moderate` for comments.
- Comments: `enforce_comment_status` trigger forces new comments to `pending` unless the author is a moderator+.

## 6. API surface
Reads via PostgREST with `select=...&status=eq.published`. Writes via typed hooks (`useCreatePost`, `usePublishPost`) that also insert `blog_revisions`.

MDX rendering: `@mdx-js/mdx` compiled at build for static pages; for user-authored blog/docs, MDX is compiled server-side in an edge function `mdx-compile` and cached in `blog_posts.body_html` (nullable, rebuilt on publish). Client renders sanitized HTML plus a whitelisted component registry.

## 7. State & caching
- Public lists: React Query, `staleTime: 5min`, revalidate on focus off.
- Editor: local draft autosave every 5s to `blog_posts` (status=draft) with optimistic concurrency via `updated_at` compare-and-set.

## 8. UX surfaces
- Public: `/blog`, `/blog/:slug`, `/docs/:space/:section/:page`, `/tools/:slug`.
- Admin: `/admin/cms/tools`, `/admin/cms/blog`, `/admin/cms/docs`, `/admin/cms/comments`.

## 9. Background jobs
- `scheduled_publisher` (every 5 min): flips `scheduled` posts whose `publish_at <= now()` to `published`.
- `reading_time_recalc` on publish trigger.
- Nightly `broken_link_scan` populates `doc_page_links.status`.
- Sitemap regeneration nightly + on publish.

## 10. Observability
- `cms.publish{type}`, `cms.revision_created`, `cms.comment_pending_backlog`.
- Alert: pending comments > 500 or oldest > 48h.

## 11. Security & privacy
- MDX sanitized via `rehype-sanitize` with strict schema; component allow-list enforced at compile time.
- Uploads via signed URLs (module 5).
- No `dangerouslySetInnerHTML` with untrusted input.

## 12. Performance & scale targets
- List queries p95 < 200 ms up to 100k posts.
- Individual post page LCP < 1.5s (SSG for public blog via prerender-in-Vite plugin, hydrated).

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| MDX compile error | store `compile_error` on row, keep last good `body_html`, alert author |
| Slug collision on publish | pre-check + `UNIQUE` guarantees; UI suggests suffix |
| Revision table growth | partition monthly at 10M rows |

## 14. Testing
- Snapshot tests for MDX → HTML sanitization.
- pgTAP for RLS on draft vs published.
- Visual regression (Playwright) for `/blog/:slug` and `/tools/:slug`.

## 15. Rollout & migration
Tools + Blog GA. Docs revisions and MDX server compile shipping incrementally behind `cms.mdx.server_compile`.

## 16. Cost model
Storage negligible for text; media dominates and lives in Storage (module 5).

## 17. Open questions
- Multi-language content (i18n): field-per-locale vs row-per-locale — leaning row-per-locale with `locale` column and unique `(slug, locale)`.
- Real-time collab (Yjs) — deferred.
