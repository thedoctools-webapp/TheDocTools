# Current roadmap

## Catalogue optimization and SEO audit (2026-11-26)
- [x] Read the linked catalogue and SEO audit and honor its read-only approval gate.
- [x] Refresh the source inventory: 355 active tools, 43 populated categories, 126 shared-registry tools, and 229 still on legacy pages.
- [x] Run non-destructive SEO and content checks; document runtime metadata, sitemap, copy-accuracy, and evidence gaps.
- [x] Produce the full per-tool inventory and prioritized audit report in `docs/audits/`.
- [x] Apply code-only SEO corrections: normalize metadata across 474 sitemap pages, give all 355 tool routes specific metadata, align links/sitemap with flat canonical URLs, remove unsupported claims, and allow same-site camera/microphone for existing tools.
- [ ] Verify published SEO CMS overrides after Lovable Cloud resumes; no database records were changed.
- [ ] Decide any retired-route changes, merges, removals, or market rankings only after Search Console, analytics, and backlink evidence is available.

- [~] Reviewed all 30 deep-scan findings; 22 code-side issues are mitigated and marked fixed, while 8 database-only rules await Cloud resuming and live verification.
- [x] Reduced production dependency advisories to zero known vulnerable packages; PDF tests and a real Excel-to-CSV download passed.
- [x] Code-side remediation tranche: strengthened device codes and guessing limits, moved regex work off the page thread, failed closed on billing webhook secrets, restricted AI message roles, and hardened security-event/log processing.
- [x] Restricted category suggestions and scheduled worker handlers; MCP search no longer interpolates user text into a database filter; file downloads validate the stored bucket/path before signing.
- [x] Applied the 8 database-only scan fixes (function access, API-key limits, AI usage time, support metrics, activity actor, comment and listing-version approval) plus sibling gaps (cache writes, connected-app usage, search health summary, listing publish/feature, rating moderation state). Visitor calls verified refused; signed-in rule paths not yet exercised with test accounts.
- [x] Functional check of all 355 tools on desktop (2026-12-08): 353 ok, 2 ok-preset, 0 failures. Heuristic check of a visible result, not proof of correct output.
- [ ] Database changes briefly make public data calls return 503 while the backend reloads; avoid running full-catalog browser checks during a database change.
- [ ] Reconcile scheduled-job credentials, deploy the guarded functions, and verify their live behavior; Lovable Cloud is currently paused, so schedule inspection and deployment are unavailable.
- [x] Harden administrator CSV exports against spreadsheet formula injection in audit records and AI cost reports.
- [x] Remediate the eight critical findings from the Nov 22 deep scan: SCIM organization scoping and profile writes, execution artifact ownership, folder ownership, tracking session ownership, independent AI approval, and verified-purchase payout eligibility.
- [ ] Re-run the quick database scan after Cloud resumes and repeat the deep scan after database fixes; the latest quick scan did not complete.
- [x] Keep the screenshot bucket private and remove unrestricted object reads; catalog pages continue using issued signed links.
- [x] Investigated the uploaded public-data connection failures; client configuration and CORS are correct, and a backend restart restored SQL reads.
- [ ] Publish the updated client so live feature-request and public SLO pages use safe public projections; the published build still receives 401 responses from the restricted direct-table reads. Current probes found no 521 or timeout.
- [x] Tightened high-risk table access and replaced broad public reads with limited projections for feature requests, feature flags, webhook events, and public status.
- [x] Secured high-risk handlers, file deletion paths, AI approval/workspace access, email and telemetry; rate limits now deny requests if their database check fails.
- [x] Restricted tenant-domain verification and DSR verification-email requests; protected notification and budget background workers with cron authentication.
- [x] Confirmed the private AI knowledge search RPC is unavailable to browser roles.
- [x] Rechecked database health: no active resource-exhaustion alert, with low memory and connection use.
- [ ] Rebind existing scheduled callbacks to managed credentials; the schedule-update action is unavailable in this session.
- [x] Home page reveal no longer leaves blank phone scroll sections; verified sampled first-scroll positions on mobile in light and dark.
- [x] Home catalog loads 32 items initially and expands to 64 after Show more; verified phone light and dark.
- [x] Home page content, top spacing and category links checked on phone, tablet and desktop; no horizontal overflow observed in both themes.
- [x] Run the reproducible six-configuration, all-tool responsive audit (`bun scripts/audit-tools-responsive.mjs`) and fix confirmed shared layout findings.
- [ ] Replace the heuristic mobile functional audit's 101 `no-result` classifications with tool-specific interaction coverage; these are not confirmed tool failures.
- [ ] Reconcile the source catalog (355 hrefs) with the published database catalog (354 rows) and the 27 database-only slugs before changing published visibility.
- [x] Migrate JSON Flatten, JSON Key Extractor, JSON to Query String, YAML to JSON, YAML Validator, and XML Minifier (2026-12-08); YAML to JSON now handles nested maps and lists, XML Minifier keeps text, CDATA and attribute values intact. Engine tests and desktop/mobile download checks pass 6/6.
- [x] Rebuild the seven CSV tools (CSV to XML, Formatter, TSV converter, Column Filter, Column Sorter, Duplicate Remover, Row Counter) on a shared quote-aware parser (2026-12-08); Column Filter and Sorter now let the user choose columns. XML to CSV now quotes cells. Tests and desktop/mobile download checks pass 7/7; the XML to CSV edit was type-checked only.
- [x] Rebuild XML Formatter, XML to JSON, .env to JSON, CSS Minifier and SQL Minifier on string-aware readers (2026-12-08): text, CDATA, comments, quoted values and url() are copied exactly; SQL Minifier has a Standard/MySQL choice. 27 engine tests and desktop/phone download checks pass 5/5.
- [x] Rebuild the remaining code tidy-up tools so they never change text inside quotes, comments or code blocks (2026-12-08): JavaScript Minifier, Beautifier, Obfuscator and Deobfuscator (real parser), HTML Minifier and Beautifier, CSS Beautifier, SQL Formatter, GraphQL Formatter, .env Formatter (values written back as typed; upper-case keys now optional, off by default) and cURL to Fetch (shell-style quoting, exact body). Engine tests and desktop/phone download checks pass 11/11.
- [x] JSON Formatter and JSON Minifier copy numbers and text exactly (very large numbers and 1.0 no longer change); Markdown Table Generator reads quoted CSV cells and escapes "|". Checked in the browser.
- [x] JSON converters (CSV, XML, YAML, Flatten, Query String, Query String Builder, Table, Excel) read numbers through `shared/jsonText.parseJsonLossless`, so long numbers keep every digit (Excel stores a number it cannot hold as text). Base64 already encoded the raw input. Same rule applied to YAML to JSON, YAML Validator, JSON Validator, the JSON Formatter tree view and HTTP Request Builder. Unit tests passed; download checks passed for Flatten, Query String, Excel and YAML to JSON; Table, Formatter tree, Validator and Request Builder were checked on screen at desktop size with a 20-digit number. Not changed: numbers written with an exponent (1e400) and YAML hex, octal or underscore numbers still go through the browser number type.
- [ ] Log File Formatter restructures each line by design (drops the first level word and timestamp from the message); not changed.
- [x] Rebuild Base58 Encoder and Decoder, Hex and Binary text converters, Text to Morse, Morse to Text, Caesar Cipher and Reverse Words (2026-12-08): Hex and Binary now ask for the direction instead of guessing, accents and emoji survive a round trip, wrong characters are named instead of appearing in the result, Reverse Words keeps spacing. 17 engine tests and desktop/phone download checks pass 8/8.
- [x] Same-rule sweep (2026-12-08): HMAC Generator and XOR Cipher now use the key the user types (both had a fixed built-in key; XOR could not be reversed), JWT Expiry Checker no longer labels an unverified token "VALID" and shares the JWT Decoder reader. Known-answer tests pass; HMAC and XOR checked on screen at desktop size, JWT expiry download checked on desktop.
- [x] Rebuild Checksum Validator, Random String Generator and Random Number Generator (2026-12-09): Checksum Validator now prints MD5, SHA-1, SHA-256 and SHA-512 and compares against a checksum the user pastes (MATCH or NO MATCH); Random String picks every character with equal chance and accepts custom characters; Random Number uses the secure random source, treats 0 and negative limits as typed, and has a no-repeats choice. 14 engine tests and desktop/phone download checks pass 3/3. Looked at and left: Salt Generator and Secure Token Generator (already unbiased), Random Name and Random Color generators (not security related), File Integrity Checker (SHA-256 only, as described). Same-rule sweep: Random Password List and the hidden owner password in Add PDF Permissions now use the shared secure picker (the list used Math.random); Random Color can now produce #ffffff; three unreachable old page files removed. Unit tested only, not rerun on screen. Left: referral codes (not a secret, bias negligible), Lorem Ipsum, blob and playground randomness (decorative).
- [x] Rebuild Salt Generator, Secure Token Generator, Random Password List, Password Strength Analyzer, UUID Validator and Palindrome Checker (2026-12-09). Strength Analyzer no longer rates disguised common passwords ("P@ssw0rd!") as strong, counts passphrases per word, and its report never contains the password; the Password Generator meter uses the same estimate. UUID Validator reports the real variant and versions 1 to 8 with embedded time. Tokens are at least 16 bytes. Palindrome Checker compares letters of every language. 28 engine tests and desktop/phone download checks pass 6/6.
- [x] Same-rule sweep of the remaining checkers (2026-12-09): Image DPI Checker no longer invents a DPI (it showed "72 DPI, Low quality" or shape numbers when the file stores none; it now reads camera EXIF too), Text Similarity Checker compares words of every language (two different non-English texts used to score 100% word overlap). Unit tested or type-checked only, not rerun on screen. Read and left: Color Accessibility Checker, Text Diff Checker, Image Transparency Checker, File Integrity Checker.
- [x] Rebuild Remove Punctuation, Text Prefix/Suffix Adder, Text Wrap, Text to Slug, Text Column Formatter and Title Case Converter (2026-12-09). Remove Punctuation keeps letters of every language (it used to delete accented and non-English letters); Prefix/Suffix and Text Wrap use what the user types (both had fixed built-in values, and Wrap merged paragraphs); Text to Slug turns accents into plain letters (Café was "caf") and has a keep-other-alphabets choice; Column Formatter keeps quoted commas in one column and asks for comma or tab; Title Case keeps iPhone and NASA, handles quotes, hyphens and colons, and no longer claims a specific style guide. Slugify Text also converts ß, æ, ø, ł, þ. 18 engine tests and desktop/phone download checks pass 6/6.
- [x] Same-rule sweep (2026-12-09): Case Converter title and sentence modes handle accented first letters ("élan" became "éLan"); Word Frequency Analyzer, Keyword Extractor, Text Statistics, Sentence Complexity and Syllable Counter count words of every language. Case Converter unit tested; Word Frequency and Keyword Extractor checked on screen at desktop size; the other three type-checked only. Left: Keyword Extractor ignores only English filler words, Syllable Counter estimates syllables for English only. Second pass over the whole app: Keyword Density Analyzer no longer deletes non-English letters, Text Statistics counts capitals and small letters of every language, Word Splitter keeps non-English section titles in file names (type-checked; Keyword Density checked on screen); two unreachable old page files removed. Left: web addresses made from titles of saved records (feature requests, forum threads, listings, teams) stay a-z only by design and each has a unique ending or a clear error.
- [x] Rebuild Text Statistics, Word Frequency Analyzer, Keyword Extractor, Reading Time Calculator, Syllable Counter and Sentence Complexity Analyzer (2026-12-09) on one shared word and sentence reader. Words such as "constructor" are counted correctly (they broke the old counts); decimals and web addresses no longer split sentences or words; an emoji is one character; Syllable Counter is more accurate (beautiful, wanted, boxes, piano, café), counts per line, and lists non-English words as not counted; Sentence Complexity leaves out the English readability scores for non-English text; Reading Time and Keyword Extractor take typed settings. 16 engine tests and desktop/phone download checks pass 6/6.
- [x] Same-rule sweep (2026-12-09): Word Counter, Character Counter and Sentence Counter use the same reader (emoji is one character, "3.14" is one word and no sentence break, a lone dash is not a word; Character Counter no longer counts an extra sentence after a final full stop). Unit tests and desktop/phone download checks pass. Keyword Density Analyzer, CSS Analyzer and Text Similarity Checker count words named like built-ins correctly; type-checked only. Left: abbreviations such as "e.g. this" can still add a sentence; the syllable count remains an estimate. Second pass: Word Counter, Character Counter, PDF Word Counter and Reading Time Calculator now share one reading speed (225 words a minute; they used 200, 200, 230 and 225) and short texts show seconds instead of rounding up to a minute; the character count beside every text box counts an emoji once. Unit tests and desktop/phone download checks pass for the three counters; PDF Word Counter unit tested only. Three unreachable old page files and two unused old counter definitions removed. Left: PDF Word Counter keeps its own word reader (it segments Chinese and Japanese text), so a hyphenated word counts as two there.
- [x] Rebuild Keyword Density Analyzer, Text Similarity Checker, Text Encoding Detector, Unicode Inspector, URL Parser and HTTP Header Parser (2026-12-09). Density is count over all words, counted like the Word Counter, with typed settings; Similarity shows both texts side by side and counts an emoji as one edit; Encoding Detector no longer claims to detect a file's encoding (it reports sizes, which encodings can hold the text and signs of an earlier wrong decoding); Unicode Inspector adds UTF-8 bytes and type and names invisible characters; URL Parser keeps repeated query parameters (it kept only the last) and asks for a scheme; Header Parser keeps repeated headers, folded values and the start line, and lists lines it cannot read (they were dropped silently). 19 engine tests and desktop/phone download checks pass 6/6.
- [x] Same-rule sweep (2026-12-09): PDF Word Counter now counts with the shared reader and shows time in the shared wording (sample PDF: 39 words and 10 sec in both PDF Word Counter and Word Counter; checked on screen at desktop and phone size); text written without spaces (Chinese, Japanese, Thai) is split into words the same way in every counter; Find and Replace "Whole word" works in every alphabet (checked on screen). 11 counter download checks pass at both sizes. Four unreachable old page files and 15 unused old tool definitions removed. Left: editorial word counts used for site content checks (not shown to visitors).
- [x] Fresh security scan (2026-12-09) completed: 1 serious and 2 minor items. Fixed: visitors can no longer read the redirect list or the sitemap overrides (verified refused). Left as designed: blog author profiles are public (name, bio, links); the record also carries the linked account id.
- [ ] Find and Replace still runs on its old page; it needs the user-pattern worker wired into the shared setup before it can move.
- [x] Rebuild Lorem Ipsum Generator, Log File Formatter, Cron Expression Parser, CSS Unit Converter and Timestamp Converter (2026-12-09). Lorem Ipsum can write an exact number of words, sentences or paragraphs; Log Formatter reads the level only at the start of a line (a word like "info" inside a message was taken as the level and deleted), keeps stack lines with their entry and filters by level; Cron Parser checks every field, accepts names, steps and shortcuts, explains errors and lists the next run times (it accepted invalid input without complaint); CSS Unit Converter uses the font size and viewport the user types (they were fixed) and adds pc, in, cm, mm; Timestamp Converter asks for seconds or milliseconds instead of guessing and rejects dates that do not exist. 16 engine tests and desktop/phone download checks pass 5/5. Left: Unix Time Converter (live clock), random names, dates and decorative shapes still use the ordinary random source.
- [x] Same-rule sweep (2026-12-09), tools that used built-in or invented numbers: Currency Converter rebuilt to use the exchange rate the user types (it used fixed example rates of unknown date); Time Zone Converter rebuilt on real time zones with daylight saving for the date entered, and it reports skipped and repeated hours (it used fixed offsets that were wrong for half the year); Page Speed Estimator rebuilt as Page Weight Checker at the same address (its load-time figures were calculated from HTML size alone and are removed). 12 engine tests and desktop/phone download checks pass 3/3. Unit converters: pound, ounce, acre, square foot, km/h and knot now use exact definitions; KB, MB, GB, TB count in thousands with KiB, MiB, GiB, TiB added; tonne added; results print the assumption behind month, year, ton and data units. Unix Time page shows the ISO week and a day of year that clock changes cannot shift. Checked on screen at desktop and phone size.
- [x] Rebuild Meta Tag Analyzer, SERP Preview, Robots.txt Tester, HTML Sitemap Generator, CSS Analyzer, JS Dependency Analyzer, XML to CSV and JSON to Table (2026-12-09). Robots.txt Tester follows the standard (longest rule wins, Allow wins a tie, * and $, named crawler groups); SERP Preview has separate boxes so a title may contain |; XML to CSV no longer needs a <record> tag; JSON to Table gives every key a column and keeps long numbers; the sitemap escapes its links; length pass/fail verdicts removed. 10 download checks pass at both sizes.
- [x] Same-rule sweep (2026-12-09): HTML Decoder now decodes accented and Greek letter names such as &eacute;; PDF to Word no longer loses text containing < or & (checked on screen at both sizes); Word to HTML and Word Splitter escape the page title; one unreachable old JSON to CSV page removed.
- [x] Whole-app check (2026-12-09), text written into pages, files and emails: Word to HTML, Word to PNG, Word to JPG, Word Splitter and Word Page Extractor now clean the HTML made from a Word file (script links removed; checked in a real browser at both sizes with a test file); Markdown Preview links only web and email addresses; HTML to PDF reads pasted HTML without running it or requesting its images; the quote reply email escapes the customer name and reply (not exercised: needs an admin sign-in). Repeatable check: scripts/audit-document-html-safety.py.
- [x] Rebuild the eight unit converters (general, length, weight, temperature, area, speed, time, data storage) on one shared engine and HTTP Status Lookup, MIME Type Finder, User Agent Parser and IP Address Inspector (2026-12-10). Converters: unit menus instead of typed unit names, more units, temperature refuses values below absolute zero, a comma is never guessed to be a decimal point, the second copy of the unit tables is gone. Status Lookup has all 63 registered codes with current names; MIME Finder works both ways and no longer invents types for .ts, .tsx, .jsx; User Agent Parser no longer calls Edge and Opera "Chrome" and says what the text cannot show; IP Inspector really checks IPv6, names special ranges and works out a network from a prefix. 17 engine tests and desktop/phone download checks pass 12/12.
- [x] Same-rule sweep (2026-12-10), claims the app cannot back up: "works offline" and "install as an app for offline use" wording replaced in nine places (the app removes its offline cache on start; a reload with no connection fails, checked in a browser); page guides no longer say results update "as you type" or speak of "your file" on tools that take none; two unused sections removed (a desktop and phone app that do not exist, placeholder customer quotes).
- [x] Whole-app check (2026-12-10) of the same rules outside the tools: the server-side check that stops outgoing webhook calls reaching private addresses now reads IPv6 addresses by their bits (it compared the start of the text, so fe90::1, old site-local, IPv4-compatible, NAT64 and 6to4 spellings of private addresses were not refused) and refuses any address it cannot read; visit labels no longer count iPhones as Mac, iPads and Android tablets as phones, or Opera and Samsung Internet as Chrome (stored visits are unchanged). Both have tests and are deployed; live calls were not exercised. A third unused section of invented customer quotes was removed. Stored pages, posts, help answers and email templates contain no offline wording (checked by query). Not changed: a webhook host name that resolves to a private address is not checked, only addresses written directly; file sizes across about 25 screens count 1 MB as 1,024 KB while the Data Storage Converter uses 1,000 (question asked).
- [x] File-size preference confirmed (2026-12-10): keep existing file-size displays and limits on the 1,024 basis; do not switch these screens to decimal units. Saved the standing preference and added a boundary regression test. The Data Storage Converter retains its explicit decimal and binary units.
- [x] Rebuild Color Code Converter, WCAG Color Pair Checker, Color Accessibility Checker, Tint and Shade Generator, Color Harmony Generator and Random Color Generator on one shared colour reader (2026-12-10). Colours can be typed as hex (3, 4, 6 or 8 digits), rgb(), hsl() or a CSS name, and anything unreadable is refused with a reason (a short code such as #fff or a typo used to give "NaN:1" and a silent FAIL). Contrast ratios are cut, never rounded up (4.499 used to show as a failing "4.50:1"); the pair checker suggests the nearest text or background colour that passes; the palette checker counts each pair once; the converter keeps the typed colour exactly (it used to pass it through rounded sliders) and adds HSV and CMYK with a note that CMYK is not a print conversion. 13 engine tests and desktop/phone download checks pass 6/6; the 148 colour names match the browser's own values; the pair checker was checked on screen at both sizes. Removed from the converter page: its colour-blindness preview (a rough formula; the separate simulator remains) and its sliders.
- [x] Same-rule sweep (2026-12-10): the Neumorphism Generator's strength slider changed nothing; it now sets how far the two shadows differ from the background (checked on screen). The old second colour helper file is gone. A rough search of every tool page for other settings that change nothing found none.
- [x] Whole-app check (2026-12-10) of the colour rule (a typed colour is read correctly or refused, never guessed): CSS Button, CSS Loader, Shadow Layer, SVG Blob and SVG Pattern generators rebuilt (they glued hex digits onto whatever was typed, which broke for #fff, names and rgb(); the loader ignored its "type" setting; the button label was always white, now white or black by contrast with the ratio stated; SVG colours can no longer break the markup). Color Palette Generator rebuilt on the harmony engine at its own address (it threw away the chosen colour's lightness and saturation and left the colour itself out; a grey gave reds). Image Border refuses a mistyped colour (it silently drew black). 18 engine tests; desktop/phone download checks pass 7/7; Image Border and the shape preview checked on screen at both sizes. Four unreachable old PDF pages removed. Read and left: PDF colour settings and workspace brand colours (picker only, validated), Glassmorphism, Draw on PDF, Add Text to Photo, Photo Collage, Scrollbar Styler, SVG Polygon, Keyframe Timeline (picker only).
- [x] Rebuild nine picture tools on one tested pixel engine (2026-12-10): Image Color Inverter, Image Threshold, Posterize, Gamma Adjuster, Color Quantizer, Image Edge Detector, RGB Channel Splitter, Image Histogram and Image Orientation Fixer. Color Quantizer now gives the number of colours typed (it gave that many levels per channel, so "8" meant up to 512 colours); Histogram's channel setting works (it did nothing) and it can save exact counts as CSV; Edge Detector no longer leaves a see-through frame; Threshold measures brightness the standard way; Channel Splitter saves each channel as its own file; Orientation Fixer really reads the photo's stored turn note (it only turned by hand). Up to 20 pictures at once. 23 engine tests; desktop/phone download checks pass 9/9; orientation, refusals, ZIP names and CSV checked on screen at both sizes.
- [x] Same-rule sweep (2026-12-10): Adjust Brightness, Adjust Contrast, Image Saturation, Blur Image, Sharpen Image, Image Pixelate, Background Blur and Image Filters rebuilt on the same engine with a live preview. They relied on a browser feature some browsers lack, where the setting changed nothing; Sharpen Image did not sharpen (it only raised contrast) and is now a real unsharp mask with amount and radius. JPG stays JPG by default, with a PNG or JPG choice. 13 engine tests; desktop/phone download checks pass 8/8; previews and file types checked on screen at both sizes. The result screen now shows the picture.
- [x] Whole-app check (2026-12-10), a saved picture must be the type its name says: Image Converter's GIF, BMP and ICO choices saved a PNG under the wrong name; they now write real GIF (256 colours), BMP and ICO files. Image Resizer saved GIF, BMP and other types as PNG under the old extension; it now names them .png. JPG to WebP, PNG to WebP, WebP Compressor, Image Compressor and Image Converter refuse with a reason if the browser cannot write WebP. Repeatable check: scripts/audit-picture-file-types.py (passes at desktop and phone size). Read and left (fixed PNG or JPG output): PDF and Office picture exports, Image Flipper, Rotator, Border, Cropper, Collage, Upscaler, Remove Background, Remove Image Metadata. Not checked: Safari and Firefox themselves (only Chromium is available here).
- [ ] Continue migrating the 105 catalog tools not yet on the shared registry (250 of 355 registered), validating each engine and downloaded output.

- [x] Build a reusable text-tool shell; migrate MD5, SHA-1, SHA-256, and SHA-512 generators with known-answer tests and prominent legacy-security warnings.
- [x] Verify all four hash tools in desktop/mobile output audits, including known digest downloads and visible warnings for MD5 and SHA-1.
- [x] Migrate Password Generator into the shared registry with Random, EFF Diceware Passphrase, and Bulk modes; use unbiased Web Crypto sampling and verify generated downloads on desktop and mobile.
- [x] Migrate JSON Validator and JSON Minifier into the shared text-tool architecture with local engines, validation/minification tests, and registry discovery coverage.
- [x] Migrate JSON to CSV, XML, and YAML into the shared text-tool architecture with local converters, format-safety tests, and registry discovery coverage.
- [x] Verify JSON-to-CSV/XML/YAML displayed and downloaded outputs in the browser, including CSV formula safety.
- [x] Migrate Percentage, BMI, and Average Calculators into the shared local tool architecture; preserve routes, validate inputs, and verify calculations and downloadable results.
- [x] Migrate Discount, Tip, and Loan Calculators into the shared local tool architecture with validated inputs, financial calculation tests, and downloadable-result checks.
- [x] Migrate Age, Date Difference, and Time Duration Calculators into the shared local tool architecture with calendar-aware validation, duration limits, and engine tests.
- [x] Migrate EMI, Mortgage, ROI, Break-even, Sales Tax, and Fuel Cost Calculators into the shared local tool architecture with validated inputs and formula tests.
- [ ] Continue migrating remaining developer, data, text, and calculator families in later batches; next priority: data utilities and remaining calculator coverage.
- [x] Home mobile reveal fix: reveal sections on entry, skip scroll reveals on phones, and remove delayed bento reveals.
- [x] Home catalog now renders 32 tools initially with a Show more control; category links preserve their selected filter.
- [x] Removed unverified 50,000+ user claims and corrected category counts to count unique catalog tools.
- [x] Migrate JSON to Base64 into the shared text-tool architecture with Unicode-safe local encoding, tests, and registry discovery.
- [x] Verify JSON-to-Base64 output and downloaded file on desktop and phone sizes, in both themes.
- [x] Migrate URL Encoder and URL Decoder into the shared text-tool architecture with a local shared codec, malformed-input handling, and registry tests.
- [x] Verify URL Encoder and Decoder on desktop and phone sizes, including Unicode round-trip, downloaded output, malformed-input errors, and mobile overflow.
- [x] Migrate String Escape and String Unescape into the shared text-tool architecture with a local codec, explicit malformed-escape errors, and registry discovery.
- [x] Migrate Unicode Escape and Unicode Unescape with code-point-aware emoji handling, strict invalid-sequence errors, and registry discovery.
- [x] Verify URL, string, and Unicode codec downloads on desktop and mobile; all 6 tools pass both viewport output checks.
- [x] Migrate Slugify Text to the shared local text-tool pattern with accent normalization, multiline handling, tests, and output verification.
- [x] Migrate Text Reverser and Line Sorter with existing modes/options, Unicode-safe reversal, unbiased local shuffle, and engine tests.
- [x] Verify Slugify Text, Text Reverser, and Line Sorter downloads on desktop and mobile; preserve accents, emoji, line sorting, and text options.
- [x] Migrate Word Counter into the shared text-tool architecture, retain live counts and existing reading/speaking estimates, and verify its report download.
- [x] Migrate Case Converter with all six original conversion modes and Unicode-safe alternating/inverse behavior.
- [x] Migrate Remove Duplicate Lines, retaining first occurrences, trimmed comparisons, blank lines, and case sensitivity.
- [x] Migrate Sentence Counter with live statistics and sentence-length analysis, preserving existing punctuation-based counting behavior.
- [x] Migrate Text Sorter and Remove Extra Spaces with alphabetical/reverse/numeric modes and the existing whitespace-cleanup behavior.
- [x] Migrate Remove Duplicate Words and Text Repeater, preserving case-insensitive deduplication, repeat limit, and separators.
- [x] Migrate Text to List and List to Text with numbered, bulleted, escaped HTML, and plain-text modes.
- [x] Migrate Character Counter into the shared tool architecture with live character, word, sentence, line, paragraph, and reading-time stats.
- [x] Migrate JWT Decoder (signature not verified, notice shown; expiry/not-before status; JWE refused), Query String Parser/Builder (repeated keys, fragment ignored, nested values rejected) and UUID Generator (secure v4, 1 to 100) to the shared setup; 4/4 desktop and mobile download checks pass.
- [x] Downloaded-output audit: 91/91 tools pass on desktop and phone size (182/182 viewport checks), including list converters and character counts.
- [x] Migrate Scan to PDF into the shared tool architecture while retaining camera capture and photo uploads; verify route, catalog, camera lifecycle, and downloaded PDF output.
- [x] Phase 2 rollout: migrate the PDF compression family (Compress PDF, Optimize PDF, Compress Images in PDF, Reduce Resolution) to one shared, client-side engine; tests and downloaded-output checks confirm valid page counts, size reduction on image-heavy PDFs, and rasterized/unsearchable content.
- [x] Redact PDF rebuilt as picture-only pages; verified downloaded PDF has no searchable source text, form values, or metadata, and the browser render visibly blacks out the selected match.
- [x] Digital Signature Validator inspects actual signature fields and byte ranges; reports "Signed, not verified" without claiming certificate or cryptographic validation.
- [x] Sign PDF migrated to the shared tool setup: adds disclosed visible marks only, confirms source page selections, blocks password-protected inputs, and preserves existing signature/certification data by refusing edits.
- [x] Phase 1 PDF safety audit: PDF to PDF/A metadata preparation, Edit PDF, Replace Text, Remove Watermark, and Remove Background (PDF); outputs checked and limitations disclosed. Signed/certified inputs refused by editing and flattening tools.

- [x] Reproduce representative tool pages locally, in preview, and on the published site.
- [x] Harden shared tool-page crash recovery for stale bundles and route navigation.
- [x] Repair the OCR PDF route crash caused by its browser-library import.
- [x] Standardize PDF.js access through the shared loader; verified local preview worker handling and real PDF-to-Word, PDF-to-Excel, page-extraction, merge, numbering, and annotation downloads.
- [x] Complete a reliable catalog-wide runtime smoke check (381 routes); all tool routes render after excluding non-fatal backend/font notices.
- [x] Background warnings: ref warnings are editor-preview only (absent on live site); removed ignored frame-ancestors from page meta (still enforced via server headers)
- [ ] Finish the reviewed backend cleanup: remove unused services/tables/files and consolidate admin pages.
- [ ] Complete remaining tool-page rollout: attach registry IDs everywhere and verify category coverage.
## Backend hardening (2026-09-13)
- Internal queue/token tables (ai_workflow_queue, oauth_dpop_nonces, webhook_pending_events, oauth_refresh_tokens, oauth_par_requests): anon/authenticated grants revoked, service_role only, documented via table comments (RLS-no-policy is intentional).
- All public functions pinned to search_path = public, pg_temp.
- Data-layer discoverability: SELECT revoked from anon/authenticated on every public table with no policy for that role (linter 1041 -> 705 issues).
- SECURITY DEFINER execute revoked from anon/authenticated except client-called RPCs and functions referenced by policies/views; re-granted anon execute on report_client_error + emit_service_event.
- Remaining (intentional/roadmap): tables that legitimately serve signed-in users, 3 extensions in public schema.

## Enterprise steel redesign (2026-09-20)
- [x] Steel theme global (dark default, paper-steel light), JetBrains Mono / Work Sans.
- [x] Home rebuilt on steel bento surface; unused old landing sections deleted.
- [x] All tools: sort control, pagination, URL-synced filters, steel tool cards, recommender + cost calculator panels.
- [x] Tool page shell: wider layout, steel work bay, collapsible guide/FAQ block.
- [x] CSP allows Google Fonts for the font-pairing tool; all 381 routes render clean.
- [ ] Pricing/auth/account surface polish pass.
- [ ] E2E tests for tool CRUD, screenshot upload, import, catalog rendering.
- [x] Dropped 56 unused empty tables; 17 kept on purpose (still wired into database functions, views or the SEO redirects page)

## Enterprise improvement plan (approved 2026-09-20)
- [x] Phase 1 | Navigation: All Tools + Canvas in desktop header; mobile/mega menus deep-link to /tools?cat=
- [x] Phase 2 | Functional Canvas bay on home (real tabs, real drop zone, action buttons)
- [x] Phase 3 | Mobile pass (44px targets, 1-line clamped titles, scrollable filter rails, even card heights)
- [~] Phase 4 | Design depth: scroll-reveal motion added (Reveal.tsx, reduced-motion safe); card weight tiers pending
- [x] Phase 5 | Auth clarity (AdminRoute explains the 2FA gate, /settings/two-factor enrol + step-up screen, reset-password link already on sign-in, mobile signed-in state verified)
- [~] Phase 6 | Backend tidy: per-bucket size caps applied to all 9 buckets; cleanup-empty-tables.sql still needs a manual run in the SQL editor
- [x] Phase 7 | E2E tests (auth, canvas drop, catalog filters/sort/paging) + 381-page smoke (all clean) + a11y suite (20/20 pass)
- [ ] Admin tool CRUD e2e tests | blocked until two-factor is enrolled on the admin account

## Tools audit plan (approved 2026-09-22)
- [x] Phase 1 | Per-tool safety net: fixtures (`scripts/make-fixtures.mjs`), input mapping (`scripts/toolInputKind.mjs`), runner (`scripts/audit-tools-functional.mjs`, `bun run audit:tools[:mobile]`). All 381 tools pass at 1280px and 390px; reports in `tests/reports/`.
- [x] Scan to PDF: added photo-upload fallback for devices without a camera.
- [x] Phase 2 | Output correctness checks (35 core tools, `bun scripts/audit-tools-output.mjs`, 35/35 pass)
  - Real bugs fixed: compress-pdf could grow the file; scan-to-pdf never produced a PDF (CSP blocked data: fetch); sign-pdf always failed (canvas read after unmount); PDF page thumbnails had no accessible label
  - [x] Extend specs from 35 to the top 60 tools
- [x] Phase 3a | Retired 27 novelty tools (redirect /old-slug -> /tools, archived in catalog, 354 tools live)
- [x] Phase 3b | Look-alike tools share one engine + on-page mode switch (image compressors, Base64/Base58/URL/HTML encode-decode, MD5/SHA hashes); every address kept for search traffic
- [x] Phase 4 | Batch mode (multi-file + ZIP): Rotate, Watermark, Page numbers, Protect, Unlock PDF (Compress PDF and image tools already batch)
- [x] Phase 5 | High-demand additions (waves A-D)
- [ ] Phase 6 | Device polish pass across all tool pages
- [x] Phase 7 | Trust and performance (limits, cancel, lazy engines)

## Accessibility, favourites and batch (current)
- [x] Cross-device a11y suite (desktop 1280 / tablet 768 / mobile 390): WCAG 2.2 AA + colour contrast, no horizontal overflow, keyboard skip-link, landmarks | 32/32 pass
- [x] Dark steel contrast fixes: accent, alert-text and muted tokens; readable filter chips; decorative step numbers
- [x] Tablet header overflow fixed (nav + auth actions move to the sheet below lg)
- [x] Favourites star on every catalogue card; recently used recorded on open
- [x] Batch uploads: reusable BatchRunner (queue, progress, ZIP download) wired into Image Compressor
- [x] AI tool recommender (AI Gateway) live on /tools

## Backend foundation: auth, RBAC, dashboards (current)
- [x] Phase 1 | Platform roles, permissions catalogue, role_permissions matrix (34 permissions, 140 grants); signup trigger grants subscriber_free
- [x] Phase 2 | Content/revisions, usage stats, personas, activity, Canvas sessions, SEO, settings, billing, compliance tables with RLS + grants
- [x] Phase 3 | Shared permission-driven shell (/dashboard): filtered sidebar, command search, breadcrumbs, KPI cards, step-up 2FA guard
- [x] Phase 3 | Server-side second-factor enforcement: has_permission returns false for staff keys unless the session is aal2
- [x] Phase 4 | Subscriber pages (overview, favourites, recent, canvas sessions, plans, account)
- [x] Phase 5 | Operator pages (users, audit, billing, analytics, flags, compliance, settings)
- [x] Phase 6 | Content + SEO pages (tool content library, queue, personas, meta editor, redirects, keywords, sitemap)
- [x] Phase 7 | Append-only audit log; role and suspension changes audited in-transaction
- [x] Phase 8 | Public tool count reads the catalogue table; no hardcoded figures on the landing page
- [x] Phase 9 | Provider-agnostic billing scaffold (billing-checkout + billing-webhook functions, billing_events ledger). No Stripe/PayPal attached yet.
- [x] Phase 10 | Navigation/permission guard tests + role-permission matrix doc (docs/engineering/volume-4/04-role-permission-matrix.md)
- [x] Next | Replace the lightweight role wrappers (support, growth, developer, team) with full implementations
- [ ] Next | Signed-in E2E permission matrix run (one session per role)

## Admin security and support (Sep 2026)
- [x] Admin roadmap page (/dashboard/admin/roadmap)
- [x] 2FA recovery codes, trusted devices, account recovery (/settings/account-recovery)
- [x] Audit log category filters (sign-in, roles, billing, data access) + export of all matching rows
- [x] AI triage assistant on the support queue (urgency + draft reply)
- [ ] Browser test admin pages | blocked until 2FA is enrolled on the admin account
- [x] AI activity review on the audit log (summarises on-screen events + admin notes, risk level, next steps)
- [x] Footer redesigned on the steel system; placeholder links removed
- [x] Mobile | bottom action bar (home, search, favourites, recent, account), single privacy note, filter scroll hint
- [x] Mobile | All Tools filters in a slide-up panel with count
- [x] Mobile | collapsible helper panels on tool pages

## Blank page and speed (Oct 2026)
- [x] Stale-update recovery: reload once, then "New version available" card
- [x] Background services start after first paint
- [x] Tool pages: helper sections folded on phones, result scrolls into view
- [x] Blog empty state with tool links; tool count text corrected to 350+
- [x] Mobile | All Tools filter panel, bottom bar
- [x] Preload a tool when its card is tapped/hovered
- [ ] Top-40 page speed run on the live site after publishing
- [x] Merge duplicate tools, PDF batch mode
- [x] New tools (waves A-C)

- [x] New tools waves A-C: all exist; Image Upscaler added (/image-upscaler), tested
- [x] Sign PDF visible marks with up to 5 people, disclosed record page + SHA-256 source reference, tested | not cryptographic e-signing
- [x] Trust/speed: shared Cancel button (all tools using the progress screen), size limits already enforced at upload; heavy engines already lazy per page
- [x] 2FA hardening: fresh code before recovery codes, 5/hour recovery limit, 30-day device expiry, sign out everywhere
- [x] Estimated time-left hint on tool progress screens
- [ ] 2FA: email alerts on recovery use / new device; passkeys
- [ ] Admin page tests (user signs in with own 2FA code)

- [x] Phase 4 Support: ticket detail (conversation, reply, internal note, AI draft, status), search, Closed filter
- [x] Phase 4: Growth top + no-result searches, Developer webhook deliveries; Team already has members, invites and seats
- [x] Phase 5: new-features e2e (e-sign phone+desktop, upscaler, cancel) 4/4; a11y suite 52/52 after tap-target fixes
- [x] Phase 5: output checks 59/59 desktop+mobile (fixed blank image-editor output, blank-page remover freeze, BMP/HEIC/TIFF/ICO/AVIF rejected at upload)
- [x] Accessibility scan: 0 findings after adding labels to icon-only actions and using dynamic viewport-height minimums on 16 pages.
- [ ] Admin page tests (needs user 2FA session)
- [x] Current inventory reconciled from source: 355 catalog tools, 126 registry tools, 229 catalog tools still outside the shared registry.
- [ ] Continue the remaining tool rollout; 229 of 355 catalog tools remain outside the shared registry.
- [x] Base64 Encoder/Decoder and HTML Encoder/Decoder moved to shared local codecs (UTF-8, URL-safe Base64, no markup rendering); 4/4 desktop and mobile download checks pass.
- [x] Pricing page: plans were hidden (no public read + empty hook); now loads Free/Pro/Business with yearly -20%
- [x] Blog: 5 full articles (compress PDF, merge PDF, PDF to Word, OCR, image compression), article pages at /blog/<slug>, blog switched on, 3 placeholder posts hidden
