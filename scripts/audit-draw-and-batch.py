"""On-screen check of Draw on PDF and Batch PDF Converter.

Run with the dev server up:  python3 scripts/audit-draw-and-batch.py
Each tool is used the way a visitor would at desktop and phone size. The drawn PDF is rendered
with Poppler and the pen colour is counted where the lines were drawn; the batch ZIP is opened
and every picture's type and size is read.
"""
import asyncio, io, subprocess, sys, zipfile
from pathlib import Path
from PIL import Image
from pypdf import PdfReader
from playwright.async_api import async_playwright, expect

BASE = "http://localhost:8080"
FX = Path(__file__).resolve().parent.parent / "tests" / "fixtures"
OUT = Path("/tmp/browser/draw-and-batch"); OUT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=20_000)

def pen_area(pdf_bytes, tag):
    """Where the default pen colour shows on each page: (left, right, top, bottom) as shares of the page, or None."""
    src = OUT / f"{tag}.pdf"; src.write_bytes(pdf_bytes)
    for old in OUT.glob(f"{tag}-pg-*.png"): old.unlink()
    subprocess.run(["pdftoppm", "-r", "50", "-png", "-cropbox", str(src), str(OUT / f"{tag}-pg")], check=True)
    found = []
    for f in sorted(OUT.glob(f"{tag}-pg-*.png")):
        im = Image.open(f).convert("RGB"); w, h = im.size
        xs, ys = [], []
        for y in range(h):
            for x in range(w):
                r, g, b = im.getpixel((x, y))
                if r > 170 and g < 90 and b < 110: xs.append(x / w); ys.append(y / h)
        found.append((min(xs), max(xs), min(ys), max(ys), len(xs)) if len(xs) > 20 else None)
    return found

def near(area, left, right, top, bottom, slack=0.035):
    return area is not None and all(abs(a - b) <= slack for a, b in zip(area[:4], (left, right, top, bottom)))

async def run(playwright, size, tag):
    browser = await playwright.chromium.launch(headless=True)
    context = await browser.new_context(viewport=size, accept_downloads=True, has_touch=tag == "phone")
    page = await context.new_page()
    problems = []
    page.on("pageerror", lambda e: problems.append(f"PAGEERROR: {e}"))
    page.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and problems.append(f"CONSOLE ERROR: {m.text}"))
    main = page.get_by_role("main")
    done = 0
    def ok(text):
        nonlocal done; done += 1; print(f"[{tag}] ok {done}: {text}")

    async def open_tool(slug, files):
        await page.goto(f"{BASE}/{slug}", wait_until="domcontentloaded")
        await page.locator("input[type=file]").first.set_input_files(files)
        await expect(main.get_by_role("heading", name="Options")).to_be_visible()

    async def press(name):
        button = main.get_by_role("button", name=name, exact=True)
        await button.evaluate("el => el.scrollIntoView({ block: 'center' })")
        await button.click()

    async def result(action):
        await press(action)
        await expect(main.get_by_role("heading", name="Your file is ready")).to_be_visible(timeout=90_000)
        note = await main.locator("dl").filter(has_text="Before").inner_text()
        async with page.expect_download() as d:
            await main.locator("a[download]").click()
        got = await d.value
        return got.suggested_filename, Path(await got.path()).read_bytes(), note

    async def no_sideways_scroll(where):
        wide = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        assert wide <= 1, f"{where}: page scrolls sideways by {wide}px"

    surface = main.get_by_test_id("draw-surface")
    count = main.get_by_test_id("draw-count")

    async def drag(x1, y1, x2, y2):
        """A pen line between two spots given as shares of the page as shown."""
        await expect(surface.get_by_role("img")).to_be_visible()
        await surface.evaluate("el => el.scrollIntoView({ block: 'center', behavior: 'instant' })")
        box = await surface.bounding_box()
        at = lambda x, y: (box["x"] + x * box["width"], box["y"] + y * box["height"])
        await page.mouse.move(*at(x1, y1)); await page.mouse.down()
        for i in range(1, 9):
            await page.mouse.move(*at(x1 + (x2 - x1) * i / 8, y1 + (y2 - y1) * i / 8))
        await page.mouse.up()

    try:
        # Draw on PDF
        await open_tool("draw-on-pdf", str(FX / "pages-turned.pdf"))
        await expect(count).to_have_text("Nothing drawn yet.")
        await main.get_by_label("Thickness (points)").fill("12")
        await drag(0.1, 0.2, 0.4, 0.2)
        await expect(count).to_have_text("1 line drawn, 1 on this page.")
        await surface.screenshot(path=str(OUT / f"{tag}-page1.png"))

        # A colour that cannot be read stops the pen instead of drawing black.
        await main.get_by_label("Pen colour", exact=True).fill("reddish")
        await expect(main.get_by_role("alert").filter(has_text="That colour cannot be read")).to_be_visible()
        await drag(0.1, 0.6, 0.4, 0.6)
        await expect(count).to_have_text("1 line drawn, 1 on this page.")
        await main.get_by_label("Pen colour", exact=True).fill("#d21f3c")

        # Page 2 is stored turned a quarter; the line is drawn where the visitor sees it.
        await press("Next page")
        await expect(surface).to_have_accessible_name("Drawing area, page 2")
        await drag(0.1, 0.2, 0.4, 0.2)
        await expect(count).to_have_text("2 lines drawn, 1 on this page.")

        # Page 3 is trimmed; drawn with the keyboard only: pen down, 20 steps right, pen up.
        await main.get_by_label("Page", exact=True).fill("3")
        await expect(surface).to_have_accessible_name("Drawing area, page 3")
        await expect(surface.get_by_role("img")).to_be_visible()
        await surface.focus()
        await page.keyboard.press("Space")
        await expect(count).to_contain_text("Pen down.")
        for _ in range(20): await page.keyboard.press("ArrowRight")
        await page.keyboard.press("Space")
        await expect(count).to_have_text("Pen up. 3 lines drawn, 1 on this page.")

        # Page 4: a line, then Undo takes it away again.
        await main.get_by_label("Page", exact=True).fill("4")
        await expect(surface).to_have_accessible_name("Drawing area, page 4")
        await drag(0.2, 0.5, 0.8, 0.5)
        await expect(count).to_have_text("4 lines drawn, 1 on this page.")
        await press("Undo")
        await expect(count).to_have_text("3 lines drawn, 0 on this page.")
        await no_sideways_scroll("draw options")

        name, data, note = await result("Save drawing")
        assert name == "drawn_pages-turned.pdf", name
        assert "3 lines drawn on 3 pages" in note, note
        pdf = PdfReader(io.BytesIO(data))
        assert len(pdf.pages) == 4 and "Plain page" in pdf.pages[0].extract_text() and "Turned page" in pdf.pages[1].extract_text()
        areas = pen_area(data, tag)
        assert near(areas[0], 0.1, 0.4, 0.2, 0.2), f"page 1 line at {areas[0]}"
        assert near(areas[1], 0.1, 0.4, 0.2, 0.2), f"turned page line at {areas[1]}"
        assert near(areas[2], 0.5, 0.7, 0.5, 0.5, 0.05), f"trimmed page line at {areas[2]}"
        assert areas[3] is None, f"undone line still on page 4: {areas[3]}"
        ok("Draw on PDF: lines by pointer and by keyboard land where drawn on plain, turned and trimmed pages; unreadable colour stops the pen; Undo removes a line; page text kept")

        # Nothing drawn: refused, and the visitor is sent back to the settings.
        await open_tool("draw-on-pdf", str(FX / "sample.pdf"))
        await press("Save drawing")
        box = main.get_by_role("alert").filter(has_text="That didn't work")
        await expect(box).to_contain_text("Nothing is drawn yet")
        ok("Draw on PDF: saving with nothing drawn is refused with the reason")

        # Batch PDF Converter
        pages = len(PdfReader(str(FX / "sample.pdf")).pages)
        await open_tool("batch-pdf-converter", [str(FX / "sample.pdf"), str(FX / "pages-turned.pdf")])
        await press("PNG"); await press("Screen (72 dpi)")
        await no_sideways_scroll("batch options")
        name, data, note = await result("Convert all 2 PDFs")
        assert name == "batch-pdf-converter.zip", name
        z = zipfile.ZipFile(io.BytesIO(data)); names = sorted(z.namelist())
        assert names == sorted([f"sample_page{i}.png" for i in range(1, pages + 1)] + [f"pages-turned_page{i}.png" for i in range(1, 5)]), names
        sizes = {n: Image.open(io.BytesIO(z.read(n))) for n in names}
        assert all(im.format == "PNG" for im in sizes.values())
        assert sizes["pages-turned_page1.png"].size == (600, 800) and sizes["pages-turned_page2.png"].size == (800, 600) and sizes["pages-turned_page3.png"].size == (400, 400), {n: im.size for n, im in sizes.items()}
        ok(f"Batch PDF Converter: {len(names)} PNG pictures from 2 PDFs in one ZIP, named by PDF and page, turned and trimmed pages as shown")

        await open_tool("batch-pdf-converter", [str(FX / "sample.pdf"), str(FX / "pages-turned.pdf")])
        await press("First page only")
        name, data, note = await result("Convert all 2 PDFs")
        z = zipfile.ZipFile(io.BytesIO(data))
        assert sorted(z.namelist()) == ["pages-turned_page1.jpg", "sample_page1.jpg"], z.namelist()
        assert all(Image.open(io.BytesIO(z.read(n))).format == "JPEG" for n in z.namelist())
        assert Image.open(io.BytesIO(z.read("pages-turned_page1.jpg"))).size == (1250, 1666), Image.open(io.BytesIO(z.read("pages-turned_page1.jpg"))).size
        ok("Batch PDF Converter: First page only gives one JPG per PDF at 150 dpi")

        bad = OUT / "broken.pdf"; bad.write_bytes(b"not a pdf at all")
        await open_tool("batch-pdf-converter", [str(FX / "sample.pdf"), str(bad)])
        await press("Convert all 2 PDFs")
        box = main.get_by_role("alert").filter(has_text="That didn't work")
        await expect(box).to_contain_text('"broken.pdf" could not be read')
        ok("Batch PDF Converter: a damaged PDF stops the run and is named")

        assert not problems, problems
    except Exception:
        print(f"[{tag}] FAILED at {page.url}")
        print(await page.locator("body").aria_snapshot())
        await page.screenshot(path=str(OUT / f"{tag}-failure.png"))
        raise
    finally:
        await browser.close()
    return done

async def main():
    async with async_playwright() as p:
        total = await run(p, {"width": 1280, "height": 1800}, "desktop")
        total += await run(p, {"width": 390, "height": 844}, "phone")
    print(f"{total} checks passed")

if __name__ == "__main__":
    asyncio.run(main()); sys.exit(0)
