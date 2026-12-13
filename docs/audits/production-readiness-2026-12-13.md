# Production readiness audit: the six document converters (2026-12-13)

Scope: Word to PDF, PowerPoint to PDF, Excel to PDF, HTML to PDF, Email to PDF and PDF to Word. All six run only in the browser. No conversion server, outside conversion API or upload was added.

A status below is given only for what was run successfully. "Not tested" means exactly that.

## 1. What was run

| Check | Where | Result |
| --- | --- | --- |
| Automated tests (engines, layout, readers) | Node | 1,650 of 1,650 pass (189 files) |
| Six converters, real file in, download opened with another program (pypdf, Poppler, python-docx), drawn colours checked | Chromium 158.0.8127.107, desktop 1280 and phone 390 | 12 of 12 on the working copy, 12 of 12 on a production build |
| Shared download test (`scripts/audit-tools-output.mjs`) for all six, including PowerPoint to PDF and Excel to PDF | Chromium, desktop and phone size | 6 of 6 and 6 of 6 |
| Ten-language files through all six tools | Chromium, desktop 1280, tablet 820 with touch, phone 390 with touch | 18 of 18 (working copy and build) |
| Large files, six runs in one tab, cancel, closing the tab, damaged files, privacy | Chromium, desktop | 5/5, 6/6, 4/4 (repeated 3 times), 1/1, 14/14, 6/6 |
| Six converters plus the ten-language files | Mozilla Firefox 161.0.1 (real browser, headless), 1280 and 400 wide, production build | 24 of 24 |

Scripts: `scripts/audit-production-readiness.py`, `scripts/audit-firefox-converters.py`, `scripts/audit-device-converters.py`, `scripts/audit-tools-output.mjs`, test files from `scripts/conversion-audit/make-readiness-files.py`.

## 2. Browsers and devices

| Browser or device | Status |
| --- | --- |
| Google Chrome | Tested through Chromium 158.0.8127.107, the engine Chrome uses. Chrome itself was not run. |
| Microsoft Edge | Not tested. Edge uses the same engine as Chrome, so the Chromium results are the nearest evidence. |
| Mozilla Firefox | Tested: Firefox 161.0.1, 24 of 24. |
| Safari (Mac, iPhone, iPad) | Not tested. Safari cannot run in this environment. |
| Android phone or tablet (real device) | Not tested. Phone and tablet sizes with touch were emulated in Chromium only. |
| iPhone, iPad (real device) | Not tested. |
| Desktop and laptop | Tested at 1280 wide in Chromium and Firefox on Linux. Windows and macOS were not run. |

Read from the code, not run: the converters need WebAssembly, module workers and Unicode regular expressions (Safari 15 or newer). A worker that cannot start hands the job to the page. `Intl.Segmenter` is used only where present. No regular-expression look-behind is used.

## 3. Languages (new in this round)

Before: the five "to PDF" tools refused or printed "?" for Arabic, Urdu, Persian, Hebrew, Hindi, Chinese, Japanese, Korean and emoji.

Now drawn: Latin, Greek and Cyrillic with accents; Arabic, Urdu and Persian (letters joined, vowel marks placed, Persian half-space kept); Hebrew; Hindi (Devanagari conjuncts and vowel signs); Chinese, Japanese, Korean; common symbols (arrows, ticks, stars, maths); emoji in one colour.

Right to left: a paragraph whose first letter is Arabic or Hebrew is set from the right margin, with its indent and list marker on the right; numbers, Latin words and brackets inside it keep their correct order (Unicode bidi). Word's right-to-left paragraph mark, a slide's rtl mark and HTML `dir` or `direction` are followed. Chinese and Japanese lines break after any character with punctuation kept beside its character.

How: fonts live in `public/fonts` (Noto, SIL Open Font License) and are fetched from this site only when a document needs them. HarfBuzz (WebAssembly, MIT) joins letters and cuts each font down to the characters used, so a ten-language page is about 55 KB and an accented Latin document dropped from about 270 KB to about 30 KB. Nothing is sent anywhere.

Verified by: drawing the pages with Poppler and looking at them; reading the text back; 11 new unit tests; 18 browser runs in Chromium and 10 in Firefox.

Known limits:
- Thai, Bengali, Tamil and other writing not listed above is still named and refused (or printed as "?" on request).
- Urdu is set in a Naskh typeface, not Nastaliq.
- Emoji are one colour; joined emoji (families, some professions) are drawn as their separate parts; flags show as letter pairs in a box.
- Chinese, Japanese, Korean and emoji have no bold file; bold is drawn as a thicker outline. Italic is not applied to these scripts.
- A document mixing Japanese and Chinese draws Chinese characters the Japanese font holds with that font.
- Tables are not mirrored for right-to-left documents (column order stays as stored); right-to-left spreadsheets keep left-to-right column order.
- Copy and search of Arabic, Urdu, Persian and Hindi text in the resulting PDF depends on the reader: Poppler finds the right letters but can insert spaces; PDF.js (Firefox viewer, and our own PDF to Word) reads these scripts in a jumbled order from our PDFs. The drawn page is correct.
- The first Chinese document downloads a 10.6 MB font (Japanese 5.8 MB, Korean 6.2 MB) once per browser cache.
- PDF to Word on right-to-left PDFs: a LibreOffice-made test PDF gave correct Arabic, Hebrew, Chinese, Japanese and Korean lines and marked the paragraphs right to left; a number at the end of an Arabic line was split off, an Urdu line whose letters came from two fonts was jumbled, Hindi vowel signs were partly misplaced, and emoji were lost.

## 4. Fidelity (what is kept and what is not)

Covered by unit tests and browser runs with files holding these items:

| Item | Word to PDF | PowerPoint to PDF | Excel to PDF | HTML to PDF | Email to PDF | PDF to Word |
| --- | --- | --- | --- | --- | --- | --- |
| Tables | grid, widths | grid, fills | grid, widths, borders, fills | grid when bordered or with heading cells | same as HTML | guessed from columns of text |
| Merged cells | across columns | across columns | yes | rowspan and colspan | same | no |
| Pictures | PNG, JPG in text | PNG, JPG | not drawn | only pictures stored in the file | inline pictures | pictures on the page |
| Backgrounds | cell shading | slide and shape fills | cell fills | background colours | background colours | no |
| Header and footer | first section, page numbers | no | no | no | no | repeated lines moved to header and footer |
| Several pages | yes (331 pages tested) | one per slide (150 tested) | yes (715 tested) | yes (282 tested) | yes | yes (331 tested) |
| Page size | from the file | slide size | sheet direction | A4 or Letter | A4 or Letter | from the PDF |
| Fonts | not kept (PDF fonts) | not kept | not kept | not kept | not kept | not kept |
| Links | address printed, not clickable | not kept | not kept | address printed on request | address printed on request | not kept |
| Lists and numbers | from the numbering part | bullets, auto numbers | n/a | bullets and numbers | same | bullets and numbers detected |
| Complex layout | columns, text boxes, shapes, charts not kept | charts, SmartArt, effects, rotation not kept | charts, shapes, conditional colours not kept | CSS layout not applied | same | columns, exact places not kept |

Every screen shows "Kept" and "Not kept exactly" before a file is added, and the result note counts what was left out.

## 5. Performance and reliability (Chromium, desktop, production build)

| Test | Result |
| --- | --- |
| Word, 3,000 paragraphs | 2.0 s, 331 pages, page never froze longer than 25 ms |
| Excel, 15,000 rows by 8 columns | 4.0 s, 715 pages, 14 ms. More than 150,000 cells is refused with a plain message naming the limit. |
| PowerPoint, 150 slides | 0.4 s, 150 pages |
| HTML, 3,000 paragraphs (1 MB) | 2.0 s, 282 pages |
| PDF to Word, 331 pages | 3.0 s, 3,797 paragraphs; page froze up to 0.1 s on the build and up to 1.4 s on the working copy (this tool reads on the page, PDF.js in its own worker) |
| Six conversions in one tab, each tool | memory grew 0.4 to 0.8 MB between run 2 and run 6, no worker left running, identical result each time |
| Cancel during a large conversion | stopped within about 70 ms, no result offered, worker ended, the same tab converted the next file (4 tools, 3 rounds) |
| Tab closed during a conversion | closed at once, a new tab worked, nothing about the file left in storage |
| Cut-off, random, empty and wrong-type files | 14 of 14 gave a plain message, no crash, no result offered |

Times are from this test machine and will differ on a phone. Files near the 50 MB limit and low-memory phones were not tested.

## 6. Downloads

All six tools saved a real file at desktop and phone size in Chromium (shared test 6 of 6 twice, device check 12 of 12 twice) and in Firefox (24 of 24). Each saved file was opened with a second program. Safari's download behaviour on iPhone was not tested.

## 7. Privacy

Measured on the working copy and on a production build, all six tools, from pressing Convert to two seconds after the download:
- Requests went only to the site's own address: code files, fonts and the two HarfBuzz files. None had a body.
- No request address or body held the file name, text from the file, or a 64-byte stretch of the file.
- Local storage, session storage and cookies held no file name or text; no database or cache was created.
- Failed conversions (damaged files) sent nothing that named the file.

Found and fixed: tools could hand a file name or an error's own wording to the app's error reporter, which stores reports on the backend (Merge PDF, Photo Collage, picture tools and Office compressors passed the file name; a crash passed the error text, which can quote a document). The shared tool screen now passes only a fixed message and the place in the code. Covered by tests.

Not measured here: the visit recording the published site adds at publish time (pages and clicks, not file content), and third-party scripts on the published address.

Third-party code inside the converters: pdf-lib, fontkit, PDF.js, JSZip, SheetJS, bidi-js, HarfBuzz. All run in the page; none makes a network call of its own in these runs.

## 8. Tool by tool

| Tool | Tested | Known limits | Open bugs | Status |
| --- | --- | --- | --- | --- |
| Word to PDF | Chromium desktop, tablet, phone; Firefox; languages; 331 pages; cancel; repeat; damaged; privacy | not an exact copy: fonts, columns, text boxes, charts, shapes; later sections use the first section's page | none found | Ready in Chrome-engine browsers and Firefox. Safari and real phones not tested. |
| PowerPoint to PDF | same set; 150 slides | charts, SmartArt, effects, rotated items, notes not drawn | none found | Ready in Chrome-engine browsers and Firefox. Safari and real phones not tested. |
| Excel to PDF | same set; 120,000 cells | charts, pictures, conditional colours not drawn; formulas not recalculated; 150,000-cell limit; right-to-left sheets not mirrored | emoji stored as numeric codes by some non-Excel writers are misread by the spreadsheet library and refused; a random file starting like a ZIP is reported as password-protected | Ready in Chrome-engine browsers and Firefox. Safari and real phones not tested. |
| HTML to PDF | same set; 282 pages | CSS layout, web fonts and web pictures not applied | none found | Ready in Chrome-engine browsers and Firefox. Safari and real phones not tested. |
| Email to PDF | same set except large file and cancel | attachments named only; web pictures never fetched | none found | Ready in Chrome-engine browsers and Firefox for ordinary emails. Large mailbox exports, Safari and real phones not tested. |
| PDF to Word | same set; 331 pages | paragraphs and tables are worked out from positions; fonts and colours not kept; scans need OCR first | right-to-left and Hindi PDFs come out partly jumbled (section 3) | Ready for left-to-right PDFs in Chrome-engine browsers and Firefox. Not ready for Arabic, Urdu, Persian or Hindi PDFs. Safari and real phones not tested. |

## 9. Still to do before calling the whole set production-ready

1. Run the six tools once in Safari on a Mac and on an iPhone or iPad, and in Chrome on a real Android phone, with the files in `tests/fixtures` (report.docx, slides.pptx, book.xlsx, styled.html, invoice.eml, report.pdf and the languages files).
2. Open results in Microsoft Word, PowerPoint and Adobe Reader (only LibreOffice, Poppler, pypdf and python-docx were used).
3. Decide whether PDF to Word should improve right-to-left reading or state the limit on its screen.
