// @vitest-environment node
import { run as wordToTxt } from "../word-to-txt/engine";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { silentLogger, type EngineContext, type EngineResult } from "../types";
import { DEFAULT_SHEET, columnWidths, layoutBlocks, type Block, type Measure } from "./textPdf";
import { groupLines } from "./pageText";
import { readPieces } from "./pageTextRead";
import { WORD, openOffice, packOffice, setPartText, type OfficePackage } from "./officeParts";
import { wordPlainText } from "./wordDocument";
import { cleanedHtml, mammothHtml } from "./wordHtml";
import { edgeText, formatCounter, wordPrintText } from "./wordPrint";
import { run as wordToPdf, wordBlocks, type Options } from "../word-to-pdf/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const fail = (r: EngineResult) => { if (!("error" in r)) throw new Error("expected a refusal"); return r.error; };
const good = (r: EngineResult) => { if ("error" in r) throw new Error(r.error.message); return r; };
const measure: Measure = (text, _style, size) => text.length * size * 0.5;
const enc = (s: string) => new TextEncoder().encode(s);
const fontFromDisk = async (file: string) => new Uint8Array(readFileSync(`public/fonts/${file}`));
const SHEET: Options = { ...DEFAULT_SHEET, paper: "document", edges: true };
const PNG = new Uint8Array(readFileSync("tests/fixtures/sample.png")), GIF = new Uint8Array(readFileSync("tests/fixtures/sample.gif"));

async function pdfPages(data: Uint8Array) {
  const opened = await readPieces(data);
  if ("needsPassword" in opened) throw new Error("locked");
  const out: string[][] = [];
  for (let n = 1; n <= opened.numPages; n++) out.push(groupLines((await opened.page(n)).pieces, "position").map((l) => l.text.replace(/\t/g, " ").replace(/ +/g, " ").trim()));
  await opened.close();
  return out;
}

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const STYLES = `${head}<w:styles ${NS}>
<w:style w:type="paragraph" w:styleId="H1"><w:name w:val="heading 1"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/></w:style>
<w:style w:type="paragraph" w:styleId="ListNumber"><w:name w:val="List Number"/><w:pPr><w:numPr><w:numId w:val="5"/></w:numPr></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr></w:style></w:styles>`;
const NUMBERING = `${head}<w:numbering ${NS}>
<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\uF0B7"/></w:lvl></w:abstractNum>
<w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl><w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%1.%2)"/></w:lvl></w:abstractNum>
<w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:start w:val="4"/><w:numFmt w:val="upperRoman"/><w:lvlText w:val="(%1)"/></w:lvl></w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="5"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="7"><w:abstractNumId w:val="2"/></w:num></w:numbering>`;
const p = (text: string, pPr = "", rPr = "") => `<w:p>${pPr && `<w:pPr>${pPr}</w:pPr>`}<w:r>${rPr && `<w:rPr>${rPr}</w:rPr>`}<w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const num = (id: number, lvl = 0) => `<w:numPr><w:ilvl w:val="${lvl}"/><w:numId w:val="${id}"/></w:numPr>`;
const drawing = (rid: string, cx: number, cy: number) => `<w:r><w:drawing><wp:inline><wp:extent cx="${cx}" cy="${cy}"/><a:graphic><a:graphicData><a:blip r:embed="${rid}"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;

async function docx(body: string, extra: Record<string, string | Uint8Array> = {}) {
  const pkg: OfficePackage = new Map();
  setPartText(pkg, "[Content_Types].xml", `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="gif" ContentType="image/gif"/></Types>`);
  setPartText(pkg, "word/styles.xml", STYLES);
  setPartText(pkg, "word/numbering.xml", NUMBERING);
  setPartText(pkg, "word/_rels/document.xml.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/image" Target="media/a.png"/><Relationship Id="rId2" Type="${REL}/image" Target="media/b.gif"/><Relationship Id="rId8" Type="${REL}/header" Target="header1.xml"/><Relationship Id="rId9" Type="${REL}/footer" Target="footer1.xml"/></Relationships>`);
  setPartText(pkg, "word/document.xml", `${head}<w:document ${NS}><w:body>${body}</w:body></w:document>`);
  for (const [k, v] of Object.entries(extra)) { if (typeof v === "string") setPartText(pkg, k, v); else pkg.set(k, v); }
  return packOffice(pkg);
}
const open = async (body: string, extra: Record<string, string | Uint8Array> = {}) => { const pkg = await openOffice({ name: "a.docx", bytes: await docx(body, extra) }, WORD); return { pkg, read: wordPrintText(pkg) }; };

describe("Word to TXT", () => {
  it("writes numbered steps with their number and bullets with a dash", async () => {
    const body = p("First", '<w:pStyle w:val="ListNumber"/>') + p("Detail", num(5, 1)) + p("Second", num(5)) + p("Point", '<w:pStyle w:val="ListBullet"/>') + p("Clause", num(7)) + p("Heading", `<w:pStyle w:val="H1"/>${num(5)}`) + p("Third", num(5)) + p("Plain", num(0));
    const r = await wordToTxt([{ name: "a.docx", bytes: await docx(body) }], { blankLines: false, notes: false }, { onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
    if ("error" in r) throw new Error(r.error.message);
    expect(new TextDecoder().decode(r.data)).toBe("1. First\n  1.a) Detail\n2. Second\n- Point\n(IV) Clause\nHeading\n3. Third\nPlain\n");
  });
});

describe("list numbers in every Word reader", () => {
  const step = (text: string, id = 5, lvl = 0) => p(text, num(id, lvl));
  const body = step("One") + step("Sub", 5, 1) + p("between") + step("Two") + step("Clause", 7)
    + `<w:tbl><w:tr><w:tc>${step("In cell")}${step("Dot", 1)}</w:tc></w:tr></w:tbl>` + step("After") + p("Styled", '<w:pStyle w:val="ListNumber"/>');
  it("counts steps inside a table, so the ones after it are right in text and PDF", async () => {
    const { pkg, read } = await open(body);
    expect(wordPlainText(pkg, { blankLines: false, notes: false }).text).toBe("1. One\n  1.a) Sub\nbetween\n2. Two\n(IV) Clause\n3. In cell Dot\n4. After\n5. Styled\n");
    expect(read.blocks.flatMap((b) => (b.kind === "p" && b.marker ? [b.marker] : []))).toEqual(["1.", "1.a)", "2.", "(IV)", "4.", "5."]);
  });
  it("shows the same numbers in the web page", async () => {
    const run = { onProgress() {}, signal: new AbortController().signal, logger: silentLogger };
    const html = await cleanedHtml({ name: "a.docx", bytes: await docx(body) }, true, run, { toHtml: mammothHtml, clean: (h) => h });
    expect(html).toContain('<ol><li>One<ol><li style="list-style-type:&quot;1.a) &quot;">Sub</li></ol></li></ol><p>between</p>');
    expect(html).toContain('<ol><li value="2">Two</li><li value="4" style="list-style-type:&quot;(IV) &quot;">Clause</li></ol>');
    expect(html).toContain('<li value="3">In cell</li>');
    expect(html).toContain('<li value="4">After</li>');
    expect(html).toMatch(/<li>Styled<\/li>|<p>5\. Styled<\/p>/);
    expect(html).not.toMatch(/[\uE0F0\uE0F1]/);
  });
});

describe("Word reader for printing", () => {
  it("numbers list items the way the document defines them", async () => {
    const { read } = await open([
      p("One", '<w:pStyle w:val="ListNumber"/>'), p("Two", '<w:pStyle w:val="ListNumber"/>'),
      p("Inner a", num(5, 1)), p("Inner b", num(5, 1)), p("Three", num(5)), p("Inner again", num(5, 1)),
      p("Dot", '<w:pStyle w:val="ListBullet"/>'), p("Roman", num(7)), p("Roman next", num(7)), p("Plain"),
      p("Numbered heading", `<w:pStyle w:val="H1"/>${num(5)}`),
    ].join(""));
    const markers = read.blocks.map((b) => (b.kind === "p" ? [b.marker, b.list] : null));
    expect(markers).toEqual([["1.", 0], ["2.", 0], ["2.a)", 1], ["2.b)", 1], ["3.", 0], ["3.a)", 1], ["\u2022", 0], ["(IV)", 0], ["(V)", 0], [undefined, -1], [undefined, -1]]);
  });
  it("writes counters as letters and Roman numerals", () => {
    expect([formatCounter(1, "lowerLetter"), formatCounter(27, "upperLetter"), formatCounter(1994, "upperRoman"), formatCounter(4, "lowerRoman"), formatCounter(7, "decimalZero"), formatCounter(12, "decimal")]).toEqual(["a", "AA", "MCMXCIV", "iv", "07", "12"]);
  });
  it("reads the Title style, alignment and colours", async () => {
    const { read } = await open(p("Big title", '<w:pStyle w:val="Title"/><w:jc w:val="center"/>') + p("red", "", '<w:color w:val="c00000"/><w:b/>') + p("auto", "", '<w:color w:val="auto"/>'));
    expect(read.blocks[0]).toMatchObject({ title: true, level: 0, align: "center" });
    expect(read.blocks[1]).toMatchObject({ runs: [{ text: "red", bold: true, color: "C00000" }] });
    expect((read.blocks[2] as { runs: unknown[] }).runs[0]).toMatchObject({ color: undefined });
    const plan = wordBlocks(read);
    expect(plan.blocks[0]).toMatchObject({ scale: 2.1, align: "center", runs: [{ style: "bold" }] });
    expect(plan.blocks[1]).toMatchObject({ runs: [{ color: "C00000", style: "bold" }] });
  });
  it("reads a table as cells with widths, merged columns and shading", async () => {
    const tbl = `<w:tbl><w:tblGrid><w:gridCol w:w="1000"/><w:gridCol w:w="3000"/></w:tblGrid>
<w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/><w:shd w:val="clear" w:fill="1F4E78"/></w:tcPr>${p("Wide head", "", "<w:b/>")}</w:tc></w:tr>
<w:tr><w:tc>${p("A")}${p("second line")}</w:tc><w:tc>${p("item", num(5))}</w:tc></w:tr></w:tbl>`;
    const { read } = await open(tbl);
    expect(read.blocks).toEqual([{ kind: "table", widths: [1000, 3000], rows: [
      [{ span: 2, shade: "1F4E78", runs: [{ text: "Wide head", bold: true, italic: false, color: undefined }] }],
      [{ span: 1, shade: undefined, runs: [{ text: "A", bold: false, italic: false, color: undefined }, { text: "\n", bold: false, italic: false }, { text: "second line", bold: false, italic: false, color: undefined }] },
       { span: 1, shade: undefined, runs: [{ text: "1. ", bold: false, italic: false }, { text: "item", bold: false, italic: false, color: undefined }] }],
    ] }]);
  });
  it("finds pictures with their size, and the page, header and footer of the first section", async () => {
    const sect = '<w:sectPr><w:headerReference w:type="default" r:id="rId8"/><w:footerReference w:type="default" r:id="rId9"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1800" w:bottom="1440" w:left="1800"/></w:sectPr>';
    const footer = `${head}<w:ftr ${NS}><w:p><w:r><w:t xml:space="preserve">Page </w:t></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>7</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r><w:r><w:t xml:space="preserve"> of </w:t></w:r><w:fldSimple w:instr=" NUMPAGES "><w:r><w:t>9</w:t></w:r></w:fldSimple></w:p></w:ftr>`;
    const { read, pkg } = await open(`<w:p><w:r><w:t>Chart:</w:t></w:r>${drawing("rId1", 2540000, 1270000)}${drawing("rId2", 914400, 914400)}</w:p>${sect}`, { "word/media/a.png": PNG, "word/media/b.gif": GIF, "word/header1.xml": `${head}<w:hdr ${NS}>${p("Report &amp; Co")}</w:hdr>`, "word/footer1.xml": footer });
    expect(read.blocks.slice(1)).toEqual([{ kind: "picture", part: "word/media/a.png", width: 200, height: 100 }, { kind: "picture", part: "word/media/b.gif", width: 72, height: 72 }]);
    expect([read.pictures, read.header, read.footer]).toEqual([2, "Report & Co", "Page {page} of {pages}"]);
    expect(read.page).toEqual({ width: 612, height: 792, margins: { top: 72, right: 90, bottom: 72, left: 90 } });
    const plan = wordBlocks(read, pkg);
    expect([plan.placed, plan.leftOut, plan.blocks.map((b) => b.kind)]).toEqual([1, 1, ["text", "picture"]]);
  });
  it("keeps a field result that is not a page number", () => {
    expect(edgeText(`<w:hdr ${NS}><w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> DATE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>4 May 2026</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:hdr>`)).toBe("4 May 2026");
  });
});

describe("tables and pictures on pages", () => {
  const page = { width: 300, height: 200, margin: 20, size: 10 };
  const cell = (text: string) => ({ runs: [{ text, style: "regular" as const }] });
  it("shares the width between columns by their stored widths", () => {
    expect(columnWidths([[cell("a"), cell("b")]], [1000, 3000], 260)).toEqual([65, 195]);
    expect(columnWidths([[cell("a"), cell("b"), cell("c")]], undefined, 300)).toEqual([100, 100, 100]);
    expect(columnWidths([[{ ...cell("a"), span: 2 }, cell("b")]], [100], 300)).toEqual([100, 100, 100]);
  });
  it("draws one box per cell, as tall as the longest cell, with the text inside it", () => {
    const blocks: Block[] = [{ kind: "table", widths: [1, 1], rows: [[{ ...cell("Head"), shade: "EEEEEE" }, cell("one two three four five six seven eight nine ten")]] }];
    const [lines] = layoutBlocks(blocks, page, measure);
    const boxes = lines.filter((l) => l.box).map((l) => [l.y, l.box!.x, l.box!.w, l.box!.h, l.box!.shade]);
    // The second cell's 48 characters at 5 points each need 2 lines in a 122-point column: 2 lines of 14 points plus 8 points of padding.
    expect(boxes).toEqual([[20, 20, 130, 36, "EEEEEE"], [20, 150, 130, 36, undefined]]);
    const texts = lines.filter((l) => l.parts.length).map((l) => [l.y, l.parts[0].x, l.parts.map((q) => q.text).join("")]);
    expect(texts).toEqual([[34, 24, "Head"], [34, 154, "one two three four five"], [48, 154, "six seven eight nine ten"]]);
  });
  it("moves a row that does not fit to the next page whole, and divides only a row taller than a page", () => {
    const filler: Block = { kind: "text", runs: [{ text: Array(9).fill("line").join("\n"), style: "regular" }] };
    const moved = layoutBlocks([filler, { kind: "table", rows: [[cell("a\nb\nc")]] }], page, measure);
    expect(moved.length).toBe(2);
    expect(moved[0].some((l) => l.box)).toBe(false);
    expect(moved[1].filter((l) => l.box).map((l) => l.box!.h)).toEqual([50]);
    const words = Array.from({ length: 30 }, (_, i) => `w${i}`);
    const tall = layoutBlocks([{ kind: "table", rows: [[cell(words.join("\n"))]] }], page, measure);
    expect(tall.length).toBeGreaterThan(1);
    expect(tall.flatMap((pg) => pg.filter((l) => l.parts.length).map((l) => l.parts[0].text))).toEqual(words);
    for (const pg of tall) for (const l of pg) if (l.box) expect(l.y + l.box.h).toBeLessThanOrEqual(180 + 1e-6);
  });
  it("keeps a picture's size, shrinks one wider than the page and never stretches it", () => {
    const picture = (width: number, height: number): Block => ({ kind: "picture", data: PNG, type: "png", width, height });
    const [lines] = layoutBlocks([picture(100, 50), picture(520, 130)], page, measure);
    expect(lines.map((l) => l.picture && [l.y, l.picture.w, l.picture.h])).toEqual([[20, 100, 50], [76, 260, 65]]);
    const pages = layoutBlocks([picture(100, 150), picture(100, 150)], page, measure);
    expect(pages.map((pg) => pg.length)).toEqual([1, 1]);
  });
  it("centres and right-aligns lines", () => {
    const at = (align: "center" | "right") => layoutBlocks([{ kind: "text", align, runs: [{ text: "abcd", style: "regular" }] }], page, measure)[0][0].parts[0].x;
    expect([at("center"), at("right")]).toEqual([140, 260]);
  });
});

describe("Word to PDF", () => {
  const sect = (w: number, h: number) => `<w:sectPr><w:headerReference w:type="default" r:id="rId8"/><w:footerReference w:type="default" r:id="rId9"/><w:pgSz w:w="${w}" w:h="${h}"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>`;
  const edges = { "word/header1.xml": `${head}<w:hdr ${NS}>${p("Report header")}</w:hdr>`, "word/footer1.xml": `${head}<w:ftr ${NS}><w:p><w:r><w:t xml:space="preserve">Page </w:t></w:r><w:fldSimple w:instr=" PAGE "><w:r><w:t>1</w:t></w:r></w:fldSimple><w:r><w:t xml:space="preserve"> of </w:t></w:r><w:fldSimple w:instr="NUMPAGES"><w:r><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`, "word/media/a.png": PNG, "word/media/b.gif": GIF };
  it("places a JPG picture too", async () => {
    const { read, pkg } = await open(`<w:p>${drawing("rId1", 914400, 914400)}</w:p>`, { "word/media/a.png": new Uint8Array(readFileSync("tests/fixtures/sample.jpg")) });
    expect(wordBlocks(read, pkg).blocks.filter((b) => b.kind === "picture")).toMatchObject([{ type: "jpg", width: 72, height: 72 }]);
  });
  const body = [
    p("Quarterly Report", '<w:pStyle w:val="Title"/>'), p("Step one", '<w:pStyle w:val="ListNumber"/>'), p("Step two", '<w:pStyle w:val="ListNumber"/>'),
    `<w:tbl><w:tr><w:tc>${p("Region")}</w:tc><w:tc>${p("Units")}</w:tc></w:tr><w:tr><w:tc>${p("North")}</w:tc><w:tc>${p("120")}</w:tc></w:tr></w:tbl>`,
    `<w:p><w:r><w:t>Chart</w:t></w:r>${drawing("rId1", 1270000, 635000)}${drawing("rId2", 914400, 914400)}</w:p>`,
    '<w:p><w:r><w:br w:type="page"/></w:r></w:p>', p("Second page"),
  ].join("");
  it("uses the document's paper, prints header and footer with real page numbers, numbers the steps and places the picture", async () => {
    const r = good(await wordToPdf([{ name: "report.docx", bytes: await docx(body + sect(12240, 15840), edges) }], SHEET, ctx()));
    const { PDFDocument, PDFName } = await import("pdf-lib");
    const doc = await PDFDocument.load(r.data);
    expect(doc.getPages().map((pg) => [pg.getWidth(), pg.getHeight()])).toEqual([[612, 792], [612, 792]]);
    expect(await pdfPages(r.data)).toEqual([
      ["Report header", "Quarterly Report", "1. Step one", "2. Step two", "Region Units", "North 120", "Chart", "Page 1 of 2"],
      ["Report header", "Second page", "Page 2 of 2"],
    ]);
    const pictures = doc.getPage(0).node.Resources()!.lookup(PDFName.of("XObject"));
    expect(pictures).toBeDefined();
    expect(r.stats.note).toBe("2 pages, set again from the document's content, so fonts, spacing and page ends differ from Word, 1 table, 1 picture placed, 1 picture left out (only PNG and JPG pictures outside tables are placed), header and footer printed");
  });
  it("uses the chosen paper instead, and leaves the header and footer out when asked", async () => {
    const r = good(await wordToPdf([{ name: "report.docx", bytes: await docx(body + sect(12240, 15840), edges) }], { ...SHEET, paper: "a4", edges: false }, ctx()));
    const { PDFDocument } = await import("pdf-lib");
    expect((await PDFDocument.load(r.data)).getPage(0).getWidth()).toBeCloseTo(595.28);
    expect((await pdfPages(r.data)).flat()).not.toContain("Report header");
    expect(r.stats.note).not.toContain("header");
  });
  it("falls back to A4 and says so when the file stores no page size", async () => {
    const r = good(await wordToPdf([{ name: "a.docx", bytes: await docx(p("Hello")) }], SHEET, ctx()));
    const { PDFDocument } = await import("pdf-lib");
    expect((await PDFDocument.load(r.data)).getPage(0).getWidth()).toBeCloseTo(595.28);
    expect(r.stats.note).toContain("A4 used because the document stores no page size");
  });
  it("prints Polish, Greek and Russian as written, and names writing the fonts lack", async () => {
    const wide = good(await wordToPdf([{ name: "a.docx", bytes: await docx(p("Za\u017c\u00f3\u0142\u0107 g\u0119\u015bl\u0105 \u039a\u03b1\u03bb\u03b7\u03bc\u03ad\u03c1\u03b1 \u041f\u0440\u0438\u0432\u0435\u0442") + sect(11906, 16838), edges) }], SHEET, ctx(), fontFromDisk));
    expect((await pdfPages(wide.data))[0][1]).toBe("Za\u017c\u00f3\u0142\u0107 g\u0119\u015bl\u0105 \u039a\u03b1\u03bb\u03b7\u03bc\u03ad\u03c1\u03b1 \u041f\u0440\u0438\u0432\u0435\u0442");
    // Only the letters used are stored, cut down by HarfBuzz. A subset made by the PDF library lost glyphs: the text could be selected but most letters were not drawn.
    const fontkit = (await import("@pdf-lib/fontkit")).default;
    const { PDFDocument, PDFDict, PDFName, PDFRawStream, decodePDFRawStream } = await import("pdf-lib");
    const context = (await PDFDocument.load(wide.data)).context;
    const stored = context.enumerateIndirectObjects().map(([, o]) => (o instanceof PDFDict ? o.lookup(PDFName.of("FontFile2")) : undefined)).filter((o): o is import("pdf-lib").PDFRawStream => o instanceof PDFRawStream);
    expect(stored.length).toBeGreaterThan(0);
    const original = fontkit.create(Buffer.from(await fontFromDisk("NotoSans-Regular.ttf")));
    for (const stream of stored) {
      const font = fontkit.create(Buffer.from(decodePDFRawStream(stream).decode()));
      expect(font.numGlyphs).toBeLessThan(original.numGlyphs / 10);
      for (const ch of "Za\u017c\u00f3\u0142\u0107\u039a\u041f") expect((font.glyphForCodePoint(ch.codePointAt(0)!).path as unknown as { commands: unknown[] }).commands.length).toBeGreaterThan(0);
    }
    const refused = fail(await wordToPdf([{ name: "a.docx", bytes: await docx(p("\u0e44\u0e17\u0e22") + sect(11906, 16838), edges) }], SHEET, ctx(), fontFromDisk));
    expect(refused.message).toContain('"\u0e44"');
    expect(refused.message).toContain("Thai");
  });
  it("refuses a file that is not a Word document and one with nothing to print", async () => {
    expect(fail(await wordToPdf([{ name: "a.docx", bytes: enc("hello") }], SHEET, ctx())).code).toBe("invalid_input");
    expect(fail(await wordToPdf([{ name: "a.docx", bytes: await docx(`<w:p>${drawing("rId2", 914400, 914400)}</w:p>${sect(11906, 16838)}`, edges) }], SHEET, ctx())).message).toContain("holds no text, table or PNG or JPG picture");
  });
});
