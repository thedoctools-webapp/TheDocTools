import type { OcrDocument, OcrRenderedPage, OcrRenderer } from "./engine";
import { loadPdfJs } from "../shared/pdfText";

const MAX_PAGE_PIXELS = 16_000_000;
const MAX_SIDE = 8192;

function limitedScale(width: number, height: number, preferred: number) {
  let scale = preferred;
  const side = Math.max(width, height) * scale;
  if (side > MAX_SIDE) scale = MAX_SIDE / Math.max(width, height);
  if (width * height * scale * scale > MAX_PAGE_PIXELS) scale = Math.sqrt(MAX_PAGE_PIXELS / (width * height));
  return scale;
}

export const browserOcrRenderer: OcrRenderer = {
  async open(bytes) {
    const pdfjs = await loadPdfJs();
    let pdf;
    try {
      pdf = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, useSystemFonts: false, verbosity: 0 }).promise;
    } catch (error) {
      if ((error as Error)?.name === "PasswordException") return { needsPassword: true };
      throw error;
    }

    const ocrDocument: OcrDocument = {
      numPages: pdf.numPages,
      async page(number) {
        const page = await pdf.getPage(number);
        const baseViewport = page.getViewport({ scale: 1 });
        const text = await page.getTextContent();
        const hasText = text.items.some((item) => "str" in item && typeof item.str === "string" && item.str.trim().length > 0);
        const rendered: OcrRenderedPage = {
          widthPt: baseViewport.width,
          heightPt: baseViewport.height,
          hasText,
          async render(scale) {
            const viewport = page.getViewport({ scale: limitedScale(baseViewport.width, baseViewport.height, scale) });
            const canvas = window.document.createElement("canvas");
            canvas.width = Math.max(1, Math.floor(viewport.width));
            canvas.height = Math.max(1, Math.floor(viewport.height));
            const context = canvas.getContext("2d", { alpha: false });
            if (!context) throw new Error("Could not create a canvas for this PDF page.");
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvas.width, canvas.height);
            try {
              await page.render({ canvasContext: context, viewport, annotationMode: pdfjs.AnnotationMode.ENABLE_STORAGE }).promise;
            } catch (error) {
              canvas.width = 0;
              canvas.height = 0;
              throw error;
            }
            return {
              image: canvas,
              cleanup() {
                canvas.width = 0;
                canvas.height = 0;
              },
            };
          },
          cleanup() {
            page.cleanup();
          },
        };
        return rendered;
      },
      close: () => pdf.destroy(),
    };
    return ocrDocument;
  },
};
