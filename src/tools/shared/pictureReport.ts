// Shared run for read-only picture checkers: one file in, a table on screen and the same table as a CSV.
import type { EngineContext, EngineResult, FileInput, ToolReport } from "../types";
import { throwIfAborted } from "../types";
import { toCsv } from "./csv";
import { InvalidImageInput } from "./pixelImage";

export async function runPictureReport(
  input: FileInput[], ctx: EngineContext,
  build: (file: FileInput) => Promise<{ title: string; rows: [string, string][]; note: string }> | { title: string; rows: [string, string][]; note: string },
): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one picture." } };
  const file = input[0];
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(20, `Reading ${file.name}`);
    const { title, rows, note } = await build(file);
    throwIfAborted(ctx.signal);
    const report: ToolReport = { title, headers: ["Detail", "Value"], rows };
    const data = toCsv(report.headers, report.rows);
    ctx.onProgress(100, "Done");
    return { ok: true, data, report, stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: rows.length, note } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    if (e instanceof InvalidImageInput) return { ok: false, error: { code: "invalid_input", message: e.message } };
    ctx.logger.error("picture report failed", e);
    return { ok: false, error: { code: "processing_failed", message: `${file.name} could not be read as a picture. It may be damaged or of a type this browser cannot open.` } };
  }
}

/** Exact byte count with the usual short form beside it (1 KB = 1,024 bytes). */
export function sizeWithBytes(bytes: number): string {
  const exact = `${bytes.toLocaleString("en-US")} bytes`;
  if (bytes < 1024) return exact;
  return bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB (${exact})` : `${(bytes / 1048576).toFixed(2)} MB (${exact})`;
}

/** A share as a percentage that never rounds a real count to 0 or up to 100. */
export function shareText(count: number, total: number): string {
  if (total <= 0 || count <= 0) return "0%";
  if (count >= total) return "100%";
  const p = Math.floor((count / total) * 10000) / 100;
  if (p < 0.01) return "under 0.01%";
  return `${p.toFixed(2)}%`;
}
