# Conversion audit, step: make. Work folder /tmp/conv-audit (mkdir -p /tmp/conv-audit/{src,ref,out}); run make.py and compare.py from it.
# Order: make.py, then LibreOffice references (soffice --headless --convert-to pdf --outdir ref src/report.docx src/slides.pptx src/book.xlsx src/page.html), run.py, compare.py.
import base64, io
from PIL import Image, ImageDraw
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_BREAK
from pptx import Presentation
from pptx.util import Inches as PI, Pt as PP
from pptx.dml.color import RGBColor as PRGB
from pptx.enum.shapes import MSO_SHAPE
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Border, Side, Alignment
import datetime
S = "src/"
def picture(w, h, name, alpha=False):
    im = Image.new("RGBA" if alpha else "RGB", (w, h), (0, 0, 0, 0) if alpha else (245, 245, 245))
    d = ImageDraw.Draw(im)
    d.rectangle([w*0.1, h*0.1, w*0.5, h*0.6], fill=(200, 40, 40))
    d.ellipse([w*0.45, h*0.35, w*0.9, h*0.9], fill=(40, 90, 200))
    d.line([0, 0, w, h], fill=(20, 150, 60), width=max(4, w//100))
    im.save(S + name, quality=92)
picture(1600, 1200, "photo.jpg"); picture(800, 1200, "shot.png", alpha=True); picture(600, 300, "chart.png")

# Word
d = Document()
sec = d.sections[0]
sec.header.paragraphs[0].text = "Quarterly Report - HEADER MARK"
sec.footer.paragraphs[0].text = "Northwind Ltd - FOOTER MARK"
d.add_heading("Quarterly Report", 0)
p = d.add_paragraph("Sales rose in every region. ")
r = p.add_run("Bold claim"); r.bold = True
p.add_run(" and "); r = p.add_run("italic remark"); r.italic = True
p.add_run(" and "); r = p.add_run("red warning"); r.font.color.rgb = RGBColor(200, 0, 0); r.font.size = Pt(16)
d.add_heading("Figures by region", 1)
t = d.add_table(rows=4, cols=3); t.style = "Table Grid"
rows = [("Region", "Units", "Revenue"), ("North", "120", "€ 4,800"), ("South", "95", "€ 3,800"), ("West", "143", "€ 5,720")]
for i, row in enumerate(rows):
    for j, v in enumerate(row): t.cell(i, j).text = v
d.add_paragraph("Chart follows:")
d.add_picture(S + "chart.png", width=Inches(4))
d.add_paragraph("First point", style="List Bullet"); d.add_paragraph("Second point", style="List Bullet")
d.add_paragraph("Step one", style="List Number"); d.add_paragraph("Step two", style="List Number")
d.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
d.add_heading("International notes", 1)
d.add_paragraph("Polish: Zażółć gęślą jaźń. Greek: Καλημέρα. Japanese: 日本語のテキスト. Arabic: مرحبا. Emoji: 🙂")
d.add_paragraph("Closing paragraph on page two.")
d.save(S + "report.docx")

# PowerPoint
pr = Presentation(); pr.slide_width = PI(13.333); pr.slide_height = PI(7.5)
s = pr.slides.add_slide(pr.slide_layouts[0]); s.shapes.title.text = "Launch Plan"; s.placeholders[1].text = "Spring campaign overview"
s = pr.slides.add_slide(pr.slide_layouts[1]); s.shapes.title.text = "Goals"
tf = s.placeholders[1].text_frame; tf.text = "Reach 10,000 visitors"; tf.add_paragraph().text = "Double the mailing list"; tf.add_paragraph().text = "Żółć and 日本語 line"
s.shapes.add_picture(S + "chart.png", PI(8), PI(2.2), width=PI(4.5))
s = pr.slides.add_slide(pr.slide_layouts[5]); s.shapes.title.text = "Budget"
tb = s.shapes.add_table(3, 3, PI(1), PI(2), PI(7), PI(2)).table
for i, row in enumerate([("Item", "Cost", "Owner"), ("Ads", "2,000", "Mira"), ("Print", "850", "Jon")]):
    for j, v in enumerate(row): tb.cell(i, j).text = v
sh = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, PI(9), PI(2), PI(3.5), PI(2)); sh.fill.solid(); sh.fill.fore_color.rgb = PRGB(30, 120, 60); sh.text_frame.text = "Approved box"
pr.save(S + "slides.pptx")

# Excel
wb = Workbook(); ws = wb.active; ws.title = "Sales"
ws.merge_cells("A1:E1"); ws["A1"] = "Sales ledger 2026"; ws["A1"].font = Font(bold=True, size=16); ws["A1"].alignment = Alignment(horizontal="center")
head = ["Date", "Customer", "Item", "Qty", "Amount"]
thin = Side(style="thin", color="000000")
for j, h in enumerate(head, 1):
    c = ws.cell(2, j, h); c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F4E78"); c.border = Border(top=thin, bottom=thin, left=thin, right=thin)
for i in range(60):
    ws.cell(3+i, 1, datetime.date(2026, 1, 1) + datetime.timedelta(days=i)).number_format = "DD/MM/YYYY"
    ws.cell(3+i, 2, f"Customer {i+1}"); ws.cell(3+i, 3, "Widget Żółty" if i == 0 else "Widget")
    ws.cell(3+i, 4, i+1); c = ws.cell(3+i, 5, (i+1)*12.5); c.number_format = '#,##0.00 "EUR"'
ws["D63"] = "Total"; ws["E63"] = "=SUM(E3:E62)"; ws["E63"].number_format = '#,##0.00 "EUR"'
ws.column_dimensions["B"].width = 22; ws.column_dimensions["E"].width = 16
w2 = wb.create_sheet("Wide"); w2.page_setup.orientation = "landscape"
for j in range(1, 15):
    w2.cell(1, j, f"Col {j}").font = Font(bold=True)
    for i in range(2, 8): w2.cell(i, j, f"r{i}c{j}")
w3 = wb.create_sheet("Hidden"); w3["A1"] = "SECRET HIDDEN SHEET"; w3.sheet_state = "hidden"
w4 = wb.create_sheet("Notes"); w4["A1"] = "LAST SHEET MARK"
wb.save(S + "book.xlsx")

# HTML
b64 = base64.b64encode(open(S + "chart.png", "rb").read()).decode()
open(S + "page.html", "w", encoding="utf-8").write(f"""<!doctype html><html><head><meta charset="utf-8"><title>Styled page</title>
<style>body{{font-family:Georgia,serif;margin:0}} .banner{{background:#1f4e78;color:#fff;padding:24px;font-size:28px}}
.cols{{display:flex;gap:24px;padding:24px}} .cols div{{flex:1;border:2px solid #c00;padding:12px}}
table{{border-collapse:collapse;margin:24px}} td,th{{border:1px solid #333;padding:6px 14px}} th{{background:#eee}}
.hidden{{display:none}}</style></head><body>
<div class="banner">Styled banner BANNER MARK</div>
<div class="cols"><div>Left column text LEFT MARK</div><div>Right column text RIGHT MARK</div></div>
<table><tr><th>Name</th><th>Qty</th></tr><tr><td>Pen</td><td>2</td></tr><tr><td>Ink Żółty</td><td>5</td></tr></table>
<img src="data:image/png;base64,{b64}" width="300" alt="Embedded chart">
<img src="http://localhost:9/tracker.gif" alt="Remote picture">
<p class="hidden">HIDDEN MARK</p><script>document.body.innerHTML += '<p>SCRIPT MARK</p>'</script>
</body></html>""")

# Email
from email.message import EmailMessage
m = EmailMessage(); m["From"] = "Anna Müller <anna@example.com>"; m["To"] = "bob@example.com"; m["Cc"] = "carol@example.com"
m["Subject"] = "Invoice 1042 for October"; m["Date"] = "Fri, 06 Nov 2026 09:15:00 +0100"
m.set_content("Hello Bob,\n\nPlain version PLAIN MARK.\n\nAnna")
m.add_alternative("""<html><body><div style="background:#1f4e78;color:#fff;padding:12px">Invoice banner HTMLBODY MARK</div>
<p>Hello <b>Bob</b>, please find the invoice below.</p><table border="1"><tr><th>Item</th><th>Price</th></tr><tr><td>Hosting</td><td>40.00</td></tr></table>
<img src="http://localhost:9/pixel.gif" width="1" height="1"></body></html>""", subtype="html")
m.add_attachment(b"%PDF-1.4 fake", maintype="application", subtype="pdf", filename="invoice-1042.pdf")
open(S + "mail.eml", "wb").write(bytes(m))
print("made")
