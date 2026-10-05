// Batch primitive | runs an async processor over N files and reports
// aggregate progress. Keeps every tool's per-file logic intact | tools
// just supply the transform, we handle the loop and progress math.
//
// Failures on individual files do NOT abort the batch. Failed entries
// are returned in `errors`; successful outputs in `outputs`.
//
// Phase 2: yields to the browser between files so 20-50 file batches do
// not block interaction (INP). Announces progress to screen readers via
// the global ToolAnnouncer live region. Actual worker offload is opt-in
// per tool because most consumers close over DOM canvas / pdf-lib APIs
// that cannot run in a Worker context.

import { announce } from "@/lib/toolAnnouncer";
import { currentToolSignal, ToolCancelledError } from "@/lib/toolCancel";

export interface BatchProcessorArgs<T> {
  files: File[];
  /** Per-file transform | returns the output bytes + preferred filename. */
  process: (file: File, index: number) => Promise<{ name: string; data: Uint8Array }>;
  /** 0-100 aggregate progress across the batch. */
  onProgress?: (pct: number, currentIndex: number, currentName: string) => void;
  /** Optional context passed through. */
  context?: T;
  /** Announce progress to screen readers. Default true. */
  announceProgress?: boolean;
  /** Label used in screen-reader announcements. Default "files". */
  itemLabel?: string;
}

export interface BatchProcessorResult {
  outputs: { name: string; data: Uint8Array }[];
  errors: { file: File; message: string }[];
}

/**
 * Yield to the event loop so the main thread can paint, handle input,
 * and keep INP under the 200ms budget. Uses scheduler.yield when
 * available (Chrome 129+), falls back to a MessageChannel task.
 */
function yieldToMain(): Promise<void> {
  const anyScheduler = (globalThis as unknown as {
    scheduler?: { yield?: () => Promise<void> };
  }).scheduler;
  if (anyScheduler?.yield) {
    return anyScheduler.yield();
  }
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(null);
  });
}

export async function runBatch<T>({
  files,
  process,
  onProgress,
  announceProgress = true,
  itemLabel = "files",
}: BatchProcessorArgs<T>): Promise<BatchProcessorResult> {
  const outputs: BatchProcessorResult["outputs"] = [];
  const errors: BatchProcessorResult["errors"] = [];
  const total = files.length;

  const signal = currentToolSignal();
  for (let i = 0; i < total; i++) {
    if (signal?.aborted) throw new ToolCancelledError();
    const file = files[i];
    const startPct = Math.round((i / total) * 100);
    onProgress?.(startPct, i, file.name);
    if (announceProgress && (i === 0 || i % 5 === 0)) {
      announce(`Processing ${itemLabel} ${i + 1} of ${total}`);
    }
    try {
      const out = await process(file, i);
      outputs.push(out);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push({ file, message });
    }
    // Yield between files so the main thread stays responsive.
    if (i < total - 1) await yieldToMain();
  }

  onProgress?.(100, total - 1, files[total - 1]?.name ?? "");
  if (announceProgress) {
    const okMsg = `Done. ${outputs.length} of ${total} ${itemLabel} processed`;
    const errMsg = errors.length ? `, ${errors.length} failed` : "";
    announce(okMsg + errMsg);
  }
  return { outputs, errors };
}
