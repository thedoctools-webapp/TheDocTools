"""Checks in a real browser that HTML made from a Word file or typed Markdown cannot carry script links.
Run: python3 scripts/audit-document-html-safety.py (dev server on http://localhost:8080)."""
import asyncio, re, sys, tempfile
from pathlib import Path
from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
DOCX = ROOT / "tests" / "fixtures" / "script-link.docx"
BASE = "http://localhost:8080"
expect.set_options(timeout=20_000)

async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        for label, size in (("desktop", {"width": 1280, "height": 1800}), ("phone", {"width": 390, "height": 844})):
            context = await browser.new_context(viewport=size, accept_downloads=True)
            page = await context.new_page()
            dialogs = []
            page.on("dialog", lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.dismiss())))
            page.on("pageerror", lambda e: print("PAGEERROR:", e))
            try:
                await page.goto(f"{BASE}/word-to-html", wait_until="domcontentloaded")
                await page.set_input_files("input[type=file]", str(DOCX))
                button = page.get_by_role("button", name=re.compile(r"download", re.I)).first
                await expect(button).to_be_visible()
                await expect(page.get_by_text("AT&T report <draft>")).to_be_visible()
                assert await page.locator('a[href^="javascript:" i]').count() == 0, "preview holds a script link"
                async with page.expect_download() as info:
                    await button.click()
                target = Path(tempfile.mkdtemp()) / "out.html"
                await (await info.value).save_as(str(target))
                html = target.read_text("utf8")
                assert "javascript:" not in html.lower(), "saved file holds a script link"
                assert "AT&amp;T report &lt;draft&gt;" in html and 'href="https://example.com/"' in html and "bad link" in html, html[-500:]
                print(f"{label} check 1 ok: Word to HTML keeps the text and the web link, drops the script link")

                await page.goto(f"{BASE}/markdown-preview", wait_until="domcontentloaded")
                box = page.get_by_role("textbox").first
                await box.fill('[bad](javascript:alert(1)) [hover](https://a.com" onmouseover="alert(2)) [good](https://example.com/) <img src=x onerror=alert(3)>')
                await expect(page.get_by_role("link", name="good", exact=True)).to_have_attribute("href", "https://example.com/")
                assert await page.locator('a[href^="javascript:" i]').count() == 0, "markdown preview made a script link"
                assert await page.locator("[onmouseover], [onerror]").count() == 0, "markdown preview made an event handler"
                await page.get_by_role("link", name="hover", exact=True).hover()
                await expect(page.locator(".prose")).to_contain_text("[bad](javascript:alert(1))")
                assert not dialogs, f"a script ran: {dialogs}"
                print(f"{label} check 2 ok: Markdown preview links only web addresses and runs nothing")

                await page.goto(f"{BASE}/html-to-pdf", wait_until="domcontentloaded")
                requests = []
                page.on("request", lambda r: requests.append(r.url))
                await page.get_by_role("textbox").first.fill('<h1>Title</h1><img src="http://localhost:8080/__probe.png" onerror="alert(4)"><script>alert(5)</script><p>Body</p>')
                async with page.expect_download() as info:
                    await page.get_by_role("button", name=re.compile(r"convert|generate", re.I)).first.click()
                    await page.get_by_role("button", name=re.compile(r"download", re.I)).first.click()
                await info.value
                assert not dialogs, f"a script ran: {dialogs}"
                assert not any("__probe.png" in url for url in requests), "pasted HTML requested an image"
                print(f"{label} check 3 ok: HTML to PDF runs nothing and requests nothing from pasted HTML")
            except Exception:
                print("URL:", page.url)
                print((await page.locator("body").aria_snapshot())[:3000])
                raise
            await context.close()
        await browser.close()

asyncio.run(main())
