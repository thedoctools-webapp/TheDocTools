/// <reference lib="webworker" />
// Generic off-main-thread worker for CPU-bound operations (hashing, parsing,
// PDF rebuilds, text diffing). Keep pure | no DOM/window access.

export type WorkerRequest =
  | { id: string; op: "sha256"; payload: ArrayBuffer }
  | { id: string; op: "countBytes"; payload: ArrayBuffer }
  | { id: string; op: "textStats"; payload: string }
  | { id: string; op: "pdfPageCount"; payload: ArrayBuffer }
  | {
      id: string;
      op: "pdfRebuild";
      payload: ArrayBuffer;
      options?: {
        stripMetadata?: boolean;
        useObjectStreams?: boolean;
        producer?: string;
        title?: string;
      };
    };

export type WorkerResponse =
  | { id: string; ok: true; result: unknown }
  | { id: string; ok: false; error: string };

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function textStats(text: string) {
  const chars = text.length;
  const words = (text.match(/\S+/g) || []).length;
  const lines = text.split(/\r\n|\r|\n/).length;
  return { chars, words, lines };
}

async function pdfPageCount(buf: ArrayBuffer): Promise<number> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.load(new Uint8Array(buf), { ignoreEncryption: true });
  return doc.getPageCount();
}

async function pdfRebuild(
  buf: ArrayBuffer,
  options: {
    stripMetadata?: boolean;
    useObjectStreams?: boolean;
    producer?: string;
    title?: string;
  } = {}
): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const src = await PDFDocument.load(new Uint8Array(buf), { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  if (options.stripMetadata) {
    out.setTitle("");
    out.setAuthor("");
    out.setSubject("");
    out.setKeywords([]);
    out.setCreator("");
    out.setProducer("");
  } else {
    if (options.title) out.setTitle(options.title);
    if (options.producer) out.setProducer(options.producer);
  }
  return out.save({ useObjectStreams: options.useObjectStreams ?? true });
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    let result: unknown;
    let transfer: Transferable[] = [];
    switch (msg.op) {
      case "sha256":
        result = await sha256Hex(msg.payload);
        break;
      case "countBytes":
        result = msg.payload.byteLength;
        break;
      case "textStats":
        result = textStats(msg.payload);
        break;
      case "pdfPageCount":
        result = await pdfPageCount(msg.payload);
        break;
      case "pdfRebuild": {
        const bytes = await pdfRebuild(msg.payload, msg.options);
        result = bytes;
        transfer = [bytes.buffer];
        break;
      }
      default:
        throw new Error("unknown op");
    }
    (self as unknown as Worker).postMessage(
      { id: msg.id, ok: true, result } satisfies WorkerResponse,
      transfer
    );
  } catch (err) {
    (self as unknown as Worker).postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    } satisfies WorkerResponse);
  }
};

export {};
