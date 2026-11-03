// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFArray, PDFDict } from "pdf-lib";
import { runClean, describeCounts } from "./cleanPdf";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

/** A PDF with details, a script, an attachment, a note, a link and one orphan object. */
async function messyPdf() {
  const doc = await PDFDocument.create();
  doc.setTitle("Secret plan");
  doc.setAuthor("Jane");
  const page = doc.addPage([300, 300]);
  page.drawText("Hello", { x: 20, y: 20 });
  doc.addJavaScript("hello", "app.alert('hi')");
  await doc.attach(new TextEncoder().encode("hidden"), "notes.txt", { mimeType: "text/plain" });
  const cx = doc.context;
  const note = cx.register(cx.obj({ Type: "Annot", Subtype: "Text", Rect: [10, 10, 30, 30], Contents: "remember" }));
  const link = cx.register(cx.obj({ Type: "Annot", Subtype: "Link", Rect: [40, 40, 90, 60], A: { S: "URI", URI: "https://example.com" } }));
  page.node.set(PDFName.of("Annots"), cx.obj([note, link]));
  cx.register(cx.obj({ Orphan: true }));
  return doc.save({ useObjectStreams: false });
}

const annotTypes = (d: PDFDocument) => {
  const a = d.getPage(0).node.lookup(PDFName.of("Annots"), PDFArray);
  return a.asArray().map((r) => (d.context.lookup(r) as PDFDict).get(PDFName.of("Subtype"))?.toString());
};

describe("shared clean-pdf engine", () => {
  it("removes everything asked for and keeps links", async () => {
    const res = await runClean([{ name: "a.pdf", bytes: await messyPdf() }], { details: true, scripts: true, attachments: true, comments: true }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const d = await PDFDocument.load(res.data, { updateMetadata: false });
    expect(d.getTitle()).toBeUndefined();
    expect(d.getAuthor()).toBeUndefined();
    const names = d.catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
    expect(names?.has(PDFName.of("JavaScript"))).toBeFalsy();
    expect(names?.has(PDFName.of("EmbeddedFiles"))).toBeFalsy();
    expect(annotTypes(d)).toEqual(["/Link"]);
    expect(res.stats.note).toMatch(/^Removed document details, 1 script, 1 attached file, 1 comment, \d+ unused parts/);
  });

  it("only drops unused parts when nothing else is switched on", async () => {
    const res = await runClean([{ name: "a.pdf", bytes: await messyPdf() }], {}, ctx());
    if (!res.ok) throw new Error("expected ok");
    const d = await PDFDocument.load(res.data, { updateMetadata: false });
    expect(d.getTitle()).toBe("Secret plan");
    expect(annotTypes(d)).toEqual(["/Text", "/Link"]);
    expect(res.stats.note).toBe("Removed 1 unused part");
  });

  it("says when the file was already clean", () => {
    expect(describeCounts({ details: false, scripts: 0, attachments: 0, comments: 0, unused: 0 })).toBe("Nothing to remove, the file was already clean");
  });

  it("explains files it cannot read", async () => {
    const res = await runClean([{ name: "bad.pdf", bytes: new Uint8Array([1, 2, 3]) }], {}, ctx());
    if (!("error" in res)) throw new Error("expected error");
    expect(res.error.message).toContain("bad.pdf");
  });
});
