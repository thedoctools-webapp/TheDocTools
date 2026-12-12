"""On-screen check of Annotate PDF, PDF Markup, Fill PDF Forms and Create Fillable PDF.

Run with the dev server up:  python3 scripts/audit-pdf-notes-forms.py
Each tool is used the way a visitor would at desktop and phone size; every
downloaded PDF is opened with pypdf and its comments, text and form fields are read back.
"""
import asyncio, io, sys
from pathlib import Path
from pypdf import PdfReader
from playwright.async_api import async_playwright, expect

BASE = "http://localhost:8080"
FX = Path(__file__).resolve().parent.parent / "tests" / "fixtures"
OUT = Path("/tmp/browser/pdf-notes-forms"); OUT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=20_000)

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

    async def open_tool(slug, file):
        await page.goto(f"{BASE}/{slug}", wait_until="domcontentloaded")
        await page.locator("input[type=file]").first.set_input_files(str(FX / file))
        await expect(main.get_by_role("heading", name="Options")).to_be_visible()

    async def press(name):
        button = main.get_by_role("button", name=name, exact=True)
        await button.evaluate("el => el.scrollIntoView({ block: 'center' })")
        await button.click()

    async def download(link=None):
        async with page.expect_download() as d:
            await (link or main.locator("a[download]")).click()
        got = await d.value
        return got.suggested_filename, PdfReader(io.BytesIO(Path(await got.path()).read_bytes()))

    async def result(action):
        await press(action)
        await expect(main.get_by_role("heading", name="Your file is ready")).to_be_visible(timeout=60_000)
        note = await main.locator("dl").filter(has_text="Before").inner_text()
        name, pdf = await download()
        return name, pdf, note

    async def refused(action, text):
        await press(action)
        box = main.get_by_role("alert").filter(has_text="That didn't work")
        await expect(box).to_contain_text(text)
        await box.get_by_role("button", name="Change settings").click()
        await expect(main.get_by_role("heading", name="Options")).to_be_visible()

    async def no_sideways_scroll(where):
        wide = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        assert wide <= 1, f"{where}: page scrolls sideways by {wide}px"

    try:
        # Annotate PDF
        await open_tool("annotate-pdf", "sample.pdf")
        await refused("Add comment", "Type the comment to add.")
        await main.get_by_label("Comment", exact=True).fill("Привет 👋 please check this")
        await main.get_by_label("Your name (optional, shown with the comment)").fill("Zoë")
        await main.get_by_role("button", name="Some pages").click()
        await main.get_by_label("Page numbers").fill("9")
        await refused("Add comment", "this PDF has only 3 pages")
        await expect(main.get_by_label("Comment", exact=True)).to_have_value("Привет 👋 please check this")
        await main.get_by_label("Page numbers").fill("1, 3")
        await main.get_by_role("button", name="Bottom left").click()
        await no_sideways_scroll("annotate options")
        name, pdf, note = await result("Add comment")
        assert name == "annotated_sample.pdf", name
        notes = [[a.get_object() for a in (p.get("/Annots") or [])] for p in pdf.pages]
        assert [len(n) for n in notes] == [1, 0, 1], [len(n) for n in notes]
        first = notes[0][0]
        assert first["/Subtype"] == "/Text" and first["/Contents"] == "Привет 👋 please check this" and first["/T"] == "Zoë", first
        assert [round(float(v)) for v in first["/Rect"]] == [24, 24, 44, 44], first["/Rect"]
        assert "2 pages of 3" in note, note
        assert "sample page 1" in pdf.pages[0].extract_text()
        ok("Annotate PDF: comment in any language on pages 1 and 3 only, bottom left, page text untouched; refusals return to the settings with the text kept")

        # PDF Markup
        await open_tool("pdf-markup-tool", "sample.pdf")
        await main.get_by_label("Note", exact=True).fill("Проверьте итог")
        await refused("Print note on PDF", 'cannot be printed: "П"')
        await main.get_by_label("Note", exact=True).fill("Please check the totals before Friday.\nThanks, Zoë")
        await main.get_by_label("Text size in points (6 to 36)").fill("80")
        await refused("Print note on PDF", "between 6 and 36")
        await main.get_by_label("Text size in points (6 to 36)").fill("12")
        await main.get_by_role("button", name="Top left").click()
        await no_sideways_scroll("markup options")
        name, pdf, note = await result("Print note on PDF")
        assert name == "markup_sample.pdf", name
        for p in pdf.pages:
            text = " ".join(p.extract_text().split())
            assert "Please check the totals" in text and "Thanks, Zoë" in text, text
        assert "3 pages of 3" in note, note
        ok("PDF Markup: note printed on all 3 pages; other alphabets and an out-of-range size are refused by name")

        # Fill PDF Forms
        await open_tool("fill-pdf-forms", "form.pdf")
        await expect(main.get_by_text("7 fields found, 6 can be filled in.")).to_be_visible()
        await expect(main.get_by_label("reference")).to_be_disabled()
        await main.get_by_label("Your name").fill("Alexandria")
        await refused("Fill in form", '"Your name" takes at most 8 characters; the answer has 10.')
        await expect(main.get_by_label("Your name")).to_have_value("Alexandria")
        await main.get_by_label("Your name").fill("Zoë")
        await main.get_by_label("notes").fill("Line one\nLine two")
        await main.get_by_label("agree").check()
        await main.get_by_role("group", name="size").get_by_label("Large").check()
        await main.get_by_label("country").select_option("Japan")
        await main.get_by_role("group", name="days (choose any)").get_by_label("Mon").check()
        await main.get_by_role("group", name="days (choose any)").get_by_label("Wed").check()
        await no_sideways_scroll("fill options")
        name, pdf, note = await result("Fill in form")
        assert name == "filled_form.pdf", name
        fields = pdf.get_fields()
        got = {k: v.get("/V") for k, v in fields.items()}
        assert got["person.name"] == "Zoë" and got["notes"] == "Line one\nLine two" and got["agree"] == "/Yes" and got["country"] == "Japan" and got["reference"] == "A-17", got
        assert got["size"] == "/1" and list(got["days"]) == ["Mon", "Wed"], got
        assert "6 fields of 7 changed" in note and "stays fillable" in note, note
        ok("Fill PDF Forms: text, lines, tick box, choice, dropdown and list written; locked field shown disabled; a too-long answer is refused and kept for editing")

        await open_tool("fill-pdf-forms", "form.pdf")
        await main.get_by_label("Your name").fill("Sam")
        await main.get_by_role("button", name="Flatten (final copy)").click()
        name, pdf, note = await result("Fill in and flatten")
        assert not pdf.get_fields(), pdf.get_fields()
        assert "Sam" in pdf.pages[0].extract_text() and "A-17" in pdf.pages[1].extract_text()
        assert all(not p.get("/Annots") for p in pdf.pages)
        ok("Fill PDF Forms: flattened copy has no fields and shows the answers as page text")

        await open_tool("fill-pdf-forms", "sample.pdf")
        await expect(main.get_by_role("alert").filter(has_text="no fillable form fields")).to_be_visible()
        ok("Fill PDF Forms: a PDF without fields says so")

        # Create Fillable PDF
        await page.goto(f"{BASE}/create-fillable-pdf", wait_until="domcontentloaded")
        await main.get_by_label("Form title (optional)").fill("Club sign-up")
        await press("Add a question")
        await press("Create form")
        await expect(main.get_by_role("alert")).to_contain_text("Question 3 has no label")
        await main.get_by_label("Question 3 label").fill("Country")
        await main.get_by_label("Type").nth(2).select_option("dropdown")
        await press("Create form")
        await expect(main.get_by_role("alert")).to_contain_text("needs at least 2 options")
        await main.get_by_label("Options, one per line").fill("France\nJapan\nPeru")
        await press("Add a question")
        await main.get_by_label("Question 4 label").fill("I agree to the rules")
        await main.get_by_label("Type").nth(3).select_option("checkbox")
        await main.get_by_role("button", name="Move question 4 up").click()
        await expect(main.get_by_label("Question 3 label")).to_have_value("I agree to the rules")
        await no_sideways_scroll("create form")
        await press("Create form")
        await expect(main.get_by_role("heading", name="Your form is ready")).to_be_visible()
        await expect(main.get_by_role("status").filter(has_text="4 fillable fields on 1 page, A4.")).to_be_visible()
        name, pdf = await download()
        assert name == "fillable-form.pdf", name
        fields = pdf.get_fields()
        assert list(fields) == ["full_name", "email", "i_agree_to_the_rules", "country"], list(fields)
        assert fields["country"]["/FT"] == "/Ch" and fields["i_agree_to_the_rules"]["/FT"] == "/Btn" and fields["full_name"]["/FT"] == "/Tx"
        text = pdf.pages[0].extract_text()
        assert "Club sign-up" in text and "Full name *" in text and "Country" in text, text
        await press("Change the form")
        await expect(main.get_by_label("Form title (optional)")).to_have_value("Club sign-up")
        ok("Create Fillable PDF: empty label and missing options refused by question; four real fields created in the order shown; the form can be changed again")

        assert not problems, problems
        ok("no page errors")
    except Exception:
        print(f"[{tag}] URL:", page.url)
        print(await page.locator("body").aria_snapshot())
        await page.screenshot(path=str(OUT / f"failure-{tag}.png"))
        raise
    finally:
        await browser.close()
    return done

async def main():
    async with async_playwright() as playwright:
        total = await run(playwright, {"width": 1280, "height": 1800}, "desktop")
        total += await run(playwright, {"width": 390, "height": 844}, "phone")
    print(f"ALL OK: {total} checks")

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except Exception as e:
        print("FAILED:", repr(e)[:2000]); sys.exit(1)
