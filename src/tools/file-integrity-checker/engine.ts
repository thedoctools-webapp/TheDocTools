import type { EngineContext, EngineResult, FileInput, ToolReport } from "../types";
import { throwIfAborted } from "../types";
import { readExpectedChecksum } from "../checksum-validator/engine";
import { md5Bytes } from "../md5-generator/engine";
import { toCsv } from "../shared/csv";
import { sizeWithBytes } from "../shared/pictureReport";
import { InvalidTextInput } from "../shared/textTransform";

export interface FileIntegrityOptions { expected: string }
export const DEFAULT_OPTIONS: FileIntegrityOptions = { expected: "" };

async function sha(name: "SHA-1" | "SHA-256" | "SHA-512", bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(name, bytes as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Checksums of the file's exact bytes, and a MATCH or NO MATCH verdict when a checksum to compare with is given. */
export async function run(input: FileInput[], options: FileIntegrityOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one file." } };
  const file = input[0];
  try {
    throwIfAborted(ctx.signal);
    const expected = readExpectedChecksum(options?.expected ?? "");
    ctx.onProgress(10, `Reading ${file.name}`);
    const sums: Record<string, string> = {};
    sums["SHA-256"] = await sha("SHA-256", file.bytes);
    throwIfAborted(ctx.signal);
    ctx.onProgress(35, "SHA-256 done");
    sums["SHA-512"] = await sha("SHA-512", file.bytes);
    throwIfAborted(ctx.signal);
    ctx.onProgress(60, "SHA-512 done");
    sums["SHA-1"] = await sha("SHA-1", file.bytes);
    throwIfAborted(ctx.signal);
    ctx.onProgress(75, "SHA-1 done");
    sums.MD5 = md5Bytes(file.bytes);
    throwIfAborted(ctx.signal);
    const rows: string[][] = [];
    let note = `Checksums of ${file.name}. Compare one with the value published for this file.`;
    if (expected) {
      const match = sums[expected.algorithm] === expected.hex;
      rows.push(["Result", match ? `MATCH (${expected.algorithm})` : `NO MATCH (compared as ${expected.algorithm})`]);
      note = match
        ? `MATCH. The ${expected.algorithm} checksum of ${file.name} is the one you pasted, so the file is the same, byte for byte.`
        : `NO MATCH. The ${expected.algorithm} checksum of ${file.name} is different from the one you pasted. The file is not the same as the one that checksum was made from.`;
    }
    for (const name of ["SHA-256", "SHA-512", "SHA-1", "MD5"]) rows.push([name, sums[name]]);
    rows.push(["File name", file.name], ["File size", sizeWithBytes(file.bytes.byteLength)]);
    const report: ToolReport = { title: "Checksums", headers: ["Detail", "Value"], rows };
    const data = toCsv(report.headers, report.rows);
    ctx.onProgress(100, "Done");
    return { ok: true, data, report, stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: rows.length, note } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    if (e instanceof InvalidTextInput) return { ok: false, error: { code: "invalid_input", message: e.message } };
    ctx.logger.error("file checksum failed", e);
    return { ok: false, error: { code: "processing_failed", message: `${file.name} could not be read. It may be too large for this device's memory.` } };
  }
}
