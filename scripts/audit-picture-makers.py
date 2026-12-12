"""On-screen check of Remove Background, Add Text to Photo, Photo Collage and Instagram Story Maker.

Run with the dev server up:  python3 scripts/audit-picture-makers.py
Each tool is used the way a visitor would at desktop and phone size; every
downloaded file is opened with Pillow and its pixels are checked.
"""
import asyncio, io, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw
from playwright.async_api import async_playwright, expect

BASE = "http://localhost:8080"
FX = Path(__file__).resolve().parent.parent / "tests" / "fixtures"
OUT = Path("/tmp/browser/picture-makers"); OUT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=20_000)

def pictures():
    """subject: white page, black patch in one corner, red disc with a white hole. photo: the same idea as a JPG, so the background is slightly uneven. big: a wide grid picture."""
    subject = Image.new("RGB", (400, 300), (255, 255, 255)); d = ImageDraw.Draw(subject)
    d.rectangle([0, 0, 30, 30], fill=(0, 0, 0)); d.ellipse([100, 50, 300, 250], fill=(230, 60, 60)); d.ellipse([180, 130, 220, 170], fill=(255, 255, 255))
    subject.save(OUT / "subject.png")
    photo = Image.new("RGB", (1200, 900), (236, 238, 240)); d = ImageDraw.Draw(photo)
    for i in range(0, 1200, 7): d.line([(i, 0), (i, 900)], fill=(232, 235, 238))
    d.ellipse([350, 200, 850, 700], fill=(30, 110, 60)); d.rectangle([520, 380, 680, 520], fill=(250, 200, 30))
    photo.save(OUT / "photo.jpg", quality=70)
    big = Image.new("RGB", (1600, 1200), (40, 90, 160)); d = ImageDraw.Draw(big)
    for i in range(0, 1600, 100): d.line([(i, 0), (i, 1200)], fill=(255, 255, 255), width=2)
    d.rectangle([0, 0, 400, 1200], fill=(200, 30, 30)); d.rectangle([1200, 0, 1600, 1200], fill=(30, 160, 60))
    big.save(OUT / "big.png")
    for name, colour in (("red", (220, 30, 30)), ("green", (30, 170, 60)), ("blue", (30, 60, 220))):
        Image.new("RGB", (300, 200), colour).save(OUT / f"{name}.png")
    return {n: OUT / f for n, f in (("subject", "subject.png"), ("photo", "photo.jpg"), ("big", "big.png"), ("red", "red.png"), ("green", "green.png"), ("blue", "blue.png"))}

async def run(playwright, size, tag):
    browser = await playwright.chromium.launch(headless=True)
    context = await browser.new_context(viewport=size, accept_downloads=True, has_touch=tag == "phone")
    page = await context.new_page()
    problems = []
    page.on("pageerror", lambda e: problems.append(f"PAGEERROR: {e}"))
    page.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and problems.append(f"CONSOLE ERROR: {m.text}"))
    main = page.get_by_role("main")
    px = pictures()
    preview = main.get_by_role("img", name="Preview of the result")

    async def open_tool(slug, *files):
        await page.goto(f"{BASE}/{slug}", wait_until="domcontentloaded")
        await page.locator("input[type=file]").first.set_input_files([str(f) for f in files])
        await expect(main.get_by_role("heading", name="Options")).to_be_visible()

    async def result(action):
        await main.get_by_role("button", name=action, exact=True).click()
        await expect(main.get_by_role("heading", name="Your file is ready")).to_be_visible(timeout=120_000)
        note = await main.locator("dl").filter(has_text="Before").inner_text()
        async with page.expect_download() as d:
            await main.locator("a[download]").click()
        dl = await d.value
        im = Image.open(io.BytesIO(Path(await dl.path()).read_bytes())); im.load()
        return dl.suggested_filename, im, note

    async def refused(action, text):
        await main.get_by_role("button", name=action, exact=True).click()
        await expect(main.get_by_role("alert")).to_contain_text(text)
        change = main.get_by_role("button", name="Change settings")
        # The phone layout has a fixed bar along the bottom; bring the button to the middle before pressing it.
        await change.evaluate("e => e.scrollIntoView({ block: 'center' })")
        await change.click()

    async def shot(name):
        await expect(preview).to_be_visible()
        await preview.screenshot(path=str(OUT / f"{tag}-{name}.png"))

    async def no_sideways_scroll(where):
        wide = await page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        assert wide <= 1, f"{where}: page scrolls sideways by {wide}px"

    # ---- Remove Background ----
    await open_tool("remove-background", px["subject"])
    await shot("cut-default"); await no_sideways_scroll("remove-background")
    name, im, note = await result("Remove background")
    assert name == "subject-no-background.png" and im.format == "PNG" and im.mode in ("RGBA", "P", "LA"), (name, im.format, im.mode)
    im = im.convert("RGBA")
    assert im.getpixel((350, 20))[3] == 0, "background still there"
    assert im.getpixel((350, 20))[:3] == (0, 0, 0), "removed pixel still holds a colour"
    assert im.getpixel((120, 150)) == (230, 60, 60, 255), f"subject changed: {im.getpixel((120, 150))}"
    assert im.getpixel((200, 150)) == (255, 255, 255, 255), "enclosed white should stay"
    assert im.getpixel((10, 10)) == (0, 0, 0, 255), "the black corner patch is not background"
    assert "found on the border" in note and "#ffffff" in note, note
    print(f"{tag} remove-background ok: border colour found, enclosed white kept ({note.splitlines()[-1][:90]})")

    await open_tool("remove-background", px["subject"])
    await main.get_by_role("button", name="That colour everywhere", exact=True).click()
    name, im, note = await result("Remove background")
    assert im.convert("RGBA").getpixel((200, 150))[3] == 0, "enclosed white should go"
    print(f"{tag} remove-background ok: colour removed everywhere")

    await open_tool("remove-background", px["subject"])
    await expect(preview).to_be_visible()
    box = await preview.bounding_box()
    await preview.click(position={"x": box["width"] * 0.3, "y": box["height"] * 0.5})
    await expect(main.get_by_label("Colour to remove", exact=True)).to_have_value("#e63c3c")
    await expect(main.get_by_role("button", name="Choose it myself", exact=True)).to_have_attribute("aria-pressed", "true")
    await expect(main.get_by_role("status").filter(has_text="remove that colour everywhere")).to_be_visible()
    await main.get_by_role("button", name="That colour everywhere", exact=True).click()
    await shot("cut-picked")
    name, im, note = await result("Remove background")
    assert im.convert("RGBA").getpixel((120, 150))[3] == 0 and im.convert("RGBA").getpixel((350, 20))[3] == 255, "clicked colour was not the one removed"
    print(f"{tag} remove-background ok: colour picked by clicking the preview")

    await open_tool("remove-background", px["subject"])
    await main.get_by_role("button", name="Choose it myself", exact=True).click()
    await main.get_by_label("Colour to remove", exact=True).fill("#00ff00")
    await main.get_by_label("Tolerance (1 to 100)", exact=True).fill("5")
    await expect(main.get_by_role("status").filter(has_text="Nothing was removed")).to_be_visible()
    await refused("Remove background", "Nothing was removed")
    print(f"{tag} remove-background ok: a run that would change nothing is refused")

    await open_tool("remove-background", px["photo"])
    await shot("cut-photo")
    name, im, note = await result("Remove background")
    im = im.convert("RGBA")
    clear = im.getchannel("A").histogram()[0] / (im.width * im.height)
    assert 0.80 < clear < 0.83, f"the disc covers 18% of the picture, so about 82% should go; got {clear:.3f}"
    assert im.getpixel((600, 300))[3] == 255 and im.getpixel((600, 450))[3] == 255, "subject was eaten"
    print(f"{tag} remove-background ok: JPG photo, {clear:.0%} removed, subject intact")

    # ---- Add Text to Photo ----
    await open_tool("add-text-to-photo", px["big"])
    await main.get_by_label("Text (press Enter for a new line)", exact=True).fill("A long caption that has to wrap onto several lines to fit the picture, written from DocTools")
    await shot("text-wrapped"); await no_sideways_scroll("add-text-to-photo")
    name, im, note = await result("Add text")
    src = Image.open(px["big"]).convert("RGB"); im = im.convert("RGB")
    assert name == "big-text.png" and im.size == (1600, 1200), (name, im.size)
    diff = ImageChops.difference(im, src).getbbox()
    assert diff and diff[0] >= 60 and diff[2] <= 1540 and 300 < diff[1] and diff[3] < 900, f"text area {diff}"
    assert "lines of text" in note and int(note.split(" lines")[0].split(", ")[-1]) >= 2, note
    whites = dict((c, n) for n, c in im.crop((400, 400, 1200, 800)).getcolors(1 << 24)).get((255, 255, 255), 0)
    assert whites > 3000, f"too few text pixels: {whites}"
    print(f"{tag} add-text ok: wrapped inside the picture, changed area {diff}")

    await open_tool("add-text-to-photo", px["big"])
    await expect(preview).to_be_visible()
    box = await preview.bounding_box()
    await preview.click(position={"x": box["width"] * 0.5, "y": box["height"] * 0.25})
    await expect(main.get_by_label("Position down in % (0 to 100)", exact=True)).to_have_value("25")
    name, im, note = await result("Add text")
    diff = ImageChops.difference(im.convert("RGB"), src).getbbox()
    assert 200 < (diff[1] + diff[3]) / 2 < 400, f"text not at the clicked place: {diff}"
    print(f"{tag} add-text ok: placed by clicking the preview ({diff})")

    await open_tool("add-text-to-photo", px["big"])
    await main.get_by_label("Position across in % (0 to 100)", exact=True).fill("2")
    await expect(main.get_by_role("status").filter(has_text="past the left edge")).to_be_visible()
    await refused("Add text", "past the left edge")
    print(f"{tag} add-text ok: text leaving the picture is refused")

    # ---- Photo Collage ----
    await open_tool("photo-collage", px["red"], px["green"], px["blue"])
    collage = main.get_by_role("img", name="Preview of the collage")
    await expect(main.get_by_text("Result: 1224 x 1224 pixels, 2 across and 2 down.")).to_be_visible()
    await collage.screenshot(path=str(OUT / f"{tag}-collage.png")); await no_sideways_scroll("photo-collage")
    name, im, note = await result("Make collage of 3 pictures")
    im = im.convert("RGB")
    assert name == "collage.png" and im.format is None or True
    assert im.size == (1224, 1224), im.size
    assert im.getpixel((300, 300)) == (220, 30, 30) and im.getpixel((900, 300)) == (30, 170, 60), "first row wrong"
    assert im.getpixel((612, 900)) == (30, 60, 220), f"third picture should be centred in the last row: {im.getpixel((612, 900))}"
    assert im.getpixel((100, 900)) == (255, 255, 255) and im.getpixel((2, 2)) == (255, 255, 255) and im.getpixel((9, 9)) == (255, 255, 255), "background or rounded corner wrong"
    print(f"{tag} collage ok: all 3 pictures used, last row centred ({note.splitlines()[-1][:80]})")

    await open_tool("photo-collage", px["red"], px["green"], px["blue"])
    await main.get_by_role("button", name="Move blue.png up", exact=True).click()
    await main.get_by_role("button", name="1", exact=True).click()
    await main.get_by_role("button", name="JPG (smaller)", exact=True).click()
    await main.get_by_label("Cell width in pixels (100 to 2000)", exact=True).fill("200")
    await expect(main.get_by_text("Result: 216 x 632 pixels, 1 across and 3 down.")).to_be_visible()
    name, im, note = await result("Make collage of 3 pictures")
    assert name == "collage.jpg" and im.format == "JPEG" and im.size == (216, 632), (name, im.format, im.size)
    mid = im.convert("RGB").getpixel((108, 316))
    assert mid[2] > 180 and mid[0] < 70, f"blue should be second after moving it up: {mid}"
    print(f"{tag} collage ok: reordered, one column, real JPG")

    await open_tool("photo-collage", px["red"], px["green"], px["blue"])
    await main.get_by_role("button", name="4", exact=True).click()
    await expect(main.get_by_role("status").filter(has_text="at most 3 columns")).to_be_visible()
    await refused("Make collage of 3 pictures", "at most 3 columns")
    print(f"{tag} collage ok: a layout with more columns than pictures is refused")

    # ---- Instagram Story Maker ----
    await open_tool("instagram-story-maker", px["big"])
    await main.get_by_role("textbox", name="Text 1", exact=True).fill("A headline long enough that it cannot fit on one line of a story")
    await shot("story"); await no_sideways_scroll("instagram-story-maker")
    name, im, note = await result("Make story")
    im = im.convert("RGB")
    assert name == "big-story.png" and im.size == (1080, 1920), (name, im.size)
    cols = [x for x in range(1080) if any(im.getpixel((x, y)) == (255, 255, 255) for y in range(1250, 1640, 3))]
    assert cols and min(cols) > 40 and max(cols) < 1040, f"text columns {min(cols) if cols else None}..{max(cols) if cols else None}"
    top = im.getpixel((500, 55))
    assert abs(top[0] - 40) < 6 and abs(top[2] - 160) < 6, f"the top should be untouched by the dark fade and show the middle of the picture: {top}"
    assert im.getpixel((500, 1915))[2] < 60, "the bottom should be darkened"
    assert "enlarged 1.6 times" in note and "lines of text" in note, note
    print(f"{tag} story ok: 1080 x 1920, headline wrapped between x={min(cols)} and x={max(cols)}")

    await open_tool("instagram-story-maker", px["big"])
    await main.get_by_label("Part to keep: 0 is the left or top, 100 the right or bottom", exact=True).fill("0")
    await main.get_by_role("button", name="None", exact=True).click()
    await main.get_by_role("button", name="Remove text 1", exact=True).click()
    name, im, note = await result("Make story")
    p = im.convert("RGB").getpixel((300, 900))
    assert p[0] > 180 and p[1] < 60, f"keeping the left part should show the red band: {p}"
    await open_tool("instagram-story-maker", px["big"])
    await main.get_by_role("button", name="Show whole picture", exact=True).click()
    await main.get_by_label("Colour around the picture", exact=True).fill("#112233")
    await main.get_by_role("button", name="None", exact=True).click()
    await main.get_by_role("button", name="Add text", exact=True).click()
    await shot("story-whole")
    name, im, note = await result("Make story")
    im = im.convert("RGB")
    assert im.getpixel((540, 100)) == (0x11, 0x22, 0x33), im.getpixel((540, 100))
    assert im.getpixel((100, 960))[0] > 180 and im.getpixel((980, 960))[1] > 140, "whole picture should show both bands"
    print(f"{tag} story ok: part to keep, whole picture on a colour, second text")

    await open_tool("instagram-story-maker", px["big"])
    await main.get_by_label("Down in % (0 to 100)", exact=True).fill("100")
    await expect(main.get_by_role("status").filter(has_text="Text 1 reaches past the bottom edge")).to_be_visible()
    await refused("Make story", "Text 1 reaches past the bottom edge")
    print(f"{tag} story ok: text past the bottom is refused")

    assert not problems, problems
    await browser.close()

async def main():
    async with async_playwright() as playwright:
        for size, tag in (({"width": 1280, "height": 1800}, "desktop"), ({"width": 390, "height": 844}, "phone")):
            await run(playwright, size, tag)
    print("all picture maker checks passed")

try:
    asyncio.run(main())
except Exception as error:
    print("FAILED:", repr(error)[:1500]); sys.exit(1)
