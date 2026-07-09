/// <reference lib="webworker" />
// Generic off-main-thread worker for CPU-bound operations (hashing, parsing,
// image decode/encode, text diffing). Keep pure — no DOM/window access.

export type WorkerRequest =
  | { id: string; op: "sha256"; payload: ArrayBuffer }
  | { id: string; op: "countBytes"; payload: ArrayBuffer }
  | { id: string; op: "textStats"; payload: string };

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

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    let result: unknown;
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
      default:
        throw new Error("unknown op");
    }
    (self as unknown as Worker).postMessage({ id: msg.id, ok: true, result } satisfies WorkerResponse);
  } catch (err) {
    (self as unknown as Worker).postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    } satisfies WorkerResponse);
  }
};

export {};
