# Conversion audit, step: compare. Work folder /tmp/conv-audit (mkdir -p /tmp/conv-audit/{src,ref,out}); run make.py and compare.py from it.
# Order: make.py, then LibreOffice references (soffice --headless --convert-to pdf --outdir ref src/report.docx src/slides.pptx src/book.xlsx src/page.html), run.py, compare.py.
import subprocess, re, io, zipfile
from pypdf import PdfReader
def info(path):
    r = PdfReader(path)
    text = "\n".join((p.extract_text() or "") for p in r.pages)
    imgs = subprocess.run(["pdfimages", "-list", path], capture_output=True, text=True).stdout.strip().splitlines()[2:]
    fonts = subprocess.run(["pdffonts", path], capture_output=True, text=True).stdout.strip().splitlines()[2:]
    sizes = sorted({(round(float(p.mediabox.width)), round(float(p.mediabox.height))) for p in r.pages})
    return dict(pages=len(r.pages), text=text, images=len(imgs), fonts=len(fonts), sizes=sizes, q=text.count("?"))
def words(t): return set(re.findall(r"[^\W\d_]{3,}", t.lower()))
def row(name, ours, ref=None, marks=()):
    a = info("out/" + ours)
    line = f"{name}: pages {a['pages']} sizes {a['sizes']} images {a['images']} fonts {a['fonts']} '?' {a['q']}"
    if ref:
        b = info("ref/" + ref); wa, wb = words(a["text"]), words(b["text"])
        line += f" | reference: pages {b['pages']} sizes {b['sizes']} images {b['images']} | reference words found in ours {len(wa & wb)}/{len(wb)}"
    print(line)
    for m in marks: print(f"   {m!r}: {'present' if m in a['text'] else 'MISSING'}")
row("JPG to PDF", "jpg.pdf"); row("PNG to PDF", "png.pdf")
row("Word to PDF", "word.pdf", "report.pdf", ["HEADER MARK", "FOOTER MARK", "Bold claim", "North", "First point", "Closing paragraph"])
row("PowerPoint to PDF", "ppt.pdf", "slides.pdf", ["Launch Plan", "Reach 10,000", "Ads", "Approved box"])
row("Excel to PDF", "excel.pdf", "book.pdf", ["Sales ledger 2026", "Customer 60", "SECRET HIDDEN SHEET", "LAST SHEET MARK", "Col 14", "01/01/2026", "12.50 EUR", "46023"])
row("HTML to PDF", "html.pdf", "page.pdf", ["BANNER MARK", "LEFT MARK", "RIGHT MARK", "Pen", "Embedded chart", "HIDDEN MARK", "SCRIPT MARK"])
row("Email to PDF", "email.pdf", None, ["Invoice 1042", "Anna M", "bob@example.com", "carol@example.com", "HTMLBODY MARK", "PLAIN MARK", "Hosting", "invoice-1042.pdf"])
print("--- excel text head"); print(info("out/excel.pdf")["text"][:500])
print("--- PDF to Word")
from docx import Document
d = Document("out/pdf2word.docx")
z = zipfile.ZipFile("out/pdf2word.docx")
print("parts:", [n for n in z.namelist()])
print("paragraphs", len(d.paragraphs), "tables", len(d.tables), "pictures", len(d.inline_shapes))
for p in d.paragraphs[:40]: print("  |", p.text[:110])
