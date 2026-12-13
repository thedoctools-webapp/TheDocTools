# On-device document conversion (2026-12-13)

Owner decision: all six document converters run 100% in the visitor's browser. There is no conversion server, no Docker or VPS, no external conversion API and no stored documents. The earlier opt-in server idea is dropped; nothing in the app ever called it.

## Architecture

```text
file chosen in the page
  -> ToolShell reads its bytes into browser memory
  -> shared/engineWorker starts workers/convert-engine.worker (module worker)
       -> the tool's pure engine: run(input, options, ctx)
       -> progress messages back to the page; Cancel ends the worker
  -> result bytes handed back (not copied) -> temporary Blob URL -> download
  -> Blob URL released on start over, new result or leaving the page
```

- Engines are pure TypeScript modules with no DOM use, so the same code runs in the worker, on the page (fallback when a worker cannot start) and in Node tests.
- PDF to Word reads the PDF with pdf.js, which parses in its own worker; pictures are re-encoded on the page with a canvas.
- Fonts: the PDF built-in fonts while they can draw every character, otherwise the bundled Noto fonts in `public/fonts` (same site, fetched on demand, embedded whole).
- Vite builds workers as ES modules (`worker.format = "es"`), because the worker loads engines on demand.

## Tools and shared modules

| Tool | Engine | Reader / planner | Writer |
| --- | --- | --- | --- |
| Word to PDF | `word-to-pdf/engine` | `shared/wordPrint` | `shared/textPdf` |
| PowerPoint to PDF | `ppt-to-pdf/engine` (`planDeck`, `setText`) | `shared/slidePrint` (`readDeck`) | `shared/placedPdf` |
| Excel to PDF | `excel-to-pdf/engine` (`planSheet`) | `shared/sheetPrint` (`openForPrint`, `readLooks`) | `shared/placedPdf` |
| HTML to PDF | `html-to-pdf/engine` | `shared/htmlBlocks`, `shared/htmlStyle` | `shared/textPdf` |
| Email to PDF | `email-to-pdf/engine` (`readEmail`) | `shared/htmlBlocks` | `shared/textPdf` |
| PDF to Word | `pdf-to-word/engine` (`planPages`, `buildDocx`) | `shared/pageTextRead`, `shared/pageText` (`segments`, `repeatedEdges`) | own .docx parts |

## Libraries (all open source, all run in the browser)

| Library | Used for | Licence |
| --- | --- | --- |
| pdf-lib | writing PDFs | MIT |
| @pdf-lib/fontkit | embedding the bundled fonts | MIT |
| pdfjs-dist 4.10 | reading PDF text and pictures | Apache-2.0 |
| jszip | opening and packing .docx, .pptx, .xlsx | MIT |
| SheetJS (`xlsx`, patched alias) | cell values and number formats | Apache-2.0 |
| Noto Sans, Noto Sans Mono | Latin with accents, Greek, Cyrillic | OFL 1.1 |

No new dependency was added for this change. Not used on purpose: a WebAssembly build of LibreOffice (tens of MB to download per visit, heavy on phones) and html2canvas-style page pictures (text would stop being selectable).

## Test results (2026-12-13)

- Unit tests: `bunx vitest run src/tools` | 170 files, 1,562 tests pass. The converters' own tests are in `shared/deviceConverters.test.ts`, `shared/wordToPdf.test.ts`, `shared/textToPdf.test.ts`, `shared/pdfToOffice.test.ts`.
- Browser, dev server and built copy: `python3 scripts/audit-device-converters.py` | 12 of 12 (six tools at 1280 and 390 wide). Each run converts a real file, downloads it and opens it with another program (pypdf, Poppler, python-docx), checks drawn colours by rendering the page, checks that no request over 4 KB leaves the browser during the conversion, no sideways scroll and no page errors. Five tools ran in the worker; PDF to Word on the page.
- The Word file from PDF to Word also opened and converted in LibreOffice.
- Not checked: Microsoft Office as the reference or as the opener, Safari and Firefox, files over a few MB on a real phone.

## Known limits

All tools: text is drawn with the PDF fonts, not the document's own. Since 2026-12-13 the text writer (`shared/typeset`) draws Arabic, Urdu, Persian, Hebrew, Hindi, Chinese, Japanese, Korean, symbols and one-colour emoji with HarfBuzz shaping, Unicode bidi ordering and fonts cut down to the characters used; other writing (Thai, Bengali, Tamil) is named and refused or printed as ? on request. See `docs/audits/production-readiness-2026-12-13.md` for test results and limits.

- Word to PDF: no charts, shapes, text boxes in place, columns, pictures inside tables; first section's page settings throughout; page ends differ from Word.
- PowerPoint to PDF: no charts, SmartArt, shapes other than rectangles, ellipses and lines, effects, picture cropping; colour blends as one colour; turned items upright; rounded corners square; only PowerPoint's default table look is rebuilt; line breaks can differ.
- Excel to PDF: no charts, pictures, conditional colours, page headers and footers, print areas, manual page breaks; formulas are not recalculated; styles only from .xlsx and .xlsm; 150,000 cells per run.
- HTML to PDF: one column; only tag, class and id rules with spaces or `>`; no flex, grid, floats, positions, web fonts; web pictures never fetched.
- Email to PDF: .eml only (no .msg); attachments named, not included; web pictures never fetched.
- PDF to Word: paragraphs and tables are worked out from text positions and can be wrong; no fonts, colours, bold, italic, columns or drawn lines; up to 60 pictures per page; scans need OCR first.

## Privacy wording

Every converter shows, under the standing "Runs on your device. Files are never uploaded." line:

> Converted on this device. Your browser reads the file and builds the result in its own memory. Nothing is sent to a server or to another service, nothing is stored, and the result is cleared when you start over or leave this page.

followed by a "Kept / Not kept exactly" note for that tool (`shared/ConversionNotice`). The result note counts what a file held that could not be carried over.
