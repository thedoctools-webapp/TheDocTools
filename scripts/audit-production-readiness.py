# Production readiness checks for the six on-device document converters, in Chromium at desktop, tablet and phone size.
#   python3 scripts/audit-production-readiness.py [languages|large|repeat|cancel|closing|damaged|privacy]...
# Needs the files made by scripts/conversion-audit/make-readiness-files.py in /tmp/aud. Results go to /tmp/aud/out.
# Every check converts a real file through the page and opens the result with another program.
import asyncio, json, os, re, subprocess, sys, time, zipfile
from playwright.async_api import async_playwright, expect
BASE = os.environ.get("BASE", "http://localhost:8080")
FIX, AUD, OUT = "tests/fixtures/", "/tmp/aud/", "/tmp/aud/out/"
os.makedirs(OUT, exist_ok=True)
expect.set_options(timeout=180_000)
SIZES = {"desktop": dict(viewport={"width": 1280, "height": 1800}), "tablet": dict(viewport={"width": 820, "height": 1180}, has_touch=True), "phone": dict(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)}
TOOLS = {
    "word-to-pdf": ("Word to PDF", "Convert to PDF", "docx"), "ppt-to-pdf": ("PowerPoint to PDF", "Convert to PDF", "pptx"), "excel-to-pdf": ("Excel to PDF", "Convert to PDF", "xlsx"),
    "html-to-pdf": ("HTML to PDF", "Convert to PDF", "html"), "email-to-pdf": ("Email to PDF", "Convert to PDF", "eml"), "pdf-to-word": ("PDF to Word", "Convert to Word", "pdf"),
}
results, failed = [], 0
def record(section, name, ok, detail):
    global failed
    failed += 0 if ok else 1
    results.append({"section": section, "check": name, "ok": ok, "detail": detail})
    print(("ok   " if ok else "FAIL ") + f"[{section}] {name}: {detail}", flush=True)

def pdf_text(path):
    return re.sub(r"\s+", "", subprocess.run(["pdftotext", path, "-"], capture_output=True, text=True).stdout)
def pdf_pages(path):
    m = re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", path], capture_output=True, text=True).stdout)
    return int(m.group(1)) if m else 0
def pdf_fonts(path):
    return subprocess.run(["pdffonts", path], capture_output=True, text=True).stdout
def docx_xml(path):
    return zipfile.ZipFile(path).read("word/document.xml").decode("utf-8")

async def open_tool(context, slug):
    page = await context.new_page()
    page.errs, page.sent = [], []
    page.on("pageerror", lambda e: page.errs.append(str(e)))
    page.on("request", lambda r: page.sent.append((r.method, r.url, r.post_data_buffer or b"")))
    await page.goto(f"{BASE}/{slug}", wait_until="domcontentloaded")
    await expect(page.get_by_text("Converted on this device.")).to_be_visible()
    return page

async def convert(page, slug, file, save_as, mark=False):
    """Adds the file, runs the tool and saves the download. Returns (seconds, page text)."""
    name, action, _ = TOOLS[slug]
    await page.get_by_label(f"Choose files for {name}").set_input_files(file)
    if mark:
        await page.get_by_role("button", name="Print a ? in their place", exact=True).click()
    page.sent.clear()
    started = time.time()
    await page.get_by_role("button", name=action, exact=True).click()
    link = page.get_by_role("link", name=re.compile(r"^Download "))
    stopped = page.get_by_role("button", name=re.compile(r"^(Try again|Change settings)$"))
    await expect(link.or_(stopped).first).to_be_visible()
    if await stopped.count():
        raise AssertionError("the tool stopped: " + re.sub(r"\s+", " ", (await page.locator("main").inner_text()).split("That didn't work")[-1])[:260])
    seconds = time.time() - started
    async with page.expect_download() as info:
        await link.click()
    await (await info.value).save_as(save_as)
    return seconds, await page.locator("main").inner_text()

WORDS = {"Korean": "테스트", "Chinese": "测试", "Japanese": "テスト", "Hebrew": "שלום", "Hindi": "परीक्षण", "Greek": "Ελληνικά", "Russian": "Привет", "Polish": "Żółć"}
async def languages(browser):
    made_pdf = None
    for label, size in SIZES.items():
        context = await browser.new_context(**size)
        for slug in ["word-to-pdf", "ppt-to-pdf", "excel-to-pdf", "html-to-pdf", "email-to-pdf"]:
            page = await open_tool(context, slug)
            try:
                path = f"{OUT}languages-{slug}-{label}.pdf"
                seconds, note = await convert(page, slug, f"{FIX}languages.{TOOLS[slug][2]}", path)
                text, fonts = pdf_text(path), pdf_fonts(path)
                missing = [k for k, w in WORDS.items() if w not in text]
                faces = [f for f in ["NotoNaskhArabic", "NotoSansHebrew", "NotoSansDevanagari", "NotoSansSC", "NotoSansJP", "NotoSansKR", "NotoEmoji"] if f not in fonts]
                ok = not missing and not faces and "printed as ?" not in note and "MARK" in text and not page.errs
                record("languages", f"{label} {slug}", ok, f"{seconds:.1f}s, {os.path.getsize(path) // 1024} KB, words not found by text read-back: {missing or 'none'}, fonts not stored: {faces or 'none'}, page errors: {page.errs or 'none'}")
                if slug == "html-to-pdf" and label == "desktop":
                    made_pdf = path
                    subprocess.run(["pdftoppm", "-r", "80", "-png", "-f", "1", "-l", "1", path, f"{OUT}languages-html"], check=True)
                if label == "desktop":
                    subprocess.run(["pdftoppm", "-r", "60", "-png", "-f", "1", "-l", "1", path, f"{OUT}languages-{slug}"], check=True)
            except Exception as e:
                record("languages", f"{label} {slug}", False, f"{str(e)[:300]} | {(await page.locator('main').inner_text())[-400:]}")
            await page.close()
        page = await open_tool(context, "pdf-to-word")
        try:
            path = f"{OUT}languages-pdf-to-word-{label}.docx"
            seconds, note = await convert(page, "pdf-to-word", made_pdf or f"{FIX}languages.pdf", path)
            xml = docx_xml(path)
            missing = [k for k, w in WORDS.items() if w not in xml]
            record("languages", f"{label} pdf-to-word", "<w:bidi/>" in xml and not [m for m in missing if m not in ("Hindi",)] and not page.errs, f"{seconds:.1f}s, right-to-left paragraphs marked: {'<w:bidi/>' in xml}, words not found: {missing or 'none'}, Arabic greeting in reading order: {'مرحبا' in xml}")
        except Exception as e:
            record("languages", f"{label} pdf-to-word", False, str(e)[:300])
        await page.close()
        await context.close()

async def stall_probe(page):
    await page.evaluate("() => { window.__gap = 0; let last = performance.now(); window.__probe = setInterval(() => { const now = performance.now(); window.__gap = Math.max(window.__gap, now - last - 50); last = now; }, 50); }")

async def large(browser):
    context = await browser.new_context(**SIZES["desktop"])
    made = None
    for slug, file in [("word-to-pdf", "large.docx"), ("excel-to-pdf", "large.xlsx"), ("ppt-to-pdf", "large.pptx"), ("html-to-pdf", "large.html"), ("pdf-to-word", None)]:
        page = await open_tool(context, slug)
        try:
            source = AUD + file if file else made
            ext = "docx" if slug == "pdf-to-word" else "pdf"
            path = f"{OUT}large-{slug}.{ext}"
            await stall_probe(page)
            seconds, note = await convert(page, slug, source, path)
            gap = await page.evaluate("window.__gap")
            if slug == "word-to-pdf": made = path
            pages = pdf_pages(path) if ext == "pdf" else len(re.findall(r"<w:p[ >]", docx_xml(path)))
            record("large", slug, not page.errs and pages > 50, f"{os.path.getsize(source) // 1024} KB in, {seconds:.1f}s, {pages} {'pages' if ext == 'pdf' else 'paragraphs'} out, {os.path.getsize(path) // 1024} KB out, longest freeze of the page {gap:.0f} ms")
        except Exception as e:
            record("large", slug, False, f"{str(e)[:300]} | {(await page.locator('main').inner_text())[-300:]}")
        await page.close()
    await context.close()

async def repeat(browser):
    context = await browser.new_context(**SIZES["desktop"])
    only = os.environ.get("ONLY")
    for slug, file in [("word-to-pdf", FIX + "report.docx"), ("ppt-to-pdf", FIX + "slides.pptx"), ("excel-to-pdf", FIX + "book.xlsx"), ("email-to-pdf", FIX + "invoice.eml"), ("pdf-to-word", FIX + "report.pdf"), ("html-to-pdf", AUD + "large.html")]:
        if only and slug != only: continue
        page = await open_tool(context, slug)
        try:
            heaps, sizes = [], set()
            for n in range(6):
                path = f"{OUT}repeat-{slug}-{n}.bin"
                await convert(page, slug, file, path)
                sizes.add(os.path.getsize(path))
                await page.get_by_role("button", name="Start over", exact=True).click()
                await expect(page.get_by_label(f"Choose files for {TOOLS[slug][0]}")).to_be_attached()
                await page.evaluate("() => { if (window.gc) { gc(); gc(); } }")
                heaps.append(round((await page.evaluate("performance.memory ? performance.memory.usedJSHeapSize : 0")) / 1048576, 1))
            workers = len(page.workers)
            # Memory may settle after the first runs; steady growth run after run would be a leak.
            grew = heaps[-1] - heaps[1]
            record("repeat", slug, not page.errs and grew < 25 and workers <= 1, f"6 runs in one tab, page memory after each run (MB): {heaps}, growth from run 2 to run 6: {grew:.1f} MB, workers still alive: {workers}, result sizes: {sorted(sizes)}")
        except Exception as e:
            record("repeat", slug, False, str(e)[:300] + " | " + re.sub(r"\s+", " ", (await page.locator("main").inner_text()))[900:1500])
        await page.close()
    await context.close()

async def cancel(browser):
    context = await browser.new_context(**SIZES["desktop"])
    for slug, file in [("excel-to-pdf", "large.xlsx"), ("word-to-pdf", "large.docx"), ("ppt-to-pdf", "large.pptx"), ("html-to-pdf", "large.html")]:
        page = await open_tool(context, slug)
        name, action, ext = TOOLS[slug]
        try:
            await page.get_by_label(f"Choose files for {name}").set_input_files(AUD + file)
            await page.get_by_role("button", name=action, exact=True).click()
            stop = page.get_by_role("button", name="Cancel", exact=True)
            await expect(stop).to_be_visible(timeout=10_000)
            clicked = time.time()
            await stop.click()
            await expect(stop).to_be_hidden(timeout=5_000)
            took = time.time() - clicked
            link = await page.get_by_role("link", name=re.compile(r"^Download ")).count()
            # The browser reports a stopped worker a moment after it ends, so the count is read for up to two seconds.
            for _ in range(20):
                if not page.workers: break
                await page.wait_for_timeout(100)
            workers = len(page.workers)
            after = (await page.locator("main").inner_text())
            # The same tab must still convert a file afterwards.
            if await page.get_by_role("button", name="Start over", exact=True).count(): await page.get_by_role("button", name="Start over", exact=True).click()
            await page.reload(wait_until="domcontentloaded")
            small = {"excel-to-pdf": "book.xlsx", "word-to-pdf": "report.docx", "ppt-to-pdf": "slides.pptx", "html-to-pdf": "styled.html"}[slug]
            path = f"{OUT}after-cancel-{slug}.pdf"
            await convert(page, slug, FIX + small, path, mark=slug in ("word-to-pdf", "ppt-to-pdf"))
            record("cancel", slug, link == 0 and workers == 0 and pdf_pages(path) > 0 and not page.errs, f"stopped {took * 1000:.0f} ms after Cancel, no result offered: {link == 0}, workers left running: {workers}, next conversion in the tab worked: {pdf_pages(path) > 0}, screen says: {('cancel' in after.lower()) and 'cancelled' or after[-80:]!r}")
        except Exception as e:
            record("cancel", slug, False, f"{str(e)[:300]} | {(await page.locator('main').inner_text())[-300:]}")
        await page.close()
    await context.close()

async def closing(browser):
    context = await browser.new_context(**SIZES["desktop"])
    try:
        page = await open_tool(context, "excel-to-pdf")
        await page.get_by_label("Choose files for Excel to PDF").set_input_files(AUD + "large.xlsx")
        await page.get_by_role("button", name="Convert to PDF", exact=True).click()
        await expect(page.get_by_role("button", name="Cancel", exact=True)).to_be_visible(timeout=10_000)
        await page.close()  # no "leave page?" prompt may block this
        again = await open_tool(context, "excel-to-pdf")
        stored = await again.evaluate("async () => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage), dbs: (indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : ['unknown']), caches: await caches.keys() })")
        path = f"{OUT}after-closing.pdf"
        await convert(again, "excel-to-pdf", FIX + "book.xlsx", path)
        record("closing", "tab closed during a conversion", pdf_pages(path) > 0 and not again.errs, f"the tab closed at once, a new tab converted normally, storage left behind: {json.dumps(stored)[:400]}")
        await again.close()
    except Exception as e:
        record("closing", "tab closed during a conversion", False, str(e)[:300])
    await context.close()

async def damaged(browser):
    context = await browser.new_context(**SIZES["desktop"])
    cases = [("word-to-pdf", "cut.docx"), ("ppt-to-pdf", "cut.pptx"), ("excel-to-pdf", "cut.xlsx"), ("pdf-to-word", "cut.pdf"), ("word-to-pdf", "corrupt.docx"), ("word-to-pdf", "empty.docx"), ("word-to-pdf", FIX + "sample.png"), ("ppt-to-pdf", "corrupt.pptx"), ("ppt-to-pdf", FIX + "report.docx"), ("excel-to-pdf", "corrupt.xlsx"), ("html-to-pdf", "corrupt.docx"), ("email-to-pdf", "corrupt.pdf"), ("pdf-to-word", "corrupt.pdf"), ("pdf-to-word", FIX + "report.docx")]
    for slug, file in cases:
        page = await open_tool(context, slug)
        name, action, ext = TOOLS[slug]
        source = file if file.startswith(FIX) else AUD + file
        try:
            # A wrong file name ending is given the ending the tool accepts, as a visitor's renamed file would have.
            payload = {"name": f"damaged.{ext}", "mimeType": "application/octet-stream", "buffer": open(source, "rb").read()}
            await page.get_by_label(f"Choose files for {name}").set_input_files(payload)
            button = page.get_by_role("button", name=action, exact=True)
            said = ""
            if await button.count() and await button.is_enabled():
                await button.click()
                done = page.get_by_role("link", name=re.compile(r"^Download ")).or_(page.get_by_role("button", name=re.compile(r"^(Try again|Change settings)$"))).or_(page.get_by_role("alert"))
                await expect(done.first).to_be_visible(timeout=60_000)
            text = await page.locator("main").inner_text()
            offered = await page.get_by_role("link", name=re.compile(r"^Download ")).count()
            lines = [l.strip() for l in text.split("That didn't work")[-1].split("\n") if l.strip()] if "That didn't work" in text else []
            said = (lines[0] if lines else "(no message)")[:200]
            named = [(m, u[:70]) for m, u, body in page.sent if m != "GET" and (b"damaged" in body or os.path.basename(source).encode() in body)]
            harmless = os.path.basename(file) in ("corrupt.docx", "corrupt.pdf") and slug in ("html-to-pdf", "email-to-pdf")  # any bytes are text to these two
            record("damaged", f"{slug} given {os.path.basename(file)}", not page.errs and not named and (offered == 0 or harmless) and bool(lines or harmless), f"result offered: {bool(offered)}, message: {said!r}, page errors: {page.errs or 'none'}, requests naming the file: {named or 'none'}")
        except Exception as e:
            record("damaged", f"{slug} given {os.path.basename(file)}", False, f"{str(e)[:200]} | {(await page.locator('main').inner_text())[-300:]}")
        await page.close()
    await context.close()

MARKS = {"word-to-pdf": ("report.docx", ["Quarterly Report", "HEADER MARK"]), "ppt-to-pdf": ("slides.pptx", ["Launch Plan", "Reach 10,000"]), "excel-to-pdf": ("book.xlsx", ["Sales ledger", "12.50 EUR"]), "html-to-pdf": ("styled.html", ["BANNER MARK", "LEFT MARK"]), "email-to-pdf": ("invoice.eml", ["Invoice 1042", "Anna M"]), "pdf-to-word": ("report.pdf", ["Quarterly Report", "HEADER MARK"])}
async def privacy(browser):
    context = await browser.new_context(**SIZES["desktop"])
    own = re.sub(r"^https?://", "", BASE)
    for slug, (file, marks) in MARKS.items():
        page = await open_tool(context, slug)
        try:
            loaded = list(page.sent)
            path = f"{OUT}privacy-{slug}.bin"
            await convert(page, slug, FIX + file, path, mark=slug in ("word-to-pdf", "ppt-to-pdf"))
            await page.wait_for_timeout(2000)  # lets any delayed analytics call go out so it is seen
            during = list(page.sent)
            stem = file.rsplit(".", 1)[0]
            needles = [m.encode() for m in marks] + [file.encode(), stem.encode()]
            # A request for the app's own code can hold a common word such as "book" in its address; only the whole file name counts there.
            leaks = [(m, u[:90]) for m, u, body in during for n in needles if n in body or (n.decode() in u and (n.decode() == file or "/src/" not in u))]
            source = open(FIX + file, "rb").read()
            # A body that holds a 64-byte stretch of the file would be the file (or part of it) leaving the browser.
            chunk = source[len(source) // 2: len(source) // 2 + 64]
            raw = [u[:90] for m, u, body in during if len(body) > 64 and chunk in body]
            posts = [(m, re.sub(r"^https?://([^/]+).*", r"\1", u), len(body)) for m, u, body in during if m != "GET"]
            hosts = sorted({re.sub(r"^https?://([^/]+).*", r"\1", u) for m, u, body in during if u.startswith("http")})
            gets = sorted({re.sub(r"\?.*", "", u.replace(BASE, "")) for m, u, body in during if m == "GET" and own in u and not u.replace(BASE, "").startswith(("/src/", "/node_modules/", "/@"))})
            stored = await page.evaluate("""async (needles) => {
              const all = [];
              for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) all.push(s.key(i) + '=' + s.getItem(s.key(i)));
              const hit = all.filter((v) => needles.some((n) => v.includes(n))).map((v) => v.slice(0, 80));
              const dbs = indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : ['unknown'];
              return { hit, dbs, caches: await caches.keys(), cookies: document.cookie.split(';').filter((c) => needles.some((n) => c.includes(n))).length };
            }""", marks + [file, stem])
            ok = not leaks and not raw and not stored["hit"] and not stored["cookies"] and not page.errs
            record("privacy", slug, ok, f"requests during the conversion: {len(during)} to hosts {hosts}; with a body: {posts or 'none'}; holding the file name or its text: {leaks or 'none'}; holding file bytes: {raw or 'none'}; files fetched from this site: {gets[:12]}; browser storage holding the name or text: {stored['hit'] or 'none'}; databases: {stored['dbs']}; caches: {stored['caches']}")
        except Exception as e:
            record("privacy", slug, False, str(e)[:300])
        await page.close()
    await context.close()

SECTIONS = {"languages": languages, "large": large, "repeat": repeat, "cancel": cancel, "closing": closing, "damaged": damaged, "privacy": privacy}
async def main():
    wanted = sys.argv[1:] or list(SECTIONS)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, args=["--js-flags=--expose-gc", "--enable-precise-memory-info"])
        for name in wanted:
            await SECTIONS[name](browser)
        await browser.close()
    json.dump(results, open(f"{OUT}readiness-{'-'.join(wanted)}.json", "w"), ensure_ascii=False, indent=1)
    sys.exit(1 if failed else 0)
asyncio.run(main())
