# DocTools | Remaining work plan

Built from the full audit (mobile, tools, admin, backend). Steel bento design system stays as-is.

## Phase 1 | Mobile redesign (easy one-hand use)
- Bottom action bar on phones: Home, Search, Favourites, Recent, Account.
- All Tools: filters move into a bottom sheet with a "Filters (n)" button; result count and sort stay visible.
- Tool pages: one privacy notice only (drop the repeat in the upload area); upload area first, helper panels (how-to, FAQ, related) collapse below the result.
- Larger touch targets (min 44px) and full-width primary buttons on tool pages.
- Header on phones: logo, search icon, menu only.

## Phase 2 | Merge duplicate tools (~15)
- Fold encode/decode pairs, 4 image compressors and 3 checksum pages into single tools with mode switches.
- Old addresses redirect to the merged tool; catalog, sitemap and llms.txt updated.

## Phase 3 | Batch mode for PDF tools
- Reuse the existing batch runner (queue, progress, ZIP download) in merge-free PDF tools: compress, rotate, convert, watermark, protect/unlock, page numbers.
- All processing stays in the browser; no files stored.

## Phase 4 | High-demand new tools (waves)
- Wave A: PDF to Excel, redact PDF, compare PDFs, flatten forms.
- Wave B: HEIC to JPG, background remover, image upscaler (client-side).
- Wave C: e-sign with multiple signers (local), PDF/A converter.
- Each ships with SEO page sections, tests and output checks.

## Phase 5 | Trust and performance
- Clear file size limits per tool, a cancel button for long jobs, lazy loading of heavy engines, progress for large files.

## Phase 6 | Admin and security hardening
- Re-ask for a 2FA code before showing or regenerating recovery codes.
- Email alert when a recovery code is used or a new trusted device appears.
- Trusted devices expire after 30 days; "sign out everywhere" button.
- Limit recovery-code attempts per hour.
- Full signed-in tests of admin, support, SEO and subscriber pages (needs 2FA on the test admin account).
- Replace the lightweight Support/Growth/Developer/Team pages with full versions.

## Phase 7 | Testing and launch checks
- Extend output checks from 35 to the top 60 tools.
- Cross-device accessibility suite re-run after each phase.
- Search Console connection and sitemap submission (needs your Google account).

## Needs you
- Enable 2FA on the admin test account (Phase 6 tests).
- Run the cleanup script for the 73 empty tables.
- Connect Google Search Console.

## Technical notes
- Bottom bar and filter sheet are shared layout pieces, hidden at md and up.
- Redirects reuse the existing retired-tool redirect map.
- Batch mode extends BatchRunner into the shared PDF engine wrapper.
- Recovery-code throttling and device expiry live in the mfa-recovery function and trusted_devices table.
