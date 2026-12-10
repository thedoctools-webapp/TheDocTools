// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName } from "pdf-lib";
import type { EngineContext, EngineResult, EngineSuccess } from "../types";
import { silentLogger } from "../types";
import { buildXmp } from "./pdfDetails";
import { run as edit } from "../pdf-metadata-editor/engine";
import { run as clean } from "../clean-pdf/engine";
import { run as unused } from "../remove-unused-objects/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const good = (res: EngineResult): EngineSuccess => { if ("error" in res) throw new Error(`expected success, got: ${res.error.message}`); return res; };
const holds = (bytes: Uint8Array, text: string) => Buffer.from(bytes).includes(text);

async function sample(withHiddenCopy: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([200, 200]); page.drawText("hello");
  doc.setAuthor("Old Author"); doc.setTitle("Old Title");
  if (withHiddenCopy) {
    const xmp = "<x:xmpmeta><dc:creator>Old Author</dc:creator><dc:title>Old Title</dc:title></x:xmpmeta>";
    doc.catalog.set(PDFName.of("Metadata"), doc.context.register(doc.context.stream(xmp, { Type: "Metadata", Subtype: "XML" })));
    // A preview picture and a picture's own details, both of which can outlive an edit.
    page.node.set(PDFName.of("Thumb"), doc.context.register(doc.context.stream("PREVIEW-OF-OLD-PAGE", {})));
    page.node.set(PDFName.of("PieceInfo"), doc.context.obj({ App: doc.context.register(doc.context.stream("PRIVATE-APP-DATA", {})) }));
  }
  return doc.save({ useObjectStreams: false });
}

describe("PDF details and their hidden copy", () => {
  it("writes only the details that have a value, with XML characters made safe", () => {
    const xmp = buildXmp({ title: "A <b> & C", author: "", keywords: "x, y" });
    expect(xmp).toContain('<dc:title><rdf:Alt><rdf:li xml:lang="x-default">A &lt;b&gt; &amp; C</rdf:li></rdf:Alt></dc:title>');
    expect(xmp).toContain("<pdf:Keywords>x, y</pdf:Keywords>");
    expect(xmp).not.toContain("dc:creator");
  });
  it("removes a cleared author from the hidden copy as well", async () => {
    const before = await sample(true);
    expect(holds(before, "Old Author")).toBe(true);
    const res = good(await edit([{ name: "a.pdf", bytes: before }], { title: "New Title", author: "", subject: "", keywords: "", creator: "" }, ctx()));
    expect(holds(res.data, "Old Author")).toBe(false);
    expect(holds(res.data, "Old Title")).toBe(false);
    expect(holds(res.data, "New Title")).toBe(true);
    const back = await PDFDocument.load(res.data, { updateMetadata: false });
    expect(back.getAuthor() ?? "").toBe("");
    expect(back.getTitle()).toBe("New Title");
    expect(back.catalog.has(PDFName.of("Metadata"))).toBe(true);
    expect(res.stats.note).toBe("1 of 5 details filled in, and the hidden copy of the details inside the file was rewritten to match");
  });
  it("does not add a hidden copy to a file that had none", async () => {
    const res = good(await edit([{ name: "a.pdf", bytes: await sample(false) }], { title: "T", author: "A", subject: "", keywords: "", creator: "" }, ctx()));
    expect((await PDFDocument.load(res.data, { updateMetadata: false })).catalog.has(PDFName.of("Metadata"))).toBe(false);
    expect(res.stats.note).toBe("2 of 5 details filled in");
  });
  it("Clean PDF also removes page previews and private program data", async () => {
    const before = await sample(true);
    expect(holds(before, "PREVIEW-OF-OLD-PAGE")).toBe(true);
    const res = good(await clean([{ name: "a.pdf", bytes: before }], { details: true, scripts: true }, ctx()));
    for (const text of ["Old Author", "Old Title", "PREVIEW-OF-OLD-PAGE", "PRIVATE-APP-DATA"]) expect(holds(res.data, text), text).toBe(false);
    expect((await PDFDocument.load(res.data)).getPageCount()).toBe(1);
  });
  it("Remove Unused Objects returns the original when there is nothing to remove", async () => {
    const before = await (await PDFDocument.load(await sample(false))).save({ useObjectStreams: true });
    const res = good(await unused([{ name: "a.pdf", bytes: before }], {}, ctx()));
    if (res.data.byteLength >= before.byteLength) { expect(res.data).toBe(before); expect(res.stats.note).toBe("No unused parts were found, so the original is returned unchanged"); }
    else expect(res.stats.note).toContain("unused");
    // A file with a loose object does get it removed.
    const doc = await PDFDocument.load(before); doc.context.register(doc.context.stream("LOOSE-OLD-CONTENT".repeat(200), {}));
    const loose = await doc.save({ useObjectStreams: false });
    const cleaned = good(await unused([{ name: "b.pdf", bytes: loose }], {}, ctx()));
    expect(holds(cleaned.data, "LOOSE-OLD-CONTENT")).toBe(false);
    expect(cleaned.stats.note).toContain("1 unused part");
  });
});
