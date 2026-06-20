# Audit & Cleanup Plan: Header, Pricing, Docs, Footer

## Audit Findings

**Header / MegaMenu (screenshot 1)**
- Mega menu panel feels disconnected: no visible separator between the category rail and tools list, weak elevation, oversized empty whitespace on the right.
- Category labels and tool rows are heavy (large icons + 2-line description) which makes scanning slow.
- "All Tools" trigger uses a pill shape that competes with the logo; remaining nav items (Pricing, Docs) feel orphaned.
- Three theme toggles (sun / moon / monitor) shown side-by-side is noisy | should collapse into one ThemeSwitcher button.
- No active-route indicator on Pricing / Docs.
- Search bar width is fine on desktop but mega menu overlaps the hero on small laptop widths.

**Pricing page (currently exists, 183 lines)**
- Functional but minimal: only 3 plans + FAQ, no feature comparison table, no billing toggle, no trust strip, still references "iLovePDF" brand in copy.
- Not "missing" - but needs a real redesign to feel like a SaaS pricing page.

**Docs page (the long block you pasted)**
- 6 cards, most links are `href="#"` dead links (Getting Started, Performance, Security, API Reference, FAQ sub-items).
- Mentions **iLovePDF** brand (should be DocTools).
- "API Reference" card is misleading - no API exists.
- "Security" card duplicates the /security marketing page.
- "FAQ" card duplicates content on Pricing page.
- Net: most of this page is filler. Should be trimmed to what actually works.

**Footer (screenshot 2)**
- 5 columns × ~5 links = 25 footer links, several redundant or low-value:
  - Categories column duplicates the MegaMenu (all 6 links jump to `/#tools`).
  - Resources: Blog, Community, Tutorials are thin marketing stubs.
  - Company: Press Kit, Brand, Careers are low-traffic stubs.
  - Newsletter band collects emails but has no backend.
- Net: too wide, dilutes focus.

---

## Phased Plan

### Phase 1 | Header & Navigation polish
- Tighten MegaMenu: add subtle divider between rail and tools grid, reduce row padding, hide category description on hover only, ensure max-height + scroll on small screens.
- Replace the three-icon theme toggle with the single `ThemeSwitcher` dropdown already in the codebase.
- Add active-route underline for Pricing / Docs.
- Add a small "Sign in" affordance spacing fix so Login / Get started don't crowd the search bar at 1024-1180px widths.
- Mobile: ensure MegaMenu collapses cleanly inside MobileNavSheet (audit only, fix if broken).

### Phase 2 | Pricing page rebuild
- Keep route `/pricing`, rewrite content:
  - Hero with monthly / yearly billing toggle (yearly = -20%).
  - 3 plan cards (Free, Pro, Business) with refined visual hierarchy and "Most popular" ribbon.
  - Feature comparison table (Files / Batch / API / Support / SSO / Storage).
  - Trust strip (logos placeholder, "Used by X teams", privacy claim).
  - Refreshed FAQ (6 questions, DocTools-branded, no iLovePDF references).
  - Final CTA band.

### Phase 3 | Docs page cleanup
- Remove dead-link cards: **Performance**, **API Reference**, **FAQ** (FAQ lives on Pricing).
- Keep & rewrite:
  - **Getting Started** | inline content (Quick start, Uploading, Processing, Downloading) rendered on the page itself, not `#` links.
  - **PDF Tools** | links to real routes (`/merge-pdf`, `/split-pdf`, `/compress-pdf`, plus "Browse all tools" → `/#tools`).
  - **Security & Privacy** | single card linking to `/security`, `/privacy`, `/gdpr`, `/cookies`.
- Replace all "iLovePDF" copy with "DocTools".
- Hook search input to filter remaining cards (already wired - keep).

### Phase 4 | Footer slim-down
- Reduce 5 columns → 4 columns:
  - **Product**: All Tools, Pricing, Changelog, Roadmap, Status.
  - **Resources**: Docs, Help Center, Blog. (drop Tutorials, Community)
  - **Company**: About, Contact, Careers. (drop Press Kit, Brand)
  - **Legal**: Privacy, Terms, Cookies, GDPR, Security.
- Delete the duplicated **Categories** column (already covered by MegaMenu).
- Remove the newsletter band (no backend wired) OR keep as visual-only with a "Coming soon" badge | recommend: **remove**.
- Keep brand block, socials, bottom status pill.
- Also delete the now-orphan marketing stub pages: `Tutorials.tsx`, `Community.tsx`, `Press.tsx`, `Brand.tsx` (and remove their routes from `App.tsx`).

---

## Technical notes
- All edits stay in: `src/components/Header.tsx`, `src/components/MegaMenu.tsx`, `src/components/Footer.tsx`, `src/pages/Pricing.tsx`, `src/pages/Docs.tsx`, `src/App.tsx` (route removals), plus deletion of 4 marketing page files.
- No backend / schema changes.
- No new dependencies.

Confirm and I'll execute Phase 1 → 4 in order (or tell me which phases to skip / reorder).
