// Shared cancel signal for the tool currently running on the page.
// useToolRun opens a new run, ProcessingView's Cancel button aborts it,
// and runBatch stops between files.
let controller: AbortController | null = null;
const listeners = new Set<() => void>();

export function beginToolRun(): AbortSignal {
  controller = new AbortController();
  listeners.forEach((l) => l());
  return controller.signal;
}
export function endToolRun() {
  controller = null;
  listeners.forEach((l) => l());
}
export function cancelToolRun() {
  controller?.abort();
}
export function currentToolSignal(): AbortSignal | undefined {
  return controller?.signal;
}
export function isToolRunActive() {
  return !!controller && !controller.signal.aborted;
}
export function subscribeToolRun(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
export class ToolCancelledError extends Error {
  constructor() { super("Cancelled"); this.name = "AbortError"; }
}
