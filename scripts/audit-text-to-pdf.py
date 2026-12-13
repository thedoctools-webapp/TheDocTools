# On-screen checks for HTML to PDF, Word to PDF and Email to PDF at desktop and phone size.
#   python3 scripts/audit-text-to-pdf.py
import asyncio, io, re
from playwright.async_api import async_playwright, expect
from pypdf import PdfReader

BASE = "http://localhost:8080"
FIX = "tests/fixtures/"
HTML = "<title>Shown</title><h1>Report heading</h1><p>A paragraph with <b>bold</b>, <i>italic</i> and <code>code</code>, long enough to wrap onto a second line when the page is narrow, so wrapping can be seen in the result.</p><ol><li>First</li><li>Second<ul><li>Inner point</li></ul></li></ol><pre>fixed   width\n  text</pre><hr><table><tr><th>Name</th><th>Qty</th></tr><tr><td>Pen</td><td>2</td></tr></table>"

async def saved(page, link_name):
    async with page.expect_download() as info:
        await page.get_by_role("link", name=re.compile(link_name)).click()
    path = await (await info.value).path()
    return open(path, "rb").read()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        for label, size in [("desktop", {"width": 1280, "height": 1800}), ("phone", {"width": 390, "height": 844})]:
            page = await browser.new_page(viewport=size)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            try:
                await page.goto(f"{BASE}/word-to-pdf")
                await page.get_by_label("Choose files for Word to PDF").set_input_files(FIX + "chapters.docx")
                await page.get_by_role("button", name="Convert to PDF", exact=True).click()
                await expect(page.get_by_role("alert")).to_contain_text("characters the PDF font cannot draw")
                await page.get_by_role("button", name="Change settings", exact=True).click()
                await page.get_by_role("button", name="Print a ? in their place", exact=True).click()
                await page.get_by_role("button", name="Convert to PDF", exact=True).click()
                data = await saved(page, r"^Download chapters\.pdf")
                text = "\n".join(pg.extract_text() for pg in PdfReader(io.BytesIO(data)).pages)
                assert "?" in text and len(text) > 100, "marked text missing"
                print(f"{label} check 1 ok: Word text with other alphabets is refused by name, then printed with ? when chosen")

                await page.goto(f"{BASE}/email-to-pdf")
                await page.get_by_label("From", exact=True).fill("anna@example.com")
                await page.get_by_label("To", exact=True).fill("bob@example.com")
                await page.get_by_label("Date", exact=True).fill("4 May 2026")
                await page.get_by_label("Subject", exact=True).fill("Lunch on Friday")
                await page.get_by_label("Message", exact=True).fill("Hello Bob,\n\nShall we meet at noon?\nAnna")
                await page.get_by_role("button", name="Use this email", exact=True).click()
                await page.get_by_role("button", name="Convert to PDF", exact=True).click()
                data = await saved(page, r"^Download email\.pdf")
                text = re.sub(r"\s+", " ", PdfReader(io.BytesIO(data)).pages[0].extract_text())  # parts in another font come back on their own line
                for want in ["Lunch on Friday", "From: anna@example.com", "To: bob@example.com", "Date: 4 May 2026", "Shall we meet at noon?"]:
                    assert want in text, f"missing {want!r} in {text!r}"
                print(f"{label} check 2 ok: a typed email becomes a PDF with its fields and message")

                await page.goto(f"{BASE}/email-to-pdf")
                await page.get_by_label("Choose files for Email to PDF").set_input_files({"name": "notes.eml", "mimeType": "message/rfc822", "buffer": b"just some words\n\nand more words"})
                await page.get_by_role("button", name="Convert to PDF", exact=True).click()
                await expect(page.get_by_role("alert")).to_contain_text("does not look like a saved email")
                print(f"{label} check 3 ok: a file that is not an email is refused with the reason")

                await page.goto(f"{BASE}/html-to-pdf")
                await page.get_by_label("Or paste HTML here").fill(HTML)
                await page.get_by_role("button", name="Use this HTML", exact=True).click()
                await page.get_by_label("Text size in points (8 to 16)").fill("40")
                await page.get_by_role("button", name="Convert to PDF", exact=True).click()
                await expect(page.get_by_role("alert")).to_contain_text("between 8 and 16")
                await page.get_by_role("button", name="Change settings", exact=True).click()
                await page.get_by_label("Text size in points (8 to 16)").fill("12")
                await page.get_by_role("button", name="US Letter", exact=True).click()
                await page.get_by_role("button", name="Convert to PDF", exact=True).click()
                data = await saved(page, r"^Download pasted\.pdf")
                reader = PdfReader(io.BytesIO(data))
                text = re.sub(r"[ \n]*\n[ \n]*", " ", reader.pages[0].extract_text())
                for want in ["Report heading", "1. First", "2. Second", "Inner point", "fixed   width", "Name | Qty", "Pen | 2"]:
                    assert want in text, f"missing {want!r} in {text!r}"
                assert "Shown" not in text and reader.metadata.title == "Shown", "page title should be stored, not printed"
                box = reader.pages[0].mediabox
                assert (round(box.width), round(box.height)) == (612, 792), f"paper is {box.width} x {box.height}"
                open(f"/tmp/browser/textpdf/{label}.pdf", "wb").write(data)
                print(f"{label} check 4 ok: a wrong text size is refused, then HTML structure lands on US Letter pages")

                wide = await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
                assert not wide, "the page scrolls sideways"
                assert not errors, errors
                print(f"{label} check 5 ok: no sideways scroll and no page errors")
            except Exception:
                print("URL:", page.url)
                print((await page.locator("main").aria_snapshot())[:2500])
                raise
            await page.close()
        await browser.close()

asyncio.run(main())
