# Audit and phased improvement plan

## What I found

### Navigation (real bugs)
- The desktop header has no **All Tools** link at all. Only Pricing, Docs, Blog plus the mega menu.
- The mobile menu and the mega menu point "All Tools" at `/#tools` (a spot on the home page) instead of the real `/tools` page. From any other page that link jumps home and often lands nowhere.
- The Canvas workspace (`/workspace`) is not reachable from the header at all, even though the home page promotes it as the flagship feature.

### The tools grid in your screenshot (Canvas teaser)
This block is currently a **picture, not a tool**. Every part of it is decoration:
- The PDFs / Images / Text / Sheets tabs do nothing when clicked.
- The dashed "Drop a file to start" area does not accept a file. Dropping a PDF on it does nothing.
- Merge / Compress / Split / OCR are plain labels, not buttons.
- The whole block is one big link to `/workspace`, so any click just navigates away.
It also still uses the old light card styling, so it clashes with the steel design everywhere else.

### Mobile
- The home hero and the tools grid squeeze into one column but the action list collapses to unreadable width on small phones.
- Several tap targets in the tool cards and filter chips are below the 44px comfortable size.
- Long tool titles wrap into three lines on narrow screens, making card heights jump around.

### Design
- Blue icon tints left over from the old theme still appear inside the steel surfaces.
- No product visual or motion anywhere: nothing on the page shows a tool actually working.
- Card weight is uniform, so scanning hundreds of tools is monotonous.
- Empty and loading states are plain text instead of steel panels.

### Backend, login and logout
- Sign in, sign out and session restore all work. Sign out clears the session and returns home.
- Admin pages require two-factor, and your admin account does not have it enrolled, so `/admin` redirects home. There is no on-screen explanation | it looks broken.
- Password reset exists but the reset screen is not linked from the sign-in page.
- 73 unused empty tables are still in the database (the ready-to-run cleanup script is already in your Files).
- Storage buckets have no per-bucket size limits.

## The plan, phase by phase

### Phase 1 | Navigation (quick, visible)
Add **All Tools** to the desktop header pointing at `/tools`, add **Canvas** next to it, and fix the mobile and mega menu links to use `/tools` instead of the home-page anchor. Active-state highlighting for each.

### Phase 2 | Make the tools grid real
Rebuild the Canvas teaser as a working mini workspace on the home page, in the steel style:
- The four tabs actually switch the file type, and the action list changes with the tab (PDF shows Merge/Compress/Split/OCR, Images show Compress/Convert/Resize/Remove background, and so on).
- The drop area accepts a real drag-and-drop or file pick, shows the file name, size and page count, all in the browser.
- Each action becomes a button that runs on the dropped file right there, or opens the matching tool with the file already loaded.
- Clear error handling for wrong file types and oversized files.

### Phase 3 | Mobile pass
One-column bays with consistent spacing, every tap target at least 44px, clamped tool titles so card heights stay even, a sticky filter bar that does not cover content, and a bottom action bar on tool pages so the main button is always in thumb reach.

### Phase 4 | Design depth
Remove the leftover blue tints, add scroll-reveal motion with a reduced-motion fallback, give featured tools heavier cards than long-tail ones, and turn empty, loading and error states into proper steel panels.

### Phase 5 | Auth and account clarity
Explain the two-factor requirement on screen instead of silently redirecting, add a two-factor setup screen so you can enrol and reach the admin console, link password reset from sign-in, and add a visible signed-in state on mobile.

### Phase 6 | Backend tidy-up
Apply the unused-table cleanup, set per-bucket upload size limits, and confirm role and workspace isolation with automated checks.

### Phase 7 | Testing
End-to-end tests for sign in and out, the Canvas grid dropping and processing a file, tool create/edit/delete in the admin console, and the public catalog with filters, sorting and paging. Plus the full 381-page render check and accessibility pass.

## Technical notes
- New `src/components/landing/CanvasBay.tsx` replaces `CanvasTeaser.tsx`; file handling reuses `src/workspace/canvasStore.ts` and `toolRail.ts` so behaviour matches the real Canvas page.
- `NAV_LINKS` in `Header.tsx` gains `/tools` and `/workspace`; `MobileNavSheet.tsx` and `MegaMenu.tsx` swap `/#tools` for `/tools`.
- Motion via the already-installed motion library, gated on `useReducedMotion`.
- Table cleanup runs from `/mnt/documents/cleanup-empty-tables.sql` in the SQL editor (automatic table drops are blocked for safety).
- Verification each phase: `bunx tsgo --noEmit -p tsconfig.app.json`, `scripts/smoke-tools.mjs`, Playwright screenshots at phone and desktop widths.
