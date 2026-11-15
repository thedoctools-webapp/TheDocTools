import type { OcrLanguage, OcrRuntime, OcrWorker } from "./engine";

const asset = (path: string) => new URL(`${import.meta.env.BASE_URL}ocr/${path}`, window.location.origin).href;

export const browserOcrRuntime: OcrRuntime = {
  async create(languages: OcrLanguage[], onProgress) {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker(languages.join("+"), 1, {
      workerPath: asset("worker.min.js"),
      corePath: asset("tesseract-core-lstm.wasm.js"),
      langPath: asset("lang/4.0.0_best_int"),
      cacheMethod: "write",
      gzip: true,
      workerBlobURL: false,
      logger: (event) => onProgress(event.status, event.progress),
    });
    return worker as unknown as OcrWorker;
  },
};
