# DocTools rebuild plan | phase by phase

Source: `DOCTOOLS MASTER FUNCTIONAL AUDIT & REBUILD PLAN`, `88_tools_master_prompts.md`, `docs/TOOL_STATUS.md` (generated 2026-11-18), engine tests and browser checks.

## 1. Inventory (evidence, not claims)

| Item | Count | Evidence |
| --- | --- | --- |
| Live catalog tools | 355 (27 retired tools redirect to /tools) | `src/lib/toolCategories.ts`, `docs/TOOL_STATUS.md` |
| Categories | 41 | same |
| On the new tool setup (`src/tools/<slug>`, pure engine + Node tests) | 98 | `src/tools/registry.ts` (current source count) |
| Output-verified tools | 88 | `docs/TOOL_STATUS.md` lists 88 distinct tools with passing desktop and mobile output checks. |
| Still outside the shared registry | 257 | 355 catalog tools minus 98 registered tools; computed from the current source |
| Static status | 351 "real", 4 "partial", 0 placeholders | `docs/TOOL_STATUS.md`; static status means code exists, not that behavior is correct |

Processing location: every tool runs in the browser. No server-side file processing (privacy rule). Backend is used only for accounts, catalogue, blog, support, billing scaffold and analytics; no file bytes are stored.

## 2. What the audit keeps finding

Static scans call almost every old tool "real", but migrating 57 of them found that about half did not do what the page said. Typical faults:

- Fake effect: Protect PDF only tagged metadata; Add Permissions blocked nothing; Bookmark Editor wrote no bookmarks; Underline/Strikethrough wrote new text instead of marking existing words; Booklet only reordered pages.
- Wrong output: shapes, numbers and crops placed wrongly on turned or pre-cropped pages; phone photos sideways; background painted over the text.
- Data loss: tools rebuilt files from scratch and dropped forms, links and bookmarks.
- Unsafe claims: **Redact PDF used to say "permanently" while leaving hidden text in the file** (now rebuilt as picture-only pages; output text removal verified).

So every remaining tool is treated as "Partially Functional" until its engine is rebuilt and tested.

## 3. Architecture (already in place, reused by every phase)

- `src/tools/<slug>/`: `tool.config.ts` (data), `engine.ts` (pure `run(input, options, ctx)`), `Tool.tsx` on `ToolShell`, `engine.test.ts`.
- `src/tools/registry.ts` feeds routes, preload, menu, search, sitemap and QA.
- Shared engines: page subset, splice, geometry, clean-up, flatten, text marking, shapes, render pages, reports + safe CSV, pdf.js text.
- TextToolShell is in place for developer, data, text and calculator tools; migration and per-tool output verification remain in progress.

## 4. Phases

Each phase: tools | libraries | backend needs | tasks | tests | done when | risks | size.

### Phase 1 | Unsafe or fake PDF tools (complete for the listed items)
- Tools: Redact PDF, Sign PDF, Digital Signature Validator, PDF to PDF/A, Edit PDF, Replace Text, Remove Watermark, Remove Background (PDF).
- Libraries: pdf-lib, pdf.js (already installed). No new dependencies.
- Backend: none.
- Tasks: real redaction (every page rebuilt as a picture with black boxes; original text, forms, comments, bookmarks, layers and document details are not copied); honest signature checks (report "signed, not verified" when a certificate chain can't be checked in the browser); visible Sign PDF marks clearly disclose they are not cryptographic signatures and never edit signed or certified inputs; PDF/A states clearly it is not a certified conversion; the other five legacy tools are rebuilt with honest, limited claims and signature guards where they edit source documents.
- Tests: Redact PDF engine tests read saved output back and confirm no source text, form values, or document details remain; browser run confirms selected coverage visually. Sign PDF tests confirm visible marks, accurate disclosure, rotated/cropped placement, and refusal to edit signed files. PDF region tests verify crop/rotation mapping, raster-only output, bounds, cancellation, and refusing signed/certified documents. Browser flow selected a region and downloaded a one-page PDF with no searchable source text.
- Done when: no page claims an effect the output doesn't have.
- Risks: redacted pages lose selectable text (stated on screen). Size: L.

### Phase 2 | Remaining core PDF tools
- Tools: Compress PDF, Optimize PDF, Compress Images in PDF, Reduce Resolution, OCR PDF, Scan to PDF, Annotate, Fill Forms, Create Fillable PDF, Draw on PDF, Markup Tool, Batch PDF Converter, Bulk Compression.
- Libraries: pdf-lib, pdf.js, tesseract.js (installed, lazy).
- Tasks: one shared image-recompression engine for the four compressors; OCR uses self-hosted Tesseract runtime/language assets and overlays invisible text while retaining original pages; forms keep real fields.
- Tests: output smaller or explained; OCR output is searchable and retains source page content; filled fields readable by other readers.
- Risks: memory on phones for big scans. Size: L.

### Phase 3 | Core image tools (51)
- Tools: 13 converters, 18 editors, 6 compress/metadata, 14 analysis tools.
- Libraries: canvas, existing HEIC decoder; exif parsing shared with JPG to PDF.
- Tasks: one image engine (decode, orient, transform, encode) behind an injectable canvas, like the page drawer; metadata removal proven by re-reading the file.
- Tests: pixel checks on fixture images; EXIF gone after removal.
- Risks: browser codec support (HEIC, AVIF). Size: L.

### Phase 4 | Office document tools (25)
- Tools: Word/Excel/PowerPoint to PDF and back, Word/Excel/PPT utilities.
- Libraries: existing xlsx, mammoth, jszip. No server conversion.
- Tasks: honest fidelity notes on every page (layout is approximate without a desktop office engine); split/merge/extract work on the real file structure.
- Backend: "Requires Backend Processing" for pixel-perfect Office rendering. Not planned because of the privacy rule; disclosed instead.
- Risks: complex layouts. Size: XL.

### Phase 5 | Developer and security utilities (63)
- Tools: encoders, beautifiers/minifiers, hashes, generators, parsers, JWT, SQL/GraphQL formatters, HMAC, checksums, tokens.
- First task: build TextToolShell (input box, options, live output, copy/download, errors in plain words).
- Tests: known-answer vectors (RFC test vectors for hashes, HMAC, Base64/58).
- Risks: low. Size: M.

### Phase 6 | Data tools (25)
- Tools: JSON, CSV, XML, YAML converters, validators and formatters.
- Tests: round-trip checks; formula-safe CSV everywhere.
- Size: M.

### Phase 7 | Text tools (37)
- Tools: counters, case, sorting, cleanup, ciphers, similarity, markdown.
- Tests: fixed-input fixed-output tables, CJK and emoji cases.
- Size: S-M.

### Phase 8 | Calculators and converters (35)
- Tools: unit, finance, date and health calculators; currency converter.
- Tests: worked examples from published formulas; rounding rules.
- Risk: currency needs a live rate source (Requires External Service). Size: M.

### Phase 9 | CSS and design playgrounds (37)
- Tools: the 88-prompt CSS/design set plus existing generators.
- Tests: generated CSS is valid; copy works; keyboard reachable.
- Size: M.

### Phase 10 | SEO tools (8)
- Tools: meta tag analyzer, keyword density, SERP preview, robots tester, sitemap, CSS/JS analyzers, page speed estimate.
- Risk: fetching other sites from the browser is blocked by CORS; these accept pasted HTML or need a backend fetch function (Requires Backend Processing). Size: M.

## 5. Testing strategy
1. Engine tests in Node for every migrated tool (output re-read and checked, not just "no error").
2. `bun scripts/audit-tools-output.mjs` for output checks on desktop and phone widths.
3. Phone-sized browser run per batch on real fixture files.
4. Accessibility suite (WCAG 2.2 AA) and 381-route smoke run after each phase.

## 6. Execution rules
No removed features, no mockups, no success message without a changed and valid file, no duplicate routes, no new dependency without need, no secrets in the browser, no "works" without a test.

## 7. Progress
| Phase | Status |
| --- | --- |
| 1 | Complete for listed tools; metadata preparation, annotations, manual watermark/background masks, and region-based text replacement disclose their limitations. Signed/certified files are refused by editing and flattening tools. |
| 2 | Partial; compression family, OCR, Scan to PDF, and PDF safety audits completed. Forms, drawing, and batch converters remain. |
| 3-4 | Remaining work, not yet completed |
| 5 | In progress; shared text shell, hash/password generators, JSON utilities, URL/string/Unicode codecs, and text utilities (slugify, reverse, sort, word/sentence count, case conversion, duplicate removal, cleanup, repetition) are registered and tested. The 88 migrated tools pass desktop and phone output checks. |
| 6-10 | Remaining work, not yet completed; data converters and text utilities have begun, while image, Office, calculator, design, and SEO families need continued rollout. |
