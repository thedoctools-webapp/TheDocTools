# Document conversion audit | 2026-12-13

Scope: JPG to PDF, PNG to PDF, Word to PDF, PowerPoint to PDF, Excel to PDF, HTML to PDF, Email to PDF, PDF to Word.
Status: audit and proposal only. No engine, server or database change was made. Approval is needed before any of the work in section 9.

## 1. How the audit was run

- Test documents were made for this audit (`scripts/conversion-audit/make.py`): a two-page Word report (header, footer, title, bold, italic, red text, bordered table, picture, bullet and numbered lists, manual page break, Polish, Greek, Japanese, Arabic, emoji), a three-slide 16:9 deck (title, bullets, picture, table, filled shape), a four-sheet workbook (merged title, coloured header, borders, date and currency formats, a formula, a landscape sheet, a hidden sheet), a styled HTML page (CSS banner, two columns, bordered table, embedded picture, remote picture, hidden paragraph, script), a saved email (plain and HTML text, PDF attachment), a 1600x1200 JPG and an 800x1200 PNG with see-through areas.
- Each tool was run in a real browser against the running app and its download was saved (`run.py`).
- The same Word, PowerPoint, Excel and HTML files were converted with LibreOffice 7 as the reference. Results were compared by page count, page size, pictures, fonts, words carried over and marker texts, and page 1 of each pair was looked at side by side (`compare.py`).
- Not done: Microsoft Office as a reference, real customer documents, large files, password-protected Office files, Safari and Firefox.

## 2. Result per tool

| Tool | Class | What the run showed |
|---|---|---|
| JPG to PDF | WORKING | 2 pictures gave 2 pages at 1600x1200 and 800x1200. Pictures are stored as they are (no re-compression), sideways phone photos are turned, page size, direction and border can be chosen, order can be changed. |
| PNG to PDF | WORKING | Same engine. See-through areas are kept. |
| Word to PDF | PARTIALLY WORKING | A valid 2-page PDF with 37 of 48 reference words. Missing: the picture, the table grid (rows print as "a \| b \| c"), header and footer, colours, fonts, the document's own paper size (Letter became A4), the Title style (printed as body text). Numbered steps print as bullets. Polish, Greek, Japanese, Arabic and emoji are refused by name, or print as "?" (30 of them) when that setting is chosen. Only .docx is accepted. |
| PowerPoint to PDF | PARTIALLY WORKING (text only) | 3 pages for 3 slides and all slide text is present, but nothing else: no slide layout, pictures, table, shapes or backgrounds, and pages are A4 landscape instead of the 16:9 slide. Old page, not yet rebuilt. Only .pptx. |
| Excel to PDF | PARTIALLY WORKING | All cell text is present as a plain grid. Faults: the hidden sheet is printed, "Żółty" prints as wrong characters ("{ óB t y"), the landscape sheet prints portrait, no borders, fills, column widths or merged cells, print areas are ignored. Old page, not yet rebuilt. |
| HTML to PDF | PARTIALLY WORKING | Text, headings, lists and table rows are present; scripts are not run and no outside request was made (checked). Missing: all CSS (banner colour, columns, table borders), pictures (the alt text is printed instead). A paragraph hidden by a style sheet rule is printed. Non-Latin letters are refused or print as "?". |
| Email to PDF | PARTIALLY WORKING | Subject, From, To, Cc, Date, attachment names and the message text are present; the remote tracking picture was not requested. Missing: the HTML look of the message (colours, table grid, pictures). Attachments are listed, not included, and the page says so. Outlook .msg files are refused. |
| PDF to Word | PARTIALLY WORKING | A real .docx that python-docx and LibreOffice open. Text, sizes, paragraphs and page starts are kept, in every language. Missing: tables (rows come out as tab-separated lines), pictures, colours; page headers and footers land in the body text. Scanned PDFs are refused with a pointer to OCR PDF. |

No tool is a mock, and none fails to produce a file. Every "partially working" result is a real, valid file that carries the words but not the look.

## 3. Root causes

1. There is no layout engine. All processing runs in the visitor's browser (a standing project rule), and a browser has no built-in way to lay out Word, PowerPoint or Excel files. Each tool therefore reads the text out of the file and prints it again with its own simple page writer.
2. The PDF writer uses the PDF format's built-in fonts, which hold Western European letters only. No font file is bundled, so other alphabets cannot be drawn (Word, HTML, Email) or are drawn wrongly (Excel, PowerPoint, which still use the older jsPDF path).
3. PowerPoint to PDF and Excel to PDF are the last two converters still on the old page code; they were never given options, checks or tests.
4. HTML to PDF and Email to PDF deliberately do not render the HTML (to avoid running scripts and loading remote pictures), so CSS has no effect.
5. PDF to Word rebuilds paragraphs from text positions only; it does not detect table grids or copy pictures.

These are different causes per tool, but 1 and 2 are shared by five of the eight.

## 4. Existing set-up versus the brief

| Topic | Today | Brief asks for |
|---|---|---|
| Where files are processed | In the browser; files never leave the device | A conversion server (Gotenberg, LibreOffice, Chromium, Python) |
| API | None for conversions | POST /api/tools/{id}/process, job status, download, delete |
| File storage | None; standing rule: never store user file bytes | Temporary result storage and clean-up |
| Checks on the result | Engine tests, download checks, some on-screen audits | Verified output before download on the server |
| Hosting | Lovable hosting (static site) plus Lovable Cloud functions | Docker containers |

Two facts decide what is possible:

- Lovable hosting and Lovable Cloud cannot run Docker containers, LibreOffice, Chromium or Python. A Gotenberg service would have to run on a server you rent and manage elsewhere (for example a small container host with at least 2 GB of memory). Lovable Cloud functions can sit in front of it as the secure entry point.
- The project's saved rule says file processing stays on the device and that moving to server jobs was rejected for privacy reasons. The brief reverses that rule. The site's privacy statements, tool pages, FAQ answers and the privacy page all say files are not uploaded; they would have to change for every tool that uses the server.

## 5. Three ways forward

### A. Stay on the device and raise the quality (no new infrastructure)

- Bundle fonts (Noto Sans for Latin, Greek, Cyrillic; larger Arabic, Hebrew and East Asian fonts loaded only when a document needs them) so every alphabet prints.
- Word to PDF: real table grids, pictures, headers and footers, colours, text sizes, numbered lists, the document's paper size and margins.
- PowerPoint to PDF: one page per slide at the slide's size, with text boxes, pictures, tables and filled shapes placed where the slide has them.
- Excel to PDF: column widths, borders, fills, merged cells, number formats, sheet direction, print areas, hidden sheets left out and named in the result note.
- HTML and Email to PDF: tables with borders, embedded pictures, basic colours; optionally a "print with your browser" route that uses the browser's own engine through its print window.
- PDF to Word: table detection from ruled lines, pictures copied across, repeated header and footer lines recognised.
- Ceiling: results will be clearly better but never identical to Word, PowerPoint or Excel. Page breaks will differ from the original; charts, SmartArt, animations, text effects and complex CSS will not be drawn.

### B. Add a conversion server (the brief's design)

- Gotenberg (LibreOffice + Chromium) on a server you host handles Word, PowerPoint, Excel, HTML and Email. A second small Python service (pdf2docx, PyMuPDF, OCR) handles PDF to Word. JPG and PNG to PDF stay on the device; they already work.
- Flow: the browser asks a Lovable Cloud function for a short-lived, single-use ticket (the function checks the tool, the file size and the visitor's limits); the browser sends the file with the ticket straight to the conversion server; the server converts, checks the result (PDF header, page count above zero, not the input renamed), returns it in the same response and keeps nothing. Sending the file through a Cloud function is avoided because of request size and time limits.
- Gotenberg answers in one request, so the job, status and download endpoints from the brief are only needed for slow work (OCR, very large files). They can be added later with temporary storage and timed clean-up, which would also need an exception to the "never store file bytes" rule.
- Needed from you: a container host account, the server address and a shared secret (stored as secrets, never in page code), and a decision on limits (file size, pages, time).
- Cost of this route: a server to pay for and keep patched, files leaving the device, rewritten privacy statements, and conversions that stop when the server is down.
- Fidelity: close to what LibreOffice shows, which is very good for most files and still not identical to Microsoft Office for some fonts and layouts.

### C. Both

- The on-device result stays the default. A clearly labelled "High-fidelity conversion (file is sent to our conversion server and deleted after conversion)" choice appears on Word, PowerPoint, Excel, HTML, Email and PDF to Word.
- Keeps the privacy promise for everyone who does not opt in; needs everything in B plus the quick wins of A.

## 6. Library and engine choice

| Tool | Route A (device) | Route B (server) |
|---|---|---|
| JPG, PNG to PDF | pdf-lib (today) | not needed |
| Word to PDF | own reader + pdf-lib + bundled fonts | Gotenberg LibreOffice route |
| PowerPoint to PDF | own slide drawer + pdf-lib | Gotenberg LibreOffice route |
| Excel to PDF | SheetJS reader + own grid drawer | Gotenberg LibreOffice route |
| HTML to PDF | own writer, or the browser's print window | Gotenberg Chromium route, outside requests blocked |
| Email to PDF | own reader (today) + writer | Python email reader, cleaned HTML, Gotenberg Chromium |
| PDF to Word | pdf.js + own table and picture detection | pdf2docx / PyMuPDF, OCR for scans |

## 7. Files that would change

- Route A: `src/tools/shared/textPdf.ts` (fonts, tables, pictures), `shared/wordDocument.ts`, `word-to-pdf`, new `ppt-to-pdf` and `excel-to-pdf` tool folders replacing `src/pages/PptToPdf.tsx` and `ExcelToPdf.tsx`, `shared/htmlBlocks.ts`, `email-to-pdf`, `shared/pageText.ts`, `pdf-to-word`, tests and fixtures.
- Route B: a new server repository (Docker Compose with Gotenberg and the Python service; not part of this app), one new Lovable Cloud function for tickets, a small shared "send to conversion server" helper used by the six tools, the six tool screens, and every privacy statement (`tool.config.ts` privacy fields, privacy page, help, home and category pages).

## 8. Testing strategy

- Keep `scripts/conversion-audit/` as the repeatable comparison against LibreOffice and extend it with real-world files you supply (contracts, invoices, decks, workbooks), large files, damaged files and password-protected files.
- Per tool: engine tests for every fault listed in section 2 (each becomes a regression test), a download check at desktop and phone size, and a page-picture comparison against the reference with an agreed tolerance.
- Route B adds: server tests for file-type sniffing, size and time limits, path-safe names, blocked outside requests, and a check that nothing is left on disk after a conversion.

## 9. Phased plan (after approval)

1. Decide the route (A, B or C).
2. Word to PDF first, measured against this audit's report document.
3. PowerPoint to PDF, then Excel to PDF, on the same base.
4. HTML to PDF and Email to PDF.
5. PDF to Word (tables, pictures; OCR path only under B or C).
6. Route B or C only: stand up the server, connect its address and secret, ticket function, privacy wording, live check on the published site.

A tool is reported as fixed only after a real conversion of the audit documents passes on the published site.

## 10. Known limits of this audit

The reference is LibreOffice, not Microsoft Office. The test documents were generated, not taken from real use. One document per format was compared. Visual comparison was done by eye on page 1 of each pair.
