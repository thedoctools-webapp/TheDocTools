// Page side of workers/convert-engine.worker: runs a converter's engine in a Web Worker so the screen stays
// usable during a long conversion. Where a worker cannot start (some embedded previews), the same engine runs on
// the page instead; the result is identical either way. Cancel ends the worker at once.
import type { EngineContext, EngineResult, FileInput } from "../types";
import type { WorkerReply, WorkerRequest } from "../../workers/convert-engine.worker";

type Run<O> = (input: FileInput[], options: O, ctx: EngineContext) => Promise<EngineResult>;
/** How long a worker may take to say it has started before the page takes over. */
const START_MS = 8000;

export function workerEngine<O>(slug: string, onPage: () => Promise<{ run: Run<O> }>): () => Promise<{ run: Run<O> }> {
  return async () => ({
    run: (input, options, ctx) => new Promise<EngineResult>((resolve) => {
      const fallBack = () => { onPage().then((engine) => engine.run(input, options, ctx)).then(resolve, () => resolve({ ok: false, error: { code: "processing_failed", message: "Something went wrong while processing. Please try again." } })); };
      let worker: Worker;
      try { worker = new Worker(new URL("../../workers/convert-engine.worker.ts", import.meta.url), { type: "module" }); }
      catch { fallBack(); return; }
      let started = false, settled = false;
      const finish = (act: () => void) => { if (settled) return; settled = true; clearTimeout(timer); ctx.signal.removeEventListener("abort", onAbort); worker.terminate(); act(); };
      const onAbort = () => finish(() => resolve({ ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } }));
      const timer = setTimeout(() => { if (!started) finish(fallBack); }, START_MS);
      if (ctx.signal.aborted) { onAbort(); return; }
      ctx.signal.addEventListener("abort", onAbort, { once: true });
      worker.onmessage = (event: MessageEvent<WorkerReply>) => {
        const reply = event.data;
        if (reply.type === "ready") { started = true; clearTimeout(timer); const request: WorkerRequest = { slug, input, options }; worker.postMessage(request); }
        else if (reply.type === "progress") ctx.onProgress(reply.percent, reply.message);
        else if (reply.type === "log") ctx.logger[reply.level](reply.message, reply.detail);
        else if (reply.type === "result") finish(() => resolve(reply.result));
        else finish(() => { ctx.logger.error(`${slug} worker crashed`, reply.message); resolve({ ok: false, error: { code: "processing_failed", message: "Something went wrong while processing. Please try again." } }); });
      };
      // A worker that fails before it starts (blocked script, old browser) hands the job to the page; a later failure is reported.
      worker.onerror = (event) => { event.preventDefault(); finish(started ? () => resolve({ ok: false, error: { code: "processing_failed", message: "Something went wrong while processing. Please try again." } }) : fallBack); };
    }),
  });
}
