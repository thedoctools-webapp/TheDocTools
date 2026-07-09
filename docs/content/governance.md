# Content Governance (Phase 4)

## Ownership

| Role                 | Responsibility                                             |
| -------------------- | ---------------------------------------------------------- |
| Editorial Director   | Approves style guide changes and tone.                     |
| Category Editor      | Owns copy quality for a category (PDF, image, etc.).       |
| Tool Author          | Writes registry entry + content block for a new tool.      |
| Reviewer             | Signs off on accuracy and framework fit before `gold`.     |

## Content lifecycle

Every tool carries `content.status` in `src/seo/registry/tools.ts`:

- `seed` | registry stub with `answer`, `description`, `faqs`, `howTo` only.
  Not indexable in production; ships with `noindex`.
- `expanded` | hero, benefits, use cases populated. Indexable, but flagged for
  editorial follow-up.
- `gold` | full editorial coverage per the tool template.

Promotion rules:

- `seed -> expanded`: reviewer confirms hero + benefits + use cases pass the
  style guide and Flesch >= 55.
- `expanded -> gold`: adds troubleshooting, best practices, warnings,
  expanded FAQs, privacy note, and author + reviewer meta.

## Update cadence

- `updatedAt` bumps on any content change (drives sitemap `<lastmod>`).
- Every `gold` tool re-reviewed at least every 180 days.
- CI audit (`scripts/audit-content.ts`) blocks merges that:
  - lower a tool's status,
  - introduce a forbidden phrase,
  - remove the privacy marker from an indexable tool,
  - drop Flesch below 55 on the answer + hero copy.

## Deprecation

- Mark `indexable: false` and add a redirect entry in `src/seo/redirects.ts`.
- Registry entry stays for one release cycle so downstream links resolve.

## Ownership file

Category ownership is tracked in `docs/content/owners.md` (created per team as
DocTools scales past 380 tools). The registry is the source of truth; owners
file only records humans.
