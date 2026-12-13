// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts, degrees } from "pdf-lib";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import { silentLogger, type EngineContext, type EngineResult } from "../types";
import { groupLines, pageTable, paragraphs, xmlSafe, type Piece } from "./pageText";
import { readPieces } from "./pageTextRead";
import { WORD, POWERPOINT, openOffice } from "./officeParts";
import { wordPlainText } from "./wordDocument";
import { readSlides } from "./slideDeck";
import type { Renderer } from "./renderPages";
import { run as toWord } from "../pdf-to-word/engine";
import { run as toExcel } from "../pdf-to-excel/engine";
import { run as toPpt, planDeck } from "../pdf-to-ppt/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const fail = (r: EngineResult) => { if (!("error" in r)) throw new Error("expected a refusal"); return r.error; };
const piece = (str: string, x: number, y: number, size = 10): Piece => ({ str, x, y, width: str.length * size * 0.5, size });

async function samplePdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const p1 = doc.addPage([400, 500]);
  p1.drawText("Quarterly report", { x: 40, y: 450, size: 20, font });
  p1.drawText("This first line of the paragraph runs to the right edge of", { x: 40, y: 410, size: 10, font });
  p1.drawText("the column and so the second line belongs to it. End.", { x: 40, y: 397, size: 10, font });
  p1.drawText("A new paragraph starts here.", { x: 40, y: 370, size: 10, font });
  const p2 = doc.addPage([400, 500]);
  const rows = [["Item", "Qty", "Price"], ["Blue pen & ink", "007", "1.50"], ["Paper <A4>", "12", "=2+3"]];
  rows.forEach((r, i) => r.forEach((c, k) => p2.drawText(c, { x: [40, 200, 300][k], y: 450 - i * 16, size: 10, font })));
  doc.addPage([400, 500]);
  return new Uint8Array(await doc.save());
}

describe("page text rules", () => {
  it("joins pieces of a word without a space and adds one at a visible gap", () => {
    const [line] = groupLines([piece("Hel", 0, 10), piece("lo", 15, 10), piece("world", 28, 10)], "position");
    expect(line.text).toBe("Hello world");
  });
  it("splits a line into cells at wide gaps", () => {
    const [line] = groupLines([piece("Name", 0, 10), piece("Total", 100, 10)], "position");
    expect(line.cells.map((c) => c.text)).toEqual(["Name", "Total"]);
  });
  it("reads by position when the stored order is jumbled, and keeps stored order when asked", () => {
    const jumbled = [piece("second", 0, 30), piece("first", 0, 10)];
    expect(groupLines(jumbled, "position").map((l) => l.text)).toEqual(["first", "second"]);
    expect(groupLines(jumbled, "stored").map((l) => l.text)).toEqual(["second", "first"]);
  });
  it("keeps two columns apart in stored order", () => {
    const cols = [piece("left one", 0, 10), piece("left two", 0, 22), piece("right one", 200, 10), piece("right two", 200, 22)];
    expect(groupLines(cols, "stored").map((l) => l.text)).toEqual(["left one", "left two", "right one", "right two"]);
  });
  it("joins full lines into one paragraph and breaks after a short line, a gap or a size change", () => {
    const lines = groupLines([
      piece("Title", 0, 10, 20),
      piece("a full line of text that reaches the edge", 0, 40), piece("and continues here.", 0, 52),
      piece("Another paragraph with enough text to fill", 0, 64), piece("its line and then also one long more co-", 0, 76), piece("operative word.", 0, 88),
      piece("Far below.", 0, 150),
    ], "position");
    expect(paragraphs(lines, true).map((p) => p.text)).toEqual([
      "Title", "a full line of text that reaches the edge and continues here.",
      "Another paragraph with enough text to fill its line and then also one long more co-operative word.", "Far below.",
    ]);
    expect(paragraphs(lines, false)).toHaveLength(7);
  });
  it("finds columns from gutters, keeps a full-width heading in the first column and right-aligned numbers in theirs", () => {
    const lines = groupLines([
      piece("Sales by region for the whole year 2026", 0, 10),
      piece("Region", 0, 30), piece("Units", 120, 30), piece("Total", 220, 30),
      piece("North", 0, 42), piece("5", 140, 42), piece("1,200.00", 205, 42),
      piece("South", 0, 54), piece("1200", 125, 54), piece("90.00", 220, 54),
    ], "position");
    expect(pageTable(lines)).toEqual([
      ["Sales by region for the whole year 2026", "", ""], ["Region", "Units", "Total"], ["North", "5", "1,200.00"], ["South", "1200", "90.00"],
    ]);
  });
  it("gives a page without wide gaps one column", () => {
    expect(pageTable(groupLines([piece("one", 0, 10), piece("two", 0, 22)], "position"))).toEqual([["one"], ["two"]]);
  });
  it("leaves out characters XML forbids and escapes markup", () => {
    expect(xmlSafe("a\u0000b\u000b<c>&\ud83d\ude00\ud800")).toBe("ab&lt;c&gt;&amp;\ud83d\ude00");
  });
});

describe("reading a real PDF", () => {
  it("places text as the viewer shows a turned page", async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([400, 600]);
    page.setRotation(degrees(90));
    // Drawn so that it reads left to right once the page is shown turned.
    page.drawText("Top line", { x: 40, y: 30, size: 12, font, rotate: degrees(90) });
    page.drawText("Lower line", { x: 80, y: 30, size: 12, font, rotate: degrees(90) });
    const opened = await readPieces(new Uint8Array(await doc.save()));
    if ("needsPassword" in opened) throw new Error("unexpected");
    const p = await opened.page(1);
    await opened.close();
    expect([p.width, p.height]).toEqual([600, 400]);
    expect(p.pieces.every((x) => !x.turned)).toBe(true);
    expect(groupLines(p.pieces, "position").map((l) => l.text)).toEqual(["Top line", "Lower line"]);
  });
});

describe("PDF to Word", () => {
  it("writes a real Word file with paragraphs, sizes and page starts", async () => {
    const r = await toWord([{ name: "report.pdf", bytes: await samplePdf() }], { pages: "all", layout: "paragraphs", order: "stored", pageBreaks: true }, ctx());
    if (!r.ok) throw new Error(fail(r).message);
    expect(r.files![0].name).toBe("report.docx");
    const pkg = await openOffice({ name: "report.docx", bytes: r.data }, WORD);
    const { text } = wordPlainText(pkg, { blankLines: false, notes: false });
    const lines = text.split("\n").filter(Boolean);
    expect(lines[0]).toBe("Quarterly report");
    expect(lines[1]).toBe("This first line of the paragraph runs to the right edge of the column and so the second line belongs to it. End.");
    expect(lines[2]).toBe("A new paragraph starts here.");
    expect(text).toContain("Blue pen & ink");
    expect(text).toContain("Paper <A4>");
    const xml = new TextDecoder().decode(pkg.get("word/document.xml"));
    expect(xml).toContain('<w:sz w:val="40"/>');
    expect(xml.match(/<w:pageBreakBefore\/>/g)).toHaveLength(1);
    expect(xml).toContain('w:w="8000" w:h="10000"');
    expect(r.stats.note).toContain("no text found on page 3");
  });
  it("keeps every line when asked", async () => {
    const r = await toWord([{ name: "report.pdf", bytes: await samplePdf() }], { pages: "some", range: "1", layout: "lines", order: "position", pageBreaks: false }, ctx());
    if (!r.ok) throw new Error(fail(r).message);
    const { text } = wordPlainText(await openOffice({ name: "a.docx", bytes: r.data }, WORD), { blankLines: false, notes: false });
    expect(text.split("\n").filter(Boolean)).toHaveLength(4);
  });
  it("refuses a PDF without text, a wrong page and a file that is not a PDF", async () => {
    const blank = await PDFDocument.create(); blank.addPage();
    const none = await toWord([{ name: "scan.pdf", bytes: new Uint8Array(await blank.save()) }], { pages: "all", layout: "paragraphs", order: "stored", pageBreaks: true }, ctx());
    expect(fail(none).message).toContain("OCR PDF");
    const wrong = await toWord([{ name: "report.pdf", bytes: await samplePdf() }], { pages: "some", range: "9", layout: "paragraphs", order: "stored", pageBreaks: true }, ctx());
    expect(fail(wrong).code).toBe("invalid_input");
    const junk = await toWord([{ name: "x.pdf", bytes: new TextEncoder().encode("hello") }], { pages: "all", layout: "paragraphs", order: "stored", pageBreaks: true }, ctx());
    expect(fail(junk).message).toContain("could not be read");
  });
});

describe("PDF to Excel", () => {
  it("puts each page on its own sheet with cells in their columns, codes kept as text and no formula", async () => {
    const r = await toExcel([{ name: "report.pdf", bytes: await samplePdf() }], { pages: "all", sheets: "pages", numbers: "numbers", saveAs: "xlsx" }, ctx());
    if (!r.ok) throw new Error(fail(r).message);
    const book = XLSX.read(r.data, { type: "array" });
    expect(book.SheetNames).toEqual(["Page 1", "Page 2"]);
    const sheet = book.Sheets["Page 2"];
    expect(XLSX.utils.sheet_to_json(sheet, { header: 1 })).toEqual([["Item", "Qty", "Price"], ["Blue pen & ink", "007", "1.50"], ["Paper <A4>", 12, "=2+3"]]);
    expect(sheet.B2.t).toBe("s");
    expect(sheet.B3.t).toBe("n");
    expect(sheet.C3.t).toBe("s");
    expect(sheet.C3.f).toBeUndefined();
  });
  it("stacks pages on one sheet and keeps everything as text when asked", async () => {
    const r = await toExcel([{ name: "report.pdf", bytes: await samplePdf() }], { pages: "all", sheets: "one", numbers: "text", saveAs: "xlsx" }, ctx());
    if (!r.ok) throw new Error(fail(r).message);
    const book = XLSX.read(r.data, { type: "array" });
    expect(book.SheetNames).toEqual(["Pages"]);
    const rows = XLSX.utils.sheet_to_json<string[]>(book.Sheets.Pages, { header: 1, defval: "" });
    expect(rows).toHaveLength(7);
    expect(rows[6]).toEqual(["Paper <A4>", "12", "=2+3"]);
    expect(book.Sheets.Pages.B7.t).toBe("s");
  });
  it("saves CSV files that a spreadsheet will not run", async () => {
    const r = await toExcel([{ name: "report.pdf", bytes: await samplePdf() }], { pages: "all", sheets: "pages", numbers: "numbers", saveAs: "csv" }, ctx());
    if (!r.ok) throw new Error(fail(r).message);
    expect(r.files!.map((f) => f.name)).toEqual(["report_page1.csv", "report_page2.csv"]);
    expect(new TextDecoder("utf-8", { ignoreBOM: true }).decode(r.files![1].data)).toBe("\uFEFFItem,Qty,Price\r\nBlue pen & ink,007,1.50\r\nPaper <A4>,12,'=2+3\r\n");
  });
});

describe("PDF to PowerPoint", () => {
  const fake = (sizes: [number, number][]): Renderer => ({
    async open() {
      return { numPages: sizes.length, close() {}, async page(n) { const [w, h] = sizes[n - 1]; return { widthPt: w, heightPt: h, draw: async (scale) => new Uint8Array([0xff, 0xd8, n, Math.round(scale * 100)]) }; } };
    },
  });
  it("fits every page whole inside a slide shaped like the first page", () => {
    const deck = planDeck([{ width: 800, height: 400 }, { width: 400, height: 400 }]);
    expect([deck.cx, deck.cy]).toEqual([800 * 12700, 400 * 12700]);
    expect(deck.boxes[0]).toEqual({ x: 0, y: 0, cx: 800 * 12700, cy: 400 * 12700 });
    expect(deck.boxes[1]).toEqual({ x: 200 * 12700, y: 0, cx: 400 * 12700, cy: 400 * 12700 });
    expect(deck.mixed).toBe(true);
  });
  it("brings a poster within PowerPoint's largest slide", () => {
    const deck = planDeck([{ width: 8064, height: 4032 }]);
    expect([deck.cx, deck.cy]).toEqual([4032 * 12700, 2016 * 12700]);
    expect(deck.boxes[0].cx).toBe(deck.cx);
  });
  it("writes a presentation with one slide and one picture per chosen page, in order", async () => {
    const r = await toPpt([{ name: "a&b.pdf", bytes: new Uint8Array([1]) }], { pages: "some", range: "3, 1", dpi: 144, picture: "jpg", quality: 0.9 }, ctx(), fake([[400, 300], [400, 300], [300, 400]]));
    if (!r.ok) throw new Error(fail(r).message);
    expect(r.files![0].name).toBe("a&b.pptx");
    const pkg = await openOffice({ name: "a.pptx", bytes: r.data }, POWERPOINT);
    expect(readSlides(pkg).map((s) => s.part)).toEqual(["ppt/slides/slide1.xml", "ppt/slides/slide2.xml"]);
    expect([...pkg.get("ppt/media/image1.jpg")!]).toEqual([0xff, 0xd8, 1, 200]);
    expect([...pkg.get("ppt/media/image2.jpg")!]).toEqual([0xff, 0xd8, 3, 200]);
    expect(new TextDecoder().decode(pkg.get("ppt/slides/slide2.xml"))).toContain('descr="Page 3 of a&amp;b.pdf"');
    const zip = await JSZip.loadAsync(r.data);
    expect(Object.keys(zip.files)[0]).toBe("[Content_Types].xml");
    expect(r.stats.note).toContain("fitted inside the slide");
  });
  it("refuses more pages than a deck holds and a sharpness out of range", async () => {
    const many = await toPpt([{ name: "a.pdf", bytes: new Uint8Array([1]) }], { pages: "all", dpi: 72, picture: "jpg", quality: 0.9 }, ctx(), fake(Array(501).fill([100, 100])));
    expect(fail(many).message).toContain("501 pages");
    const dpi = await toPpt([{ name: "a.pdf", bytes: new Uint8Array([1]) }], { pages: "all", dpi: 5000, picture: "jpg", quality: 0.9 }, ctx(), fake([[100, 100]]));
    expect(fail(dpi).code).toBe("invalid_input");
  });
});
