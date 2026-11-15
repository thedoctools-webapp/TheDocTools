// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName, PDFString, degrees } from "pdf-lib";
import { readPageTexts } from "../shared/pdfText";
import { run } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });

async function makePdf() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 400]);
  page.setCropBox(50, 60, 200, 100);
  page.setRotation(degrees(90));
  return doc.save({ useObjectStreams: false });
}

async function makeSignedPdf() {
  const doc = await PDFDocument.create();
  doc.addPage([300, 400]);
  const signature = doc.context.register(doc.context.obj({ Type: PDFName.of("Sig"), Contents: PDFString.of("existing signature bytes") }));
  doc.catalog.getOrCreateAcroForm().addField(doc.context.register(doc.context.obj({ FT: PDFName.of("Sig"), T: PDFString.of("Existing"), V: signature })));
  return doc.save({ useObjectStreams: false });
}

describe("edit-pdf engine", () => {
  it("adds new visible text on a rotated, cropped page and preserves the page", async () => {
    const source = await makePdf();
    const result = await run([{ name: "page.pdf", bytes: source }], { annotations: [{ text: "New note", page: 1, x: 20, y: 20, fontSize: 12 }] }, ctx());
    if (!("files" in result)) throw new Error("expected edited PDF output");
    const output = await PDFDocument.load(result.data);
    expect(output.getPageCount()).toBe(1);
    expect(output.getPages()[0].getRotation().angle).toBe(90);
    expect((await readPageTexts(result.data)).join(" ")).toContain("New note");
    expect(result.stats.note).toContain("original page content is retained");
  });

  it("rejects text outside the visible page instead of clipping silently", async () => {
    const result = await run([{ name: "page.pdf", bytes: await makePdf() }], { annotations: [{ text: "Too far", page: 1, x: 500, y: 20, fontSize: 12 }] }, ctx());
    if (!("error" in result)) throw new Error("expected bounds error");
    expect(result.error.code).toBe("invalid_input");
    expect(result.error.message).toContain("visible page");
  });

  it("rejects blank text before saving", async () => {
    const result = await run([{ name: "page.pdf", bytes: await makePdf() }], { annotations: [{ text: "  ", page: 1, x: 10, y: 15, fontSize: 12 }] }, ctx());
    if (!("error" in result)) throw new Error("expected blank text error");
    expect(result.error.code).toBe("invalid_input");
  });

  it("refuses to modify a PDF that already contains signature data", async () => {
    const result = await run([{ name: "signed.pdf", bytes: await makeSignedPdf() }], { annotations: [{ text: "New note", page: 1, x: 20, y: 20, fontSize: 12 }] }, ctx());
    if (!("error" in result)) throw new Error("expected signed PDF refusal");
    expect(result.error.code).toBe("invalid_input");
    expect(result.error.message).toContain("already contains signature data");
  });
});