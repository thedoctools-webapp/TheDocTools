// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import { PDFDocument, PDFName, PDFString } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";
import type { CompressionRenderer } from "../shared/compressPdf";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: vi.fn() });
const jpg = new Uint8Array(await readFile(new URL("../../../tests/fixtures/compression-noise.jpg", import.meta.url)));

function renderer({ pageCount = 2, image = jpg }: { pageCount?: number; image?: Uint8Array } = {}): CompressionRenderer {
  return {
    async open() {
      return {
        pageCount,
        async page() {
          return { widthPt: 612, heightPt: 792, renderJpeg: async () => image };
        },
        close() {},
      };
    },
  };
}

async function sourcePdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont("Helvetica");
  const noisyText = `${"M".repeat(500)}\n`.repeat(250);
  for (let pageNumber = 0; pageNumber < 2; pageNumber++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`Page ${pageNumber + 1}`, { x: 20, y: 740, size: 14, font });
    page.drawText(noisyText, { x: 10, y: 720, size: 1, font, lineHeight: 2, maxWidth: 590 });
  }
  return new Uint8Array(await doc.save());
}

describe("compress-pdf engine", () => {
  it("produces a valid same-page-count PDF and clearly reports flattened content", async () => {
    const original = new Uint8Array(await readFile(new URL("../../../tests/fixtures/compression-sample.pdf", import.meta.url)));
    const result = await run([{ name: "report.pdf", bytes: original }], { preset: "balanced" }, ctx(), renderer({ pageCount: 3 }));
    if ("error" in result) throw new Error(result.error.message);
    const output = await PDFDocument.load(result.data);
    expect(output.getPageCount()).toBe(3);
    expect(result.stats.bytesOut).toBeLessThan(original.byteLength);
    expect(result.stats.note).toContain("not searchable");
  });

  it("keeps the original byte-for-byte when the image rebuild would be larger", async () => {
    const small = await PDFDocument.create();
    small.addPage([612, 792]);
    const original = new Uint8Array(await small.save());
    const result = await run([{ name: "report.pdf", bytes: original }], { preset: "web" }, ctx(), renderer({ pageCount: 3 }));
    if ("error" in result) throw new Error(result.error.message);
    expect(result.data).toEqual(original);
    expect(result.stats.note).toContain("original PDF was kept unchanged");
  });

  it("checks the saved PDF to confirm source text is no longer searchable", async () => {
    const source = new Uint8Array(await readFile(new URL("../../../tests/fixtures/compression-sample.pdf", import.meta.url)));
    const result = await run([{ name: "report.pdf", bytes: source }], { preset: "balanced" }, ctx(), renderer({ pageCount: 3 }));
    if ("error" in result) throw new Error(result.error.message);
    const { readPageTexts } = await import("../shared/pdfText");
    const text = (await readPageTexts(result.data)).join(" ");
    expect(text).not.toContain("compression fixture page");
  });

  it("refuses password-protected PDFs and oversized page counts", async () => {
    const validPdf = await sourcePdf();
    const locked = await run([{ name: "locked.pdf", bytes: validPdf }], { preset: "balanced" }, ctx(), { open: async () => ({ needsPassword: true }) });
    expect("error" in locked && locked.error.message).toContain("Unlock PDF");
    const many = await run([{ name: "many.pdf", bytes: validPdf }], { preset: "balanced" }, ctx(), renderer({ pageCount: 501 }));
    expect("error" in many && many.error.message).toContain("500 pages");
  });

  it("refuses signed PDFs before invoking the renderer", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const signature = doc.context.register(doc.context.obj({ Type: PDFName.of("Sig"), Contents: PDFString.of("saved signature bytes") }));
    doc.catalog.getOrCreateAcroForm().addField(doc.context.register(doc.context.obj({ FT: PDFName.of("Sig"), T: PDFString.of("Signature"), V: signature })));
    const open = vi.fn(async () => ({ pageCount: 1, page: async () => ({ widthPt: 612, heightPt: 792, renderJpeg: async () => jpg }), close() {} }));
    const result = await run([{ name: "signed.pdf", bytes: new Uint8Array(await doc.save({ useObjectStreams: false })) }], { preset: "balanced" }, ctx(), { open });
    expect("error" in result && result.error.message).toContain("signature data");
    expect(open).not.toHaveBeenCalled();
  });

  it("honors cancellation before rebuilding pages", async () => {
    const ac = new AbortController();
    ac.abort();
    const result = await run([{ name: "report.pdf", bytes: await sourcePdf() }], { preset: "balanced" }, ctx(ac.signal), renderer());
    expect("error" in result && result.error.code).toBe("cancelled");
  });
});