import type { CompressionRenderer } from "./compressPdf";
import { loadPdfJs } from "./pdfText";

const MAX_PIXELS = 16_000_000;
const MAX_SIDE = 8192;

function cappedScale(width: number, height: number, dpi: number): number {
  let scale = dpi / 72;
  const side = Math.max(width, height) * scale;
  if (side > MAX_SIDE) scale = MAX_SIDE / Math.max(width, height);
  if (width * height * scale * scale > MAX_PIXELS) scale = Math.sqrt(MAX_PIXELS / (width * height));
  return scale;
}

function canvasJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) return reject(new Error("The browser could not encode this page."));
      resolve(new Uint8Array(await blob.arrayBuffer()));
    }, "image/jpeg", quality);
  });
}

export const browserCompressionRenderer: CompressionRenderer = {
  async open(bytes) {
    const pdfjs = await loadPdfJs();
    const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, useSystemFonts: false, verbosity: 0 });
    let pdf;
    try {
      pdf = await task.promise;
    } catch (error) {
      if ((error as Error)?.name === "PasswordException") return { needsPassword: true };
      throw error;
    }
    return {
      pageCount: pdf.numPages,
      async page(number) {
        const page = await pdf.getPage(number);
        const base = page.getViewport({ scale: 1 });
        return {
          widthPt: base.width,
          heightPt: base.height,
          async renderJpeg(dpi, quality) {
            const viewport = page.getViewport({ scale: cappedScale(base.width, base.height, dpi) });
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.floor(viewport.width));
            canvas.height = Math.max(1, Math.floor(viewport.height));
            const context = canvas.getContext("2d");
            if (!context) throw new Error("The browser could not prepare a page image.");
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: context, viewport, annotationMode: pdfjs.AnnotationMode.ENABLE_STORAGE }).promise;
            try {
              return await canvasJpeg(canvas, quality);
            } finally {
              canvas.width = 0;
              canvas.height = 0;
              page.cleanup();
            }
          },
        };
      },
      close: () => pdf.destroy(),
    };
  },
};