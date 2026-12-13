/// <reference lib="webworker" />
// Runs a document converter off the page, so a large file cannot freeze the screen. The page sends the file bytes
// and settings; progress and the result come back as messages. Cancelling ends the worker itself.
import type { EngineContext, EngineResult, FileInput } from "../tools/types";

type Engine = { run: (input: FileInput[], options: never, ctx: EngineContext) => Promise<EngineResult> };
const ENGINES: Record<string, () => Promise<Engine>> = {
  "word-to-pdf": () => import("../tools/word-to-pdf/engine") as Promise<Engine>,
  "ppt-to-pdf": () => import("../tools/ppt-to-pdf/engine") as Promise<Engine>,
  "excel-to-pdf": () => import("../tools/excel-to-pdf/engine") as Promise<Engine>,
  "html-to-pdf": () => import("../tools/html-to-pdf/engine") as Promise<Engine>,
  "email-to-pdf": () => import("../tools/email-to-pdf/engine") as Promise<Engine>,
};

export type WorkerRequest = { slug: string; input: FileInput[]; options: unknown };
export type WorkerReply =
  | { type: "ready" }
  | { type: "progress"; percent: number; message?: string }
  | { type: "log"; level: "info" | "warn" | "error"; message: string; detail?: string }
  | { type: "result"; result: EngineResult }
  | { type: "crash"; message: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;
const send = (reply: WorkerReply, transfer: Transferable[] = []) => scope.postMessage(reply, transfer);

scope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { slug, input, options } = event.data;
  const detail = (d: unknown) => (d instanceof Error ? `${d.name}: ${d.message}` : d === undefined ? undefined : String(d));
  const ctx: EngineContext = {
    signal: new AbortController().signal,
    onProgress: (percent, message) => send({ type: "progress", percent, message }),
    logger: {
      info: (message, d) => send({ type: "log", level: "info", message, detail: detail(d) }),
      warn: (message, d) => send({ type: "log", level: "warn", message, detail: detail(d) }),
      error: (message, d) => send({ type: "log", level: "error", message, detail: detail(d) }),
    },
  };
  try {
    const load = ENGINES[slug];
    if (!load) throw new Error(`no converter named ${slug}`);
    const engine = await load();
    const result = await engine.run(input, options as never, ctx);
    // The result bytes are handed over, not copied.
    const buffers = new Set<ArrayBufferLike>();
    if (result.ok) { buffers.add(result.data.buffer); for (const f of result.files ?? []) buffers.add(f.data.buffer); }
    send({ type: "result", result }, [...buffers].filter((b): b is ArrayBuffer => b instanceof ArrayBuffer));
  } catch (e) {
    send({ type: "crash", message: detail(e) ?? "unknown" });
  }
};
send({ type: "ready" });
