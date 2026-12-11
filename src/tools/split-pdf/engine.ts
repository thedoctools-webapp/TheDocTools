import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export type SplitMode = "all" | "range" | "every" | "select";

export interface SplitOptions {
  mode: SplitMode;
  /** For "range": e.g. "1-3, 4, 5-7" (one output file per group). */
  ranges?: string;
  /** For "every": pages per output file. */
  everyN?: number;
  /** For "select": zero-based page indices, joined into one file. */
  selected?: number[];
}

/** Parses "1-3, 4, 5-7" into zero-based page groups. Returns an error string on bad input. */
export function parseRanges(text: string, total: number): number[][] | string {
  const parts = text.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return "Type at least one page or range, for example 1-3, 5.";
  const groups: number[][] = [];
  for (const part of parts) {
    const m = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(part);
    if (!m) return `"${part}" is not a page or range. Use numbers like 4 or 2-6.`;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b < 1) return `"${part}": pages start at 1.`;
    if (a > b) return `"${part}": the first page must not be after the last.`;
    if (a > total) return `"${part}": this PDF has only ${total} pages.`;
    const end = Math.min(b, total);
    groups.push(Array.from({ length: end - a + 1 }, (_, i) => a - 1 + i));
  }
  return groups;
}

function plan(o: SplitOptions, total: number): { groups: number[][]; names: string[] } | string {
  switch (o.mode) {
    case "all": {
      const groups = Array.from({ length: total }, (_, i) => [i]);
      return { groups, names: groups.map((_, i) => `page_${i + 1}.pdf`) };
    }
    case "range": {
      const g = parseRanges(o.ranges ?? "", total);
      if (typeof g === "string") return g;
      return { groups: g, names: g.map((_, i) => `split_${i + 1}.pdf`) };
    }
    case "every": {
      const n = Math.floor(o.everyN ?? 0);
      if (!(n >= 1)) return "Pages per file must be 1 or more.";
      const groups: number[][] = [];
      for (let s = 0; s < total; s += n) groups.push(Array.from({ length: Math.min(n, total - s) }, (_, i) => s + i));
      return { groups, names: groups.map((_, i) => `part_${i + 1}.pdf`) };
    }
    case "select": {
      const idx = [...new Set(o.selected ?? [])].filter((i) => i >= 0 && i < total).sort((a, b) => a - b);
      if (idx.length === 0) return "Pick at least one page.";
      return { groups: [idx], names: ["selected_pages.pdf"] };
    }
  }
}

/** Pure split: one PDF in, one or more PDFs out. pdf-lib is loaded on demand. Runs in Node. */
export async function run(input: FileInput[], options: SplitOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) {
    return { ok: false, error: { code: "invalid_input", message: "Add one PDF file to split." } };
  }
  const [file] = input;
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
    const p = plan(options, total);
    if (typeof p === "string") return { ok: false, error: { code: "invalid_input", message: p } };

    const files: { name: string; data: Uint8Array }[] = [];
    for (let g = 0; g < p.groups.length; g++) {
      throwIfAborted(ctx.signal);
      const doc = await PDFDocument.create();
      const pages = await doc.copyPages(src, p.groups[g]);
      pages.forEach((pg) => doc.addPage(pg));
      (await import("../shared/pruneUnused")).dropStrayPages(await import("pdf-lib"), doc);
      files.push({ name: p.names[g], data: await doc.save() });
      ctx.onProgress(5 + Math.round(((g + 1) / p.groups.length) * 90), `Making file ${g + 1} of ${p.groups.length}`);
    }
    ctx.onProgress(100, "Done");
    const bytesOut = files.reduce((s, f) => s + f.data.byteLength, 0);
    return {
      ok: true,
      data: files[0].data,
      files,
      stats: {
        bytesIn: file.bytes.byteLength,
        bytesOut,
        itemsIn: 1,
        itemsOut: files.length,
        note: files.length > 1 ? `${files.length} PDFs in a ZIP` : `${p.groups[0].length} pages`,
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    }
    ctx.logger.error("split-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The PDF could not be split. Please try again." } };
  }
}
