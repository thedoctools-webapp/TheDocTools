// Page text reader shared by text tools. Uses pdf.js: the browser build with the self-hosted
// worker in the app, the legacy build without a worker in Node (tests, scripts).

export interface TextItemLike { str: string; transform: number[]; width: number; height: number; hasEOL?: boolean }

type PdfJs = typeof import("pdfjs-dist");

export async function loadPdfJs(): Promise<PdfJs> {
  if (typeof window === "undefined") {
    return (await import("pdfjs-dist/legacy/build/pdf.js")) as unknown as PdfJs;
  }
  // A dynamic import of this CommonJS bundle may put the API on `default`, so accept both shapes.
  const mod = (await import("pdfjs-dist")) as PdfJs & { default?: PdfJs };
  const lib = (mod.GlobalWorkerOptions ? mod : mod.default) as PdfJs | undefined;
  if (!lib?.GlobalWorkerOptions || typeof lib.getDocument !== "function") {
    throw new Error("PDF.js could not be initialized in this browser.");
  }
  const g = globalThis as { pdfjsWorker?: unknown };
  if (!import.meta.env?.PROD && !g.pdfjsWorker) {
    // The editor preview server rewrites the worker file so it can't start as a worker.
    // In preview only, run pdf.js's worker code on the page; published builds use the real worker.
    const w = (await import("pdfjs-dist/build/pdf.worker.js")) as { WorkerMessageHandler?: unknown; default?: unknown };
    g.pdfjsWorker = w.WorkerMessageHandler ? w : w.default;
  }
  if (!lib.GlobalWorkerOptions.workerSrc) {
    const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.js?url");
    lib.GlobalWorkerOptions.workerSrc = workerUrl;
  }
  return lib;
}

/**
 * Pure: joins the text pieces of one page into readable text. pdf.js often splits a word into
 * several pieces, so a space is added only where there is a visible gap or a new line.
 */
export function joinItems(items: TextItemLike[]): string {
  let out = "";
  let prev: { endX: number; y: number; size: number } | null = null;
  for (const it of items) {
    if (typeof it.str !== "string") continue;
    const x = it.transform[4], y = it.transform[5];
    const size = Math.max(Math.abs(it.transform[3]) || it.height || 1, 1);
    if (prev && it.str) {
      const newLine = Math.abs(y - prev.y) > prev.size * 0.5;
      const gap = x - prev.endX;
      if (newLine) { if (!/\s$/.test(out)) out += "\n"; }
      else if (gap > prev.size * 0.15 && !/\s$/.test(out) && !/^\s/.test(it.str)) out += " ";
    }
    out += it.str;
    if (it.hasEOL && !/\s$/.test(out)) out += "\n";
    if (it.str) prev = { endX: x + it.width, y, size };
  }
  return out;
}

/** Reads the text of every page. `password` opens locked files. */
export async function readPageTexts(
  bytes: Uint8Array,
  opts: { password?: string; signal?: AbortSignal; onPage?: (done: number, total: number) => void } = {},
): Promise<string[]> {
  const pdfjs = await loadPdfJs();
  // pdf.js takes ownership of the buffer, so give it a copy.
  const task = pdfjs.getDocument({ data: bytes.slice(), password: opts.password, isEvalSupported: false, useSystemFonts: false, verbosity: 0 } as Parameters<PdfJs["getDocument"]>[0]);
  const doc = await task.promise;
  try {
    const texts: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      if (opts.signal?.aborted) { const e = new Error("Cancelled"); e.name = "AbortError"; throw e; }
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      texts.push(joinItems(content.items as TextItemLike[]));
      page.cleanup();
      opts.onPage?.(i, doc.numPages);
    }
    return texts;
  } finally {
    await doc.destroy();
  }
}

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl
  ? new (Intl as unknown as { Segmenter: new (l?: string, o?: { granularity: string }) => { segment(s: string): Iterable<{ isWordLike?: boolean }> } }).Segmenter(undefined, { granularity: "word" })
  : null;

/** Pure: counts words. Handles languages written without spaces (Chinese, Japanese, Thai) where supported. */
export function countWords(text: string): number {
  if (segmenter) {
    let n = 0;
    for (const s of segmenter.segment(text)) if (s.isWordLike) n++;
    return n;
  }
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}
