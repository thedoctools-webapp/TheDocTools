# Tools audit and improvement plan

## What I tested, and what I found

Two checks were run against the live app.

**1. Catalog integrity (all 381 tools)**
- 381 tools, all with unique links, across 42 groups.
- Every single link opens a real page. No dead links, no mismatched addresses.
- No "coming soon" or empty pages anywhere. Each tool either has its own page or sits on a shared, working engine (image conversion, image editing, calculators).
- One duplicate: the three checksum generators (SHA1/256/512) share one page.

**2. Real file testing (31 runs, desktop and phone)**
Fed real PDFs, images, text and spreadsheets into representative tools at 1280px and at 390px (phone width):

| Tested | Result |
|---|---|
| Merge, split, compress, rotate, organise, page numbers, repair PDF | All produced a download, no errors |
| PDF to JPG, PDF to Word, OCR PDF | All produced a download |
| JPG to PNG, HEIC to JPG, image converter, compressor, resizer, brightness, background removal | All produced a download |
| CSV to Excel, Excel to CSV | Worked |
| Word counter, case converter, duplicate lines, JSON formatter, QR code, text to speech | Worked |

No page errors were thrown in any run, on either screen size. The tools are genuinely working, including on phone width.

## The real problems

Not broken tools | the issues are shape, coverage and trust.

1. **No automated safety net per tool.** Only a handful of tools are covered by tests. A future change can silently break any of the 381 and nobody would know.
2. **Output correctness is unverified.** Tests confirm a file comes out, not that it is correct (right page count, readable text, correct size reduction).
3. **Thin novelty tools dilute the catalogue.** Around 30 pages are word games and one-liners (tongue twister analyser, pig latin, lipogram checker, text mirror, ASCII art, random date/text generators, reading mode, page zoom) that no professional user searches for.
4. **Fragmented duplicates.** Encode and decode are split into separate pages (base64, URL, HTML, Unicode, string escape); four separate image compressors; three checksum pages. This inflates the count and splits search traffic.
5. **Genuine gaps in high-demand areas** | listed below.
6. **No batch mode.** Every tool handles one file at a time; bulk work is the top ask for this type of site.

## Tools missing that people actually search for

Highest demand first:

- **Image formats:** AVIF converter, TIFF converter, ICO/favicon generator (only a preview exists today), image upscaler, image to Base64 and back
- **PDF:** PDF to text, text/Markdown/CSV to PDF, EPUB to PDF, PDF to HTML, split by bookmark
- **Documents:** Markdown to PDF, RTF and ODT conversion, document viewer
- **Media:** video compress, video to GIF, video trim, audio convert, audio trim (all doable in-browser)
- **Everyday jobs:** invoice generator, resume builder, handwritten signature drawer, passport photo maker, QR code with logo, vCard QR
- **Developer:** JSON Schema validator, OpenAPI viewer, mock data generator, TOML converter, code diff viewer
- **Batch versions** of the top ten PDF and image tools

## Tools to retire or fold together

- **Retire (~25):** tongue twister analyser, lipogram checker, pig latin translator, text mirror, anagram and acronym generators, random case, random date/text/name generators, ASCII art, image to ASCII, image mosaic, image reflection, image perspective, image tiler, image noise, PDF reading mode, PDF page zoom, screenshot to image, CSS triangle and tooltip generators, ASCII table, HTML entity lookup, regex cheatsheet, stop word highlighter, tongue-in-cheek text tone analyser
- **Fold together (~15 pages become 6):** encode/decode pairs into one page each with a swap button (Base64, URL, HTML, Unicode, string escape), four image compressors into one, three checksum pages into one

Net effect: roughly 381 → 340 sharper tools, then back above 380 with the additions above | but with every tool worth keeping.

## Plan, phase by phase

**Phase 1 | Per-tool safety net**
Generate an automated check for every one of the 381 tools that loads the page, feeds a matching sample file or text, and asserts a real result appears with no errors. Runs on every change. This is the single biggest quality win.

**Phase 2 | Output correctness checks**
For the top 60 tools, verify the output itself, not just its existence: merged PDF has the summed page count, split gives the right number of files, compressed file is smaller and still opens, OCR returns the expected words, converted image has the right format and dimensions.

**Phase 3 | Catalogue cleanup**
Retire the novelty pages and fold the duplicate pairs, with redirects from every removed address so no search ranking or bookmark breaks. Update the database catalogue, sitemap and category counts to match.

**Phase 4 | Batch mode**
Add multi-file handling to the shared engines so the top PDF and image tools accept many files at once and return a ZIP. This lands across dozens of tools from one change.

**Phase 5 | High-demand additions, in waves**
Wave A: image formats (AVIF, TIFF, ICO/favicon, upscaler, Base64). Wave B: PDF and document gaps (PDF to text, text/Markdown/CSV to PDF, EPUB, split by bookmark). Wave C: media (video compress, video to GIF, trim, audio convert). Wave D: everyday jobs (invoice, resume, signature drawer, passport photo, QR with logo).

**Phase 6 | Device polish pass**
Sweep every tool page at phone, tablet and desktop width: sticky action button in thumb reach, results panel readable without pinching, drop zones that accept the phone camera and photo library, large-file warnings before the browser runs out of memory.

**Phase 7 | Trust and performance**
Show each tool's limits up front (max file size, what runs locally), add a clear progress and cancel control to long jobs, and lazy-load the heavy engines so first paint stays fast.

## Technical notes

- Phase 1 uses a data-driven Playwright spec that reads `src/lib/toolCategories.ts` and maps each tool to a fixture by input kind; fixtures generated once into `tests/fixtures/`.
- Phase 3 redirects go in `src/App.tsx` as `<Navigate replace>` routes plus entries in the sitemap generator; retired slugs also removed from the `tools` table and `toolCategories.ts`.
- Phase 4 extends `ImageConversionTool`, `ImageEditTool` and the PDF engines to accept `File[]`, zipping with the already-present zip dependency.
- Phase 5 stays client-side: AVIF/TIFF via canvas plus wasm codecs, video via `ffmpeg.wasm` lazy-loaded on demand only, upscaler via a small wasm model.
- Verification each phase: `bunx tsgo --noEmit -p tsconfig.app.json`, `scripts/smoke-tools.mjs` (all 381 routes), `content:audit:tools`, the new per-tool suite, and Playwright screenshots at 390/768/1280.
