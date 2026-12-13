import asyncio, re
from playwright.async_api import async_playwright, expect
FIX="/dev-server/tests/fixtures/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        for name, vp in [("desktop", {"width":1280,"height":1800}), ("phone", {"width":390,"height":844})]:
            page = await b.new_page(viewport=vp)
            errors=[]
            page.on("pageerror", lambda e: errors.append(str(e)))
            # refusal on a wrong page number goes back to the settings, then a CSV run works
            await page.goto("http://localhost:8080/pdf-to-excel")
            await page.get_by_label("Choose files for PDF to Excel").set_input_files(FIX+"sample.pdf")
            await page.get_by_role("button", name="Some pages", exact=True).click()
            await page.get_by_label("Page numbers").fill("9")
            await page.get_by_role("button", name="CSV", exact=True).click()
            await page.get_by_role("button", name="Convert to CSV", exact=True).click()
            await expect(page.get_by_role("alert")).to_contain_text("this PDF has only 3 pages")
            await page.get_by_role("button", name="Change settings", exact=True).click()
            await expect(page.get_by_label("Page numbers")).to_have_value("9")
            print(name, "check 1 ok: wrong page refused, settings kept")
            await page.get_by_label("Page numbers").fill("2")
            await page.get_by_role("button", name="Convert to CSV", exact=True).click()
            await expect(page.get_by_role("link", name=re.compile(r"Download sample\.csv"))).to_be_visible()
            print(name, "check 2 ok: one page saved as CSV")
            # a scan is refused with the OCR pointer
            await page.goto("http://localhost:8080/pdf-to-word")
            await page.get_by_label("Choose files for PDF to Word").set_input_files(FIX+"ocr-scan.pdf")
            await page.get_by_role("button", name="Convert to Word", exact=True).click()
            await expect(page.get_by_text(re.compile("Run OCR PDF")).first).to_be_visible()
            print(name, "check 3 ok: scan refused with OCR pointer")
            await page.goto("http://localhost:8080/pdf-to-ppt")
            await page.get_by_label("Choose files for PDF to PowerPoint").set_input_files(FIX+"sample.pdf")
            await expect(page.get_by_text("The text on it cannot be edited in PowerPoint.")).to_be_visible()
            wide = await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            assert not wide, "page scrolls sideways"
            assert not errors, errors
            print(name, "check 4 ok: PowerPoint notice shown, no sideways scroll, no page errors")
            await page.screenshot(path=f"/tmp/p2o/{name}.png")
            await page.close()
        await b.close()
asyncio.run(main())
