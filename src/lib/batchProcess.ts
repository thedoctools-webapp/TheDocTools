// Batch primitive | runs an async processor over N files and reports
// aggregate progress. Keeps every tool's per-file logic intact | tools
// just supply the transform, we handle the loop and progress math.
//
// Failures on individual files do NOT abort the batch. Failed entries
// are returned in `errors`; successful outputs in `outputs`.

export interface BatchProcessorArgs<T> {
  files: File[];
  /** Per-file transform | returns the output bytes + preferred filename. */
  process: (file: File, index: number) => Promise<{ name: string; data: Uint8Array }>;
  /** 0-100 aggregate progress across the batch. */
  onProgress?: (pct: number, currentIndex: number, currentName: string) => void;
  /** Optional context passed through. */
  context?: T;
}

export interface BatchProcessorResult {
  outputs: { name: string; data: Uint8Array }[];
  errors: { file: File; message: string }[];
}

export async function runBatch<T>({
  files,
  process,
  onProgress,
}: BatchProcessorArgs<T>): Promise<BatchProcessorResult> {
  const outputs: BatchProcessorResult["outputs"] = [];
  const errors: BatchProcessorResult["errors"] = [];
  const total = files.length;

  for (let i = 0; i < total; i++) {
    const file = files[i];
    const startPct = Math.round((i / total) * 100);
    onProgress?.(startPct, i, file.name);
    try {
      const out = await process(file, i);
      outputs.push(out);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push({ file, message });
    }
  }

  onProgress?.(100, total - 1, files[total - 1]?.name ?? "");
  return { outputs, errors };
}
