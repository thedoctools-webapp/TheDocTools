import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export interface ShuffleOptions {
  /** Same number + same page count = same order. Empty picks a new one each run. */
  seed?: number | null;
  keepFirst?: boolean;
  keepLast?: boolean;
}

/** Small seeded random number source, so a shuffle can be repeated. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pure: zero-based page order for `total` pages. Pinned pages stay put.
 * When more than one page can move, the result always differs from the original order.
 */
export function shuffleOrder(total: number, seed: number, keepFirst = false, keepLast = false): number[] {
  const all = Array.from({ length: total }, (_, i) => i);
  const start = keepFirst ? 1 : 0;
  const end = keepLast && total - 1 >= start ? total - 1 : total;
  const middle = all.slice(start, end);
  if (middle.length < 2) return all;
  const rnd = mulberry32(seed);
  for (let attempt = 0; attempt < 20; attempt++) {
    const m = [...middle];
    for (let i = m.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [m[i], m[j]] = [m[j], m[i]];
    }
    if (m.some((v, i) => v !== middle[i])) return [...all.slice(0, start), ...m, ...all.slice(end)];
  }
  // Practically unreachable; a rotation by one is still a valid change.
  return [...all.slice(0, start), ...middle.slice(1), middle[0], ...all.slice(end)];
}

const preview = (order: number[]) => {
  const shown = order.slice(0, 10).map((i) => i + 1).join(", ");
  return order.length > 10 ? `${shown}, ...` : shown;
};

export async function run(input: FileInput[], o: ShuffleOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const { PDFDocument } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    let src;
    try {
      src = await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const total = src.getPageCount();
    const pinned = (o.keepFirst ? 1 : 0) + (o.keepLast ? 1 : 0);
    if (total - pinned < 2) {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" has ${total} page${total === 1 ? "" : "s"}, so there is nothing to shuffle${pinned ? " with those pages kept in place" : ""}.` } };
    }
    const seed = o.seed != null && Number.isFinite(o.seed) ? Math.abs(Math.trunc(o.seed)) : Math.floor(Math.random() * 1_000_000);
    const order = shuffleOrder(total, seed, o.keepFirst, o.keepLast);
    throwIfAborted(ctx.signal);
    ctx.onProgress(40, "Mixing pages");
    const out = await PDFDocument.create();
    (await out.copyPages(src, order)).forEach((p) => out.addPage(p));
    throwIfAborted(ctx.signal);
    ctx.onProgress(80, "Saving PDF");
    const data = await out.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: total, note: `New order: ${preview(order)} | shuffle number ${seed}` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-page-shuffle failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The pages could not be shuffled. Please try again." } };
  }
}
