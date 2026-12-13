# Multilingual and stress fixtures for the production readiness audit.
from docx import Document
from docx.shared import Pt
from pptx import Presentation
from pptx.util import Inches, Pt as PPt
from openpyxl import Workbook
import random, os
OUT = "/dev-server/tests/fixtures/"
LINES = [
 ("English", "The quick brown fox. Café Żółć Ελληνικά Привет."),
 ("Arabic", "مرحبا بالعالم، هذا نص تجريبي (مع أقواس) ورقم 2026."),
 ("Urdu", "یہ ایک آزمائشی متن ہے۔ پاکستان زندہ باد۔"),
 ("Persian", "من می‌خواهم این متن را آزمایش کنم."),
 ("Hebrew", "שלום עולם, זהו טקסט בדיקה."),
 ("Hindi", "यह एक परीक्षण पाठ है। विद्यालय, प्रार्थना।"),
 ("Chinese", "这是一个测试文本，用于检查换行。"),
 ("Japanese", "これはテストです。漢字とカタカナ。"),
 ("Korean", "이것은 테스트 문장입니다."),
 ("Emoji", "Smile 😀 thumbs 👍 tick ✓ arrow →"),
]
d = Document(); d.add_heading("Languages MARK", 0)
for name, text in LINES: d.add_paragraph(f"{text}")
t = d.add_table(rows=1, cols=2); t.style = "Table Grid"; t.rows[0].cells[0].text = "Language"; t.rows[0].cells[1].text = "Sample"
for name, text in LINES[:6]:
    r = t.add_row().cells; r[0].text = name; r[1].text = text
d.save(OUT + "languages.docx")
p = Presentation(); 
for i in range(0, len(LINES), 5):
    s = p.slides.add_slide(p.slide_layouts[1]); s.shapes.title.text = f"Languages MARK {i//5+1}"
    tf = s.placeholders[1].text_frame; tf.text = LINES[i][1]
    for name, text in LINES[i+1:i+5]: tf.add_paragraph().text = text
p.save(OUT + "languages.pptx")
w = Workbook(); ws = w.active; ws.title = "Languages"; ws.append(["Language", "Sample MARK", "Amount"])
for n, (name, text) in enumerate(LINES): ws.append([name, text, 1000 + n])
ws.column_dimensions["B"].width = 50
w.save(OUT + "languages.xlsx")
# openpyxl writes emoji as numeric codes (&#128512;), which the workbook reader cuts to 16 bits; Excel itself writes the characters, so the file is rewritten that way.
import zipfile, re, shutil
zin = zipfile.ZipFile(OUT + "languages.xlsx"); zout = zipfile.ZipFile("/tmp/languages.xlsx", "w", zipfile.ZIP_DEFLATED)
for item in zin.infolist():
    data = zin.read(item.filename)
    zout.writestr(item, re.sub(rb"&#(\d+);", lambda m: chr(int(m.group(1))).encode("utf-8"), data) if item.filename.endswith(".xml") else data)
zout.close(); shutil.move("/tmp/languages.xlsx", OUT + "languages.xlsx")
html = "<html><body><h1>Languages MARK</h1>" + "".join(f"<p>{t}</p>" for _, t in LINES) + '<p dir="rtl">English first in a right-to-left paragraph: عربي</p><table border="1"><tr><th>Language</th><th>Sample</th></tr>' + "".join(f"<tr><td>{n}</td><td>{t}</td></tr>" for n, t in LINES[:6]) + "</table></body></html>"
open(OUT + "languages.html", "w", encoding="utf-8").write(html)
import email.message
m = email.message.EmailMessage(); m["From"] = "علي <ali@example.com>"; m["To"] = "山田 <yamada@example.com>"; m["Subject"] = "Languages MARK مرحبا 你好"; m["Date"] = "Mon, 07 Dec 2026 10:00:00 +0000"
m.set_content("\n".join(t for _, t in LINES)); m.add_alternative(html, subtype="html")
open(OUT + "languages.eml", "wb").write(bytes(m))
# Large files
big = Document(); big.add_heading("Large document MARK", 0)
random.seed(1); words = "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau".split()
for i in range(3000):
    big.add_paragraph(f"Paragraph {i+1}. " + " ".join(random.choice(words) for _ in range(60)))
big.save("/tmp/aud/large.docx")
wb = Workbook(); s = wb.active; s.append([f"Col {c}" for c in range(1, 9)])
for r in range(15000): s.append([r, f"row {r}", r * 1.5, "text value", r % 7, "2026-01-01", r * 3, "end"])
wb.save("/tmp/aud/large.xlsx")
pp = Presentation()
for i in range(150):
    sl = pp.slides.add_slide(pp.slide_layouts[1]); sl.shapes.title.text = f"Slide {i+1}"; sl.placeholders[1].text_frame.text = "Point one\nPoint two\nPoint three"
pp.save("/tmp/aud/large.pptx")
open("/tmp/aud/large.html", "w").write("<html><body><h1>Large MARK</h1>" + "".join(f"<p>Paragraph {i}. " + " ".join(random.choice(words) for _ in range(60)) + "</p>" for i in range(3000)) + "</body></html>")
for f in ["corrupt.docx", "corrupt.pptx", "corrupt.xlsx", "corrupt.pdf"]:
    open("/tmp/aud/" + f, "wb").write(b"PK\x03\x04" + os.urandom(3000) if not f.endswith("pdf") else b"%PDF-1.7\n" + os.urandom(3000))
open("/tmp/aud/empty.docx", "wb").write(b"")
# Real files cut off half way, as an interrupted download leaves them.
for f in ["report.docx", "slides.pptx", "book.xlsx", "report.pdf"]:
    data = open(OUT + f, "rb").read(); open("/tmp/aud/cut." + f.split(".")[1], "wb").write(data[: len(data) // 2])
print({f: os.path.getsize("/tmp/aud/" + f) for f in os.listdir("/tmp/aud") if "." in f})
