// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, StandardFonts } from "pdf-lib";
import { silentLogger, type EngineResult } from "../types";
import { run as count } from "../pdf-page-counter/engine";
import { run as size, formatBytes } from "../pdf-file-size-checker/engine";
import { run as fonts, fontName } from "../pdf-font-extractor/engine";
import { run as protect } from "../protect-pdf/engine";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const ok = (r: EngineResult) => { if ("error" in r) throw new Error(r.error.message); return r; };
const pages = async (n: number) => { const d = await PDFDocument.create(); for (let i = 0; i < n; i++) d.addPage([200, 200]); return d.save(); };
const lock = async (bytes: Uint8Array) => ok(await protect([{ name: "x.pdf", bytes }],
  { password: "secret1", confirm: "secret1", allowPrinting: true, allowCopying: true, allowModifying: true }, ctx())).data;

// 1x1 red PNG
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

describe("pdf-page-counter", () => {
  it("counts each file, the total, locked files too, and keeps going past a damaged one", async () => {
    const r = ok(await count([
      { name: "a.pdf", bytes: await pages(3) },
      { name: "b.pdf", bytes: await lock(await pages(2)) },
      { name: "bad.pdf", bytes: new Uint8Array([1, 2, 3]) },
    ], {}, ctx()));
    expect(r.report?.rows).toEqual([["a.pdf", "3", ""], ["b.pdf", "2", "Locked"], ["bad.pdf", "", "Could not be read"]]);
    expect(r.stats.note).toBe("5 pages in 2 files | 1 could not be read");
  });

  it("explains when nothing can be read", async () => {
    const r = await count([{ name: "bad.pdf", bytes: new Uint8Array([1]) }], {}, ctx());
    if ("error" in r) expect(r.error.message).toContain("bad.pdf"); else throw new Error("expected error");
  });
});

describe("pdf-file-size-checker", () => {
  it("keeps file sizes on the user-selected 1,024 basis", () => {
    expect(formatBytes(1023)).toBe("1023 bytes");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(1024 * 1024)).toBe("1.0 MB");
    expect(formatBytes(1000 * 1000)).toBe("977 KB");
  });

  it("formats sizes", () => {
    expect(formatBytes(512)).toBe("512 bytes");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(3 * 1048576)).toBe("3.0 MB");
  });

  it("splits the size into pictures, fonts and the rest, and the parts add up", async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([300, 300]);
    const img = await doc.embedPng(PNG);
    page.drawImage(img, { x: 0, y: 0, width: 50, height: 50 });
    page.drawText("Hello", { x: 10, y: 100, font: await doc.embedFont(StandardFonts.Helvetica) });
    const bytes = await doc.save({ useObjectStreams: false });
    const r = ok(await size([{ name: "s.pdf", bytes }], {}, ctx()));
    const parts = r.report!.rows.map((x) => x[0]);
    expect(parts).toContain("Pictures");
    expect(parts).toContain("Page content");
    expect(r.report?.title).toBe(`${formatBytes(bytes.byteLength)} | 1 page`);
    const pct = r.report!.rows.reduce((s, x) => s + parseInt(x[2]), 0);
    expect(pct).toBeGreaterThanOrEqual(98);
    expect(pct).toBeLessThanOrEqual(102);
  });

  it("measures locked files without the password", async () => {
    const r = ok(await size([{ name: "l.pdf", bytes: await lock(await pages(2)) }], {}, ctx()));
    expect(r.stats.note).toContain("locked");
  });
});

describe("pdf-font-extractor", () => {
  it("strips the subset tag from font names", () => {
    expect(fontName("ABCDEF+Arial-Bold")).toEqual({ name: "Arial-Bold", subset: true });
    expect(fontName("Helvetica")).toEqual({ name: "Helvetica", subset: false });
  });

  it("lists fonts with type, built-in status and pages, including fonts inside placed forms", async () => {
    const doc = await PDFDocument.create();
    const helv = await doc.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < 3; i++) doc.addPage([200, 200]).drawText("Hi", { x: 10, y: 10, font: helv });
    // A TrueType font with its file built in, used only through a form placed on page 3.
    const file = doc.context.register(doc.context.flateStream(new Uint8Array(10)));
    const fd = doc.context.register(doc.context.obj({ Type: "FontDescriptor", FontName: "QWERTY+Lato-Bold", FontFile2: file }));
    const lato = doc.context.register(doc.context.obj({ Type: "Font", Subtype: "TrueType", BaseFont: "QWERTY+Lato-Bold", FontDescriptor: fd }));
    const form = doc.context.register(doc.context.stream("", { Type: "XObject", Subtype: "Form", BBox: [0, 0, 10, 10], Resources: { Font: { F9: lato } } }));
    doc.getPage(2).node.Resources()!.set(PDFName.of("XObject"), doc.context.obj({ X1: form }));
    const r = ok(await fonts([{ name: "f.pdf", bytes: await doc.save() }], {}, ctx()));
    expect(r.report?.rows).toEqual([
      ["Helvetica", "Type 1", "No, standard PDF font", "1-3"],
      ["Lato-Bold", "TrueType", "Yes, only used letters", "3"],
    ]);
    expect(r.stats.note).toBe("2 fonts | all display the same everywhere");
  });

  it("flags fonts that are not built in", async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([200, 200]);
    const arial = doc.context.register(doc.context.obj({ Type: "Font", Subtype: "TrueType", BaseFont: "Arial" }));
    page.node.setFontDictionary(PDFName.of("F1"), arial);
    const r = ok(await fonts([{ name: "f.pdf", bytes: await doc.save() }], {}, ctx()));
    expect(r.report?.rows).toEqual([["Arial", "TrueType", "No", "1"]]);
    expect(r.stats.note).toBe("1 font | 1 not built in, may look different on other devices");
  });
});
