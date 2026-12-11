import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export interface SplitBySizeOptions { maxMb: number }

export const MIN_MB = 0.1;
export const MAX_MB = 500;

/**
 * Pure: greedily packs pages [0, total) into parts whose measured size stays <= limit.
 * `sizeOf(start, end)` measures pages start..end inclusive. A page too big on its own still gets a part.
 * Uses a growing then halving search, so a part of k pages costs about 2 log k measurements.
 */
export async function planParts(total: number, limit: number, sizeOf: (s: number, e: number) => Promise<number>, onStep?: (done: number) => void): Promise<{ start: number; end: number; size: number }[]> {
  const parts: { start: number; end: number; size: number }[] = [];
  let s = 0;
  while (s < total) {
    let okEnd = s, okSize = await sizeOf(s, s);
    let step = 1, bad = -1;
    // Grow until a part is too big or the file ends.
    while (okSize <= limit) {
      const e = Math.min(total - 1, okEnd + step);
      if (e === okEnd) break;
      const sz = await sizeOf(s, e);
      if (sz > limit) { bad = e; break; }
      okEnd = e; okSize = sz; step *= 2;
    }
    // Narrow down between the last good end and the first bad one.
    if (bad !== -1 && okSize <= limit) {
      let lo = okEnd, hi = bad;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        const sz = await sizeOf(s, mid);
        if (sz <= limit) { lo = mid; okSize = sz; } else hi = mid;
      }
      okEnd = lo;
    }
    parts.push({ start: s, end: okEnd, size: okSize });
    s = okEnd + 1;
    onStep?.(s);
  }
  return parts;
}

const fmtMb = (b: number) => `${(b / 1048576).toFixed(b < 10 * 1048576 ? 1 : 0)} MB`;

export async function run(input: FileInput[], o: SplitBySizeOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  const maxMb = Number(o.maxMb);
  if (!Number.isFinite(maxMb) || maxMb < MIN_MB || maxMb > MAX_MB) {
    return { ok: false, error: { code: "invalid_input", message: `Pick a size between ${MIN_MB} and ${MAX_MB} MB.` } };
  }
  const limit = maxMb * 1048576;
  try {
    const { PDFDocument } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(5, `Reading ${file.name}`);
    let src;
    try {
      src = await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const total = src.getPageCount();
    if (file.bytes.byteLength <= limit) {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is ${fmtMb(file.bytes.byteLength)}, already under ${maxMb} MB. Pick a smaller size to split it.` } };
    }
    if (total < 2) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" has only 1 page, so it cannot be split. Try Compress PDF instead.` } };

    const cache = new Map<string, Uint8Array>();
    const build = async (s: number, e: number) => {
      const key = `${s}-${e}`;
      const hit = cache.get(key);
      if (hit) return hit;
      throwIfAborted(ctx.signal);
      const out = await PDFDocument.create();
      const idx = Array.from({ length: e - s + 1 }, (_, i) => s + i);
      (await out.copyPages(src, idx)).forEach((p) => out.addPage(p));
      (await import("../shared/pruneUnused")).dropStrayPages(await import("pdf-lib"), out);
      const data = await out.save({ useObjectStreams: true });
      cache.clear(); // keep only the latest, memory stays flat on phones
      cache.set(key, data);
      return data;
    };
    const plan = await planParts(total, limit, async (s, e) => (await build(s, e)).byteLength,
      (done) => ctx.onProgress(5 + Math.round((done / total) * 85), `Measured ${done} of ${total} pages`));

    const base = file.name.replace(/\.pdf$/i, "");
    const files: { name: string; data: Uint8Array }[] = [];
    for (let i = 0; i < plan.length; i++) {
      const p = plan[i];
      files.push({ name: `${base}_part${i + 1}_pages${p.start + 1}-${p.end + 1}.pdf`, data: await build(p.start, p.end) });
    }
    ctx.onProgress(100, "Done");
    const tooBig = plan.filter((p) => p.size > limit).map((p) => p.start + 1);
    const bigNote = tooBig.length ? ` | page${tooBig.length === 1 ? "" : "s"} ${tooBig.join(", ")} ${tooBig.length === 1 ? "is" : "are"} bigger than ${maxMb} MB on ${tooBig.length === 1 ? "its" : "their"} own` : "";
    return {
      ok: true,
      data: files[0].data,
      files,
      stats: {
        bytesIn: file.bytes.byteLength,
        bytesOut: files.reduce((n, f) => n + f.data.byteLength, 0),
        itemsIn: 1,
        itemsOut: files.length,
        note: `${files.length} parts, largest ${fmtMb(Math.max(...plan.map((p) => p.size)))}${bigNote}`,
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("split-pdf-by-size failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The PDF could not be split. Please try again." } };
  }
}
