"""Checks that pictures saved by the converters really are the type their name says.

Run with the dev server up:  python3 scripts/audit-picture-file-types.py
Opens the Image Converter for each output type, the JPG to WebP page and the
Image Resizer with a GIF, downloads the result and opens it with Pillow.
"""
import asyncio, io, struct, sys
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright, expect

BASE = "http://localhost:8080"
FX = Path(__file__).resolve().parent.parent / "tests" / "fixtures"
expect.set_options(timeout=20_000)
WANT = {"JPG": ("JPEG", ".jpg"), "PNG": ("PNG", ".png"), "WEBP": ("WEBP", ".webp"), "GIF": ("GIF", ".gif"), "BMP": ("BMP", ".bmp"), "ICO": ("ICO", ".ico")}

async def saved(page, click):
    async with page.expect_download() as d:
        await click()
    dl = await d.value
    return dl.suggested_filename, Path(await dl.path()).read_bytes()

async def run(playwright, size, tag):
    browser = await playwright.chromium.launch(headless=True)
    context = await browser.new_context(viewport=size, accept_downloads=True)
    page = await context.new_page()
    page.on("pageerror", lambda e: print("PAGEERROR:", e))
    try:
        for label, (fmt, ext) in WANT.items():
            await page.goto(f"{BASE}/image-converter", wait_until="domcontentloaded")
            await page.locator("input[type=file]").first.set_input_files(str(FX / "gradient.png"))
            await page.get_by_role("combobox").first.click()
            await page.get_by_role("option", name=label, exact=True).click()
            await page.get_by_role("button", name=f"Convert to {label}", exact=True).click()
            name, data = await saved(page, lambda: page.get_by_role("button", name="Download file").click())
            im = Image.open(io.BytesIO(data)); im.load()
            assert name == "gradient" + ext, name
            assert im.format == fmt and im.size == (64, 48), (label, im.format, im.size)
            if fmt in ("PNG", "BMP"):
                assert im.convert("RGB").getpixel((32, 24)) == (128, 120, 112), im.convert("RGB").getpixel((32, 24))
            if fmt == "ICO":
                assert struct.unpack("<HHH", data[:6]) == (0, 1, 1) and data[22:26] == b"\x89PNG"
            print(tag, f"ok: Image Converter {label} is a real {fmt} named {name}")

        await page.goto(f"{BASE}/jpg-to-webp", wait_until="domcontentloaded")
        await page.locator("input[type=file]").first.set_input_files(str(FX / "sample.jpg"))
        await page.get_by_role("button", name="Convert to WEBP", exact=True).click()
        name, data = await saved(page, lambda: page.get_by_role("button", name="Download sample.jpg").click())
        assert name == "sample.webp" and data[:4] == b"RIFF" and data[8:12] == b"WEBP", (name, data[:12])
        print(tag, "ok: JPG to WebP saves a real WebP")

        await page.goto(f"{BASE}/image-resizer", wait_until="domcontentloaded")
        await page.locator("input[type=file]").first.set_input_files(str(FX / "sample.gif"))
        name, data = await saved(page, lambda: page.get_by_role("button", name="Resize & Download").click())
        im = Image.open(io.BytesIO(data))
        assert name.endswith(".png") and im.format == "PNG", (name, im.format)
        print(tag, f"ok: Image Resizer saves a resized GIF as a real PNG named {name}")
    except Exception:
        print("URL:", page.url); print((await page.locator("main").aria_snapshot())[:2500]); raise
    finally:
        await browser.close()

async def main():
    async with async_playwright() as p:
        await run(p, {"width": 1280, "height": 1800}, "desktop")
        await run(p, {"width": 390, "height": 844}, "phone")
    print("all picture file type checks passed")

asyncio.run(main())
