## Goal

Refactor the homepage and global shell to match the new Design System v1.0: cleaner minimal SaaS layout, strict color/spacing tokens, and a guided top-to-bottom flow. Scope is **frontend / presentation only** — no backend, routing, or tool logic changes. All 380+ tool pages keep working.

## What changes

### 1. Design tokens (`src/index.css`)
Rewrite the base `:root` (light) and `.dark` token blocks to match the spec exactly, converted to HSL:
- Light: bg `#F8FAFC`, surface/card `#FFFFFF`, elevated `#F1F5F9`, border `#E5E7EB`, text `#0F172A` / `#64748B` / `#94A3B8`, primary `#3B82F6`.
- Dark: bg `#0B0F14`, surface `#111827`, card `#1A2332`, elevated `#1F2937`, border `#263244`, text `#E5E7EB` / `#9CA3AF` / `#6B7280`, primary `#3B82F6`, hover `#2563EB`.
- Add `--surface`, `--elevated`, `--border-subtle`, `--focus-ring` vars (keep existing tool-* color vars untouched so all 380+ tool pages still render).
- Set body font to Inter (keep Space Grotesk only as optional display fallback per existing memory).

### 2. Header (`src/components/Header.tsx`)
Rebuild to the 3-zone control bar:
- LEFT: DocTools logo only.
- CENTER (lg+): compact 36–40px rounded search with `⌘K` hint, opens command palette / dropdown results (reuse current `searchResults` logic).
- RIGHT: ThemeSwitcher + ghost "All Tools" link (`/#tools`) + auth avatar/login (kept).
- Sticky 60–64px, transparent at top → solid `--surface` + subtle border + backdrop blur on scroll (scroll listener).
- Remove the heavy mega-menu NavigationMenu (replaced by All Tools page + search). Keep mobile sheet but simplified to: search + All Tools + auth.

### 3. Command Palette (new, lightweight)
Add `src/components/CommandPalette.tsx` using existing shadcn `command` primitive:
- Cmd/Ctrl+K global shortcut (registered in `Header`).
- Searches `allTools` with keyboard nav, navigates on Enter.

### 4. Hero (`src/components/HeroSection.tsx`)
Reshape to spec:
- 80–120px vertical padding, max content width 700–800px.
- Visual order: large 56–64px rounded search (dominant) → headline (40–48px) → quick action pills (max 6) → 1‑line subtext + trust signals (`Free • No signup • Instant`).
- Subtle radial accent glow only, no heavy illustration.
- Keep autocomplete dropdown logic.

### 5. Popular Tools (`src/components/PopularToolsRow.tsx`)
- Cap at 8 cards, 3-col desktop / 2 tablet / 1 mobile (or horizontal snap on mobile).
- Larger 20–24px padding cards: icon → name → 1-line outcome description.
- Remove "Popular" badge spam (section header already conveys it).

### 6. Category Grid (`src/components/CategoryCardsGrid.tsx`)
- Exactly 6 categories (already has 6) — re-style:
- Icon (24–32px) → Name → tool count (computed live from `allTools` per filter, not hardcoded `"50+"`) → 1-line description.
- Equal visual weight, left-aligned content, hover translateY(-4px) + accent border.

### 7. Featured Category Sections (new component)
Add `src/components/FeaturedCategorySections.tsx`:
- 4 blocks: PDF, Image, Developer, Text/Data.
- Each: header (title + "View All →") + 6–8 tools selected from `allTools` (popular first, then first N).
- Standard tool cards, 3–4 columns.

### 8. Trust / Features (`src/components/TrustSection.tsx`)
Trim to 4 items in a horizontal row: Fast Processing, Secure & Private, Batch Processing, Smart Utilities — icon + title + 1-line only.

### 9. Recent & Favorites (new component)
Add `src/components/RecentFavorites.tsx`:
- Two columns side-by-side (stack on mobile).
- Recently Used: reads from existing `useRecentTools` hook (last 4–6).
- Favorites: reads from existing `useFavoriteTools` hook.
- Compact 44–56px rows, icon + name, with documented empty states.

### 10. Footer (`src/components/Footer.tsx` + remove `FooterToolsMenu`)
Replace dense 7-column tool dump with the 3-column spec:
- Col 1 Categories (6 max linking to `/#tools` with filter), Col 2 Popular Tools (6 from `allTools.filter(isPopular)`), Col 3 Company/Legal.
- Bottom row: small centered copyright + tagline, low opacity.
- Stop importing `FooterToolsMenu` (file kept on disk but unused).

### 11. Homepage order (`src/pages/Index.tsx`)
Reorder strictly to:
1. Header  2. Hero  3. PopularToolsRow  4. CategoryCardsGrid  5. FeaturedCategorySections  6. TrustSection  7. RecentFavorites  8. Footer.
Remove `UseCaseSection`, `ToolGrid`, `StatsBar`, `TestimonialsSection` from the homepage (components stay in repo but are removed from the page to match the spec's "no filler" rule).

## Out of scope
- No changes to individual tool pages, routes, auth, dashboard, or Supabase.
- No removal of `--tool-*` color tokens (still used by tool icons).
- Memory rule "no em-dashes" respected throughout.

## Files to add
- `src/components/CommandPalette.tsx`
- `src/components/FeaturedCategorySections.tsx`
- `src/components/RecentFavorites.tsx`

## Files to edit
- `src/index.css` (token rewrite)
- `src/components/Header.tsx`
- `src/components/HeroSection.tsx`
- `src/components/PopularToolsRow.tsx`
- `src/components/CategoryCardsGrid.tsx`
- `src/components/TrustSection.tsx`
- `src/components/Footer.tsx`
- `src/pages/Index.tsx`

Reply "approve" to implement, or tell me what to change.