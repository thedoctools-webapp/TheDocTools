"""On-screen check of the picture converter, HEIC, resize, enlarge and crop tools.

Run with the dev server up:  python3 scripts/audit-picture-file-types.py
Each tool is used the way a visitor would at desktop and phone size; every
downloaded file is opened with Pillow, so a file that is not the type its name
says, or has the wrong size or pixels, fails the run.
"""
import asyncio, io, struct, sys, zipfile
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright, expect

BASE = "http://localhost:8080"
FX = Path(__file__).resolve().parent.parent / "tests" / "fixtures"
OUT = Path("/tmp/browser/picture-tools"); OUT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=20_000)
WANT = {"JPG": ("JPEG", ".jpg"), "PNG": ("PNG", ".png"), "WebP": ("WEBP", ".webp"), "GIF": ("GIF", ".gif"), "BMP": ("BMP", ".bmp"), "ICO": ("ICO", ".ico")}

def big_picture() -> Path:
    """1600 x 1200 with a grid and shapes, so a wrong crop or trim shows in the pixels."""
    path = OUT / "big.png"
    im = Image.new("RGB", (1600, 1200), (40, 90, 160)); d = ImageDraw.Draw(im)
    for i in range(0, 1600, 100): d.line([(i, 0), (i, 1200)], fill=(255, 255, 255), width=2)
    for j in range(0, 1200, 100): d.line([(0, j), (1600, j)], fill=(255, 255, 255), width=2)
    d.ellipse([500, 300, 1100, 900], fill=(230, 60, 60)); d.rectangle([100, 50, 500, 350], fill=(250, 210, 40))
    im.save(path)
    return path

async def run(playwright, size, tag):
    browser = await playwright.chromium.launch(headless=True)
    context = await browser.new_context(viewport=size, accept_downloads=True)
    page = await context.new_page()
    problems = []
    page.on("pageerror", lambda e: problems.append(f"PAGEERROR: {e}"))
    page.on("console", lambda m: m.type == "error" and problems.append(f"CONSOLE ERROR: {m.text}"))
    main = page.get_by_role("main")
    big = big_picture()

    async def open_tool(slug, *files):
        await page.goto(f"{BASE}/{slug}", wait_until="domcontentloaded")
        await page.locator("input[type=file]").first.set_input_files([str(f) for f in files])
        await expect(main.get_by_role("heading", name="Options").or_(main.get_by_role("button", name="Convert to PNG", exact=True)).first).to_be_visible()

    async def result(action, exact=True):
        await main.get_by_role("button", name=action, exact=exact).click()
        await expect(main.get_by_role("heading", name="Your file is ready")).to_be_visible(timeout=120_000)
        note = await main.locator("dl").filter(has_text="Before").inner_text()
        async with page.expect_download() as d:
            await main.locator("a[download]").click()
        dl = await d.value
        return dl.suggested_filename, Path(await dl.path()).read_bytes(), note

    async def refused(action, text):
        await main.get_by_role("button", name=action, exact=True).click()
        await expect(main.get_by_role("alert")).to_contain_text(text)
        await main.get_by_role("button", name="Change settings").click()

    async def field(label, value):
        await main.get_by_label(label, exact=True).fill(value)

    try:
        # ---- Image Converter: every type is really that type ----
        for label, (fmt, ext) in WANT.items():
            source = FX / ("quad.webp" if label == "PNG" else "gradient.png")
            await open_tool("image-converter", source)
            await main.get_by_role("group", name="Convert to").get_by_role("button", name=label, exact=True).click()
            name, data, note = await result(f"Convert to {label}")
            im = Image.open(io.BytesIO(data)); im.load()
            assert name == source.stem + ext, name
            assert im.format == fmt and im.size == ((8, 6) if label == "PNG" else (64, 48)), (label, im.format, im.size)
            if fmt == "BMP": assert im.convert("RGB").getpixel((32, 24)) == (128, 120, 112), im.convert("RGB").getpixel((32, 24))
            if fmt == "PNG": assert im.convert("RGBA").getpixel((0, 0)) == (255, 0, 0, 255)
            if fmt == "ICO": assert struct.unpack("<HHH", data[:6]) == (0, 1, 1) and data[22:26] == b"\x89PNG"
            print(tag, f"ok: Image Converter {label} is a real {fmt} named {name} | {note.splitlines()[-1][:90]}")
        await open_tool("image-converter", FX / "gradient.png")
        await main.get_by_role("group", name="Convert to").get_by_role("button", name="PNG", exact=True).click()
        await refused("Convert to PNG", "gradient.png is already a PNG file")
        print(tag, "ok: Image Converter refuses PNG to PNG with the reason")
        await open_tool("image-converter", FX / "quad.heic")
        name, data, note = await result("Convert to JPG")
        im = Image.open(io.BytesIO(data)); r, g, b = im.convert("RGB").getpixel((5, 5))
        assert name == "quad.jpg" and im.format == "JPEG" and im.size == (64, 48) and r > 230 and g < 30 and b < 30, (name, im.format, im.size, (r, g, b))
        assert "HEIC to JPG" in note, note
        print(tag, "ok: Image Converter opens a HEIC photo in this browser")

        # ---- HEIC to JPG and HEIC to PNG ----
        await open_tool("heic-to-jpg", FX / "sideways.heic")
        await field("Quality (1 to 100)", "80")
        name, data, note = await result("Convert to JPG")
        im = Image.open(io.BytesIO(data)); r, g, b = im.convert("RGB").getpixel((5, 5))
        assert name == "sideways.jpg" and im.format == "JPEG" and im.size == (64, 48) and r > 230 and g < 30, (name, im.size, (r, g, b))
        assert "quality 80" in note, note
        print(tag, "ok: HEIC to JPG saves an upright JPG at the typed quality")
        await open_tool("heic-to-jpg", FX / "quad.heic", FX / "alpha.heic")
        name, data, note = await result("Convert 2 photos")
        names = sorted(zipfile.ZipFile(io.BytesIO(data)).namelist())
        assert names == ["alpha.jpg", "quad.jpg"], names
        print(tag, "ok: HEIC to JPG packs two photos into a ZIP")
        await open_tool("heic-to-jpg", FX / "quad.heic")
        await field("Quality (1 to 100)", "")
        await refused("Convert to JPG", "Quality: type a number from 1 to 100")
        print(tag, "ok: HEIC to JPG refuses an empty quality")
        await page.goto(f"{BASE}/heic-to-png", wait_until="domcontentloaded")
        await page.locator("input[type=file]").first.set_input_files(str(FX / "two.heic"))
        name, data, note = await result("Convert to PNG")
        im = Image.open(io.BytesIO(data)); px = im.convert("RGBA").getpixel((60, 45))
        assert name == "two.png" and im.format == "PNG" and im.size == (64, 48) and min(px) > 245, (name, im.size, px)
        assert "the file holds 2 pictures and the main one was converted" in note, note
        print(tag, "ok: HEIC to PNG converts the main picture and says the file holds two")
        await page.goto(f"{BASE}/heic-to-png", wait_until="domcontentloaded")
        await page.locator("input[type=file]").first.set_input_files({"name": "renamed.heic", "mimeType": "image/heic", "buffer": (FX / "quad.png").read_bytes()})
        await main.get_by_role("button", name="Convert to PNG", exact=True).click()
        await expect(main.get_by_role("alert")).to_contain_text("renamed.heic is a PNG file, not a HEIC")
        print(tag, "ok: HEIC to PNG refuses a PNG named .heic")

        # ---- Image Resizer ----
        await open_tool("image-resizer", big)
        await expect(main.get_by_text("1600 x 1200 pixels becomes 1080 x 810 pixels.")).to_be_visible()
        await expect(main.get_by_role("img", name="Preview of the result")).to_be_visible()
        await main.get_by_role("button", name="Square 1080 (1080 x 1080)").click()
        await expect(main.get_by_text("1600 x 1200 pixels becomes 1080 x 1080 pixels.")).to_be_visible()
        await expect(main.get_by_role("button", name="Fill and trim")).to_have_attribute("aria-pressed", "true")
        await main.get_by_role("heading", name="Options").locator("..").screenshot(path=str(OUT / f"{tag}-resizer.png"))
        name, data, note = await result("Resize")
        im = Image.open(io.BytesIO(data)).convert("RGB")
        assert name == "big-1080x1080.png" and im.size == (1080, 1080), (name, im.size)
        # Filled and trimmed, not stretched: the circle is still as wide as it is high (600 * 0.9 = 540).
        row = [x for x in range(1080) if im.getpixel((x, 540))[0] > 200 and im.getpixel((x, 540))[2] < 100]
        col = [y for y in range(1080) if im.getpixel((540, y))[0] > 200 and im.getpixel((540, y))[2] < 100]
        assert abs(len(row) - 540) <= 3 and abs(len(col) - 540) <= 3, (len(row), len(col))
        assert "trimmed from the sides" in note, note
        print(tag, f"ok: Image Resizer fills 1080 x 1080 without stretching (circle {len(row)} x {len(col)})")
        await open_tool("image-resizer", big)
        await main.get_by_role("button", name="Percent", exact=True).click()
        await field("Percent (1 to 1000)", "25")
        await expect(main.get_by_text("1600 x 1200 pixels becomes 400 x 300 pixels.")).to_be_visible()
        name, data, note = await result("Resize")
        assert name == "big-400x300.png" and Image.open(io.BytesIO(data)).size == (400, 300), name
        print(tag, "ok: Image Resizer makes 25 percent")
        await open_tool("image-resizer", FX / "sample.gif")
        await main.get_by_role("button", name="Stretch", exact=True).click()
        await field("Width in pixels", "")
        await expect(main.get_by_text("Width: type a number from 1 to 16384.").first).to_be_visible()
        await refused("Resize", "Width: type a number from 1 to 16384.")
        await field("Width in pixels", "30"); await field("Height in pixels", "30")
        name, data, note = await result("Resize")
        im = Image.open(io.BytesIO(data))
        assert name == "sample-30x30.png" and im.format == "PNG" and im.size == (30, 30), (name, im.format, im.size)
        print(tag, "ok: Image Resizer refuses an empty width, then saves a GIF as a real PNG")

        # ---- Image Upscaler ----
        await open_tool("image-upscaler", FX / "quad.png")
        await expect(main.get_by_text("8 x 6 pixels becomes 16 x 12 pixels.")).to_be_visible()
        await main.get_by_role("button", name="4 times").click()
        await main.get_by_role("button", name="Blocks (pixel art)").click()
        await expect(main.get_by_label("Sharpen (0 to 200 percent)")).to_have_count(0)
        name, data, note = await result("Enlarge")
        im = Image.open(io.BytesIO(data)).convert("RGBA")
        assert name == "quad-4x.png" and im.size == (32, 24), (name, im.size)
        assert im.getpixel((15, 11)) == (255, 0, 0, 255) and im.getpixel((16, 11)) == (0, 255, 0, 255) and im.getpixel((15, 12)) == (0, 0, 255, 255), "blocks are not exact"
        print(tag, "ok: Image Upscaler 4 times in blocks repeats every pixel exactly")
        await open_tool("image-upscaler", big)
        await expect(main.get_by_text("1600 x 1200 pixels becomes 3200 x 2400 pixels.")).to_be_visible()
        await expect(main.get_by_role("img", name="Preview of the result")).to_be_visible()
        await main.get_by_role("heading", name="Options").locator("..").screenshot(path=str(OUT / f"{tag}-upscaler.png"))
        name, data, note = await result("Enlarge")
        im = Image.open(io.BytesIO(data))
        assert name == "big-2x.png" and im.size == (3200, 2400) and "sharpened 50%" in note and "no detail added" in note, (name, im.size, note)
        print(tag, "ok: Image Upscaler doubles a 1600 x 1200 picture with sharpening")

        # ---- Image Cropper ----
        await open_tool("image-cropper", big)
        status = main.get_by_role("status").filter(has_text="Picture:")
        await expect(status).to_contain_text("Picture: 1600 x 1200 pixels. Box: 1600 x 1200 pixels.")
        await main.get_by_role("group", name="Shape").get_by_role("button", name="1:1").click()
        await expect(status).to_contain_text("Box: 1200 x 1200 pixels.")
        await expect(main.get_by_label("Left", exact=True)).to_have_value("200")
        box = main.get_by_role("group", name="Crop box")
        b = await box.bounding_box()
        scale = 1200 / b["height"]  # picture pixels per screen pixel
        # Drag the bottom right corner 100 screen pixels up and left: the box shrinks and stays square.
        await page.mouse.move(b["x"] + b["width"] - 6, b["y"] + b["height"] - 6); await page.mouse.down()
        await page.mouse.move(b["x"] + b["width"] - 106, b["y"] + b["height"] - 106, steps=5); await page.mouse.up()
        want = round(1200 - 106 * scale)
        w = int(await main.get_by_label("Width", exact=True).input_value()); h = int(await main.get_by_label("Height", exact=True).input_value())
        assert abs(w - want) <= 3 and w == h, (w, h, want)
        # Drag the box itself to the far left: it stops at the edge.
        b = await box.bounding_box()
        await page.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2); await page.mouse.down()
        await page.mouse.move(2, b["y"] + b["height"] / 2, steps=8); await page.mouse.up()  # as far left as the window goes
        await expect(main.get_by_label("Left", exact=True)).to_have_value("0")
        await box.focus(); await page.keyboard.press("ArrowRight")
        await expect(main.get_by_label("Left", exact=True)).to_have_value("16")
        await page.keyboard.press("Shift+ArrowLeft")
        assert int(await main.get_by_label("Width", exact=True).input_value()) == w - 16
        await main.get_by_role("heading", name="Options").locator("..").screenshot(path=str(OUT / f"{tag}-cropper.png"))
        print(tag, f"ok: Image Cropper box drags, stops at the edge and follows the keyboard ({w} x {h})")
        await main.get_by_role("group", name="Shape").get_by_role("button", name="Free").click()
        await field("Width", "5000")
        await expect(status).to_contain_text("The box does not fit inside the picture.")
        await refused("Crop", "The crop box reaches past the right edge: the picture is 1600 pixels wide")
        for label, value in (("Left", "100"), ("Top", "50"), ("Width", "400"), ("Height", "300")): await field(label, value)
        name, data, note = await result("Crop")
        got = Image.open(io.BytesIO(data)).convert("RGB"); expected = Image.open(big).crop((100, 50, 500, 350))
        assert name == "big-cropped.png" and got.size == (400, 300) and got.tobytes() == expected.tobytes(), (name, got.size)
        assert "1600 x 1200 cut to 400 x 300" in note, note
        print(tag, "ok: Image Cropper saves exactly the typed box, pixel for pixel")
        assert not problems, problems
    except Exception:
        print("URL:", page.url); print((await page.locator("main").aria_snapshot())[:3000]); print(problems)
        await page.screenshot(path=str(OUT / f"{tag}-failure.png")); raise
    finally:
        await browser.close()

async def main():
    async with async_playwright() as p:
        only = sys.argv[1] if len(sys.argv) > 1 else ""
        if only in ("", "desktop"): await run(p, {"width": 1280, "height": 1800}, "desktop")
        if only in ("", "phone"): await run(p, {"width": 390, "height": 844}, "phone")
    print("all picture tool checks passed")

asyncio.run(main())
