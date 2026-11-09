// Browser page drawer for renderPages: pdf.js on a canvas. Loaded only when a tool runs.
import type { Renderer, RenderDoc } from "./renderPages";
import { loadPdfJs } from "./pdfText";

function toBytes(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (b) => {
      if (!b) return reject(new Error("The browser could not make the picture"));
      resolve(new Uint8Array(await b.arrayBuffer()));
    }, mime, quality);
  });
}

export const browserRenderer: Renderer = {
  async open(bytes) {
    const lib = await loadPdfJs();
    let pdf;
    try {
      // pdf.js may take over the buffer, so give it a copy.
      pdf = await lib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
    } catch (e) {
      if ((e as Error)?.name === "PasswordException") return { needsPassword: true };
      throw e;
    }
    const doc: RenderDoc = {
      numPages: pdf.numPages,
      async page(n) {
        const page = await pdf.getPage(n);
        const base = page.getViewport({ scale: 1 }); // includes the page's turn and crop box
        return {
          widthPt: base.width,
          heightPt: base.height,
          async draw(scale, format, quality) {
            const vp = page.getViewport({ scale });
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.floor(vp.width));
            canvas.height = Math.max(1, Math.floor(vp.height));
            const c = canvas.getContext("2d");
            if (!c) throw new Error("No canvas");
            c.fillStyle = "#ffffff"; // paper colour, so see-through pages are not black in JPG
            c.fillRect(0, 0, canvas.width, canvas.height);
            // ENABLE_STORAGE draws filled-in form answers and comments, as a PDF reader shows them.
            await page.render({ canvasContext: c, viewport: vp, annotationMode: lib.AnnotationMode.ENABLE_STORAGE }).promise;
            const out = await toBytes(canvas, format === "jpg" ? "image/jpeg" : "image/png", quality);
            canvas.width = 0; canvas.height = 0; // free the memory right away on phones
            page.cleanup();
            return out;
          },
        };
      },
      close: () => pdf.destroy(),
    };
    return doc;
  },
};
