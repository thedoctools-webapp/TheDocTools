# Phase 2 Stage 2D | Catalogue, licences page, paid pages | 2026-12-15

Scope: the three pre-approved items. No tool changed, no record deleted, nothing published.

## 1. Tool catalogue

| Change | Status |
|---|---|
| Added the missing Image Upscaler entry | Verified |
| Aligned 7 entries with the app (name and short description): PDF Archival Metadata Preparation, Remove Background from PDF, Image Orientation Fixer, Page Weight Checker, CSS Scrollbar Styler, CSS Keyframe Timeline, WCAG Color Pair Checker | Verified |
| 27 archived entries and their redirects | Unchanged, Verified (count still 27) |

Evidence: after the change the database holds 355 published entries; compared one by one with the app's 355 tools: 0 missing, 0 extra, 0 name differences.

Not changed: three admin-only screens still count archived entries (would show 382). Categories and per-tool identifiers: Not Tested.

## 2. Open-source Licences page

- New page at `/licences`, linked in the footer of every page and added to the sitemap.
- Lists all 98 shipped libraries with version, licence, source link and the licence text found inside each installed package. The list is produced by a script from what is installed, not typed by hand.
- LGPL notice for the HEIC reader (libheif-js 1.23.7 with libheif and libde265, struktur AG): states it is unmodified, loaded as a separate replaceable file, links to the three source repositories, and serves the full LGPL-3.0 and GPL-3.0 texts.
- Licence mix: 77 MIT, 10 Apache-2.0, 4 OFL-1.1, 2 BSD-2-Clause, 1 BSD-3-Clause, 1 ISC, 1 MPL-2.0 or Apache-2.0, 1 MIT or GPL-3.0 (used under MIT), 1 LGPL-3.0.

| Check | Status |
|---|---|
| Page opens on desktop (1280) and phone (390), 98 rows, LGPL text opens, no sideways scroll | Passed (simulated browser) |
| Both licence text files are served | Passed |
| 6 packages ship no licence file (cloud-auth-js, @pdf-lib/fontkit, embla-carousel-react, input-otp, jsbarcode, next-themes); the page shows their declared licence and source link instead | Partially Verified |
| 2 packages have no source link in their own metadata (cloud-auth-js, tailwindcss-animate) | Open, cosmetic |

HEVC patents (separate from software licences): HEIC photos use HEVC video coding, which is covered by patent pools. The LGPL grants no patent rights. Whether a free, browser-side decoder needs a patent licence is a legal question; it is Not Tested and not answered by this page. Recommended: ask a lawyer before any commercial phase.

## 3. Paid-plan pages and messaging

One switch (`paid plans visible`, currently off) now controls all of it. Billing code and tables are untouched.

| Place | Now |
|---|---|
| Pricing, Enterprise quote, Checkout, Credits, Billing, Workspace billing, subscription portal | Open the All Tools page instead |
| Plans page inside the dashboard | Hidden from the menu; opens All Tools |
| "Pricing" in header, phone menu, tools menu, footer | Removed |
| "Enterprise" link in the top bar, quote buttons on On-premise and DPA pages | Go to Contact |
| Team cost calculator on All Tools | Hidden |
| Upgrade buttons and plan wording: dashboard overview, team settings, My hub, AI credits banner and message | Hidden or reworded |
| Sitemap | Pricing removed |

Evidence (simulated browser, desktop and phone, not signed in): 7 paid addresses each redirect to All Tools, the dashboard Plans address goes to sign-in, no Pricing link on the home page or phone menu, no cost calculator. Signed-in screens (dashboard overview, team settings, My hub): changed and built, Not Tested on screen.

## 4. Found, not changed

1. AI Summarize stops working when an account's AI credits reach zero. It is not one of the 355 tools, but it is a usage cap. Requires a decision.
2. The search description stored for the hidden Pricing page still mentions plans; it is unreachable while the page is hidden.
3. Published site still shows the old pages until the next publish (Requires Approval).

## 5. Same-rule check: nothing may tell visitors that paid plans exist

Searched every page, menu, message, public file and email template for pricing, plan, upgrade, credit and billing wording.

| Place | Result |
|---|---|
| Header, phone menu, tools menu, footer, top bar, 404 page list, sitemap, robots file | Follows the rule (read and run) |
| Home page FAQ and Help page FAQ ("we may add paid plans in the future") | Fixed: now says the tools are free |
| "Out of AI credits. Upgrade..." messages (AI Summarize, shared AI runner) | Fixed: no upgrade wording |
| Team settings "Upgrade to add more" message | Fixed |
| Email templates, public text files, page titles of reachable pages | Follows the rule (read) |
| Enterprise sales pages: On-premise ("pricing and a rollout plan"), Contact sales ("Custom pricing"), DPA page ("Enterprise plans include...") | Not changed: these sell paid enterprise offers and were not in the approved list. Requires a decision |
| Text kept in the database (blog posts, docs, help articles, changelog) | Not Tested |
| Admin billing and quotes screens | Left visible to administrators by design |
