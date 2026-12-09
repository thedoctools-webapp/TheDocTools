// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFString, PDFBool, StandardFonts } from "pdf-lib";
import { silentLogger, type EngineResult } from "../types";
import { run as words, readingTime, pageRanges } from "../pdf-word-counter/engine";
import { run as structure } from "../pdf-structure-viewer/engine";
import { run as a11y } from "../pdf-accessibility-checker/engine";
import { joinItems, countWords } from "./pdfText";
import { countText } from "./textStats";
import { pdfVersion, isLockedFile } from "./pdfStructure";
import { run as protect } from "../protect-pdf/engine";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
const ok = (r: EngineResult) => { if ("error" in r) throw new Error(r.error.message); return r; };
const errOf = (r: EngineResult) => { if ("error" in r) return r.error; throw new Error("expected error"); };

async function textPdf(pageTexts: string[]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const t of pageTexts) {
    const p = doc.addPage([400, 400]);
    t.split("\n").forEach((line, i) => line && p.drawText(line, { x: 20, y: 360 - i * 20, size: 12, font }));
  }
  return doc;
}

describe("shared text helpers", () => {
  it("joins split word pieces without adding spaces, and adds spaces at gaps and new lines", () => {
    const it = (str: string, x: number, y: number, width: number) => ({ str, transform: [12, 0, 0, 12, x, y], width, height: 12 });
    expect(joinItems([it("Hel", 0, 100, 18), it("lo", 18, 100, 10), it("world", 34, 100, 30), it("Next", 0, 80, 24)])).toBe("Hello world\nNext");
  });
  it("counts words, ignoring punctuation", () => {
    expect(countWords("Hello, world - this is   fine.")).toBe(5);
    expect(countWords("")).toBe(0);
    // Same number as the Word Counter for the same text.
    expect(countWords("A well-known 3.14 don't example.com")).toBe(countText("A well-known 3.14 don't example.com").words);
    expect(countWords("A well-known 3.14 don't example.com")).toBe(5);
  });
  it("formats reading time and page ranges", () => {
    expect(readingTime(0)).toBe("0 min");
    expect(readingTime(100)).toBe("about 27 sec");
    expect(readingTime(750)).toBe("about 3 min 20 sec");
    expect(readingTime(27000)).toBe("about 2 h 0 min");
    expect(readingTime(2250)).toBe("about 10 min");
    expect(pageRanges([1, 2, 3, 5, 7, 8])).toBe("1-3, 5, 7-8");
  });
});

describe("pdf-word-counter", () => {
  it("counts words per page and in total, and flags pages without text", async () => {
    const doc = await textPdf(["One two three\nfour five", "", "six seven"]);
    const r = ok(await words([{ name: "w.pdf", bytes: await doc.save() }], {}, ctx()));
    expect(r.report?.title).toBe("7 words");
    expect(r.report?.rows.map((x) => x.slice(0, 2))).toEqual([["1", "5"], ["2", "0"], ["3", "2"], ["Total", "7"]]);
    expect(r.report?.rows[1][3]).toBe("No text found");
    expect(r.stats.note).toContain("no text on page 2");
  });

  it("points to OCR when no page has text", async () => {
    const doc = await textPdf(["", ""]);
    const r = ok(await words([{ name: "s.pdf", bytes: await doc.save() }], {}, ctx()));
    expect(r.stats.note).toContain("OCR PDF");
  });

  it("asks for Unlock PDF when the file needs a password", async () => {
    const bytes = await (await textPdf(["secret words"])).save();
    const locked = ok(await protect([{ name: "l.pdf", bytes }], { password: "pw1234", confirm: "pw1234", allowPrinting: true, allowCopying: true, allowModifying: true }, ctx())).data;
    const e = errOf(await words([{ name: "l.pdf", bytes: locked }], {}, ctx()));
    expect(e.code).toBe("invalid_input");
    expect(e.message).toContain("Unlock PDF");
  });
});

describe("pdf-structure-viewer", () => {
  it("lists version, details, contents and each page", async () => {
    const doc = await textPdf(["Hello", ""]);
    doc.setTitle("Report");
    doc.getPage(1).setRotation({ type: "degrees", angle: 90 } as never);
    const bytes = await doc.save();
    expect(pdfVersion(bytes)).toMatch(/^1\.\d$/);
    expect(isLockedFile(bytes)).toBe(false);
    const r = ok(await structure([{ name: "s.pdf", bytes }], {}, ctx()));
    const get = (item: string) => r.report!.rows.find((x) => x[1] === item)?.[2];
    expect(get("Pages")).toBe("2");
    expect(get("Title")).toBe("Report");
    expect(get("Tagged for screen readers")).toBe("No");
    expect(get("Page 1")).toBe("141 x 141 mm | square");
    expect(get("Page 2")).toContain("turned 90°");
    expect(get("Page 2")).toContain("no text, may be a scan");
  });
});

describe("pdf-accessibility-checker", () => {
  const result = (r: EngineResult, check: string) => ok(r).report!.rows.find((x) => x[0] === check)?.[1];

  it("fails an untagged file with no title or language", async () => {
    const r = await a11y([{ name: "a.pdf", bytes: await (await textPdf(["Hi"])).save() }], {}, ctx());
    expect(result(r, "Document title")).toBe("Fail");
    expect(result(r, "Language")).toBe("Fail");
    expect(result(r, "Tagged for screen readers")).toBe("Fail");
    expect(result(r, "Picture descriptions")).toBe("Not checked");
    expect(result(r, "Real text, not pictures of text")).toBe("Pass");
  });

  it("passes title, language, tags and described pictures, and spots a picture with no description", async () => {
    const doc = await textPdf(["Hi"]);
    doc.setTitle("Annual report");
    const c = doc.context;
    doc.catalog.set(PDFName.of("Lang"), PDFString.of("en-GB"));
    doc.catalog.set(PDFName.of("MarkInfo"), c.obj({ Marked: true }));
    doc.catalog.set(PDFName.of("ViewerPreferences"), c.obj({ DisplayDocTitle: PDFBool.True }));
    const fig = (alt?: string) => c.register(c.obj(alt ? { Type: "StructElem", S: "Figure", Alt: PDFString.of(alt) } : { Type: "StructElem", S: "Figure" }));
    const docElem = c.register(c.obj({ Type: "StructElem", S: "Document", K: [fig("Chart of sales"), fig()] }));
    doc.catalog.set(PDFName.of("StructTreeRoot"), c.register(c.obj({ Type: "StructTreeRoot", K: docElem })));
    const r = ok(await a11y([{ name: "t.pdf", bytes: await doc.save() }], {}, ctx()));
    expect(result(r, "Document title")).toBe("Pass");
    expect(result(r, "Title shown instead of file name")).toBe("Pass");
    expect(result(r, "Language")).toBe("Pass");
    expect(result(r, "Tagged for screen readers")).toBe("Pass");
    expect(result(r, "Picture descriptions")).toBe("Fail");
    expect(r.report!.rows.find((x) => x[0] === "Picture descriptions")?.[2]).toBe("1 of 2 pictures have no description");
  });

  it("flags pages with no text as possible scans", async () => {
    const r = await a11y([{ name: "s.pdf", bytes: await (await textPdf(["", ""])).save() }], {}, ctx());
    expect(result(r, "Real text, not pictures of text")).toBe("Fail");
  });
});
