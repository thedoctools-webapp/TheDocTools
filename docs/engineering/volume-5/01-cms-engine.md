# Volume 5 | CMS Engine

Owner: Content Platform | Horizon: 2026-2030
Depends on: Volume 4 (authz + workflow)

## 1. Purpose

Structured, versioned, workflow-gated authoring for marketing pages, legal
pages, docs snippets, and dynamic landing routes. Client-side rendering,
server-side authority (RLS + `SECURITY DEFINER` publish path).

## 2. Domain Model

| Entity | Role |
|---|---|
| `cms_pages` | Page aggregate: slug, locale, route, status, seo, current version. |
| `cms_page_blocks` | Ordered content blocks (kind + jsonb content). |
| `cms_revisions` | Immutable snapshot per publish; `is_published` marks live rev. |
| `cms_pages_audit_log` | Actor + diff for every mutation. |

Status lifecycle: `draft -> in_review -> published -> archived`
(via `workflow_definitions` key `cms_page.publish`).

## 3. Authorization

| Action | Rule |
|---|---|
| view (published) | anyone |
| view (draft) | editor/owner via RLS |
| create/edit | `page:create|edit` (editor/owner) |
| publish | `page:publish` (moderator/owner) via `workflow_transition` |
| archive | `page:archive` (owner) |
| revert | owner, writes new revision from snapshot |

Enforced by `src/lib/cms/pages.ts` calling `requireCan()` + RLS.

## 4. Service Contracts

- `pages.list({ locale?, status?, route? })`
- `pages.get(slug, locale)`
- `pages.create({ slug, locale, route, title })`
- `pages.update(id, patch)`
- `pages.publish(id, reason?)` -> snapshot + `is_published=true`
- `pages.revert(id, revisionNo)`
- `blocks.list(pageId)` / `blocks.upsertMany(pageId, blocks)`

## 5. Rendering

Public renderer resolves `route -> latest published revision snapshot`,
hydrates block registry, streams SEO metadata from `cms_pages.seo`.
Preview mode requires `page:edit` and reads latest draft.

## 6. Non-Goals

- Full WYSIWYG editor (Volume 7, Admin Console).
- Multi-tenant per-org pages (single-tenant global CMS at this stage).

## 7. Loop Gate 5 Checklist

- [x] Domain doc locked
- [ ] Service layer wired to authz + workflow
- [ ] Publish path emits `service_events` + outbox
- [ ] Rendering contract shipped
