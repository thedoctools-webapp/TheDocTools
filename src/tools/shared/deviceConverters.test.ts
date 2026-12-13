// @vitest-environment node
// The on-device document converters: PowerPoint, Excel, HTML and Email to PDF, PDF to Word, and the worker runner.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { silentLogger, type EngineContext, type EngineResult } from "../types";
import { POWERPOINT, openOffice, packOffice, partText, setPartText } from "./officeParts";
import { groupLines, repeatedEdges, segments, type PagePieces, type Piece } from "./pageText";
import { readPieces, type PieceReader } from "./pageTextRead";
import { htmlToBlocks } from "./htmlBlocks";
import { readRules, styleFor } from "./htmlStyle";
import { autoNumber, colorOf, readDeck } from "./slidePrint";
import { openForPrint, readLooks } from "./sheetPrint";
import { parseXml } from "./xmlText";
import { workerEngine } from "./engineWorker";
import type { Block, Measure } from "./textPdf";
import type { Op } from "./placedPdf";
import { run as pptToPdf, planDeck, setText } from "../ppt-to-pdf/engine";
import { run as excelToPdf, planSheet, DEFAULT_OPTIONS } from "../excel-to-pdf/engine";
import { run as htmlToPdf } from "../html-to-pdf/engine";
import { run as emailToPdf, emailBlocks, readEmail } from "../email-to-pdf/engine";
import { run as pdfToWord, buildDocx, planPages } from "../pdf-to-word/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const fail = (r: EngineResult) => { if (!("error" in r)) throw new Error("expected a refusal"); return r.error; };
const good = (r: EngineResult) => { if ("error" in r) throw new Error(r.error.message); return r; };
const fixture = (name: string) => ({ name, bytes: new Uint8Array(readFileSync(`tests/fixtures/${name}`)) });
const font = async (file: string) => new Uint8Array(readFileSync(`public/fonts/${file}`));
const measure: Measure = (text, _style, size) => text.length * size * 0.5;
const enc = (s: string) => new TextEncoder().encode(s);
const texts = (ops: Op[]) => ops.filter((o): o is Op & { kind: "text" } => o.kind === "text");

async function pdfPages(data: Uint8Array) {
  const opened = await readPieces(data);
  if ("needsPassword" in opened) throw new Error("locked");
  const out: Array<{ width: number; height: number; lines: string[] }> = [];
  for (let n = 1; n <= opened.numPages; n++) { const p = await opened.page(n); out.push({ width: Math.round(p.width), height: Math.round(p.height), lines: groupLines(p.pieces, "position").map((l) => l.text.replace(/\t/g, " ")) }); }
  await opened.close();
  return out;
}

describe("PowerPoint to PDF", () => {
  const SLIDE = { hidden: false, missing: "mark" as const };
  it("makes one page per slide in the slide's own size and keeps every text", async () => {
    const r = good(await pptToPdf([fixture("slides.pptx")], SLIDE, ctx(), font));
    const pages = await pdfPages(r.data);
    expect(pages.map((p) => [p.width, p.height])).toEqual([[960, 540], [960, 540], [960, 540]]);
    expect(pages[0].lines).toEqual(["Launch Plan", "Spring campaign overview"]);
    expect(pages[1].lines).toEqual(["Goals", "\u2022 Reach 10,000 visitors", "\u2022 Double the mailing list", "\u2022 \u017b\u00f3\u0142\u0107 and \u65e5\u672c\u8a9e line"]);
    expect(pages[2].lines.join(" ")).toMatch(/Budget.*Item Cost Owner.*Ads 2,000 Mira.*Print 850 Jon/);
    expect(pages[2].lines.join(" ")).toContain("Approved box");
    expect(r.files![0].name).toBe("slides.pdf");
    expect(r.stats.note).not.toContain("printed as ?");
  });
  it("takes a title's place, text size, alignment and bullets from the layout and master", async () => {
    const deck = readDeck(await openOffice(fixture("slides.pptx"), POWERPOINT));
    expect([deck.width, Math.round(deck.height)]).toEqual([959.9759842519685, 540]);
    const [title, body, picture] = deck.slides[1].items;
    if (title.kind !== "box" || body.kind !== "box" || picture.kind !== "picture") throw new Error("unexpected items");
    expect(title.text!.paras[0].runs[0]).toMatchObject({ text: "Goals", size: 44 });
    expect(title.text!.paras[0].align).toBe("center");
    expect(title.text!.paras[0].marker).toBeUndefined();
    expect(body.text!.paras.map((p) => [p.marker, p.runs[0].size])).toEqual([["\u2022", 32], ["\u2022", 32], ["\u2022", 32]]);
    expect(body.w).toBeGreaterThan(400);
    expect([picture.x, picture.y, picture.w, picture.h]).toEqual([576, 158.4, 324, 162]);
  });
  it("places the picture, the table with its heading colours and the filled shape where the slide puts them", async () => {
    const deck = readDeck(await openOffice(fixture("slides.pptx"), POWERPOINT));
    const pages = planDeck(deck, measure, () => true);
    expect(pages[1].ops.find((o) => o.kind === "picture")).toMatchObject({ x: 576, y: 158.4, w: 324, h: 162 });
    const table = deck.slides[2].items.find((i) => i.kind === "table");
    if (table?.kind !== "table") throw new Error("no table");
    expect([table.cols.length, table.rows.length, table.x, table.y]).toEqual([3, 3, 72, 144]);
    expect(table.rows[0].cells[0].fill).toBe("4F81BD");
    expect(table.rows[0].cells[0].text.paras[0].runs[0]).toMatchObject({ text: "Item", style: "bold", color: "FFFFFF" });
    const box = deck.slides[2].items.find((i) => i.kind === "box" && i.fill === "1E783C");
    if (box?.kind !== "box") throw new Error("no shape");
    expect(box.text!.paras[0].runs[0]).toMatchObject({ text: "Approved box", color: "FFFFFF" });
    expect(box.text!.anchor).toBe("ctr");
    const rect = pages[2].ops.find((o) => o.kind === "rect" && o.fill === "1E783C");
    expect(rect).toMatchObject({ x: 648, y: 144, w: 252, h: 144 });
  });
  it("leaves hidden slides out and names them, and prints them when asked", async () => {
    const pkg = await openOffice(fixture("slides.pptx"), POWERPOINT);
    setPartText(pkg, "ppt/slides/slide2.xml", partText(pkg, "ppt/slides/slide2.xml")!.replace("<p:sld ", '<p:sld show="0" '));
    const bytes = await packOffice(pkg);
    const off = good(await pptToPdf([{ name: "deck.pptx", bytes }], SLIDE, ctx(), font));
    expect((await pdfPages(off.data)).length).toBe(2);
    expect(off.stats.note).toContain("hidden slide 2 left out");
    const on = good(await pptToPdf([{ name: "deck.pptx", bytes }], { ...SLIDE, hidden: true }, ctx(), font));
    expect((await pdfPages(on.data)).length).toBe(3);
    expect(on.stats.note).toContain("1 hidden slide included");
  });
  it("names characters the fonts cannot draw unless a ? is chosen, and refuses other kinds of file", async () => {
    const pkg = await openOffice(fixture("slides.pptx"), POWERPOINT);
    setPartText(pkg, "ppt/slides/slide2.xml", partText(pkg, "ppt/slides/slide2.xml")!.replace("\u65e5\u672c\u8a9e", "\u0e44\u0e17\u0e22"));
    const thai = { name: "thai.pptx", bytes: await packOffice(pkg) };
    expect(fail(await pptToPdf([thai], { hidden: false, missing: "refuse" }, ctx(), font)).message).toMatch(/cannot draw: .*\u0e44.*Thai/);
    expect(good(await pptToPdf([thai], SLIDE, ctx(), font)).stats.note).toContain("3 characters the fonts lack printed as ?");
    expect(fail(await pptToPdf([fixture("report.docx")], SLIDE, ctx(), font)).message).toMatch(/Word document, not a PowerPoint presentation/);
    expect(fail(await pptToPdf([{ name: "old.ppt", bytes: new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]) }], SLIDE, ctx(), font)).code).toBe("invalid_input");
  });
  it("reads theme colours with tint, and numbers lists the way the file says", () => {
    const theme = { colors: new Map([["dk1", "000000"], ["accent1", "4F81BD"]]), map: new Map([["tx1", "dk1"]]) };
    const holder = (xml: string) => parseXml(`<a:solidFill>${xml}</a:solidFill>`)[0] as Parameters<typeof colorOf>[0];
    expect(colorOf(holder('<a:srgbClr val="1e783c"/>'), theme)).toBe("1E783C");
    expect(colorOf(holder('<a:schemeClr val="tx1"><a:tint val="75000"/></a:schemeClr>'), theme)).toBe("898989");
    expect(colorOf(holder('<a:schemeClr val="nothing"/>'), theme)).toBeUndefined();
    expect([autoNumber("arabicPeriod", 3), autoNumber("alphaLcParenR", 2), autoNumber("romanUcPeriod", 4), autoNumber("alphaUcPeriod", 27)]).toEqual(["3.", "b)", "IV.", "AA."]);
  });
  it("wraps text inside its box and shrinks it only when the file asks for that", () => {
    const para = (text: string) => ({ runs: [{ text, style: "regular" as const, size: 20 }], align: "left" as const, left: 0, hang: 0, before: 0 });
    const base = { paras: [para("one two three four five six")], anchor: "t" as const, insets: [0, 0, 0, 0] as [number, number, number, number], wrap: true, shrink: false, scale: 1 };
    const set = setText(base, 100, measure, 1);
    expect(set.lines.map((l) => l.parts.map((p) => p.text).join(""))).toEqual(["one two", "three four", "five six"]);
    expect(set.height).toBe(72);
    expect(setText({ ...base, wrap: false }, 100, measure, 1).lines).toHaveLength(1);
    expect(setText(base, 100, measure, 0.5).lines).toHaveLength(2);
  });
});

describe("Excel to PDF", () => {
  it("prints visible sheets with shown values, keeps accents, and leaves the hidden sheet out by name", async () => {
    const r = good(await excelToPdf([fixture("book.xlsx")], DEFAULT_OPTIONS, ctx(), font));
    const pages = await pdfPages(r.data);
    const all = pages.flatMap((p) => p.lines).join("\n");
    expect(all).toContain("Sales ledger 2026");
    expect(all).toContain("01/01/2026 Customer 1");
    expect(all).toContain("12.50 EUR");
    expect(all).toContain("\u017b\u00f3\u0142ty");
    expect(all).not.toContain("secret");
    expect(r.stats.note).toContain('hidden sheet "Hidden" left out');
    expect(r.stats.note).toMatch(/1 formula with no saved result printed empty/);
    // The sheet stored as sideways is printed on a sideways page.
    const wide = pages.find((p) => p.lines.some((l) => l.startsWith("Col 1 ")))!;
    expect([wide.width, wide.height]).toEqual([842, 595]);
    expect(pages[0].width).toBe(595);
  });
  it("reads fills, text colours, bold, borders, alignment and merged cells from the workbook's styles", async () => {
    const book = await openForPrint(fixture("book.xlsx"));
    expect(book.sheets.map((s) => s.name)).toEqual(["Sales", "Wide", "Notes"]);
    expect([book.hidden, book.styled]).toEqual([["Hidden"], true]);
    const sales = book.sheets[0];
    expect(sales.rows[0][0]).toMatchObject({ text: "Sales ledger 2026", bold: true, size: 16, align: "center" });
    expect(sales.merges).toEqual([{ r: 0, c: 0, rows: 1, cols: 5 }]);
    expect(sales.rows[1][0]).toMatchObject({ text: "Date", bold: true, color: "FFFFFF", fill: "1F4E78", edges: { left: "000000", right: "000000", top: "000000", bottom: "000000" } });
    expect(sales.rows[2][3]).toMatchObject({ text: "1", align: "right", whole: true });
    expect(sales.cols[1]).toBeCloseTo((22 * 7 + 5) * 0.75, 0);
    expect(book.sheets[1].landscape).toBe(true);
  });
  it("reads theme, indexed and tinted colours from a style part", () => {
    const styles = '<styleSheet><fonts><font><sz val="11"/></font><font><b/><i val="0"/><color theme="4"/><sz val="14"/></font></fonts><fills><fill><patternFill/></fill><fill><patternFill patternType="solid"><fgColor indexed="10"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF000000" tint="0.5"/></patternFill></fill></fills><borders><border/><border><bottom style="thin"/></border></borders><cellXfs><xf fontId="0" fillId="0" borderId="0"/><xf fontId="1" fillId="1" borderId="1"><alignment horizontal="right" wrapText="1"/></xf><xf fontId="0" fillId="2" borderId="0"/></cellXfs></styleSheet>';
    const theme = '<a:theme><a:clrScheme><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F497D"/></a:dk2><a:lt2><a:srgbClr val="EEECE1"/></a:lt2><a:accent1><a:srgbClr val="4F81BD"/></a:accent1></a:clrScheme></a:theme>';
    const looks = readLooks(styles, theme);
    expect(looks[1]).toMatchObject({ bold: true, italic: false, size: 14, color: "4F81BD", fill: "FF0000", align: "right", wrap: true, edges: { bottom: "000000" } });
    expect(looks[2].fill).toBe("808080");
  });
  it("never breaks a number or date, lets typed text run over empty cells, and wraps the rest without losing a word", () => {
    const cell = (text: string, more: Partial<{ whole: boolean; runsOver: boolean; align: "left" | "right" }> = {}) => ({ text, bold: false, italic: false, size: 10, align: "left" as const, wrap: false, edges: {}, runsOver: false, whole: false, ...more });
    const sheet = { name: "S", landscape: false, cols: [30, 30, 30], merges: [], hiddenRows: 0, hiddenCols: 0, unsaved: 0, drawings: false,
      rows: [[cell("01/01/2026", { whole: true, align: "right" }), undefined, undefined], [cell("a title that is long", { runsOver: true }), undefined, undefined], [cell("many words that must wrap here", { runsOver: true }), cell("x"), undefined]] };
    const plan = planSheet(sheet, DEFAULT_OPTIONS, measure);
    const lines = texts(plan.pages[0].ops).map((o) => o.text);
    expect(lines.slice(0, 2)).toEqual(["01/01/2026", "a title that is long"]);
    expect(lines.slice(2, -1).join(" ")).toBe("many words that must wrap here");
    expect(lines.slice(2, -1).length).toBeGreaterThan(1);
  });
  it("shrinks a wide sheet to the page, or keeps its size and continues the columns on later pages", () => {
    const cell = (text: string) => ({ text, bold: false, italic: false, size: 10, align: "left" as const, wrap: false, edges: {}, runsOver: false, whole: false });
    const sheet = { name: "Wide", landscape: false, cols: Array(10).fill(100), merges: [], hiddenRows: 0, hiddenCols: 0, unsaved: 0, drawings: false, rows: [Array.from({ length: 10 }, (_, i) => cell(`c${i}`))] };
    const fit = planSheet(sheet, DEFAULT_OPTIONS, measure);
    expect(fit.pages).toHaveLength(1);
    expect(fit.scale).toBeCloseTo((595.28 - 108) / 1000, 3);
    const actual = planSheet(sheet, { ...DEFAULT_OPTIONS, wide: "actual" }, measure);
    expect([actual.scale, actual.bands, actual.pages.length]).toEqual([1, 3, 3]);
    expect(actual.pages.flatMap((p) => texts(p.ops).map((o) => o.text))).toEqual(sheet.rows[0].map((c) => c.text));
    const tiny = planSheet({ ...sheet, cols: Array(40).fill(100) }, DEFAULT_OPTIONS, measure);
    expect(tiny.scale).toBe(0.4);
    expect(tiny.bands).toBeGreaterThan(1);
  });
  it("prints a CSV file with its codes as written, and refuses an empty file and another kind of file", async () => {
    const r = good(await excelToPdf([{ name: "codes.csv", bytes: enc("id,name\n007,\"Ana, A\"\n008,Bo\n") }], DEFAULT_OPTIONS, ctx(), font));
    expect((await pdfPages(r.data))[0].lines).toEqual(["id name", "007 Ana, A", "008 Bo"]);
    expect(r.stats.note).toContain("the grid is plain");
    expect(fail(await excelToPdf([{ name: "empty.csv", bytes: enc("") }], DEFAULT_OPTIONS, ctx(), font)).code).toBe("invalid_input");
    expect(fail(await excelToPdf([fixture("report.docx")], DEFAULT_OPTIONS, ctx(), font)).code).toBe("invalid_input");
  });
});

describe("HTML read for PDF pages", () => {
  const text = (b: Block) => (b.kind === "text" ? b.runs.map((r) => r.text).join("") : b.kind);
  it("leaves out what the page hides and counts it", () => {
    const read = htmlToBlocks('<style>.gone{display:none} #x p{visibility:hidden}</style><p>seen</p><p class="gone">no1</p><div id="x"><p>no2</p></div><p hidden>no3</p><p style="display:none">no4</p><div class="gone"><p>no5</p></div>', { links: true });
    expect(read.blocks.map(text)).toEqual(["seen"]);
    expect(read.hiddenParts).toBe(5);
  });
  it("draws a table with a border or heading cells as a grid, with spans and cell colours, and reads a layout table as paragraphs", () => {
    const grid = htmlToBlocks('<style>th{background:#eee}</style><table border="1"><tr><th colspan="2">Head</th></tr><tr><td rowspan="2">A</td><td bgcolor="#ff0000">B</td></tr><tr><td>C <b>bold</b><p>second</p></td></tr></table>', { links: true });
    const table = grid.blocks[0] as Block & { kind: "table" };
    expect(grid.tables).toBe(1);
    expect(table.rows.map((row) => row.map((c) => [c.runs.map((r) => r.text).join(""), c.span ?? 1, c.shade ?? ""]))).toEqual([[["Head", 2, "EEEEEE"]], [["A", 1, ""], ["B", 1, "FF0000"]], [["", 1, ""], ["C bold\nsecond", 1, ""]]]);
    const layout = htmlToBlocks("<table><tr><td>Left</td><td><h2>Right</h2></td></tr></table>", { links: true });
    expect([layout.tables, layout.blocks.map(text)]).toEqual([0, ["Left", "Right"]]);
    const styled = htmlToBlocks("<style>td{border:1px solid #333}</style><table><tr><td>a</td><td>b</td></tr></table>", { links: true });
    expect(styled.blocks[0].kind).toBe("table");
  });
  it("places a picture stored inside the HTML and never asks the web for one", () => {
    const png = readFileSync("tests/fixtures/sample.png");
    const read = htmlToBlocks(`<p>a</p><img width="100" src="data:image/png;base64,${png.toString("base64")}"><img src="https://x.test/a.png" alt="Far"><img src="https://x.test/t.gif" width="1" height="1">`, { links: true });
    expect([read.placed, read.pictures]).toEqual([1, 1]);
    const picture = read.blocks.find((b) => b.kind === "picture") as Block & { kind: "picture" };
    expect(picture.width).toBe(75);
    expect(read.blocks.map(text)).toContain("[Picture: Far]");
  });
  it("keeps text colour, background, alignment and size, and drops a colour that could not be read on its background", () => {
    const read = htmlToBlocks('<style>.banner{background:#1f4e78;color:#fff;font-size:32px;text-align:center} .faint{color:#fefefe}</style><div class="banner">Banner</div><p class="faint">ghost</p><p style="color:rgb(200,0,0)">red <span style="color:blue">blue</span></p>', { links: true });
    const [banner, ghost, red] = read.blocks as Array<Block & { kind: "text" }>;
    expect(banner).toMatchObject({ shade: "1F4E78", align: "center", scale: 2, runs: [{ text: "Banner", color: "FFFFFF" }] });
    expect(ghost.runs[0].color).toBeUndefined();
    expect(red.runs.map((r) => r.color)).toEqual(["C80000", "0000FF"]);
  });
  it("applies only rules it can read, by weight and then order", () => {
    const rules = readRules("p{color:red} .a{color:green} div > p.a{color:blue} p:hover{color:black} @media (max-width:5px){p{color:pink}} /* p{color:gray} */ p{font-weight:bold}");
    const node = (name: string, classes: string[] = []) => ({ name, id: "", classes });
    expect(styleFor(rules, [node("div"), node("p", ["a"])])).toEqual({ color: "0000FF", bold: true });
    expect(styleFor(rules, [node("section"), node("p", ["a"])])).toEqual({ color: "008000", bold: true });
    expect(styleFor(rules, [node("p")])).toEqual({ color: "FF0000", bold: true });
  });
  it("converts the styled sample page without running its script", async () => {
    const r = good(await htmlToPdf([fixture("styled.html")], { paper: "a4", margin: "normal", size: 11, missing: "refuse", links: true }, ctx(), font));
    const lines = (await pdfPages(r.data)).flatMap((p) => p.lines).join("\n");
    expect(lines).toContain("BANNER MARK");
    expect(lines).toContain("Ink \u017b\u00f3\u0142ty");
    expect(lines).not.toMatch(/HIDDEN MARK|SCRIPT MARK/);
    expect(r.stats.note).toMatch(/1 table drawn as a grid, 1 picture placed, 1 picture left out .*1 part the page hides left out/);
  });
});

describe("Email to PDF", () => {
  it("places a picture the email carries inside itself, draws its table, and names attachments", async () => {
    const png = readFileSync("tests/fixtures/sample.png").toString("base64");
    const eml = ["From: a@example.com", "Subject: Pic", "MIME-Version: 1.0", 'Content-Type: multipart/related; boundary="B"', "", "--B", "Content-Type: text/html; charset=utf-8", "", '<p>See</p><img src="cid:logo@x"><img src="http://x.test/far.png"><table border="1"><tr><td>1</td><td>2</td></tr></table>', "--B", "Content-Type: image/png", "Content-ID: <logo@x>", "Content-Transfer-Encoding: base64", "", png, "--B", "Content-Type: application/pdf", 'Content-Disposition: attachment; filename="bill.pdf"', "", "JVBERg==", "--B--", ""].join("\r\n");
    const email = readEmail(enc(eml));
    expect([...email.inline.keys()]).toEqual(["logo@x"]);
    expect(email.attachments).toEqual(["bill.pdf"]);
    const read = emailBlocks(email, { body: "formatted", links: true });
    expect([read.placed, read.pictures, read.tables]).toEqual([1, 1, 1]);
    const r = good(await emailToPdf([{ name: "pic.eml", bytes: enc(eml) }], { paper: "a4", margin: "normal", size: 11, missing: "refuse", body: "formatted", links: true }, ctx(), font));
    expect(r.stats.note).toMatch(/1 attachment named but not included, 1 table drawn as a grid, 1 picture placed, 1 picture left out/);
  });
  it("converts the sample invoice email with its table", async () => {
    const r = good(await emailToPdf([fixture("invoice.eml")], { paper: "a4", margin: "normal", size: 11, missing: "refuse", body: "formatted", links: true }, ctx(), font));
    const lines = (await pdfPages(r.data)).flatMap((p) => p.lines).join("\n");
    expect(lines).toMatch(/Invoice 1042 for October[\s\S]*Anna M\u00fcller[\s\S]*HTMLBODY MARK[\s\S]*Hosting 40.00/);
  });
});

describe("PDF to Word", () => {
  const piece = (str: string, x: number, y: number, size = 10): Piece => ({ str, x, y, width: str.length * size * 0.5, size });
  const page = (number: number, body: Piece[]): PagePieces => ({ number, width: 400, height: 500, pieces: [piece("Acme report", 40, 30), ...body, piece(`Page ${number} of 3`, 40, 480)] });
  const rows = [piece("Item", 40, 100), piece("Qty", 200, 100), piece("Pen", 40, 116), piece("2", 200, 116), piece("Ink", 40, 132), piece("5", 200, 132)];
  const pages = [page(1, [piece("Intro text here.", 40, 70), ...rows, piece("After the table.", 40, 170)]), page(2, [piece("Second page.", 40, 70)]), page(3, [piece("Third page.", 40, 70)])];
  it("takes lines that line up in columns for a table, and only when asked", () => {
    const lines = groupLines(pages[0].pieces.slice(1, -1), "position");
    expect(segments(lines, true, true).map((s) => (s.kind === "table" ? s.rows : s.text))).toEqual(["Intro text here.", [["Item", "Qty"], ["Pen", "2"], ["Ink", "5"]], "After the table."]);
    expect(segments(lines, true, false).every((s) => s.kind === "para")).toBe(true);
    // Bullets and list numbers standing before their text are list items, each a paragraph of its own.
    const list = groupLines([piece("\uf0b7", 40, 10), piece("First point", 70, 10), piece("\uf0b7", 40, 26), piece("Second point", 70, 26), piece("1. Step one", 40, 42), piece("2. Step two", 40, 58)], "position");
    expect(segments(list, true, true).map((s) => (s.kind === "para" ? s.text : "table"))).toEqual(["\u2022 First point", "\u2022 Second point", "1. Step one", "2. Step two"]);
    // One line with a gap is not a table.
    expect(segments(groupLines([piece("Name", 40, 10), piece("Value", 200, 10), piece("plain", 40, 30)], "position"), true, true).map((s) => s.kind)).toEqual(["para", "para"]);
  });
  it("finds repeated page headers and footers and turns the counting number into a page field", () => {
    const edges = repeatedEdges(pages.map((p) => ({ number: p.number, height: p.height, lines: groupLines(p.pieces, "position") })));
    expect([edges.header, edges.footer]).toEqual([["Acme report"], ["Page {page} of 3"]]);
    expect(edges.drop.map((d) => d.size)).toEqual([2, 2, 2]);
    expect(repeatedEdges([{ number: 1, height: 500, lines: groupLines(pages[0].pieces, "position") }]).header).toEqual([]);
  });
  it("writes a Word file with the table, the picture, and the header and footer as real parts", async () => {
    const picture = { x: 40, y: 180, width: 1000, height: 500, data: new Uint8Array(readFileSync("tests/fixtures/sample.png")), type: "png" as const };
    const plan = planPages([{ ...pages[0], pictures: [picture] }, pages[1], pages[2]], { layout: "paragraphs", order: "position", tables: true, pictures: true, edges: "move" });
    expect(plan.pages[0].items.map((i) => i.kind)).toEqual(["para", "table", "para", "picture"]);
    const zip = await JSZip.loadAsync(await packOffice(buildDocx(plan, pages[0], true)));
    const doc = await zip.file("word/document.xml")!.async("string");
    expect(doc.match(/<w:tbl>/g)).toHaveLength(1);
    expect(doc.match(/<w:tc>/g)).toHaveLength(6);
    expect(doc).not.toContain("Acme report");
    expect(doc).toMatch(/<w:headerReference w:type="default" r:id="rId\d"\/><w:footerReference/);
    // The picture is 1000 points wide; it is made to fit the text width and keeps its shape.
    const [, cx, cy] = /<wp:extent cx="(\d+)" cy="(\d+)"\/>/.exec(doc)!;
    expect(Number(cx)).toBe(Math.round(((8000 - 2268) / 20) * 12700));
    expect(Number(cx) / Number(cy)).toBeCloseTo(2, 3);
    expect(await zip.file("word/header1.xml")!.async("string")).toContain("Acme report");
    expect(await zip.file("word/footer1.xml")!.async("string")).toMatch(/Page <\/w:t>.*PAGE .*of 3/);
    expect(zip.file("word/media/image1.png")).not.toBeNull();
    expect(parseXml(doc).length).toBeGreaterThan(0);
    const kept = planPages(pages, { layout: "paragraphs", order: "position", tables: false, pictures: false, edges: "keep" });
    expect(kept.pages[0].paragraphs.map((p) => p.text)[0]).toBe("Acme report");
    expect(kept.header).toEqual([]);
  });
  it("reports what it rebuilt in the result", async () => {
    const reader: PieceReader = async () => ({ numPages: 3, page: async (n) => pages[n - 1], close() {} });
    const r = good(await pdfToWord([{ name: "acme.pdf", bytes: enc("%PDF-1.4") }], { pages: "all", layout: "paragraphs", order: "position", pageBreaks: true }, ctx(), reader));
    expect(r.stats.note).toMatch(/4 paragraphs from 3 pages, 1 table rebuilt from text that lines up in columns \(a guess: check them\), repeated page header and footer moved into the Word header and footer/);
    expect(r.files![0].name).toBe("acme.docx");
  });
});

describe("converter worker runner", () => {
  it("ends the worker and reports a cancel when the run is cancelled", async () => {
    let ended = 0;
    class Quiet { onmessage: ((e: { data: unknown }) => void) | null = null; onerror = null; constructor() { queueMicrotask(() => this.onmessage?.({ data: { type: "ready" } })); } postMessage() {} terminate() { ended++; } }
    const g = globalThis as { Worker?: unknown };
    const before = g.Worker;
    g.Worker = Quiet;
    try {
      const abort = new AbortController();
      const engine = await workerEngine<object>("word-to-pdf", async () => { throw new Error("the page engine must not run"); })();
      const pending = engine.run([], {}, { ...ctx(), signal: abort.signal });
      await new Promise((r) => setTimeout(r, 5));
      abort.abort();
      expect(fail(await pending).code).toBe("cancelled");
      expect(ended).toBe(1);
    } finally { g.Worker = before; }
  });
  it("runs the engine on the page when a worker cannot start, with the same result", async () => {
    const result: EngineResult = { ok: true, data: new Uint8Array([1]), stats: { bytesIn: 1, bytesOut: 1, itemsIn: 1 } };
    const engine = await workerEngine<{ a: number }>("word-to-pdf", async () => ({ run: async (_input, options) => (options.a === 1 ? result : { ok: false, error: { code: "invalid_input", message: "no" } }) }))();
    expect(await engine.run([], { a: 1 }, ctx())).toBe(result);
    expect(fail(await engine.run([], { a: 2 }, ctx())).message).toBe("no");
  });
});
