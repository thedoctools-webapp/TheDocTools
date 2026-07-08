// Centralized, self-hosted pdf.js worker setup.
// Import this module for its side effect wherever pdfjs-dist is used.
// Removes third-party CDN dependency (cdnjs.cloudflare.com) so the
// privacy-first promise holds and CSP can stay tight.
import * as pdfjsLib from "pdfjs-dist";
// eslint-disable-next-line import/no-unresolved
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.js?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
