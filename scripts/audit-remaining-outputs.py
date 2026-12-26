"""Saved-result check for the tools `audit-tools-output.mjs` has no entry for, and for opening a locked file.

Run with the dev server up:  python3 scripts/audit-remaining-outputs.py [--mobile] [--slug NAME] [--report FILE]
Each check uses the real page, saves the real file and opens it with a program the app does not use:
pypdf, Poppler, qpdf, Pillow or the Python standard library. It also fails a tool that sends a PDF anywhere.
"""
import argparse, asyncio, base64, csv, hashlib, hmac, io, json, subprocess, zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

import yaml  # python3 -m pip install pyyaml
from PIL import Image, ImageChops
from playwright.async_api import async_playwright, expect
from pypdf import PdfReader, PdfWriter
from pypdf.annotations import Link, Text
from pypdf.generic import ArrayObject, ByteStringObject, DictionaryObject, NameObject, NumberObject, StreamObject, TextStringObject

BASE = "http://localhost:8080"
ROOT = Path(__file__).resolve().parent.parent
FIX = ROOT / "tests/fixtures"
WORK = Path("/tmp/browser/remaining-outputs"); WORK.mkdir(parents=True, exist_ok=True)
SAMPLE, FORM, REPORT, PICTURES = (str(FIX / f) for f in ("sample.pdf", "form.pdf", "report.pdf", "compression-sample.pdf"))
expect.set_options(timeout=30_000)

# ---------- input files made here ----------
def text_pdf(path, pages):
    """A small PDF with one line of Helvetica per page."""
    objects, kids = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"], []
    for line in pages:
        stream = f"BT /F1 14 Tf 40 300 Td ({line}) Tj ET"
        kids.append(f"{len(objects) + 1} 0 R")
        objects += [f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 400] /Resources << /Font << /F1 3 0 R >> >> /Contents {len(objects) + 2} 0 R >>",
                    f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream"]
    objects[1] = f"<< /Type /Pages /Count {len(kids)} /Kids [{' '.join(kids)}] >>"
    out, offsets = b"%PDF-1.4\n", []
    for number, body in enumerate(objects, 1):
        offsets.append(len(out)); out += f"{number} 0 obj\n{body}\nendobj\n".encode()
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode() + b"".join(f"{o:010d} 00000 n \n".encode() for o in offsets)
    Path(path).write_bytes(out + f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return str(path)

def build_inputs():
    made = {
        "extra": text_pdf(WORK / "extra.pdf", ["Extra page A", "Extra page B"]),
        "before": text_pdf(WORK / "before.pdf", ["The total amount is 100 dollars"]),
        "after": text_pdf(WORK / "after.pdf", ["The total amount is 250 dollars"]),
    }
    rich = PdfWriter(clone_from=SAMPLE)
    rich.add_metadata({"/Author": "SECRET-AUTHOR", "/Title": "Sample"})
    rich.add_js("app.alert('SECRET-SCRIPT');")
    rich.add_attachment("secret.txt", b"SECRET-ATTACHMENT")
    rich.add_annotation(0, Text(rect=(50, 50, 80, 80), text="SECRET-COMMENT"))
    rich.add_annotation(1, Link(rect=(50, 50, 200, 80), url="https://example.com/doctools"))
    unused = StreamObject(); unused.set_data(b"SECRET-UNUSED" + bytes(hashlib.sha256(str(i).encode()).digest()[0] for i in range(60_000)))
    rich._add_object(unused)
    rich.write(WORK / "rich.pdf"); made["rich"] = str(WORK / "rich.pdf")

    signed = PdfWriter(clone_from=SAMPLE)
    value = signed._add_object(DictionaryObject({NameObject("/Type"): NameObject("/Sig"), NameObject("/Name"): TextStringObject("Test Signer"),
        NameObject("/ByteRange"): ArrayObject(NumberObject(n) for n in (0, 10, 20, 30)), NameObject("/Contents"): ByteStringObject(b"\x30\x01")}))
    field = signed._add_object(DictionaryObject({NameObject("/FT"): NameObject("/Sig"), NameObject("/T"): TextStringObject("Approval"), NameObject("/V"): value,
        NameObject("/Type"): NameObject("/Annot"), NameObject("/Subtype"): NameObject("/Widget"), NameObject("/Rect"): ArrayObject(NumberObject(0) for _ in range(4))}))
    signed._root_object[NameObject("/AcroForm")] = DictionaryObject({NameObject("/Fields"): ArrayObject([field])})
    signed.write(WORK / "signed.pdf"); made["signed"] = str(WORK / "signed.pdf")

    made["limited"] = str(WORK / "limited.pdf")
    subprocess.run(["qpdf", "--encrypt", "", "owner-key", "256", "--print=none", "--extract=n", "--modify=none", "--", SAMPLE, made["limited"]], check=True)
    return made

IN = build_inputs()

# ---------- readers ----------
def need(ok, message):
    if not ok: raise AssertionError(message)
def pdf(data): return PdfReader(io.BytesIO(data))
def words(data): return [" ".join(p.extract_text().split()) for p in pdf(data).pages]
def numbers(data): return [t.split("sample page ")[1][0] if "sample page " in t else t for t in words(data)]
def rows(data): return list(csv.reader(io.StringIO(data.decode("utf-8-sig"))))
def unzip(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z: return {n: z.read(n) for n in z.namelist()}
def plain(data):
    """Every object written out uncompressed, so nothing can hide in a packed stream."""
    source = WORK / f"plain-{hashlib.md5(data).hexdigest()}.pdf"; source.write_bytes(data)
    done = subprocess.run(["qpdf", "--qdf", "--object-streams=disable", str(source), "-"], capture_output=True)
    need(done.returncode in (0, 3), done.stderr.decode()[:200]); return done.stdout
def pictures(data):
    source = WORK / f"draw-{hashlib.md5(data).hexdigest()}"; (WORK / f"{source.name}.pdf").write_bytes(data)
    subprocess.run(["pdftoppm", "-r", "72", "-png", f"{source}.pdf", str(source)], check=True)
    return [Image.open(f).convert("RGB") for f in sorted(WORK.glob(f"{source.name}-*.png"))]
def area_of(image, colour, spread=24):
    """Box around the pixels of one colour, as shares of the page, or None."""
    hits = ImageChops.difference(image, Image.new("RGB", image.size, colour)).convert("L").point(lambda v: 255 if v < spread else 0)
    box = hits.getbbox()
    return box and tuple(round(v / image.size[i % 2], 2) for i, v in enumerate(box))
def changed(a, b): return ImageChops.difference(a, b).convert("L").point(lambda v: 255 if v > 12 else 0).getbbox()
def near(box, expected, slack=0.03): return box is not None and all(abs(a - b) <= slack for a, b in zip(box, expected))
def leaks(data): return [w for w in ("AUTHOR", "SCRIPT", "ATTACHMENT", "COMMENT", "UNUSED") if f"SECRET-{w}".encode() in plain(data) or f"SECRET-{w}".encode("utf-16-be") in plain(data)]

# ---------- checks: each returns the evidence line ----------
def order(expected):
    def check(data, _):
        need(numbers(data) == expected, f"pages are {numbers(data)}"); return f"page order {', '.join(expected)}"
    return check
def by_size(data, _):
    parts = unzip(data); limit = 3 * 1048576
    need(len(parts) > 1, "only one part"); need(all(len(p) <= limit for p in parts.values()), "a part is over the limit")
    need([t for p in parts.values() for t in words(p)] == words(Path(PICTURES).read_bytes()), "pages lost or moved")
    return f"{len(parts)} parts, each under 3 MB, every page kept in order"
def printing(data, _):
    r = pdf(data); prefs = r.trailer["/Root"]["/ViewerPreferences"]
    need(not r.get_fields(), "form still editable"); need(prefs["/PrintScaling"] == "/None" and prefs["/Duplex"] == "/Simplex" and prefs["/NumCopies"] == 1, str(prefs)); return "form fixed in place; actual size, one-sided, 1 copy stored"
def cleaned(expected):
    def check(data, _):
        need(leaks(data) == expected, f"left in the file: {leaks(data)}"); need(numbers(data) == ["1", "2", "3"], "pages changed")
        return f"kept: {', '.join(expected).lower() or 'none of the five planted items'}; 3 pages intact"
    return check
def pngs(data, _):
    images = [Image.open(io.BytesIO(d)) for d in unzip(data).values()]
    need(len(images) == 3 and all(i.format == "PNG" and abs(i.width - 1240) <= 2 and abs(i.height - 1754) <= 2 for i in images), str([(i.format, i.size) for i in images])); return "3 PNG pages at 150 dpi"
def thumbs(data, _):
    images = [Image.open(io.BytesIO(d)) for d in unzip(data).values()]
    need(len(images) == 3 and all(i.format == "JPEG" and i.width == 256 for i in images), str([(i.format, i.size) for i in images])); return "3 JPG previews, 256 px wide"
def mark(colour):
    def check(data, _):
        found = [area_of(p, colour) for p in pictures(data)]
        need(found[1] and not found[0] and not found[2], f"mark seen at {found}"); need("sample page 2" in words(data)[1], "text lost"); return f"mark drawn on page 2 only, at {found[1]}"
    return check
def picture_added(data, _):
    before, after = pictures(Path(SAMPLE).read_bytes()), pictures(data); box = changed(before[0], after[0])
    need(box and not changed(before[1], after[1]) and not changed(before[2], after[2]), "wrong pages changed")
    share = tuple(round(v / after[0].size[i % 2], 2) for i, v in enumerate(box))
    need(share[0] > 0.65 and share[1] > 0.7 and abs(share[2] - share[0] - 0.25) < 0.02, str(share)); return f"picture at {share} of page 1; pages 2 and 3 unchanged"
def background(data, _):
    need(all(p.getpixel((5, 5)) == (255, 248, 231) for p in pictures(data)), "corner is not cream"); need(numbers(data) == ["1", "2", "3"], "text lost"); return "cream behind all 3 pages; text kept"
def drawn(colour, box):
    def check(data, _):
        found = [area_of(p, colour) for p in pictures(data)]; need(near(found[0], box) and not found[1], f"drawn at {found}"); return f"drawn on page 1 only, at {found[0]}"
    return check
def redacted(data, _):
    need(not "".join(words(data)).strip() and b"quick brown" not in plain(data), "text can still be read")
    before, after = pictures(Path(SAMPLE).read_bytes()), pictures(data)
    solid = [sum(1 for v in p.convert("L").tobytes() if v < 40) for p in after]; plain_ink = [sum(1 for v in p.convert("L").tobytes() if v < 40) for p in before]
    need(solid[1] > plain_ink[1] + 200 and solid[0] < plain_ink[0] + 200, f"dark pixels {plain_ink} to {solid}"); return "no text left in the file; black box on page 2 only"
def compared(data, _):
    body = rows(data)[1:]; flat = " ".join(" ".join(r) for r in body); need(len(body) == 1 and "100" in flat and "250" in flat, str(body)); return "one change found: 100 to 250"
def limited(data, _):
    f = WORK / "limits-out.pdf"; f.write_bytes(data)
    said = subprocess.run(["qpdf", "--show-encryption", str(f)], capture_output=True, text=True).stdout
    need("print high resolution: not allowed" in said and "extract for any purpose: not allowed" in said and "modify forms: allowed" in said, said)
    r = pdf(data); need(r.is_encrypted and r.decrypt("") and len(r.pages) == 3, "does not open without a password"); return "opens without a password; printing and copying blocked, forms allowed"
def unlimited(data, _): need(not pdf(data).is_encrypted and numbers(data) == ["1", "2", "3"], "still limited"); return "no limits left; 3 pages intact"
def shared(data, _):
    r = pdf(data); need(r.is_encrypted and not r.decrypt("wrong") and r.decrypt("Share#2026"), "password not applied")
    f = WORK / "shared-out.pdf"; f.write_bytes(data)
    opened = subprocess.run(["qpdf", "--password=Share#2026", "--decrypt", str(f), "-"], capture_output=True).stdout
    need("AUTHOR" not in leaks(opened) and "SCRIPT" not in leaks(opened), f"left: {leaks(opened)}"); need(numbers(opened) == ["1", "2", "3"], "pages changed"); return "opens only with the password; author and script gone"
def signature(data, _): body = rows(data)[1:]; need(body[0][:3] == ["Approval", "Test Signer", "Signed, not verified"], str(body)); return "field and signer listed as signed, not verified"
def taken(data, _):
    stored = [i.indirect_reference.get_object()._data for p in PdfReader(PICTURES).pages for i in p.images]
    need(sorted(map(hashlib.md5, unzip(data).values()), key=lambda h: h.digest()) and sorted(hashlib.md5(d).hexdigest() for d in unzip(data).values()) == sorted(hashlib.md5(d).hexdigest() for d in stored), "not the stored pictures"); return f"{len(stored)} pictures, byte for byte as stored"
def form_rows(data, _):
    got = {r[0]: r[1] for r in rows(data)[1:]}; need(set(got) == {"person.name", "notes", "agree", "size", "country", "days", "reference"}, str(got)); return "all 7 fields listed"
def bookmarks(data, _):
    def flat(items): return [t for i in items for t in (flat(i) if isinstance(i, list) else [i.title])]
    expected = flat(PdfReader(REPORT).outline); need([r[1] for r in rows(data)[1:]] == expected, str(rows(data))); return f"{len(expected)} bookmarks, same titles as pypdf reads"
def page_counts(data, _): got = {r[0]: r[1] for r in rows(data)[1:]}; need(got.get("sample.pdf") == "3" and got.get("form.pdf") == "2", str(got)); return "sample.pdf 3, form.pdf 2"
def word_counts(data, _): body = rows(data)[1:]; need([r[1] for r in body[:3]] == ["13"] * 3 and body[-1][1] == "39", str(body)); return "13 words a page, 39 in total"
def size_parts(data, _): got = {r[0]: r[3] for r in rows(data)[1:]}; need(got.get("Pictures") == "3", str(rows(data))); return f"{len(got)} parts listed; 3 pictures counted"
def page_sizes(data, _): body = rows(data)[1:]; need(len(body) >= 1 and body[0][1].startswith("A4") and body[0][2] == "Portrait", str(body)); return "A4 portrait"
def booklet(data, _):
    f = WORK / "booklet-out.pdf"; f.write_bytes(data); r = pdf(data)
    need([(round(p.mediabox.width), round(p.mediabox.height)) for p in r.pages] == [(1190, 842)] * 2, "wrong sheet size")
    half = lambda page, x: subprocess.run(["pdftotext", "-f", str(page), "-l", str(page), "-x", str(x), "-y", "0", "-W", "595", "-H", "842", str(f), "-"], capture_output=True, text=True).stdout
    need("page 1" in half(1, 595) and not half(1, 0).strip() and "page 2" in half(2, 0) and "page 3" in half(2, 595), "pages on the wrong half"); return "front: blank | 1, back: 2 | 3"
def renamed(data, _): need(unzip(data) == {"document-001.pdf": Path(SAMPLE).read_bytes(), "document-002.pdf": Path(FORM).read_bytes()}, str(list(unzip(data)))); return "document-001 and document-002, contents byte for byte unchanged"
def shuffled(data, _): got = numbers(data); need(sorted(got) == ["1", "2", "3"] and got != ["1", "2", "3"], str(got)); return f"new order {', '.join(got)}, no page lost"
def fonts(data, _): body = rows(data)[1:]; need([r[0] for r in body] == ["Helvetica"] and body[0][2] == "No, standard PDF font", str(body)); return "Helvetica, a standard font that is not built in"
def links(data, _): need(rows(data)[1:] == [["2", "https://example.com/doctools"]], str(rows(data))); return "the one link, on page 2"
def access(data, _): got = {r[0]: r[1] for r in rows(data)[1:]}; need(got["Tagged for screen readers"] == "Fail" and got["Language"] == "Fail" and got["Real text, not pictures of text"] == "Pass", str(got)); return "untagged and no language reported; real text passes"
def structure(data, _): got = {r[1]: r[2] for r in rows(data)[1:]}; need(got["Pages"] == "3" and got["Author"] == "SECRET-AUTHOR", str(got)); return "3 pages and the author read"

DATA = '[{"id": 9007199254740993, "name": "Zoë", "note": "=1+1"}, {"id": 2, "name": "A, B", "note": "x < y & z"}]'
def text(data): return data.decode("utf-8")
def valid(data, _): need("Valid JSON" in text(data) and "Invalid" not in text(data) and "9007199254740993" in text(data), text(data)[:80]); return "valid; long number kept"
def minified(data, _): need(text(data) == json.dumps(json.loads(DATA), ensure_ascii=False, separators=(",", ":")), text(data)); return "same data, no spaces"
def as_csv(data, _): got = rows(data); need(got[0] == ["id", "name", "note"] and got[1][:2] == ["9007199254740993", "Zoë"] and not got[1][2].startswith("=") and got[2] == ["2", "A, B", "x < y & z"], str(got)); return "values kept; formula made harmless"
def as_xml(data, _): got = [e.text for e in ET.fromstring(data).iter() if e.text and e.text.strip()]; need(got == ["9007199254740993", "Zoë", "=1+1", "2", "A, B", "x < y & z"], str(got)); return "well formed; all 6 values kept"
def as_yaml(data, _): need(yaml.safe_load(text(data)) == json.loads(DATA), text(data)); return "PyYAML reads back the same data"
def as_base64(data, _): need(json.loads(base64.b64decode(data)) == json.loads(DATA), "decodes to other data"); return "decodes to the same data"
def as_hmac(data, _): need(text(data).strip() == hmac.new(b"key-1", "Zoë".encode(), "sha256").hexdigest(), text(data)); return "equals Python's HMAC-SHA-256"
def as_xor(data, _): need(bytes(b ^ b"ab"[i % 2] for i, b in enumerate(bytes.fromhex(text(data)))) == "Zoë".encode(), text(data)); return "reversed to the same text"

# slug: (files, {field label: value}, extra buttons, action button, check)
FILE_TOOLS = {
    "duplicate-pdf-pages": ([SAMPLE], {}, [], "Duplicate pages", order(["1", "1", "2", "3"])),
    "insert-page-pdf": ([SAMPLE, IN["extra"]], {}, [], "Insert pages", order(["1", "Extra page A", "Extra page B", "2", "3"])),
    "replace-pdf-page": ([SAMPLE, IN["extra"]], {}, [], "Replace pages", order(["Extra page A", "Extra page B", "2", "3"])),
    "split-pdf-by-size": ([PICTURES], {"Or type a size in MB": "3"}, [], "Split by size", by_size),
    "optimize-pdf-printing": ([FORM], {}, [], "Set up for printing", printing),
    "remove-unused-objects": ([IN["rich"]], {}, [], "Remove unused objects", cleaned(["AUTHOR", "SCRIPT", "ATTACHMENT", "COMMENT"])),
    "clean-pdf": ([IN["rich"]], {}, [], None, cleaned(["ATTACHMENT", "COMMENT"])),
    "remove-hidden-data": ([IN["rich"]], {}, [], None, cleaned([])),
    "pdf-to-png": ([SAMPLE], {}, [], "Save as PNG", pngs),
    "highlight-pdf": ([SAMPLE], {"Words to find": "page 2"}, [], "Highlight", mark((255, 235, 59))),
    "underline-pdf-text": ([SAMPLE], {"Words to find": "page 2"}, [], "Underline", mark((30, 99, 214))),
    "strikethrough-pdf-text": ([SAMPLE], {"Words to find": "page 2"}, [], "Strike through", mark((229, 57, 53))),
    "add-image-to-pdf": ([SAMPLE, str(FIX / "quad.png")], {}, [], "Add picture", picture_added),
    "add-background-pdf": ([SAMPLE], {}, [], "Add background", background),
    "add-shapes-pdf": ([SAMPLE], {}, [], "Add shape", drawn((30, 99, 214), (0.2, 0.2, 0.8, 0.35))),
    "add-arrows-pdf": ([SAMPLE], {}, [], "Add arrow", drawn((229, 57, 53), (0.2, 0.3, 0.6, 0.3))),
    "redact-pdf": ([SAMPLE], {"Words or phrases": "page 2"}, ["Add search term"], "Redact PDF", redacted),
    "compare-pdf": ([IN["before"], IN["after"]], {}, [], "Compare PDFs", compared),
    "add-pdf-permissions": ([SAMPLE], {}, [], "Apply limits", limited),
    "unlock-pdf": ([str(FIX / "locked-aes-128.pdf")], {"Password": "Zoë"}, [], "Unlock PDF", unlimited),
    "remove-pdf-restrictions": ([IN["limited"]], {}, [], "Remove limits", unlimited),
    "secure-pdf-sharing": ([IN["rich"]], {"Password": "Share#2026", "Type it again": "Share#2026"}, [], "Prepare for sharing", shared),
    "digital-signature-validator": ([IN["signed"]], {}, [], "Inspect signatures", signature),
    "extract-images-pdf": ([PICTURES], {}, [], "Extract pictures", taken),
    "extract-pdf-form-data": ([FORM], {}, [], "Read form", form_rows),
    "pdf-bookmark-extractor": ([REPORT], {}, [], "List bookmarks", bookmarks),
    "pdf-page-counter": ([SAMPLE, FORM], {}, [], "Count pages in 2 PDFs", page_counts),
    "pdf-word-counter": ([SAMPLE], {}, [], "Count words", word_counts),
    "pdf-file-size-checker": ([PICTURES], {}, [], "Check size", size_parts),
    "pdf-page-size-checker": ([SAMPLE], {}, [], "Check sizes", page_sizes),
    "pdf-thumbnail-generator": ([SAMPLE], {}, [], "Make previews", thumbs),
    "pdf-booklet-creator": ([SAMPLE], {}, [], "Make booklet", booklet),
    "batch-pdf-renamer": ([SAMPLE, FORM], {}, [], "Rename 2 PDFs", renamed),
    "pdf-page-shuffle": ([SAMPLE], {"Shuffle number (optional)": "7"}, [], "Shuffle pages", shuffled),
    "pdf-font-extractor": ([SAMPLE], {}, [], "List fonts", fonts),
    "pdf-link-extractor": ([IN["rich"]], {}, [], "Find links", links),
    "pdf-accessibility-checker": ([SAMPLE], {}, [], "Check accessibility", access),
    "pdf-structure-viewer": ([IN["rich"]], {}, [], "View structure", structure),
}
# slug: (text, {field label: value}, action button, check)
TEXT_TOOLS = {
    "json-validator": (DATA, {}, "Validate JSON", valid),
    "json-minifier": (DATA, {}, "Minify JSON", None),
    "json-to-csv": (DATA, {}, "Convert to CSV", as_csv),
    "json-to-xml": (DATA, {}, "Convert to XML", as_xml),
    "json-to-yaml": (DATA, {}, "Convert to YAML", as_yaml),
    "json-to-base64": (DATA, {}, "Encode to Base64", as_base64),
    "hmac-generator": ("Zoë", {"Secret key": "key-1"}, "Generate HMAC", as_hmac),
    "xor-encrypt": ("Zoë", {"Key": "ab"}, "Encrypt", as_xor),
}
TEXT_TOOLS["json-minifier"] = (DATA, {}, "Minify JSON", minified)

async def press(locator):
    await locator.evaluate("e => e.scrollIntoView({ block: 'center' })")  # clear of the phone layout's fixed bottom bar
    await locator.click()

async def check_tool(context, slug):
    page = await context.new_page(); problems = []
    page.on("pageerror", lambda e: problems.append(str(e)))
    sent = []
    page.on("request", lambda r: r.method != "GET" and b"%PDF-" in (r.post_data_buffer or b"") and sent.append(r.url))
    main = page.get_by_role("main"); result = {"tool": slug, "status": "failed", "evidence": ""}
    try:
        await page.goto(f"{BASE}/{slug}", wait_until="domcontentloaded")
        if slug == "emoji-picker":
            await main.get_by_label("Search emoji").fill("rocket")
            await press(main.get_by_role("button", name="Copy rocket", exact=True))
            await expect(main.get_by_role("region", name="Recently copied")).to_be_visible()
            need(await page.evaluate("navigator.clipboard.readText()") == "🚀", "clipboard holds something else")
            result["evidence"] = "rocket found and copied to the clipboard"
        else:
            if slug in FILE_TOOLS:
                files, fields, buttons, action, check = FILE_TOOLS[slug]
                chooser = main.locator("div[role=button][aria-label^='Choose files for']")
                await expect(chooser).to_be_visible()
                async with page.expect_file_chooser() as opened: await chooser.click()
                await (await opened.value).set_files(files)
                await expect(main.get_by_role("list", name="Selected files").get_by_role("listitem")).to_have_count(len(files))
            else:
                value, fields, action, check = TEXT_TOOLS[slug]; buttons = []
                await main.get_by_role("textbox", name="Text to process").fill(value)
            for label, value in fields.items(): await main.get_by_label(label, exact=True).fill(value)
            for name in buttons: await press(main.get_by_role("button", name=name, exact=True))
            button = main.get_by_role("button", name=action, exact=True) if action else main.locator("section[aria-labelledby=ts-input] > div.justify-center").get_by_role("button")
            await expect(button).to_be_enabled(); await press(button)
            save = main.locator("a[download]") if slug in FILE_TOOLS else main.get_by_role("button", name="Download result")
            await expect(save.or_(main.get_by_role("alert").filter(visible=True))).to_be_visible(timeout=60_000)
            if not await save.count(): raise AssertionError(f"the page said: {' '.join((await main.get_by_role('alert').first.inner_text()).split())}")
            async with page.expect_download() as saving: await press(save)
            item = await saving.value; target = WORK / f"{slug}-{item.suggested_filename}"; await item.save_as(target)
            result["savedAs"] = item.suggested_filename; result["evidence"] = check(target.read_bytes(), item.suggested_filename)
        need(not problems, f"page error: {problems[:1]}"); need(not sent, f"a PDF was sent to {sent[:1]}")
        need(await page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "page scrolls sideways")
        result["status"] = "passed"
    except Exception as error:
        result["evidence"] = f"{type(error).__name__}: {' '.join(str(error).split())[:400]}"
    await page.close(); print(f"{'PASS' if result['status'] == 'passed' else 'FAIL'} {slug}: {result['evidence']}", flush=True)
    return result

async def main():
    parser = argparse.ArgumentParser(); parser.add_argument("--mobile", action="store_true"); parser.add_argument("--slug", action="append"); parser.add_argument("--report")
    args = parser.parse_args()
    queue = [s for s in [*FILE_TOOLS, *TEXT_TOOLS, "emoji-picker"] if not args.slug or s in args.slug]; results = []
    size = {"viewport": {"width": 390, "height": 844}, "is_mobile": True, "has_touch": True} if args.mobile else {"viewport": {"width": 1280, "height": 1800}}
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        async def worker():
            context = await browser.new_context(accept_downloads=True, permissions=["clipboard-read", "clipboard-write"], **size)
            while queue: results.append(await check_tool(context, queue.pop(0)))
            await context.close()
        await asyncio.gather(*(worker() for _ in range(3))); await browser.close()
    passed = sum(r["status"] == "passed" for r in results); layout = "phone 390x844" if args.mobile else "desktop 1280x1800"
    print(f"{passed}/{len(results)} passed ({layout})")
    if args.report: Path(args.report).write_text(json.dumps({"testedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "layout": layout, "passed": passed, "total": len(results), "results": sorted(results, key=lambda r: r["tool"])}, indent=2, ensure_ascii=False) + "\n")
    raise SystemExit(passed != len(results))

asyncio.run(main())
