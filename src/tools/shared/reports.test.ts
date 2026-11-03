// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFString, degrees } from "pdf-lib";
import { silentLogger, type EngineResult } from "../types";
import { csvCell, toCsv } from "./csv";
import { run as links } from "../pdf-link-extractor/engine";
import { run as bookmarks } from "../pdf-bookmark-extractor/engine";
import { run as formData } from "../extract-pdf-form-data/engine";
import { run as sizes, paperName } from "../pdf-page-size-checker/engine";
import { run as addBookmarks } from "../pdf-bookmark-editor/engine";
import { run as lockWithLimits } from "../add-pdf-permissions/engine";
import { run as protect } from "../protect-pdf/engine";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const ok = (r: EngineResult) => { if ("error" in r) throw new Error(r.error.message); return r; };
const csvText = (d: Uint8Array) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(d);

async function linkedPdf() {
  const doc = await PDFDocument.create();
  doc.addPage([300, 300]);
  const p2 = doc.addPage([300, 300]);
  const link = (uri: string) => doc.context.register(doc.context.obj({
    Type: "Annot", Subtype: "Link", Rect: [10, 10, 100, 30], A: { S: "URI", URI: PDFString.of(uri) },
  }));
  const jump = doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [10, 40, 100, 60], Dest: [doc.getPage(0).ref, PDFName.of("Fit")] }));
  p2.node.set(PDFName.of("Annots"), doc.context.obj([link("https://example.com/a"), link("mailto:hi@example.com"), jump, link("https://example.com/a")]));
  return doc.save();
}

describe("csv", () => {
  it("quotes commas and quotes, and defuses spreadsheet formulas", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvText(toCsv(["A"], [["é"]]))).toBe("\uFEFFA\r\né\r\n");
  });
});

describe("pdf-link-extractor", () => {
  it("lists web and email links with their page and skips jumps inside the PDF", async () => {
    const r = ok(await links([{ name: "l.pdf", bytes: await linkedPdf() }], {}, ctx()));
    expect(r.report?.rows).toEqual([["2", "https://example.com/a"], ["2", "mailto:hi@example.com"], ["2", "https://example.com/a"]]);
    expect(r.stats.note).toBe("3 links, 2 different");
    expect(csvText(r.data)).toContain("2,mailto:hi@example.com");
  });

  it("reads files that only have print or copy limits", async () => {
    const locked = ok(await lockWithLimits([{ name: "l.pdf", bytes: await linkedPdf() }],
      { allowPrinting: false, allowCopying: false, allowModifying: false, allowFillingForms: false, ownerPassword: "" }, ctx()));
    const r = ok(await links([{ name: "l.pdf", bytes: locked.data }], {}, ctx()));
    expect(r.report?.rows[0]).toEqual(["2", "https://example.com/a"]);
  });

  it("refuses files that need a password, and honours cancel", async () => {
    const locked = ok(await protect([{ name: "s.pdf", bytes: await linkedPdf() }],
      { password: "secret1", confirm: "secret1", allowPrinting: true, allowCopying: true, allowModifying: true }, ctx()));
    const r = await links([{ name: "s.pdf", bytes: locked.data }], {}, ctx());
    if ("error" in r) expect(r.error.message).toContain("Unlock PDF"); else throw new Error("expected refusal");
    const ac = new AbortController(); ac.abort();
    const c = await links([{ name: "l.pdf", bytes: await linkedPdf() }], {}, ctx(ac.signal));
    if ("error" in c) expect(c.error.code).toBe("cancelled"); else throw new Error("expected cancel");
  });
});

describe("pdf-bookmark-extractor", () => {
  it("lists nested bookmarks with level and page", async () => {
    const doc = await PDFDocument.create();
    for (let i = 0; i < 4; i++) doc.addPage([200, 200]);
    const marked = ok(await addBookmarks([{ name: "b.pdf", bytes: await doc.save() }], {
      bookmarks: [{ title: "Intro", page: 1, level: 0 }, { title: "Détails", page: 3, level: 1 }, { title: "End", page: 4, level: 0 }],
    }, ctx()));
    const r = ok(await bookmarks([{ name: "b.pdf", bytes: marked.data }], {}, ctx()));
    expect(r.report?.rows).toEqual([["1", "Intro", "1"], ["2", "Détails", "3"], ["1", "End", "4"]]);
    expect(r.stats.note).toBe("3 bookmarks, 2 at the top level");
  });

  it("says so when there are none", async () => {
    const doc = await PDFDocument.create(); doc.addPage();
    const r = ok(await bookmarks([{ name: "n.pdf", bytes: await doc.save() }], {}, ctx()));
    expect(r.report?.rows).toEqual([]);
    expect(r.stats.note).toBe("No bookmarks found");
  });
});

describe("extract-pdf-form-data", () => {
  it("reads text, checkbox, choice buttons and dropdown answers", async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 400]);
    const form = doc.getForm();
    const name = form.createTextField("name"); name.setText('Ada, "the first"'); name.addToPage(page, { x: 10, y: 350, width: 200, height: 20 });
    const agree = form.createCheckBox("agree"); agree.addToPage(page, { x: 10, y: 320, width: 12, height: 12 });
    const size = form.createRadioGroup("size"); size.addOptionToPage("S", page, { x: 10, y: 290 }); size.addOptionToPage("L", page, { x: 40, y: 290 }); size.select("L");
    const city = form.createDropdown("city"); city.addOptions(["Oslo", "Rome"]); city.select("Rome"); city.addToPage(page, { x: 10, y: 250, width: 100, height: 20 });
    const r = ok(await formData([{ name: "f.pdf", bytes: await doc.save() }], {}, ctx()));
    expect(r.report?.rows).toEqual([
      ["name", "Text", 'Ada, "the first"'], ["agree", "Checkbox", "Not checked"], ["size", "Choice buttons", "L"], ["city", "Dropdown", "Rome"],
    ]);
    expect(r.stats.note).toBe("4 fields, 3 filled in");
    expect(csvText(r.data)).toContain('name,Text,"Ada, ""the first"""');
  });
});

describe("pdf-page-size-checker", () => {
  it("names common paper sizes", () => {
    expect(paperName(210, 297)).toBe("A4");
    expect(paperName(279.4, 215.9)).toBe("Letter");
    expect(paperName(100, 100)).toBe("Custom");
  });

  it("measures pages as the viewer sees them: turned and trimmed pages", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([595.28, 841.89]);
    doc.addPage([595.28, 841.89]).setRotation(degrees(90));
    doc.addPage([612, 792]).setCropBox(0, 0, 300, 300);
    const r = ok(await sizes([{ name: "s.pdf", bytes: await doc.save() }], {}, ctx()));
    expect(r.report?.rows.map((x) => x.slice(0, 4))).toEqual([
      ["1", "A4", "Portrait", "210 x 297 mm"], ["2", "A4", "Landscape", "297 x 210 mm"], ["3", "Custom", "Square", "106 x 106 mm"],
    ]);
    expect(r.stats.note).toBe("3 pages, 3 different sizes");
  });
});
