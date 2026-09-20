# Enterprise redesign: apply the steel system across the whole app

## What the screenshots show

I captured the home page, the All tools page, a tool page and Pricing.

1. Only the top block of the home page uses the new steel design. Everything below it (activity strip, PDF/Image sections, tool grid, FAQ, footer) is still the old near-white design, so the page reads as two different products stacked.
2. The header and footer were never converted, so a light bar sits on top of a dark surface.
3. The All tools page, tool pages and Pricing are untouched | plain white cards, one flat grid repeated for hundreds of rows, no hierarchy.
4. The same facts repeat three times on the home page (badge, headline, stat block).
5. No product visual anywhere: no screenshot, no live demo, nothing that shows a tool working.
6. Tool cards are all identical weight, so scanning 381 of them is monotonous.
7. One tool link I tried (`/pdf/merge-pdf`) is a 404, and there are React ref warnings in the shared page wrappers.

## The approach

Promote the steel design from one home-page block to the app's real theme, then rebuild each surface on it. The look you already approved stays locked: slate steel palette, JetBrains Mono headings, Work Sans body, bento composition.

### 1. Make steel the global theme
Move the steel tokens out of the scoped block and into the app's base dark theme so every page, card, input and menu inherits it. Remove the `.steel-scope` wrapper. Light mode gets a matching paper-and-steel variant instead of the current washed white.

### 2. Convert the shared frame
Header and footer rebuilt on the same surfaces: sticky slim header, glass background on scroll, command search as the primary action, condensed footer in three columns.

### 3. Rebuild the home page as one continuous surface
Keep the hero bay, then replace the six repeated card grids with: a live in-browser demo bay (drop a PDF, watch it merge, nothing uploaded), one animated counter band replacing all three duplicate stat blocks, a bento of featured categories at mixed sizes, a dense list for the long tail, then how-it-works, FAQ and call to action on steel panels.

### 4. Rebuild the All tools page
Steel surfaces, sticky filter rail, visible sort control and page navigation (the logic exists but the controls are not on the page yet), virtualised rows so hundreds of cards stay instant, screenshot thumbnails on cards, and the cost calculator and AI recommender moved into compact side panels instead of two tall full-width boxes.

### 5. Rebuild the tool page shell
One consistent workspace layout for all 381 tools: title and trust line, the work area as the dominant element, options in a side panel, results below, and the twelve SEO content sections collapsed into tidy steel accordions rather than a long wall of text.

### 6. Pricing, auth and dashboard
Same treatment: steel plan cards with one clear recommended plan, comparison table, and matching sign-in, sign-up and account screens.

### 7. Fix what is broken
Correct the tool route mismatch, clear the React ref warnings in the shared wrappers, and re-run the full 381-page smoke check plus accessibility checks at the end.

## Motion and quality bar

Scroll-linked reveals and hover depth via the motion library already installed, with a reduced-motion fallback. Page transitions use the View Transitions API where supported. Contrast checked against AA in both themes. No hardcoded colours anywhere | everything through the theme tokens.

## Technical notes

- Steel tokens graduate from the scoped `.steel-scope` block in `src/index.css` into `:root` / `.dark`; `tailwind.config.ts` font families switch to JetBrains Mono (display) and Work Sans (body).
- Landing sections stay in `src/components/landing/*` with `src/pages/Index.tsx` as composition only; `StatsStrip`, `PopularToolsRow`, `CategoryCardsGrid` are absorbed into bento cells and their dead files removed.
- `ToolPageLayout.tsx` and `ToolPageSections.tsx` keep their existing SEO output and JSON-LD untouched; only presentation changes.
- `AllTools.tsx` gains the missing sort and pagination controls plus `@tanstack/react-virtual` rows; URL-synced filter state stays as is.
- Verification: `bunx tsgo --noEmit`, `scripts/smoke-tools.mjs` across all 381 routes, `content:audit:tools`, and Playwright screenshots of home, tools, a tool page and pricing.

## Order of work

1. Global theme plus header and footer
2. Home page bento rebuild with live demo
3. All tools page
4. Tool page shell
5. Pricing, auth, account
6. Fixes, smoke tests, screenshots
