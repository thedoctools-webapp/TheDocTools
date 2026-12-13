# Conversion audit, step: run. Work folder /tmp/conv-audit (mkdir -p /tmp/conv-audit/{src,ref,out}); run make.py and compare.py from it.
# Order: make.py, then LibreOffice references (soffice --headless --convert-to pdf --outdir ref src/report.docx src/slides.pptx src/book.xlsx src/page.html), run.py, compare.py.
import asyncio, re, json
from pathlib import Path
from playwright.async_api import async_playwright, expect
BASE = "http://localhost:8080"; S = "/tmp/conv-audit/src/"; R = "/tmp/conv-audit/ref/"; O = Path("/tmp/conv-audit/out")
expect.set_options(timeout=30_000)
log = {}

async def grab(page, name):
    async with page.expect_download(timeout=60_000) as info:
        await page.locator("main a[download]").or_(page.locator("main").get_by_role("button", name=re.compile("download", re.I))).first.click()
    d = await info.value
    await d.save_as(str(O / name))
    return d.suggested_filename

async def shell(page, slug, title, files, action, out, refuse_ok=False):
    await page.goto(f"{BASE}/{slug}", wait_until="domcontentloaded")
    await page.get_by_label(f"Choose files for {title}").set_input_files(files)
    await page.get_by_role("button", name=action).click()
    entry = {}
    alert = page.get_by_role("alert")
    link = page.locator("main a[download]")
    await expect(alert.or_(link).first).to_be_visible()
    if await alert.count() and await alert.first.is_visible():
        entry["first_refusal"] = (await alert.first.inner_text())[:300]
        if not refuse_ok:
            log[slug + ":" + out] = entry; return
        await page.get_by_role("button", name="Change settings", exact=True).click()
        await page.get_by_role("button", name="Print a ? in their place", exact=True).click()
        await page.get_by_role("button", name=action).click()
        await expect(link.first).to_be_visible()
    entry["note"] = (await page.locator("main").inner_text())[:0]
    entry["saved_as"] = await grab(page, out)
    log[slug + ":" + out] = entry

async def legacy(page, slug, file, out):
    await page.goto(f"{BASE}/{slug}", wait_until="domcontentloaded")
    await page.locator("main input[type=file]").first.set_input_files(file)
    await expect(page.locator("main a[download]").or_(page.locator("main").get_by_role("button", name=re.compile("download", re.I))).first).to_be_visible()
    log[slug + ":" + out] = {"saved_as": await grab(page, out)}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        page = await b.new_page(viewport={"width": 1280, "height": 1800})
        reqs = []
        page.on("request", lambda r: ("localhost:9" in r.url) and reqs.append(r.url))
        page.on("pageerror", lambda e: print("PAGEERROR:", e))
        jobs = [
            lambda: shell(page, "jpg-to-pdf", "JPG to PDF", [S+"photo.jpg", S+"shot.png"], re.compile(r"^Convert 2 pictures to PDF$"), "jpg.pdf"),
            lambda: shell(page, "png-to-pdf", "PNG to PDF", [S+"shot.png"], re.compile(r"^Convert 1 picture to PDF$"), "png.pdf"),
            lambda: shell(page, "word-to-pdf", "Word to PDF", S+"report.docx", "Convert to PDF", "word.pdf", True),
            lambda: legacy(page, "ppt-to-pdf", S+"slides.pptx", "ppt.pdf"),
            lambda: legacy(page, "excel-to-pdf", S+"book.xlsx", "excel.pdf"),
            lambda: shell(page, "html-to-pdf", "HTML to PDF", S+"page.html", "Convert to PDF", "html.pdf", True),
            lambda: shell(page, "email-to-pdf", "Email to PDF", S+"mail.eml", "Convert to PDF", "email.pdf", True),
            lambda: shell(page, "pdf-to-word", "PDF to Word", R+"report.pdf", "Convert to Word", "pdf2word.docx"),
            lambda: shell(page, "pdf-to-word", "PDF to Word", "/dev-server/tests/fixtures/ocr-scan.pdf", "Convert to Word", "scan.docx"),
        ]
        for i, job in enumerate(jobs):
            try:
                await job()
            except Exception as e:
                print("JOB", i, "FAILED at", page.url, str(e)[:300])
                print((await page.locator("main").aria_snapshot())[:1500])
        log["outside_requests"] = reqs
        print(json.dumps(log, indent=1, ensure_ascii=False))
        await b.close()
asyncio.run(main())
