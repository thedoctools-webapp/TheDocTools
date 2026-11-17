// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { loadPdfJs } from "./pdfText";

describe("loadPdfJs", () => {
  it("loads and reads a PDF with the Node-compatible reader", async () => {
    const source = await PDFDocument.create();
    source.addPage([300, 400]);
    const bytes = await source.save();

    const pdfjs = await loadPdfJs();
    expect(typeof pdfjs.getDocument).toBe("function");

    const document = await pdfjs.getDocument({ data: bytes, verbosity: 0 }).promise;
    expect(document.numPages).toBe(1);
    await document.destroy();
  });
});