import type { RedactPage, RedactRenderer } from "./engine";
import { loadPdfJs } from "../shared/pdfText";
import type { TextItemLike } from "../shared/pdfText";

function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) return reject(new Error("The browser could not create the page image"));
      resolve(new Uint8Array(await blob.arrayBuffer()));
    }, "image/png");
  });
}

export const redactBrowserRenderer: RedactRenderer = {
  async open(bytes) {
    const lib = await loadPdfJs();
    let pdf;
    try {
      pdf = await lib.getDocument({ data: bytes.slice(), isEvalSupported: false, useSystemFonts: false, verbosity: 0 }).promise;
    } catch (error) {
      if (/password|encrypt/i.test(String((error as Error)?.message ?? error))) return { needsPassword: true };
      throw error;
    }
    return {
      numPages: pdf.numPages,
      async page(number) {
        const page = await pdf.getPage(number);
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();
        const annotations = await page.getAnnotations({ intent: "display" });
        const result: RedactPage = {
          widthPt: viewport.width,
          heightPt: viewport.height,
          textItems: content.items as TextItemLike[],
          annotations: annotations.map((annotation) => ({
            contents: annotation.contents,
            fieldValue: annotation.fieldValue,
            rect: annotation.rect,
          })),
          async render(scale, boxes, mask) {
            const scaledViewport = page.getViewport({ scale });
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.floor(scaledViewport.width));
            canvas.height = Math.max(1, Math.floor(scaledViewport.height));
            const context = canvas.getContext("2d");
            if (!context) throw new Error("The browser could not prepare the page image");
            context.fillStyle = "white";
            context.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: context, viewport: scaledViewport, annotationMode: lib.AnnotationMode.ENABLE_STORAGE }).promise;
            context.fillStyle = mask === "white" ? "white" : "black";
            for (const box of boxes) {
              const corners = [
                scaledViewport.convertToViewportPoint(box.x, box.y),
                scaledViewport.convertToViewportPoint(box.x + box.width, box.y),
                scaledViewport.convertToViewportPoint(box.x, box.y + box.height),
                scaledViewport.convertToViewportPoint(box.x + box.width, box.y + box.height),
              ];
              const xs = corners.map((point) => point[0]);
              const ys = corners.map((point) => point[1]);
              const margin = Math.max(2, scale * 1.5);
              const left = Math.max(0, Math.min(...xs) - margin);
              const top = Math.max(0, Math.min(...ys) - margin);
              const right = Math.min(canvas.width, Math.max(...xs) + margin);
              const bottom = Math.min(canvas.height, Math.max(...ys) + margin);
              context.fillRect(left, top, right - left, bottom - top);
            }
            const output = await canvasPng(canvas);
            canvas.width = 0;
            canvas.height = 0;
            page.cleanup();
            return output;
          },
        };
        return result;
      },
      close: () => pdf.destroy(),
    };
  },
};