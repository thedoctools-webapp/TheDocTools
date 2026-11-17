// Centralized, self-hosted pdf.js worker setup.
// Import this module for its side effect wherever pdfjs-dist is used.
// Removes third-party CDN dependency (cdnjs.cloudflare.com) so the
// privacy-first promise holds and CSP can stay tight.
import * as pdfjsModule from "pdfjs-dist";
// eslint-disable-next-line import/no-unresolved
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.js?url";

// Vite's optimized dependency wrapper can expose the PDF.js API only on its
// default export in the editor preview, while published bundles use named
// exports. Resolve both module shapes before configuring the local worker.
const pdfjsNamespace = pdfjsModule as typeof import("pdfjs-dist") & {
  default?: typeof import("pdfjs-dist");
};
const pdfjsApi = (
  pdfjsNamespace.GlobalWorkerOptions ? pdfjsNamespace : pdfjsNamespace.default
) as typeof import("pdfjs-dist");

if (!pdfjsApi?.GlobalWorkerOptions) {
  throw new Error("PDF.js did not expose its worker configuration.");
}

pdfjsApi.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
