## Goal

Turn DocTools into a production ready, enterprise grade SaaS that feels like a 2026 product. Frontend / presentation only. No payments, no billing, no backend logic changes. All 380+ tools keep working.

Three pillars: (1) world class header + landing + footer, (2) fill missing pages users expect from a real SaaS, (3) collapse theme system to one light + one dark theme with a true 2026 design language, plus SEO, speed, and full responsiveness.

---

## 1. Theme system: remove multi color palette, keep only Light + Dark

Current state: `ThemeSwitcher` has 5 color palettes (Red, Ocean, Purple, Sunset, Dark Tech) controlled via `useAppTheme` and `data-theme` overrides in `index.css`. You want this gone.

Changes:
- Rebuild `src/components/ThemeSwitcher.tsx` into a clean **Light / Dark / System** segmented control (Sun, Moon, Monitor icons), no palette grid, no popover required, instant toggle in the header.
- Delete the 5 palette blocks from `src/index.css` (`[data-theme="ocean"]`, `purple`, `sunset`, `dark-tech` and their `.dark` variants).
- Simplify `src/hooks/useAppTheme.ts` to expose only `theme`, `setTheme`, `resolvedTheme`, `isDark`, `toggleDarkMode`. Remove `palette` / `setPalette` and the `localStorage('theme-palette')` logic; clear the key on first mount.
- Lock the brand to Ocean Blue per the uploaded screenshot: `--primary: 217 91% 60%` (#3B82F6) with hover `#2563EB`. Already set, just confirm and remove conflicting overrides.

## 2. Design tokens upgrade (2026 feel)

Edit `src/index.css`:
- Refine neutrals for higher contrast and softer surfaces. Add motion + elevation tokens used everywhere:
  - `--shadow-xs`, `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-glow` (primary tinted).
  - `--radius-sm 8px`, `--radius-md 12px`, `--radius-lg 16px`, `--radius-xl 24px`.
  - `--gradient-hero`, `--gradient-primary`, `--gradient-surface`, `--gradient-mesh` (subtle radial mesh used on Hero + section dividers).
  - `--ease-out-expo`, `--duration-fast 150ms`, `--duration-base 220ms`.
- Keep all `--tool-*` tokens untouched so every tool page keeps its accent color.
- Add a global focus-visible ring, smoother scroll, prefers-reduced-motion handling, and consistent text selection color.

Tailwind: extend `tailwind.config.ts` with the new shadow, radius, gradient, and easing tokens so components can use them directly (`shadow-glow`, `rounded-xl`, etc.).

## 3. Enterprise header (`src/components/Header.tsx`)

Rebuild to a true SaaS app bar that looks great on every breakpoint:

Desktop (lg+):
- 64px sticky bar, transparent at top, on scroll: `bg-background/80 backdrop-blur-xl` + 1px subtle border + shadow-xs.
- LEFT: Logo + small wordmark, plus a low-key "All Tools" hover-mega-menu trigger that opens a wide panel listing the 6 categories with their top 4 tools each (data from `allTools` + `toolCategories.ts`).
- CENTER: Compact pill search (36px) with `⌘K` hint, opens existing `CommandPalette`.
- RIGHT: "Pricing" link (placeholder page), "Docs" link, vertical divider, Theme toggle (Light/Dark/System), Auth (Login button or avatar dropdown for signed in users with Dashboard, Profile, Admin if applicable, Sign out).

Tablet (md):
- Same layout, hide All Tools mega menu trigger, keep search compact (icon-only that expands), keep theme + auth.

Mobile (sm):
- Logo left, search icon + theme + hamburger right.
- Slide-in sheet (use `src/components/ui/sheet.tsx`) with: search input, primary nav (All Tools, Pricing, Docs, Blog, Changelog, Status), categories accordion, auth section, theme toggle at bottom. Animated, swipe to close.

Add an "Announcement bar" slot above the header (dismissible, stored in localStorage) for product updates - hidden by default but available.

## 4. Landing page (`src/pages/Index.tsx`) - full 2026 narrative

Reorder and rebuild section by section. Each section is its own component, fully responsive, mobile first, with consistent vertical rhythm (py-16 md:py-24).

Order:
1. **Header** (above)
2. **Hero** - rebuild `HeroSection.tsx`:
   - 2026 look: large H1 (clamp 36px to 64px), gradient mesh background (subtle), animated word swap in the headline ("Every PDF / Image / Code / Data tool you need").
   - Dominant 56px rounded search with live results dropdown (already partially built, polish empty state and keyboard nav).
   - 6 quick action chips below.
   - Trust microcopy + 4 logos row ("As used by teams at...") - placeholder grayscale logos.
3. **Live stats strip** - small 4 metric row (tools count from `allTools.length`, files processed (static), categories, uptime) with subtle counter animation.
4. **Popular tools row** - keep `PopularToolsRow`, restyle cards (2026: soft shadow, 1px border, hover: lift + primary glow, icon tile with `--tool-*` accent).
5. **Category cards grid** - 6 categories, equal weight, live tool counts, hover micro-interactions.
6. **Featured category sections** - keep existing component, restyle with consistent card style and a "View all in {category} →" CTA.
7. **How it works** (NEW) - 3 step horizontal flow: Pick a tool → Upload your file → Download result. Icons + 1 line each. Reinforces ease of use.
8. **Why DocTools** (NEW) - feature grid with 6 items: Privacy first (client side), Lightning fast, No signup needed, Works offline-ish, Batch processing, Open standards. Icon + title + 1 short paragraph.
9. **Use cases** - swap `UseCaseSection` for a tabbed component (Students, Designers, Developers, Marketers, Legal/HR, Small business) showing 3-4 relevant tools per audience.
10. **Tool directory teaser** - condensed `ToolGrid` with category filter + search, "Browse all 380+ tools →" CTA going to `/tools`.
11. **Testimonials** (NEW lightweight) - 3 short quotes in cards. Marked as illustrative.
12. **FAQ** - reuse `FAQSection.tsx`, ensure JSON-LD FAQ schema is emitted.
13. **Recent & Favorites** - keep, only renders if user has data, otherwise hide entirely (no awkward empty section).
14. **CTA banner** (NEW) - "Ready to get started? Pick a tool, no signup." with search.
15. **Footer** (below).

Remove from page: `StatsBar` (replaced by stats strip), old `TestimonialsSection` if duplicative.

## 5. Footer (`src/components/Footer.tsx`) - real enterprise footer

Replace 3 column footer with a 2026 mega footer:

Top band:
- 5 columns on desktop, 2 on tablet, accordion on mobile.
  - Col 1: Brand block (logo, 2-line description, social icons - X, GitHub, LinkedIn, YouTube).
  - Col 2: Product (All Tools, Categories, Popular tools, What's new / Changelog, Roadmap).
  - Col 3: Resources (Docs, Blog, Help center, Tutorials, API reference placeholder).
  - Col 4: Company (About, Contact, Careers, Press kit, Partners).
  - Col 5: Legal (Privacy, Terms, Cookies, GDPR, Security, DPA).

Middle band: Newsletter capture (email input, "Get product updates" - just UI, posts nowhere yet, optimistic toast).

Bottom band: Copyright | Status pill (green dot "All systems operational") | Region selector (visual only) | Theme toggle mirror.

Delete `FooterToolsMenu` import (file stays on disk, unused).

## 6. Missing pages to add (frontend stubs)

These are pages a serious SaaS landing always has. Build clean, on-brand layouts; content can be placeholder. All registered in `src/App.tsx`, all SEO ready.

Public marketing:
- `/about` - story, mission, principles, team grid (placeholder).
- `/contact` - contact form (UI only, simulated submit + toast), email + social links, FAQ teaser.
- `/blog` - already exists, polish list + add a single article template `/blog/:slug` (static markdown style).
- `/changelog` - timeline of releases with version + date + bullets.
- `/roadmap` - 3 columns: Now / Next / Later, voting UI (visual only).
- `/docs` - already exists, ensure it has a sidebar + search + sample articles (Getting started, FAQ, API placeholder).
- `/help` - help center hub linking to docs categories.
- `/tutorials` - card grid of how-to guides.
- `/pricing` - already exists, keep but show "Free for now, paid plans coming soon" banner so it stays honest with no payments.
- `/tools` - dedicated full directory page (search + category filter + sort) so the homepage stays light.
- `/categories/:slug` - one page per category with all its tools and an SEO friendly intro.
- `/status` - simple system status board (placeholder green status).

Legal:
- `/privacy`, `/terms`, `/cookies`, `/gdpr`, `/security`, `/dpa` - long-form templates with last updated date and TOC sidebar.

Utility:
- `/search?q=` - dedicated search results page, used as fallback when palette/header search submits.
- `/404` - upgrade existing `NotFound` with 2026 illustration + popular tools + search.
- `/500` - generic error boundary page.
- `/offline` - shown by service worker if added later.

Auth surfaces (already exist): keep Login, Register, ForgotPassword, ResetPassword - just restyle to match new design tokens. Add `/verify-email` confirmation screen.

User: keep Dashboard, Profile. Remove Billing entry from sidebar and dashboard nav (per "no payments yet"); keep `BillingPage.tsx` file but unlink it.

## 7. SEO

- Replace `index.html` `<title>` and meta with brand correct copy, add `theme-color`, `manifest.json`, apple touch icon, canonical link template, OG/Twitter images that reflect DocTools (not lovable.dev placeholder).
- Use existing `SEOHead.tsx` on every new page (title <60 chars, description <160, canonical, OG, twitter).
- Add JSON-LD: `Organization` + `WebSite` (with `SearchAction`) on layout, `BreadcrumbList` on tool pages, `FAQPage` on FAQ section, `SoftwareApplication` on each tool page (already partially in seoConfig).
- Single H1 per page, semantic landmarks (`<header>`, `<main>`, `<nav>`, `<footer>`), descriptive alt text on every image.
- Generate richer `public/sitemap.xml` from `allTools` at build time (small Vite plugin or pre-build script). Update `public/robots.txt` with sitemap URL.
- Add `prerender` hints (`<link rel="preconnect">` for fonts, `rel="dns-prefetch"`, `rel="preload"` for hero font weights).
- Self host the two Inter + Space Grotesk weights actually used (via `@fontsource/inter` + `@fontsource/space-grotesk`) and drop the Google Fonts `@import` to remove render-blocking external CSS.

## 8. Performance & speed

- Code split: keep all tool pages lazy (already done), additionally lazy load heavy landing sections below the fold via `React.lazy` + Suspense (FeaturedCategorySections, FAQ, Testimonials, Footer mega).
- Replace runtime `framer-motion` on small UI bits where CSS transitions suffice.
- Add `loading="lazy"` + `decoding="async"` + width/height to every image to prevent CLS.
- Add `vite-plugin-compression` (gzip + brotli) and tune `build.rollupOptions.output.manualChunks` to split vendor (react, radix, framer, pdf-lib) for better caching.
- Add a simple service worker (vite-plugin-pwa) for static asset caching only (no offline app shell yet) and a `manifest.json` so it is installable.
- Audit Web Vitals targets: LCP <2.0s, INP <150ms, CLS <0.05.

## 9. Responsive QA

Every new component built mobile first with these breakpoints:
- xs 360, sm 480, md 768, lg 1024, xl 1280, 2xl 1536.

Specific rules:
- Hero search 100% width on mobile, max 720px on lg+.
- Card grids: 1 col → 2 → 3 → 4 progressively.
- Footer columns collapse to accordions <md.
- Header switches to sheet at <lg.
- Tap targets min 44px, font-size min 14px, line-height 1.5.
- Test in 320, 375, 414, 768, 1024, 1280, 1536, 1920 widths via preview viewport tool after build.

## 10. Accessibility

- WCAG 2.2 AA contrast on all text (the new tokens are tuned for this).
- Visible focus rings everywhere (`ring-2 ring-focus-ring ring-offset-2`).
- Skip-to-content link at top of `Index.tsx`.
- ARIA labels on icon-only buttons, dialog roles on sheets, `aria-current` on active nav, reduced motion fallback.

## 11. New / edited files (summary)

New components:
- `src/components/AnnouncementBar.tsx`
- `src/components/AppHeader.tsx` (replaces current Header)
- `src/components/MegaMenu.tsx`
- `src/components/MobileNavSheet.tsx`
- `src/components/HowItWorksSection.tsx`
- `src/components/WhyDocToolsSection.tsx`
- `src/components/UseCasesTabs.tsx`
- `src/components/CtaBanner.tsx`
- `src/components/StatsStrip.tsx`
- `src/components/MegaFooter.tsx` (replaces Footer)
- `src/components/JsonLd.tsx`

New pages:
- `src/pages/About.tsx`, `Contact.tsx`, `Changelog.tsx`, `Roadmap.tsx`, `Help.tsx`, `Tutorials.tsx`, `Tools.tsx`, `CategoryPage.tsx`, `Status.tsx`, `Search.tsx`, `VerifyEmail.tsx`, `Error500.tsx`
- `src/pages/legal/Privacy.tsx`, `Terms.tsx`, `Cookies.tsx`, `Gdpr.tsx`, `Security.tsx`, `Dpa.tsx`
- `src/pages/blog/BlogArticle.tsx`

Edited:
- `src/components/ThemeSwitcher.tsx` (Light/Dark/System only)
- `src/hooks/useAppTheme.ts` (drop palette logic)
- `src/index.css` (remove palettes, add 2026 tokens)
- `tailwind.config.ts` (new shadows, gradients, easings, radii)
- `src/components/HeroSection.tsx`
- `src/components/PopularToolsRow.tsx`
- `src/components/CategoryCardsGrid.tsx`
- `src/components/FeaturedCategorySections.tsx`
- `src/components/FAQSection.tsx`
- `src/components/RecentFavorites.tsx`
- `src/pages/Index.tsx`, `NotFound.tsx`, `Pricing.tsx`, `Docs.tsx`, `Blog.tsx`
- `src/App.tsx` (register all new routes lazily)
- `index.html`, `public/robots.txt`, `public/sitemap.xml`, add `public/manifest.json`

Removed from active use (file kept on disk):
- `FooterToolsMenu.tsx`, palette blocks in CSS, palette state in `useAppTheme`.

## Out of scope (per your request)

- Payments, billing, Stripe/Paddle, subscription gating.
- Backend / Supabase schema changes.
- Rewriting individual tool pages' internals.

## Suggested execution order (multi-turn batches)

1. **Batch A** - Theme cleanup (remove palettes), token upgrade, Tailwind extension, ThemeSwitcher rebuild.
2. **Batch B** - Header rebuild + Mega menu + Mobile sheet + Announcement bar.
3. **Batch C** - Landing rebuild (Hero polish, StatsStrip, HowItWorks, WhyDocTools, UseCasesTabs, CtaBanner) and section reorder.
4. **Batch D** - MegaFooter + legal pages.
5. **Batch E** - Missing marketing pages (About, Contact, Changelog, Roadmap, Help, Tutorials, Tools, CategoryPage, Status, Search, VerifyEmail, Error500, BlogArticle) + route wiring.
6. **Batch F** - SEO (SEOHead on all new pages, JSON-LD, sitemap generator, self-hosted fonts, manifest, robots).
7. **Batch G** - Performance (lazy sections, manualChunks, compression, service worker) + responsive QA pass at 320/768/1280.

Reply "approve" to start with Batch A, or tell me what to adjust.
