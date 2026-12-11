// Browser side of regexRun: every typed pattern runs in a worker that is ended when it takes too long,
// so a pattern that backtracks forever cannot freeze the page.
import type { RegexInput, RegexOutcome } from "./regexRun";

export const TOO_SLOW = "This pattern took too long on this text. Simplify it and try again.";

export function runRegexInWorker(input: RegexInput, timeoutMs: number, signal?: AbortSignal): Promise<RegexOutcome> {
  return new Promise((resolve) => {
    const fail = (error: string) => resolve({ matches: [], count: 0, error, replaced: input.text });
    let worker: Worker;
    try { worker = new Worker(new URL("../../workers/regex-evaluator.worker.ts", import.meta.url), { type: "module" }); }
    catch { fail("This browser could not start the safe pattern checker."); return; }
    let settled = false;
    const finish = (act: () => void) => { if (settled) return; settled = true; window.clearTimeout(timer); worker.terminate(); act(); };
    const timer = window.setTimeout(() => finish(() => fail(TOO_SLOW)), timeoutMs);
    signal?.addEventListener("abort", () => finish(() => fail("Cancelled.")), { once: true });
    worker.onmessage = (event: MessageEvent<RegexOutcome>) => finish(() => resolve(event.data));
    worker.onerror = (event) => { event.preventDefault(); finish(() => fail("The pattern could not be checked safely.")); };
    worker.postMessage(input);
  });
}
