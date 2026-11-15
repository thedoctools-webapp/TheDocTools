// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { PDFDocument, PDFName, PDFString, StandardFonts, TextRenderingMode, setTextRenderingMode } from "pdf-lib";
import { readPageTexts } from "../shared/pdfText";
import { run, type OcrDocument, type OcrLanguage, type OcrPdfOptions, type OcrRenderedPage, type OcrRuntime, type OcrWorker } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: vi.fn() });
const defaults: OcrPdfOptions = { languages: ["eng"], pages: "", onlyScannedPages: true };

async function makeSource() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let index = 1; index <= 3; index++) {
    const page = doc.addPage([300, 400]);
    page.drawText(`Original page ${index}`, { x: 24, y: 350, size: 12, font });
  }
  return doc.save();
}

async function makeOcrTextPdf(text = "Recognized invoice 91827") {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([300, 400]);
  page.pushOperators(setTextRenderingMode(TextRenderingMode.Invisible));
  page.drawText(text, { x: 24, y: 350, size: 12, font });
  return doc.save();
}

function renderer({ textPages = [false, false, false] }: { textPages?: boolean[] } = {}) {
  const openedPages: OcrRenderedPage[] = [];
  const open = vi.fn(async (): Promise<OcrDocument> => ({
    numPages: textPages.length,
    async page(number) {
      const page: OcrRenderedPage = {
        widthPt: 300,
        heightPt: 400,
        hasText: textPages[number - 1] ?? false,
        render: async () => ({ image: { page: number }, cleanup: vi.fn() }),
        cleanup: vi.fn(),
      };
      openedPages.push(page);
      return page;
    },
    close() {},
  }));
  return { open, openedPages };
}

function runtime({ text = "Recognized invoice 91827", afterRecognize }: { text?: string; afterRecognize?: () => void } = {}) {
  const recognize = vi.fn(async () => {
    afterRecognize?.();
    return { data: { text, pdf: text ? await makeOcrTextPdf(text) : null } };
  });
  const terminate = vi.fn(async () => undefined);
  const create = vi.fn(async (_languages: OcrLanguage[]): Promise<OcrWorker> => ({ recognize, terminate }));
  return { create, recognize, terminate } satisfies OcrRuntime & { create: ReturnType<typeof vi.fn>; recognize: ReturnType<typeof vi.fn>; terminate: ReturnType<typeof vi.fn> };
}

describe("ocr-pdf engine", () => {
  it("adds searchable text while keeping the source pages and their text intact", async () => {
    const source = await makeSource();
    const pdfRenderer = renderer();
    const ocr = runtime();
    const result = await run([{ name: "invoice.pdf", bytes: source }], defaults, ctx(), { renderer: pdfRenderer, runtime: ocr });
    if ("error" in result) throw new Error(result.error.message);
    const output = await PDFDocument.load(result.data);
    const texts = await readPageTexts(result.data);
    expect(output.getPageCount()).toBe(3);
    expect(texts[0]).toContain("Original page 1");
    expect(texts[0]).toContain("Recognized invoice 91827");
    expect(texts[1]).toContain("Original page 2");
    expect(texts[1]).toContain("Recognized invoice 91827");
    expect(result.files?.[0]?.name).toBe("searchable_invoice.pdf");
    expect(result.stats.itemsOut).toBe(3);
    expect(result.stats.note).toContain("Added searchable text to 3 pages");
  });

  it("OCRs only the requested pages and accepts multiple selected languages", async () => {
    const source = await makeSource();
    const pdfRenderer = renderer();
    const ocr = runtime();
    const result = await run(
      [{ name: "pages.pdf", bytes: source }],
      { ...defaults, pages: "3, 1", languages: ["eng", "fra"] },
      ctx(),
      { renderer: pdfRenderer, runtime: ocr },
    );
    if ("error" in result) throw new Error(result.error.message);
    const texts = await readPageTexts(result.data);
    expect(texts[0]).toContain("Recognized invoice 91827");
    expect(texts[1]).not.toContain("Recognized invoice");
    expect(texts[2]).toContain("Recognized invoice 91827");
    expect(ocr.create).toHaveBeenCalledWith(["eng", "fra"], expect.any(Function));
    expect(ocr.recognize).toHaveBeenCalledTimes(2);
  });

  it("skips pages that already have text and errors if all chosen pages are already searchable", async () => {
    const source = await makeSource();
    const pdfRenderer = renderer({ textPages: [true, false, true] });
    const ocr = runtime();
    const result = await run([{ name: "mixed.pdf", bytes: source }], defaults, ctx(), { renderer: pdfRenderer, runtime: ocr });
    if ("error" in result) throw new Error(result.error.message);
    expect(ocr.recognize).toHaveBeenCalledTimes(1);
    expect(result.stats.note).toContain("Skipped 2 pages that already contained text");

    const allTextRenderer = renderer({ textPages: [true, true, true] });
    const unusedRuntime = runtime();
    const skipped = await run([{ name: "text.pdf", bytes: source }], defaults, ctx(), { renderer: allTextRenderer, runtime: unusedRuntime });
    expect("error" in skipped).toBe(true);
    expect(unusedRuntime.create).not.toHaveBeenCalled();
  });

  it("rejects a blank OCR result instead of returning an unchanged file", async () => {
    const result = await run([{ name: "blank.pdf", bytes: await makeSource() }], defaults, ctx(), { renderer: renderer(), runtime: runtime({ text: "" }) });
    expect("error" in result).toBe(true);
    if ("error" in result) expect(result.error.message).toContain("No text was recognized");
  });

  it("refuses signed PDF input before opening pages", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const signature = doc.context.register(doc.context.obj({ Type: PDFName.of("Sig"), Contents: PDFString.of("existing signature data") }));
    doc.catalog.getOrCreateAcroForm().addField(doc.context.register(doc.context.obj({ FT: PDFName.of("Sig"), T: PDFString.of("Existing"), V: signature })));
    const pdfRenderer = renderer();
    const result = await run([{ name: "signed.pdf", bytes: await doc.save({ useObjectStreams: false }) }], defaults, ctx(), { renderer: pdfRenderer, runtime: runtime() });
    expect("error" in result).toBe(true);
    if ("error" in result) expect(result.error.message).toContain("signature data");
    expect(pdfRenderer.open).not.toHaveBeenCalled();
  });

  it("stops after cancellation during recognition", async () => {
    const controller = new AbortController();
    const ocr = runtime({ afterRecognize: () => controller.abort() });
    const result = await run([{ name: "cancel.pdf", bytes: await makeSource() }], defaults, ctx(controller.signal), { renderer: renderer(), runtime: ocr });
    expect("error" in result).toBe(true);
    if ("error" in result) expect(result.error.code).toBe("cancelled");
    expect(ocr.terminate).toHaveBeenCalled();
  });
});
