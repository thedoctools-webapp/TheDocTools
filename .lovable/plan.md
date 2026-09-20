# Landing page redesign: ultra-modern rebuild

Goal: turn the home page from a stack of white cards into a single, confident, modern surface that makes the 381 tools feel instant and premium, without changing what the tools do.

## How we'll choose the look

1. I capture the current home page as a reference.
2. You pick three things visually: colour palette, font pairing, layout structure.
3. I generate three rendered design directions using your locked picks, shown side by side.
4. You pick one, and I build exactly that.

No guessing on the look | you choose before I touch the page.

## What gets rebuilt

- **Hero**: one dominant headline, one supporting line, search as the primary action. The "no upload, no signup, no watermark" promise becomes small trust chips instead of a competing sentence. Remove the duplicated "381+ tools" wording.
- **Search-first entry**: the existing Ctrl+K palette becomes the hero search, with fuzzy matching, recent tools and keyboard hints.
- **Depth and rhythm**: layered surfaces, a real dark/light system, gradient and glow tokens, generous section spacing so sections stop blending together.
- **Tool cards**: screenshot thumbnails (upload already exists), pricing label, category tint, hover state that reads as interactive.
- **Category browsing**: a bento-style category section replacing repetitive equal-weight grids, with popular tools surfaced higher.
- **Motion**: scroll-reveal sections, animated counters on the stats strip, smooth page transitions. Respects reduced-motion settings.
- **Proof and closing**: stats, use cases, FAQ and final call-to-action get consistent framing rather than separate visual languages.

## Technical approach

- Tailwind + shadcn stay; all new colours, gradients and shadows land as semantic tokens in `index.css` and `tailwind.config.ts` (no hardcoded colour utilities).
- Motion for React (`motion`) for scroll reveals, shared-layout transitions and hover physics; `useReducedMotion` guard throughout.
- View Transitions API for route changes where supported, with graceful fallback.
- Virtualised tool lists (`@tanstack/react-virtual`) so the long tool grid renders instantly at 380+ items.
- `cmdk` command palette promoted to hero search with fuzzy scoring and recents in local storage.
- Landing sections stay in `src/components/landing/*`, one concern per file; `Index.tsx` remains composition only.
- Heavy below-the-fold sections lazy-loaded; images served as responsive `srcset` with explicit dimensions to keep layout shift at zero.
- Existing SEO head, JSON-LD graph and FAQ structured data preserved exactly | content stays crawlable server-side via the prerender step.

## Out of scope

Tool functionality, pricing logic, admin console, backend changes.

## Order of work

1. Design tokens and typography system.
2. Hero + search.
3. Category and tool card system (with thumbnails and virtualisation).
4. Proof sections, FAQ, closing call-to-action.
5. Motion pass, accessibility pass, performance check in the browser.
