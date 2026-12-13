// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { silentLogger, type EngineContext, type EngineResult } from "../types";
import { DEFAULT_SHEET, breakUnits, layoutBlocks, tidyText, wrapRuns, type Measure } from "./textPdf";
import { visualOrder, writingOf } from "./typeset";
import { hasRtl, mostlyRtl, startsRtl } from "./textDirection";
import { groupLines, type Piece } from "./pageText";
import { readPieces } from "./pageTextRead";
import { htmlToBlocks } from "./htmlBlocks";
import { run as htmlToPdf } from "../html-to-pdf/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const good = (r: EngineResult) => { if ("error" in r) throw new Error(r.error.message); return r; };
const enc = (s: string) => new TextEncoder().encode(s);
const font = async (file: string) => new Uint8Array(readFileSync(`public/fonts/${file}`));
const measure: Measure = (text, _style, size) => Array.from(text).length * size * 0.5;
const PAGE = { width: 400, height: 600, margin: 50, size: 10 };

describe("writing systems and direction", () => {
  it("names the writing system of a character that needs its own font", () => {
    const of = (ch: string) => writingOf(ch.codePointAt(0)!);
    expect(["a", "\u00e9", "\u0416", "\u0639", "\u06d2", "\u05d0", "\u0939", "\u4e2d", "\u304b", "\ud55c", "\u2713", "\u{1F600}", "\u0e01"].map(of)).toEqual([null, null, null, "arabic", "arabic", "hebrew", "devanagari", "han", "kana", "hangul", "symbol", "emoji", null]);
  });
  it("takes a paragraph's direction from its first letter", () => {
    expect([startsRtl("12. \u0645\u0631\u062d\u0628\u0627 world"), startsRtl("Hello \u0645\u0631\u062d\u0628\u0627"), startsRtl("123"), hasRtl("abc \u05d0"), mostlyRtl("\u05d0\u05d1 a"), mostlyRtl("12 34")]).toEqual([true, false, false, true, true, false]);
  });
  it("puts right-to-left words in drawing order and leaves numbers and Latin words as written", () => {
    const text = "ab \u05d0\u05d1 12 cd";
    const { order, levels } = visualOrder(text, "ltr");
    expect(order.map((i) => text[i]).join("")).toBe("ab 12 \u05d1\u05d0 cd");
    expect(levels[3] & 1).toBe(1);
    expect(visualOrder("abc", "ltr").order).toEqual([0, 1, 2]);
    const rtl = "\u05d0\u05d1 ab";
    expect(visualOrder(rtl, "rtl").order.map((i) => rtl[i]).join("")).toBe("ab \u05d1\u05d0");
  });
  it("keeps the joiner that shapes Persian words and drops stray ones", () => {
    expect(tidyText("\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645")).toBe("\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645");
    expect(tidyText("a\u200cb\u200d \u2764\ufe0f")).toBe("ab \u2764");
  });
});

describe("line breaking and placing", () => {
  it("breaks Chinese and Japanese after any character and keeps punctuation with its character", () => {
    expect(breakUnits("plain-word")).toEqual(["plain-word"]);
    expect(breakUnits("\u4e2d\u6587\uff0c\u6d4b\u8bd5abc\u3002")).toEqual(["\u4e2d", "\u6587\uff0c", "\u6d4b", "\u8bd5", "abc\u3002"]);
    expect(breakUnits("\u300c\u65e5\u672c\u300d")).toEqual(["\u300c\u65e5", "\u672c\u300d"]);
    const lines = wrapRuns([{ text: "\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341", style: "regular" }], 10, 20, measure);
    expect(lines.map((l) => l.map((p) => p.text).join(""))).toEqual(["\u4e00\u4e8c\u4e09\u56db", "\u4e94\u516d\u4e03\u516b", "\u4e5d\u5341"]);
  });
  it("sets a right-to-left paragraph against the right margin with its list marker on the right", () => {
    const [page] = layoutBlocks([
      { kind: "text", runs: [{ text: "\u0645\u0631\u062d\u0628\u0627", style: "regular" }], marker: "1.", indent: 20 },
      { kind: "text", runs: [{ text: "Hello", style: "regular" }], marker: "1.", indent: 20 },
      { kind: "text", runs: [{ text: "\u0645\u0631\u062d\u0628\u0627", style: "regular" }], align: "left" },
    ], PAGE, measure);
    const [arabic, latin, forced] = page;
    // Five letters are 25 wide: the text ends 20 short of the right margin (350), and the marker sits beyond it.
    expect(arabic.rtl).toBe(true);
    expect(arabic.parts.map((p) => [p.text, p.x])).toEqual([["1.", 335], ["\u0645\u0631\u062d\u0628\u0627", 305]]);
    expect(latin.rtl).toBeUndefined();
    expect(latin.parts.map((p) => [p.text, p.x])).toEqual([["1.", 55], ["Hello", 70]]);
    expect(forced.parts[0].x).toBe(50);
  });
  it("follows a web page's dir attribute and direction rule over the first letter", () => {
    const { blocks } = htmlToBlocks('<p dir="rtl">English \u0639</p><div style="direction: rtl"><p>Inner</p><p dir="ltr">\u0639 back</p></div><p>Plain</p>', { links: false });
    expect(blocks.map((b) => (b.kind === "text" ? b.rtl : "other"))).toEqual([true, true, false, undefined]);
    const [page] = layoutBlocks(blocks, PAGE, measure);
    expect(page[0].parts[0].x).toBe(350 - 9 * 5);
  });
  it("sets right-to-left text in a table cell against the cell's right edge", () => {
    const [page] = layoutBlocks([{ kind: "table", rows: [[{ runs: [{ text: "ab", style: "regular" }] }, { runs: [{ text: "\u05d0\u05d1", style: "regular" }] }]] }], PAGE, measure);
    const texts = page.filter((l) => l.parts.length);
    expect(texts.map((l) => [l.parts[0].x, !!l.rtl])).toEqual([[54, false], [336, true]]);
  });
  it("joins the pieces of an Arabic line from the right when a PDF is read", () => {
    const piece = (str: string, x: number): Piece => ({ str, x, y: 100, width: 30, size: 10 } as Piece);
    expect(groupLines([piece("\u0627\u0644\u0639\u0627\u0644\u0645", 10), piece("\u0645\u0631\u062d\u0628\u0627", 45)], "position")[0].text).toBe("\u0645\u0631\u062d\u0628\u0627 \u0627\u0644\u0639\u0627\u0644\u0645");
    expect(groupLines([piece("Hello", 10), piece("world", 45)], "position")[0].text).toBe("Hello world");
  });
});

describe("drawing every supported writing system", () => {
  const html = `<h1>Languages</h1><p>Caf\u00e9 \u017b\u00f3\u0142\u0107 \u039a\u03b1\u03bb\u03b7 \u041f\u0440\u0438\u0432\u0435\u0442</p><p>\u0645\u0631\u062d\u0628\u0627 \u0628\u0627\u0644\u0639\u0627\u0644\u0645 (2026)</p><p>\u06cc\u06c1 \u0627\u0631\u062f\u0648 \u06c1\u06d2</p><p>\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645</p><p>\u05e9\u05dc\u05d5\u05dd \u05e2\u05d5\u05dc\u05dd</p><p>\u0939\u093f\u0928\u094d\u0926\u0940 \u092a\u093e\u0920</p><p>\u4e2d\u6587\u6d4b\u8bd5 <b>\u7c97\u4f53</b></p><p>\u65e5\u672c\u8a9e\u306e\u30c6\u30b9\u30c8</p><p>\ud55c\uad6d\uc5b4 \uc2dc\ud5d8</p><p>\u{1F600} \u2713 \u2192</p>`;
  it("draws Arabic, Urdu, Persian, Hebrew, Hindi, Chinese, Japanese, Korean, symbols and emoji without refusing, and stores only the letters used", async () => {
    const r = good(await htmlToPdf([{ name: "all.html", bytes: enc(html) }], { ...DEFAULT_SHEET, links: true }, ctx(), font));
    expect(r.stats.note ?? "").not.toContain("printed as ?");
    expect(r.data.length).toBeLessThan(150_000);
    const { PDFDocument, PDFDict, PDFName, PDFRawStream } = await import("pdf-lib");
    const context = (await PDFDocument.load(r.data)).context;
    const stored = context.enumerateIndirectObjects().map(([, o]) => (o instanceof PDFDict ? o.lookup(PDFName.of("FontFile2")) : undefined)).filter((o) => o instanceof PDFRawStream);
    // One cut-down font per writing system in use (Chinese bold is an outline of the regular font).
    expect(stored.length).toBeGreaterThanOrEqual(8);
    const opened = await readPieces(r.data);
    if ("needsPassword" in opened) throw new Error("locked");
    const text = (await opened.page(1)).pieces.map((p) => p.str).join(" ");
    await opened.close();
    for (const word of ["Languages", "Caf\u00e9", "\u041f\u0440\u0438\u0432\u0435\u0442", "\u4e2d\u6587", "\u6d4b\u8bd5", "\u7c97\u4f53", "\u30c6\u30b9\u30c8", "\ud55c\uad6d\uc5b4", "2026"]) expect(text).toContain(word);
  });
  it("still names writing no bundled font holds, and can print ? for it", async () => {
    const bytes = enc("<p>\u0e20\u0e32\u0e29\u0e32 and \u0645\u0631\u062d\u0628\u0627</p>");
    const refused = await htmlToPdf([{ name: "thai.html", bytes }], { ...DEFAULT_SHEET, links: true }, ctx(), font);
    if (!("error" in refused)) throw new Error("expected a refusal");
    expect(refused.error.message).toMatch(/cannot draw: "\u0e20".*Thai/);
    const marked = good(await htmlToPdf([{ name: "thai.html", bytes }], { ...DEFAULT_SHEET, links: true, missing: "mark" }, ctx(), font));
    expect(marked.stats.note).toContain("4 characters the fonts lack printed as ?");
  });
});
