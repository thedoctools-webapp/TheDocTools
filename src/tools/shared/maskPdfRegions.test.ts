// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName, PDFString, degrees } from "pdf-lib";
import { encodePng } from "../extract-images-pdf/png";
import { readPageTexts } from "./pdfText";
import { runMaskPdfRegions, runReplaceTextPdf } from "./maskPdfRegions";
import type { RedactPage, RedactRenderer } from "../redact-pdf/engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const png = encodePng(2, 2, 8, 6, new Uint8Array(16).fill(255));

async function makePdf() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 400]);
  page.setCropBox(50, 60, 200, 100);
  page.setRotation(degrees(90));
  return doc.save();
}

async function makeSignedPdf() {
  const doc = await PDFDocument.create();
  doc.addPage([300, 400]);
  const signature = doc.context.register(doc.context.obj({ Type: PDFName.of("Sig"), Contents: PDFString.of("existing signature bytes") }));
  doc.catalog.getOrCreateAcroForm().addField(doc.context.register(doc.context.obj({ FT: PDFName.of("Sig"), T: PDFString.of("Existing"), V: signature })));
  return doc.save({ useObjectStreams: false });
}

async function makeCertifiedPdf() {
  const doc = await PDFDocument.create();
  doc.addPage([300, 400]);
  const signature = doc.context.register(doc.context.obj({ Type: PDFName.of("Sig"), Contents: PDFString.of("certification bytes") }));
  const permissions = doc.context.register(doc.context.obj({ DocMDP: signature }));
  doc.catalog.set(PDFName.of("Perms"), permissions);
  return doc.save({ useObjectStreams: false });
}

function renderer(pages: RedactPage[], state: { masks: string[]; boxes: { x: number; y: number; width: number; height: number }[][] }): RedactRenderer {
  return {
    async open() {
      return {
        numPages: pages.length,
        page: async (number) => ({ ...pages[number - 1], render: async (_scale, boxes, mask) => { state.masks.push(mask); state.boxes.push(boxes); return png; } }),
        close() {},
      };
    },
  };
}

describe("shared PDF region masking", () => {
  it("covers only selected regions, transforms visible coordinates, and produces a raster-only PDF", async () => {
    const state = { masks: [] as string[], boxes: [] as { x: number; y: number; width: number; height: number }[][] };
    const page: RedactPage = { widthPt: 100, heightPt: 200, textItems: [], annotations: [], render: async () => png };
    const result = await runMaskPdfRegions([{ name: "source.pdf", bytes: await makePdf() }], { regions: [{ page: 1, x: 10, y: 20, width: 30, height: 40 }] }, ctx(), renderer([page], state));
    if (!("files" in result)) throw new Error("expected masked PDF output");
    const output = await PDFDocument.load(result.data, { updateMetadata: false });
    expect(output.getPageCount()).toBe(1);
    expect(state.masks).toEqual(["white"]);
    expect(state.boxes[0][0]).toEqual({ x: 190, y: 70, width: 40, height: 30 });
    expect((await readPageTexts(result.data)).join(" ")).toBe("");
    expect(result.files?.[0].name).toBe("masked_source.pdf");
    expect(result.stats.note).toContain("non-searchable images");
  });

  it("refuses replacement text the PDF font cannot draw, naming the characters, and writes text it can draw", async () => {
    const page: RedactPage = { widthPt: 300, heightPt: 400, textItems: [], annotations: [], render: async () => png };
    const file = [{ name: "source.pdf", bytes: await makePdf() }];
    const region = { page: 1, x: 10, y: 10, width: 200, height: 30, fontSize: 12 };
    const refused = await runReplaceTextPdf(file, { regions: [{ ...region, replacementText: "\u4f60\u597d" }] }, ctx(), renderer([page], { masks: [], boxes: [] }));
    if (!("error" in refused)) throw new Error("expected a refusal");
    expect(refused.error.code).toBe("invalid_input");
    expect(refused.error.message).toContain('"\u4f60"');
    const written = await runReplaceTextPdf(file, { regions: [{ ...region, replacementText: "Caf\u00e9 \u20ac5" }] }, ctx(), renderer([page], { masks: [], boxes: [] }));
    if ("error" in written) throw new Error(written.error.message);
    expect((await readPageTexts(written.data)).join(" ")).toContain("Caf\u00e9 \u20ac5");
  });

  it("refuses empty or out-of-bounds regions", async () => {
    const page: RedactPage = { widthPt: 100, heightPt: 200, textItems: [], annotations: [], render: async () => png };
    const pdfRenderer = renderer([page], { masks: [], boxes: [] });
    const file = [{ name: "source.pdf", bytes: await makePdf() }];
    const empty = await runMaskPdfRegions(file, { regions: [] }, ctx(), pdfRenderer);
    if (!("error" in empty)) throw new Error("expected empty selection failure");
    expect(empty.error.code).toBe("invalid_input");
    const outside = await runMaskPdfRegions(file, { regions: [{ page: 1, x: 90, y: 0, width: 20, height: 10 }] }, ctx(), pdfRenderer);
    if (!("error" in outside)) throw new Error("expected bounds failure");
    expect(outside.error.message).toContain("visible bounds");
  });

  it("refuses to flatten a PDF that already has saved signature data", async () => {
    const state = { masks: [] as string[], boxes: [] as { x: number; y: number; width: number; height: number }[][] };
    const page: RedactPage = { widthPt: 300, heightPt: 400, textItems: [], annotations: [], render: async () => png };
    const result = await runMaskPdfRegions([{ name: "signed.pdf", bytes: await makeSignedPdf() }], { regions: [{ page: 1, x: 0, y: 0, width: 20, height: 20 }] }, ctx(), renderer([page], state));
    if (!("error" in result)) throw new Error("expected signed PDF refusal");
    expect(result.error.code).toBe("invalid_input");
    expect(result.error.message).toContain("already contains signature data");
    expect(state.masks).toEqual([]);
  });

  it("refuses to flatten a certified PDF", async () => {
    const state = { masks: [] as string[], boxes: [] as { x: number; y: number; width: number; height: number }[][] };
    const page: RedactPage = { widthPt: 300, heightPt: 400, textItems: [], annotations: [], render: async () => png };
    const result = await runMaskPdfRegions([{ name: "certified.pdf", bytes: await makeCertifiedPdf() }], { regions: [{ page: 1, x: 0, y: 0, width: 20, height: 20 }] }, ctx(), renderer([page], state));
    if (!("error" in result)) throw new Error("expected certified PDF refusal");
    expect(result.error.code).toBe("invalid_input");
    expect(result.error.message).toContain("already contains signature data");
    expect(state.masks).toEqual([]);
  });

  it("honours cancellation before opening the PDF", async () => {
    const controller = new AbortController();
    controller.abort();
    const page: RedactPage = { widthPt: 100, heightPt: 200, textItems: [], annotations: [], render: async () => png };
    const result = await runMaskPdfRegions([{ name: "source.pdf", bytes: await makePdf() }], { regions: [{ page: 1, x: 0, y: 0, width: 10, height: 10 }] }, ctx(controller.signal), renderer([page], { masks: [], boxes: [] }));
    if (!("error" in result)) throw new Error("expected cancellation");
    expect(result.error.code).toBe("cancelled");
  });
});