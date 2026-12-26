"""On-screen check of Text to Speech and Speech to Text.

Run with the dev server up:  python3 scripts/audit-speech-tools.py
A test browser has no voices and no microphone, so the browser's speech features are replaced by
stand-ins that record what the page asks of them. Everything else is the real page, at desktop and phone size.
"""
import asyncio, sys
from pathlib import Path
from playwright.async_api import async_playwright, expect

BASE = "http://localhost:8080"
OUT = Path("/tmp/browser/speech-tools"); OUT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=20_000)

STAND_INS = """
window.__spoken = []; window.__cancelled = 0;
window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.rate = 1; this.pitch = 1; } };
(() => {
  const voices = [
    { name: "Device Anna", lang: "de-DE", localService: true, default: true, voiceURI: "anna" },
    { name: "Cloud Bob", lang: "en-US", localService: false, default: false, voiceURI: "bob" },
  ];
  const listeners = [];
  const synth = {
    getVoices() { return window.__voicesReady ? voices : []; },
    addEventListener(name, fn) { listeners.push(fn); }, removeEventListener() {},
    speak(u) { window.__spoken.push({ text: u.text, rate: u.rate, pitch: u.pitch, voice: u.voice ? u.voice.name : null }); window.__current = u; },
    cancel() { window.__cancelled++; window.__current = null; },
    pause() { window.__paused = true; }, resume() { window.__paused = false; },
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  window.__voicesLater = () => { window.__voicesReady = true; listeners.forEach((fn) => fn()); };
  window.__finish = () => { const u = window.__current; window.__current = null; if (u && u.onend) u.onend(); };
})();
window.__sessions = 0; window.__aborted = 0;
window.webkitSpeechRecognition = window.SpeechRecognition = class {
  constructor() { window.__rec = this; window.__sessions++; }
  start() { this.started = true; }
  stop() { if (this.onend) this.onend(); }
  abort() { window.__aborted++; }
};
window.__say = (results) => window.__rec.onresult({ results: results.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: f })) });
"""
NONE = "window.SpeechSynthesisUtterance = undefined; window.webkitSpeechRecognition = undefined; window.SpeechRecognition = undefined;"

async def run(playwright, size, tag):
    browser = await playwright.chromium.launch(headless=True)
    context = await browser.new_context(viewport=size, accept_downloads=True)
    await context.add_init_script(STAND_INS)
    page = await context.new_page()
    problems = []
    page.on("pageerror", lambda e: problems.append(f"PAGEERROR: {e}"))
    page.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and "[schema]" not in m.text and problems.append(f"CONSOLE ERROR: {m.text}"))
    main = page.get_by_role("main")
    js = page.evaluate

    async def press(name):
        button = main.get_by_role("button", name=name, exact=True)
        await button.evaluate("e => e.scrollIntoView({ block: 'center' })")  # clear of the phone layout's fixed bottom bar
        await button.click()

    # ---- Text to Speech ----
    await page.goto(f"{BASE}/text-to-speech", wait_until="domcontentloaded")
    voice = main.get_by_label("Voice", exact=True)
    await expect(voice).to_be_visible()
    await expect(voice.locator("option")).to_have_count(1)
    await expect(main.get_by_text("Runs in your browser | no signup", exact=True)).to_be_visible()
    await expect(page.get_by_text("no upload, no signup")).to_have_count(0)
    await expect(page.get_by_text("No uploads, no tracking of file content")).to_have_count(0)
    await js("window.__voicesLater()")
    await expect(voice.locator("option")).to_have_text(["Browser default (Device Anna)", "Device Anna (de-DE)", "Cloud Bob (en-US) | online"])
    await expect(main.get_by_role("note")).to_contain_text("Device Anna is stored on this device")
    print(f"{tag} text-to-speech ok: voices that arrive late are listed, and the page drops its no-upload wording")

    await voice.select_option(label="Cloud Bob (en-US) | online")
    await expect(main.get_by_role("note")).to_contain_text("Cloud Bob is an online voice: your browser sends the text")
    await main.get_by_label("Text to read aloud", exact=True).fill("First sentence here. Second one follows! And a third?")
    await main.get_by_label("Speed (0.5 to 2)", exact=True).fill("1.5")
    await press("Read aloud")
    await expect(main.get_by_text("Reading part 1 of 3")).to_be_visible()
    assert await js("window.__spoken") == [{"text": "First sentence here.", "rate": 1.5, "pitch": 1, "voice": "Cloud Bob"}], await js("window.__spoken")
    await js("window.__finish()")
    await expect(main.get_by_text("Reading part 2 of 3")).to_be_visible()
    await expect(main.get_by_role("region", name="Now reading")).to_contain_text("Second one follows!")
    await main.get_by_role("region", name="Now reading").screenshot(path=str(OUT / f"{tag}-reading.png"))
    await press("Pause")
    await expect(main.get_by_text("Paused at part 2 of 3")).to_be_visible()
    assert await js("window.__paused") is True
    await press("Resume")
    assert await js("window.__paused") is False
    await js("window.__finish()"); await js("window.__finish()")
    await expect(main.get_by_role("button", name="Read aloud", exact=True)).to_be_visible()
    assert [s["text"] for s in await js("window.__spoken")] == ["First sentence here.", "Second one follows!", "And a third?"]
    print(f"{tag} text-to-speech ok: read part by part with the chosen voice and speed, pause and resume")

    await press("Read aloud")
    before = await js("window.__cancelled")
    await press("Stop")
    assert await js("window.__cancelled") == before + 1
    await js("window.__finish()")
    assert len(await js("window.__spoken")) == 4, "a stopped run must not go on to the next part"
    await main.get_by_label("Speed (0.5 to 2)", exact=True).fill("3")
    await press("Read aloud")
    await expect(main.get_by_role("alert")).to_contain_text("Speed: use a number from 0.5 to 2")
    assert len(await js("window.__spoken")) == 4
    await main.get_by_label("Speed (0.5 to 2)", exact=True).fill("1")
    await press("Read aloud")
    before = await js("window.__cancelled")
    await main.get_by_role("link", name="Back to all tools").click()
    await expect(page).not_to_have_url(f"{BASE}/text-to-speech")
    await page.wait_for_function("n => window.__cancelled > n", arg=before)  # speech must stop when the page is left
    print(f"{tag} text-to-speech ok: stop, refused speed, and speech ends on leaving the page")

    # ---- Speech to Text ----
    await page.goto(f"{BASE}/speech-to-text", wait_until="domcontentloaded")
    await expect(main.get_by_role("note")).to_contain_text("Chrome sends it to Google")
    await expect(main.get_by_text("Runs in your browser | no signup", exact=True)).to_be_visible()
    await expect(page.get_by_text("No uploads, no tracking of file content")).to_have_count(0)
    assert await js("window.__sessions") == 0, "nothing may listen before the button is pressed"
    await main.get_by_label("Language you will speak", exact=True).select_option(label="German")
    await press("Start listening")
    await expect(main.get_by_text("Listening. The microphone is on.")).to_be_visible()
    assert await js("[window.__rec.lang, window.__rec.started, window.__rec.continuous, window.__rec.interimResults]") == ["de-DE", True, True, True]
    box = main.get_by_label("Text", exact=True)
    await js("window.__say([['hello wor', false]])")
    await expect(main.get_by_label("Words still being worked out")).to_have_text("hello wor")
    await expect(box).to_have_value("")
    await js("window.__say([['hello world', true], ['how', false]])")
    await expect(box).to_have_value("hello world")
    await box.fill("Hello world.")
    await js("window.__say([['hello world', true], ['how are you', true]])")
    await expect(box).to_have_value("Hello world. how are you")
    print(f"{tag} speech-to-text ok: chosen language used, unfinished words kept apart, a correction typed while listening is kept")

    await js("window.__rec.onend()")
    await expect(main.get_by_text("Listening. The microphone is on.")).to_be_visible()
    assert await js("window.__sessions") == 2, "a session ended by the browser should be restarted"
    await js("window.__say([['after a pause', true]])")
    await expect(box).to_have_value("Hello world. how are you after a pause")
    await js("window.__rec.onerror({ error: 'no-speech' })")
    await expect(main.get_by_role("alert")).to_contain_text("Nothing was heard")
    await expect(main.get_by_text("Listening. The microphone is on.")).to_be_visible()
    await js("window.__rec.onerror({ error: 'not-allowed' }); window.__rec.onend()")
    await expect(main.get_by_role("alert")).to_contain_text("The microphone is blocked for this page")
    await expect(main.get_by_role("button", name="Start listening", exact=True)).to_be_visible()
    assert await js("window.__sessions") == 2, "a blocked microphone must not be retried in a loop"
    print(f"{tag} speech-to-text ok: goes on after a pause, explains errors, stops when the microphone is blocked")

    await press("Start listening")
    await press("Stop listening")
    await expect(main.get_by_role("button", name="Start listening", exact=True)).to_be_visible()
    assert await js("window.__sessions") == 3
    async with page.expect_download() as d:
        await press("Download transcript.txt")
    dl = await d.value
    assert dl.suggested_filename == "transcript.txt" and Path(await dl.path()).read_text() == "Hello world. how are you after a pause"
    await press("Start listening")
    await main.get_by_role("link", name="Back to all tools").click()
    await expect(page).not_to_have_url(f"{BASE}/speech-to-text")
    await page.wait_for_function("() => window.__aborted === 1")  # the microphone must be released when the page is left
    wide = await js("document.documentElement.scrollWidth - window.innerWidth")
    assert wide <= 1, f"page scrolls sideways by {wide}px"
    print(f"{tag} speech-to-text ok: stop, download, and the microphone is released on leaving the page")
    assert not problems, problems
    await context.close()

    # ---- a browser without speech features ----
    context = await browser.new_context(viewport=size)
    await context.add_init_script(NONE)
    page = await context.new_page()
    main = page.get_by_role("main")
    await page.goto(f"{BASE}/text-to-speech", wait_until="domcontentloaded")
    await expect(main.get_by_role("alert")).to_contain_text("This browser has no speech feature")
    await expect(main.get_by_role("button", name="Read aloud")).to_have_count(0)
    await page.goto(f"{BASE}/speech-to-text", wait_until="domcontentloaded")
    await expect(main.get_by_role("alert")).to_contain_text("This browser has no speech recognition")
    await expect(main.get_by_role("button", name="Start listening")).to_have_count(0)
    print(f"{tag} both ok: a browser without speech features gets a plain message instead of dead buttons")
    await browser.close()

async def main():
    async with async_playwright() as playwright:
        for size, tag in (({"width": 1280, "height": 1800}, "desktop"), ({"width": 390, "height": 844}, "phone")):
            await run(playwright, size, tag)
    print("all speech tool checks passed")

try:
    asyncio.run(main())
except Exception as error:
    print("FAILED:", repr(error)[:1800]); sys.exit(1)
