# The six on-device converters driven in a real Mozilla Firefox (headless) through geckodriver.
#   nix shell nixpkgs#firefox -c python3 scripts/audit-firefox-converters.py     (needs: pip install selenium)
# Each tool converts a real file, the saved download is opened with another program, and the multi-language
# files are converted too. Firefox is not the browser the other audits use, so this is the cross-browser check.
import glob, os, re, shutil, subprocess, sys, time, zipfile
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service
from selenium.webdriver.support.ui import WebDriverWait

BASE = os.environ.get("BASE", "http://localhost:8080")
FIX = os.path.abspath("tests/fixtures") + "/"
DOWN = "/tmp/aud/ff/"
shutil.rmtree(DOWN, ignore_errors=True); os.makedirs(DOWN)

def text_of(path):
    return re.sub(r"\s+", "", subprocess.run(["pdftotext", path, "-"], capture_output=True, text=True).stdout)
def docx_text(path):
    return zipfile.ZipFile(path).read("word/document.xml").decode("utf-8")

LANG = ["테스트", "测试", "テスト", "שלום", "परीक्षण", "Ελληνικά"]
RUNS = [
    ("word-to-pdf", "Word to PDF", "report.docx", "Convert to PDF", True, lambda t: "QuarterlyReport" in t and "HEADERMARK" in t and "Zażółć" in t),
    ("ppt-to-pdf", "PowerPoint to PDF", "slides.pptx", "Convert to PDF", True, lambda t: "LaunchPlan" in t and "Approvedbox" in t and "日本語" in t),
    ("excel-to-pdf", "Excel to PDF", "book.xlsx", "Convert to PDF", False, lambda t: "Salesledger2026" in t and "12.50EUR" in t),
    ("html-to-pdf", "HTML to PDF", "styled.html", "Convert to PDF", False, lambda t: "BANNERMARK" in t and "HIDDENMARK" not in t),
    ("email-to-pdf", "Email to PDF", "invoice.eml", "Convert to PDF", False, lambda t: "Invoice1042forOctober" in t and "AnnaMüller" in t),
    ("pdf-to-word", "PDF to Word", "report.pdf", "Convert to Word", False, lambda t: "Quarterly Report" in t and "<w:tbl>" in t),
    ("word-to-pdf", "Word to PDF", "languages.docx", "Convert to PDF", False, lambda t: all(w in t for w in LANG)),
    ("ppt-to-pdf", "PowerPoint to PDF", "languages.pptx", "Convert to PDF", False, lambda t: all(w in t for w in LANG)),
    ("excel-to-pdf", "Excel to PDF", "languages.xlsx", "Convert to PDF", False, lambda t: all(w in t for w in LANG)),
    ("html-to-pdf", "HTML to PDF", "languages.html", "Convert to PDF", False, lambda t: all(w in t for w in LANG)),
    ("email-to-pdf", "Email to PDF", "languages.eml", "Convert to PDF", False, lambda t: all(w in t for w in LANG)),
    ("pdf-to-word", "PDF to Word", "languages.pdf", "Convert to Word", False, lambda t: "테스트" in t and "<w:bidi/>" in t),
]

def button(driver, name):
    try:
        return [b for b in driver.find_elements(By.TAG_NAME, "button") if b.text.strip() == name and b.is_displayed()]
    except Exception:
        return []  # the page redrew while it was being read; the caller looks again

def press(driver, find, tries=6):
    """Clicks what `find` returns, finding it again when the page redrew it in between."""
    for n in range(tries):
        try:
            driver.execute_script("arguments[0].scrollIntoView({block: 'center'}); arguments[0].click();", find()[0])
            return
        except Exception:
            if n == tries - 1: raise
            time.sleep(0.3)

def main():
    options = Options()
    options.add_argument("-headless")
    options.set_preference("browser.download.folderList", 2)
    options.set_preference("browser.download.dir", DOWN)
    options.set_preference("browser.download.useDownloadDir", True)
    options.set_preference("browser.helperApps.neverAsk.saveToDisk", "application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/octet-stream")
    options.set_preference("pdfjs.disabled", True)
    options.set_preference("browser.download.alwaysOpenPanel", False)
    driver = webdriver.Firefox(options=options, service=Service(shutil.which("geckodriver")))
    print("browser:", driver.capabilities["browserName"], driver.capabilities["browserVersion"], flush=True)
    failed = 0
    for width, height, label in [(1280, 1400, "desktop"), (400, 844, "narrow")]:
        driver.set_window_size(width, height)
        for slug, name, file, action, mark, check in RUNS:
            try:
                for old in glob.glob(DOWN + "*"): os.remove(old)
                driver.get(f"{BASE}/{slug}")
                wait = WebDriverWait(driver, 60)
                wait.until(lambda d: "Converted on this device." in d.find_element(By.TAG_NAME, "main").text)
                field = wait.until(lambda d: d.find_element(By.CSS_SELECTOR, f'input[type=file][aria-label="Choose files for {name}"]'))
                field.send_keys(FIX + file)
                wait.until(lambda d: button(d, action))
                if mark: press(driver, lambda: button(driver, "Print a ? in their place"))
                started = time.time()
                press(driver, lambda: button(driver, action))
                def finished(d):
                    try: links = [a for a in d.find_elements(By.TAG_NAME, "a") if a.text.strip().startswith("Download ") and a.is_displayed()]
                    except Exception: return False
                    if links: return links
                    if button(d, "Change settings") or button(d, "Try again"): raise AssertionError("the tool stopped: " + re.sub(r"\s+", " ", d.find_element(By.TAG_NAME, "main").text.split("That didn't work")[-1])[:240])
                    return False
                wait.until(finished)
                seconds = time.time() - started
                press(driver, lambda: [a for a in driver.find_elements(By.TAG_NAME, "a") if a.text.strip().startswith("Download ")])
                def saved(_):
                    done = [f for f in glob.glob(DOWN + "*") if not f.endswith(".part") and os.path.getsize(f) > 0]
                    return done and not glob.glob(DOWN + "*.part") and done
                path = WebDriverWait(driver, 30).until(saved)[0]
                text = docx_text(path) if path.endswith(".docx") else text_of(path)
                sideways = driver.execute_script("return document.documentElement.scrollWidth > document.documentElement.clientWidth")
                ok = check(text) and not sideways
                failed += 0 if ok else 1
                print(f"{'ok  ' if ok else 'FAIL'} firefox {label} {slug} {file}: {seconds:.1f}s, saved {os.path.basename(path)} ({os.path.getsize(path) // 1024} KB), content check {'passed' if check(text) else 'FAILED'}, sideways scroll: {sideways}", flush=True)
                shutil.copy(path, f"/tmp/aud/out/firefox-{label}-{slug}-{os.path.basename(path)}")
            except Exception as e:
                failed += 1
                print(f"FAIL firefox {label} {slug} {file}: {str(e)[:300]}", flush=True)
    driver.quit()
    sys.exit(1 if failed else 0)
main()
