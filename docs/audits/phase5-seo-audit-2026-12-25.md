# Phase 5 | SEO audit and safe implementation plan

Date: 25 December 2026
Status: Audit only | no code, database, function, schedule, provider or published-site change was made
Site checked: https://thedoctools.lovable.app (published) against the workspace at commit `ff3745b5`
Companion plan: `docs/plans/phase5-8-implementation-plan-2026-12-24.md` (section 4)

## 1. How this audit was done

| Evidence | Method | Coverage |
| --- | --- | --- |
| What the published site serves | SEO site check, with and without JavaScript | All 26 pages in the marketing sitemap, plus one tool page, one category page, `/tools`, and one unknown address |
| Sitemaps | Downloaded the live index and all five shards, compared with the workspace files | 473 live URLs, 474 workspace URLs |
| Backend records | Read-only queries | SEO tables, policies, blog and documentation records |
| Source | Code search and file reads | Sitemap generator, prerender script, head builders, admin SEO pages |
| Existing project checks | `audit-metadata`, `audit-link-graph`, `audit-seo-health` | Registry tools, categories, workflows |

| Served HTML of every listed page | Fetched each address without JavaScript and read title, description, canonical, heading and text length | All 473 live sitemap addresses: 355 tools, 69 categories, 26 marketing, 20 converters, 3 workflows |

Not checked: Google indexing, rankings, clicks, crawl errors (Search Console is not connected), Core Web Vitals field data, the after-JavaScript view of pages outside the 30 read in a browser, and real browser behaviour in Safari or Firefox.

## 2. Findings, most important first

### P1 | Blocks pages from being read or trusted

**F1. Five published articles serve no article content without JavaScript.**
Each of `/blog/reduce-pdf-file-size`, `/blog/merge-pdf-files-guide`, `/blog/pdf-to-word-guide`, `/blog/ocr-explained`, `/blog/compress-images-for-web` serves 0 headings and 9 characters of text. Their title, description, `og:title` and `og:description` in the served HTML are the homepage values; the article values appear only after JavaScript. Article structured data is also JavaScript-only. Cause: the prerender script gives these addresses a canonical-only page (step 3) because blog content lives in the backend and is not read at build time.

**F2. The homepage serves 9 characters of text without JavaScript.**
0 headings, 1 link. Its canonical and `og:url` are added by JavaScript. After JavaScript it has 119 links and 7,719 characters. Cause: `"/"` is pre-marked as done in the prerender script and never receives body content.

**F3. Unknown addresses answer 200 and look like the homepage to a reader without JavaScript.**
`/zzz-nope` returns HTTP 200 with the homepage title, no `noindex`, and no canonical in the served HTML. The `noindex,follow` tag and the "Tool not found" title are added only after JavaScript. The HTTP status is a hosting behaviour that this project cannot change with the current framework.

**F4. Old-style tool addresses answer 200 with homepage metadata.**
`/tools/compress-pdf` and `/tools/pdf/compress-pdf` both return 200 with the homepage title and no canonical or forwarding tag in the served HTML. `RedirectGate` forwards them only in the browser.

**F5. `/developers/api` has the homepage title and description, even after JavaScript.**
It is listed in the sitemap, has 0 headings without JavaScript, and is the only duplicate title and description found among the 26 pages read.

### P2 | Weakens accuracy or control

**F6. Sitemap dates are the build date, not page dates.**
`scripts/generate-sitemap.ts` sets `lastmod` to today's date in eight places. Live result: 337 of 355 tool entries, all 69 category entries, all 20 converter entries and all 26 marketing entries carry `2026-12-23`. Only 18 tool entries and the 3 workflow entries carry real dates.

**F7. Static information pages serve one heading and one sentence without JavaScript.**
18 pages (about, blog index, careers, changelog, contact, cookies, docs, dpa, embed, gdpr, help, licences, privacy, roadmap, security, terms, trust, workflows) serve between 66 and 263 characters. Their titles, descriptions and canonicals are correct in the served HTML.

**F8. The AI-assistant guide file points to non-canonical addresses and a wrong tool count.**
`public/llms.txt` says "380+" tools (355 are published; other pages say "350+"). 18 of its 32 links use `/tools/<category>/<slug>`, which is not the canonical flat address and falls under F4.

**F9. Blog addresses in the sitemap are a hardcoded list of five.**
They match the five published articles today. Publishing a sixth article would not add it; unpublishing one would not remove it.

**F10. The workspace sitemap adds `/workspace`, a page marked `noindex`.**
It is in the workspace marketing shard (27 URLs) but not yet live (26). It must be removed before the next publish.

**F11. Four SEO admin screens work on data that the public site does not use.**

| Screen | What it edits | Public effect today |
| --- | --- | --- |
| SEO overview | Counts from `tool_content` | None: `tool_content` has 0 rows, so every figure is zero |
| Meta editor | `tool_content` titles and descriptions, first 200 rows | None: tool heads come from code |
| Sitemap manager | `sitemap_overrides` | None: the generator never reads it |
| Redirects | `seo_redirects` (301/302) | None: no code path resolves them for visitors |

**F12. Parallel, unused SEO systems.**
`src/lib/seo/engine` has no consumer anywhere in the app. `seo_robots_rules` has 7 rows that no code reads; they differ from `public/robots.txt` (the table disallows only `/admin` and `/api/`; the file disallows 14 private paths). Tables `seo_metadata`, `seo_documents`, `seo_redirects`, `redirects`, `sitemap_overrides`, `seo_audits`, `seo_issues` all have 0 rows. `supabase/functions/sitemap` emits `/tools/<slug>` addresses that conflict with the canonical flat addresses and is not what the site serves.

**F13. Share image is 744 KB at 1344x768.**
Every page uses the same image. Messaging apps can drop a preview image this large.

### P3 | Minor or informational

- F14. No site icon link tag; `/favicon.ico` is found by convention only.
- F15. `/compress-pdf/` with a trailing slash returns 200 rather than forwarding; the canonical tag points to the right address.
- F16. Metadata check: 25 warnings for short descriptions or titles, 0 errors. Two workflows reference steps (`protect-pdf`, `scan-to-pdf`) missing from the older SEO registry.
- F17. Link check: 33 warnings for related-tool references missing from the older SEO registry and 1 tool (`heic-to-jpg`) with no inbound related link. These cover the older registry only, not the full 355-tool catalogue.
- F18. Hub pages serve only a heading and a short introduction without JavaScript: 60 of 69 category pages serve under 300 characters (median 219), all 20 converter pages serve about 157, and all 3 workflow pages about 141. Each has its own title, description, canonical and one heading.
- F22. 96 of 355 tool descriptions are under 70 characters and 2 tool titles exceed 60 characters. Informational only; wording changes need owner approval.
- F19. Nine published documentation records exist; only `/docs` is in the sitemap. Whether each has its own public address was not confirmed in this audit.
- F20. The stored SEO review has one open item: Google Search Console is not connected. Its other scans date from July 2026 and are stale.
- F21. FAQ structured data is emitted from five code paths. Existing valid FAQ data is kept; none will be added.

### Confirmed working

- `robots.txt` returns 200, blocks no public content, and names the correct sitemap.
- All five sitemap shards return 200 as XML, with 0 duplicates and only the production host.
- All 355 tool pages return 200 and serve their own title, description, self-canonical, one heading and between 2,248 and 5,096 characters of text without JavaScript. No tool page shares a title or description with another page.
- Across all 473 addresses: 0 non-200 answers, 0 wrong canonicals, 0 `noindex` pages. The only missing canonical is the homepage (F2) and the only duplicate title and description is the homepage value on the six pages in F1 and F5.
- `/tools` serves 399 links and 6,469 characters without JavaScript.
- `http://` forwards to `https://` with a 301.
- Every SEO table has row-level security; write access requires an editor or higher role with a two-step-verified session (`seo_is_editor`) or the `seo.manage` permission.

## 3. Safe implementation plan

Every stage below is workspace-only until its own approval. Nothing reaches visitors until the owner approves publishing. No stage changes a tool's behaviour, a public address, or article wording.

### Stage 5.1 | Corrections with one right answer (no backend change)

| Step | Fixes | Change |
| --- | --- | --- |
| 1 | F6 | Remove build-date `lastmod` values; keep the 21 real dates; omit `lastmod` elsewhere |
| 2 | F10 | Remove `/workspace` from the sitemap |
| 3 | F5 | Give `/developers/api` its own title and description, taken from the page's visible heading and introduction |
| 4 | F8 | Rewrite `llms.txt` links to canonical flat addresses and replace "380+" with a figure derived from the catalogue |
| 5 | F13, F14 | Replace the share image with a 1200x630 file of a few hundred KB; add the icon link tag |
| 6 | F3, F4 | Prebuild old-style tool addresses as forwarding pages with a canonical to the flat address; document that a true 404 status is not available on the current hosting setup |

Checks: unit tests for the sitemap generator (no build-date values, no `noindex` page, no duplicates), the existing prerender tests, and a site check of the dev build compared with the published site.
Risk: low. Rollback: revert the commit.

Status, 26 December 2026: done in the workspace, not published.

| Step | Result | How it was checked |
| --- | --- | --- |
| 1 | 21 of 473 sitemap entries carry a date (18 tools, 3 workflows, each from its own registry record); the other 452 and the index carry none | `src/seo/sitemap.test.ts`; regenerated files counted |
| 2 | `/workspace` is not listed; marketing shard has 26 addresses | same test; regenerated file |
| 3 | `/developers/api` serves "Developer portal | DocTools", its own description, canonical and heading, in the built HTML and after the app loads | built file read; browser check |
| 4 | `llms.txt` and `llms-full.txt` regenerated: 0 `/tools/` links, absolute addresses, tool figure derived from the catalogue ("350+"); the install manifest said "380+" and now says "350+" | regenerated files read |
| 5 | Share image is 1200x630, 28 KB, cropped from the existing artwork; icon link tag added | file inspected; address answers 200 on the published host |
| 6 | 726 forwarding pages for `/tools/{tool}` and `/tools/{category}/{tool}`, each with a canonical and an immediate forward to the flat address; `/tools/{tool}` now opens the tool in the browser instead of the catalogue | `src/seo/oldToolAddresses.test.ts`; built files read; browser check |

Still open from F3: an address that matches nothing answers 200 with the fallback page. The hosting setup returns the same file for every unknown address, so a 404 status cannot be produced from this project; the page stays `noindex` once the app loads.

### Stage 5.2 | Content in the served HTML (build-time read of published content)

| Step | Fixes | Change |
| --- | --- | --- |
| 1 | F1, F9 | At build time, read published articles through the public, session-free key; prebuild each article with its own title, description, heading, body text and Article data; derive sitemap blog entries and their `lastmod` from the same records |
| 2 | F2 | Prebuild the homepage body: heading, introduction and category links from the existing catalogue data |
| 3 | F7, F18 | Prebuild the full text of static information pages, and the tool lists of category, converter and workflow pages, from their existing source |
| 4 | F19 | Confirm the public address of each documentation record, then prebuild and list those that are public |

Safeguards: no service-role key in the build; if the content read fails, the build reports SEO as incomplete instead of shipping homepage metadata on article addresses; drafts and deleted records are excluded and tested.
Decision needed first: step 1 makes the build depend on reading live published articles.
Risk: medium. Rollback: revert the commit; the previous canonical-only pages return.

### Stage 5.3 | One source of truth for SEO controls

| Step | Fixes | Change |
| --- | --- | --- |
| 1 | F11 | Label the four admin screens honestly: "Not connected to the public site" until each is wired, and replace first-200 and first-500 reads with complete paging |
| 2 | F11 | Point the SEO overview and meta editor at the data the site really uses (code-defined heads plus `seo_metadata` overrides) |
| 3 | F12 | Decide per unused system: wire it, or retire it. Recommendation: keep `seo_metadata` (already read by the site), keep `public/robots.txt` as the only robots source, leave `src/lib/seo/engine`, `seo_documents`, `seo_robots_rules` and the `sitemap` function unused and marked as such. No table is dropped |
| 4 | F11 | Redirects: choose between build-time forwarding pages generated from approved records, or keeping redirects code-only. Server 301, 302 and 410 statuses are not available on the current hosting setup |

Risk: low for steps 1 to 2 (admin screens only). Steps 3 to 4 need an owner decision.

### Stage 5.4 | Validation, structured data and links

1. Extend the metadata and link checks from the older registry to the full 355-tool catalogue, all categories, converters, articles and static pages (F16, F17).
2. Add a build-output crawl that reads every prebuilt page and reports missing or duplicate titles and descriptions, wrong canonicals, broken internal links, orphan pages and invalid structured data.
3. Store results in the existing `seo_audits` and `seo_issues` tables only after approval to write there; until then the report is a file.
4. Keep existing valid FAQ data; add none (F21).

Risk: low. Read-only checks.

### Stage 5.5 | Search Console and monitoring (needs owner action)

1. Connect Google Search Console with the owner's Google account, verify the published address and submit the sitemap (F20). This needs one publish for the verification tag.
2. Show `Not connected` in the admin until a real read succeeds.
3. Add the SEO monitoring view on top of Stage 5.4 results.

## 4. Approvals needed

| Item | Needed before |
| --- | --- |
| Start Stage 5.1 in the workspace | Any code change |
| Build-time read of published articles | Stage 5.2 step 1 |
| Fate of unused SEO systems and the redirect approach | Stage 5.3 steps 3 to 4 |
| Writing audit rows to the backend | Stage 5.4 step 3 |
| Google account connection | Stage 5.5 |
| Publishing | Any stage reaching visitors |

## 5. Limits that will remain

- Unknown addresses will keep answering 200, and server-level 301, 302 and 410 are unavailable, unless the app moves to server rendering. That move is optional and is not part of this plan.
- Verified search and link-preview crawlers already receive the fully rendered page from the hosting platform. The gaps in F1, F2 and F7 affect other readers, such as AI assistants that open a link directly.
- No ranking, indexing or rich-result outcome is promised by any stage.
