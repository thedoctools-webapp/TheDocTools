# On-screen check of the six on-device document converters at desktop and phone size.
#   python3 scripts/audit-device-converters.py
# Each tool: the local-processing notice is shown, a real file is converted and downloaded, the result is opened
# with another program (pypdf, Poppler, python-docx), nothing large leaves the browser, and the page stays usable.
import asyncio, glob, re, subprocess, sys
from PIL import Image
from pypdf import PdfReader
from docx import Document
from playwright.async_api import async_playwright, expect
import os
BASE = os.environ.get("BASE", "http://localhost:8080")  # set BASE to check a built copy served elsewhere
FIX = "tests/fixtures/"
expect.set_options(timeout=40_000)

def text_of(path):
    return [re.sub(r"\s+", " ", p.extract_text()) for p in PdfReader(path).pages]
def size_of(path, n=0):
    box = PdfReader(path).pages[n].mediabox
    return (round(box.width), round(box.height))
def render(path, page=1, dpi=50):
    subprocess.run(["pdftoppm", "-r", str(dpi), "-png", "-f", str(page), "-l", str(page), path, path[:-4] + f"-p{page}"], check=True)
    return Image.open(sorted(glob.glob(path[:-4] + f"-p{page}*.png"))[0]).convert("RGB")
def near(pixel, want, slack=40):
    return all(abs(a - b) <= slack for a, b in zip(pixel, want))

def filled(shot, box, want):
    """How many dots inside the box have (nearly) this colour."""
    return sum(1 for p in shot.crop(box).getdata() if near(p, want))

def check_ppt(path, note):
    pages = text_of(path)
    assert len(pages) == 3 and size_of(path) == (960, 540), (len(pages), size_of(path))
    assert "Launch Plan" in pages[0] and "Reach 10,000 visitors" in pages[1] and "Approved box" in pages[2] and "2,000" in pages[2]
    shot = render(path, 3)  # 50 dpi: one point is 0.694 dots
    assert near(shot.getpixel((int(700 * 0.694), int(160 * 0.694))), (30, 120, 60)), "the green shape is not drawn where the slide puts it"
    assert near(shot.getpixel((int(100 * 0.694), int(150 * 0.694))), (79, 129, 189)), "the table heading row is not filled"
    pic = render(path, 2).getpixel((int(640 * 0.694), int(220 * 0.694)))
    assert not near(pic, (255, 255, 255), 8), "the picture is not drawn on slide 2"
    title = render(path, 1).crop((200, 140, 480, 190))
    assert sum(1 for p in title.getdata() if sum(p) < 300) > 150, "the title is barely drawn"
    assert "3 slides drawn again" in note and "printed as ?" not in note, note
    assert "日本語" in pages[1], "the Japanese words on slide 2 are not in the PDF"
def check_excel(path, note):
    pages = text_of(path)
    whole = " ".join(pages)
    assert "Sales ledger 2026" in whole and "01/01/2026" in whole and "12.50 EUR" in whole and "Żółty" in whole and "secret" not in whole.lower()
    wide = next(i for i, t in enumerate(pages) if "Col 14" in t)
    assert size_of(path, 0) == (595, 842) and size_of(path, wide) == (842, 595), "the sideways sheet should be on a sideways page"
    assert filled(render(path, 1), (25, 45, 170, 80), (31, 78, 120)) > 300, "the heading row fill is not drawn"
    assert 'hidden sheet "Hidden" left out' in note, note
def check_html(path, note):
    whole = " ".join(text_of(path))
    assert "BANNER MARK" in whole and "LEFT MARK" in whole and "Ink Żółty" in whole and "HIDDEN MARK" not in whole and "SCRIPT MARK" not in whole
    assert filled(render(path, 1), (30, 25, 400, 75), (31, 78, 120)) > 2000, "the banner background is not drawn"
    assert "1 table drawn as a grid" in note and "1 picture placed" in note and "1 part the page hides left out" in note, note
def check_email(path, note):
    whole = " ".join(text_of(path))
    assert "Invoice 1042 for October" in whole and "Anna Müller" in whole and "HTMLBODY MARK" in whole and "Hosting" in whole and "invoice-1042.pdf" in whole
    assert "1 table drawn as a grid" in note and "1 attachment named but not included" in note, note
def check_word(path, note):
    whole = " ".join(text_of(path))
    assert "HEADER MARK" in whole and "Quarterly Report" in whole and "1. Step one" in whole and "Zażółć" in whole
    assert "1 table" in note and "1 picture placed" in note, note
def check_docx(path, note):
    doc = Document(path)
    body = "\n".join(p.text for p in doc.paragraphs)
    assert "Quarterly Report" in body, body[:300]
    assert len(doc.tables) >= 1 and any("Region" in c.text for c in doc.tables[0].rows[0].cells), "the table was not rebuilt"
    assert len(doc.inline_shapes) >= 1, "no picture was carried over"
    head = " ".join(p.text for p in doc.sections[0].header.paragraphs)
    assert "HEADER MARK" in head and "HEADER MARK" not in body, (head, "header should move out of the text")
    assert "table" in note and "picture" in note and "header" in note, note

TOOLS = [
    ("ppt-to-pdf", "PowerPoint to PDF", "slides.pptx", "Convert to PDF", "slides.pdf", True, check_ppt, True),
    ("excel-to-pdf", "Excel to PDF", "book.xlsx", "Convert to PDF", "book.pdf", False, check_excel, True),
    ("html-to-pdf", "HTML to PDF", "styled.html", "Convert to PDF", "styled.pdf", False, check_html, True),
    ("email-to-pdf", "Email to PDF", "invoice.eml", "Convert to PDF", "invoice.pdf", False, check_email, True),
    ("word-to-pdf", "Word to PDF", "report.docx", "Convert to PDF", "report.pdf", True, check_word, True),
    ("pdf-to-word", "PDF to Word", "report.pdf", "Convert to Word", "report.docx", False, check_docx, False),
]

async def main():
    failed = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        for label, size in [("desktop", {"width": 1280, "height": 1800}), ("phone", {"width": 390, "height": 844})]:
            for slug, name, file, action, out, mark, check, in_worker in TOOLS:
                page = await b.new_page(viewport=size)
                errs, workers, sent = [], [], []
                page.on("pageerror", lambda e: errs.append(str(e)))
                page.on("worker", lambda w: workers.append(w.url))
                page.on("request", lambda r: sent.append((r.method, r.url, len(r.post_data_buffer or b""))) if r.method != "GET" else None)
                try:
                    await page.goto(f"{BASE}/{slug}", wait_until="domcontentloaded")
                    await expect(page.get_by_text("Converted on this device.")).to_be_visible()
                    await expect(page.get_by_text("Not kept exactly:")).to_be_visible()
                    await page.get_by_label(f"Choose files for {name}").set_input_files(FIX + file)
                    if mark:
                        await page.get_by_role("button", name="Print a ? in their place", exact=True).click()
                    sent.clear()
                    await page.get_by_role("button", name=action, exact=True).click()
                    async with page.expect_download() as info:
                        await page.get_by_role("link", name=re.compile(r"^Download " + re.escape(out))).click()
                    path = f"/tmp/device-{slug}-{label}.{out.split('.')[-1]}"
                    await (await info.value).save_as(path)
                    note = await page.locator("main").inner_text()
                    check(path, note)
                    big = [s for s in sent if s[2] > 4000]
                    assert not big, f"a large request left the browser during the conversion: {big}"
                    ran = any("convert-engine" in w for w in workers)
                    wide = await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
                    assert not wide, "the page scrolls sideways"
                    assert not errs, errs
                    where = "in a worker" if ran else ("on the page (pdf.js reads the PDF in its own worker)" if not in_worker else "ON THE PAGE: the worker did not start here")
                    print(f"{label} {slug} ok: converted {where}, result opened and checked, nothing large sent, no sideways scroll, no page errors")
                except Exception as e:
                    failed += 1
                    print(f"{label} {slug} FAILED: {e}")
                    print("URL:", page.url); print((await page.locator("main").aria_snapshot())[:1800])
                await page.close()
        await b.close()
    sys.exit(1 if failed else 0)
asyncio.run(main())
