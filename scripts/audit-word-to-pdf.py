# On-screen check of Word to PDF at desktop and phone size, with the audit's report document.
#   python3 scripts/audit-word-to-pdf.py
import asyncio, glob, re, subprocess
from PIL import Image
from pypdf import PdfReader
from playwright.async_api import async_playwright, expect
BASE = "http://localhost:8080"
expect.set_options(timeout=30_000)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        for label, size in [("desktop", {"width": 1280, "height": 1800}), ("phone", {"width": 390, "height": 844})]:
            page = await b.new_page(viewport=size)
            errs = []; fonts = []
            page.on("pageerror", lambda e: errs.append(str(e)))
            page.on("request", lambda r: "/fonts/" in r.url and fonts.append(r.url.split("/")[-1]))
            try:
                await page.goto(f"{BASE}/word-to-pdf", wait_until="domcontentloaded")
                await page.get_by_label("Choose files for Word to PDF").set_input_files("tests/fixtures/report.docx")
                await expect(page.get_by_role("button", name="Same as the document", exact=True)).to_have_attribute("aria-pressed", "true")
                await page.get_by_role("button", name="Convert to PDF", exact=True).click()
                await expect(page.get_by_role("alert")).to_contain_text("characters the PDF font cannot draw")
                alert = await page.get_by_role("alert").inner_text()
                assert "ż" not in alert and "Κ" not in alert and "日" in alert, alert
                print(label, "check 1 ok: Polish and Greek are no longer refused; Japanese, Arabic and emoji are named")
                await page.get_by_role("button", name="Change settings", exact=True).click()
                await page.get_by_role("button", name="Print a ? in their place", exact=True).click()
                await page.get_by_role("button", name="Convert to PDF", exact=True).click()
                async with page.expect_download() as info:
                    await page.get_by_role("link", name=re.compile(r"^Download report\.pdf")).click()
                path = f"/tmp/word-to-pdf-{label}.pdf"
                await (await info.value).save_as(path)
                reader = PdfReader(path)
                box = reader.pages[0].mediabox
                assert len(reader.pages) == 2 and (round(box.width), round(box.height)) == (612, 792), "the document's Letter paper should be used"
                first = re.sub(r"\s+", " ", reader.pages[0].extract_text())
                for want in ["HEADER MARK", "FOOTER MARK", "Quarterly Report", "1. Step one", "2. Step two", "Region", "€ 4,800"]:
                    assert want in first, f"missing {want!r}"
                assert "Zażółć gęślą jaźń" in reader.pages[1].extract_text() and "Καλημέρα" in reader.pages[1].extract_text()
                # Selectable text is not proof that letters are drawn: the page is rendered and the title line must hold ink.
                subprocess.run(["pdftoppm", "-r", "50", "-png", "-f", "1", "-l", "1", path, path[:-4]], check=True)
                shot = Image.open(glob.glob(path[:-4] + "*.png")[0]).convert("L")
                title = shot.crop((55, 45, 200, 70))
                dark = sum(1 for v in title.getdata() if v < 110)
                assert dark > 250, f"the title is barely drawn ({dark} dark dots)"
                note = await page.locator("main").inner_text()
                assert "1 table" in note and "1 picture placed" in note and "header and footer printed" in note, note[:800]
                print(label, "check 2 ok: Letter paper, header, footer, numbered steps, table and both alphabets are in the PDF, the title is drawn, and the note names table, picture, header and footer; fonts fetched:", sorted(set(fonts)))
                wide = await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
                assert not wide and not errs, (wide, errs)
                print(label, "check 3 ok: no sideways scroll, no page errors")
            except Exception:
                print("URL:", page.url); print((await page.locator("main").aria_snapshot())[:2500]); raise
            await page.close()
        await b.close()
asyncio.run(main())
