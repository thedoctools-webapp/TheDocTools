// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName, PDFString, StandardFonts } from "pdf-lib";
import { readPageTexts } from "../shared/pdfText";
import { run } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });

async function makePdf() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 400]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText("Archive text", { x: 20, y: 200, font, size: 12 });
  return doc.save();
}

async function makeSignedPdf() {
  const doc = await PDFDocument.create();
  doc.addPage([300, 400]);
  const signature = doc.context.register(doc.context.obj({ Type: PDFName.of("Sig"), Contents: PDFString.of("existing signature bytes") }));
  doc.catalog.getOrCreateAcroForm().addField(doc.context.register(doc.context.obj({ FT: PDFName.of("Sig"), T: PDFString.of("Existing"), V: signature })));
  return doc.save({ useObjectStreams: false });
}

describe("pdf archival metadata preparation", () => {
  it("preserves readable pages and clearly labels output as non-conforming metadata preparation", async () => {
    const source = await makePdf();
    const result = await run([{ name: "archive.pdf", bytes: source }], {}, ctx());
    if (!("files" in result)) throw new Error("expected prepared PDF output");
    const output = await PDFDocument.load(result.data, { updateMetadata: false });
    expect(output.getPageCount()).toBe(1);
    expect(output.getTitle()).toBe("archive");
    expect((await readPageTexts(result.data)).join(" ")).toContain("Archive text");
    expect(result.stats.note).toContain("not ISO PDF/A-conformant or certified");
    expect(result.files?.[0].name).toBe("prepared_archive.pdf");
  });

  it("rejects non-PDF bytes instead of returning a renamed file", async () => {
    const result = await run([{ name: "fake.pdf", bytes: new Uint8Array([1, 2, 3]) }], {}, ctx());
    if (!("error" in result)) throw new Error("expected validation failure");
    expect(result.error.code).toBe("invalid_input");
  });

  it("refuses to alter the metadata of a signed PDF", async () => {
    const result = await run([{ name: "signed-archive.pdf", bytes: await makeSignedPdf() }], {}, ctx());
    if (!("error" in result)) throw new Error("expected signed PDF refusal");
    expect(result.error.code).toBe("invalid_input");
    expect(result.error.message).toContain("already contains signature data");
  });
});