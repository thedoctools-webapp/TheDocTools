// Compare PDF: lists every place where the words of two PDFs differ, with page numbers on both sides.
// Word-by-word, so text that only moved to another line or page is not reported as changed.
import type { EngineContext, EngineResult, FileInput, ToolReport } from "../types";
import { throwIfAborted } from "../types";
import { toCsv } from "../shared/csv";
import { plural } from "../shared/pdfRead";
import { diffTokens, toHunks } from "./diff";

export interface CompareOptions {
  ignoreCase: boolean;
}

const MAX_EDITS = 3000;
const MAX_ROWS = 2000;
const CELL = 300;

export interface Words { words: string[]; page: number[] }

/** Pure: splits page texts into words, remembering each word's page (1-based). */
export function toWords(pages: string[]): Words {
  const words: string[] = [], page: number[] = [];
  pages.forEach((t, i) => {
    for (const w of t.split(/\s+/)) if (w) { words.push(w); page.push(i + 1); }
  });
  return { words, page };
}

const clip = (s: string) => (s.length > CELL ? `${s.slice(0, CELL - 3)}...` : s);
const pageSpan = (pages: number[], from: number, to: number, fallback: number) => {
  if (to <= from) return String(fallback);
  const a = pages[from], b = pages[to - 1];
  return a === b ? String(a) : `${a}-${b}`;
};

/** Pure: builds the report rows. Exported for tests. */
export function compareWords(A: Words, B: Words, ignoreCase: boolean): { rows: string[][]; tooMany: boolean } | null {
  const norm = (w: string) => (ignoreCase ? w.toLocaleLowerCase() : w);
  const ops = diffTokens(A.words.map(norm), B.words.map(norm), MAX_EDITS);
  if (!ops) return null;
  const hunks = toHunks(ops);
  const rows: string[][] = [];
  for (const h of hunks.slice(0, MAX_ROWS)) {
    const before = A.words.slice(h.delFrom, h.delTo).join(" ");
    const after = B.words.slice(h.addFrom, h.addTo).join(" ");
    const kind = !before ? "Added" : !after ? "Removed" : "Changed";
    // Where the change would sit when one side has no words: the page of the word just before it.
    const at = (p: number[], i: number) => p[Math.max(0, i - 1)] ?? 1;
    rows.push([
      pageSpan(A.page, h.delFrom, h.delTo, at(A.page, h.delFrom)),
      pageSpan(B.page, h.addFrom, h.addTo, at(B.page, h.addFrom)),
      kind,
      clip(before),
      clip(after),
      clip(A.words.slice(Math.max(0, h.delFrom - 5), h.delFrom).join(" ")),
    ]);
  }
  return { rows, tooMany: hunks.length > MAX_ROWS };
}

const fail = (code: "cancelled" | "invalid_input" | "processing_failed", message: string): EngineResult => ({ ok: false, error: { code, message } });

export async function run(input: FileInput[], options: CompareOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 2) return fail("invalid_input", "Add exactly two PDF files: the first one, then the one to compare it with.");
  const [first, second] = input;
  try {
    const { readPageTexts } = await import("../shared/pdfText");
    const read = async (f: FileInput, from: number, span: number) => {
      try {
        return await readPageTexts(f.bytes, { signal: ctx.signal, onPage: (d, t) => ctx.onProgress(from + Math.round((d / t) * span), `Reading ${f.name}`) });
      } catch (e) {
        if ((e as Error)?.name === "AbortError") throw e;
        const pw = (e as Error)?.name === "PasswordException";
        throw Object.assign(new Error(pw
          ? `"${f.name}" needs a password to open. Remove it with Unlock PDF first, then try again.`
          : `"${f.name}" could not be read. It may be damaged.`), { name: "ReadError" });
      }
    };
    let pa: string[], pb: string[];
    try {
      pa = await read(first, 2, 38);
      pb = await read(second, 40, 40);
    } catch (e) {
      if ((e as Error)?.name === "ReadError") return fail("invalid_input", (e as Error).message);
      throw e;
    }
    throwIfAborted(ctx.signal);
    const A = toWords(pa), B = toWords(pb);
    if (A.words.length === 0 && B.words.length === 0) {
      return fail("invalid_input", "Neither file has text to compare. They may be scans: run OCR PDF on both first, then compare them.");
    }
    ctx.onProgress(85, "Comparing words");
    const headers = [`Page in ${first.name}`, `Page in ${second.name}`, "Change", `In ${first.name}`, `In ${second.name}`, "Just after"];
    const res = compareWords(A, B, options.ignoreCase);
    const pagesNote = pa.length === pb.length ? `${plural(pa.length, "page")} each` : `${plural(pa.length, "page")} vs ${plural(pb.length, "page")}`;
    let report: ToolReport;
    let note: string;
    if (!res) {
      // Too different to list word by word: say which pages differ instead.
      const rows: string[][] = [];
      for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const x = (pa[i] ?? "").split(/\s+/).join(" ").trim(), y = (pb[i] ?? "").split(/\s+/).join(" ").trim();
        const same = options.ignoreCase ? x.toLocaleLowerCase() === y.toLocaleLowerCase() : x === y;
        if (!same) rows.push([i < pa.length ? String(i + 1) : "-", i < pb.length ? String(i + 1) : "-", i >= pa.length ? "Added" : i >= pb.length ? "Removed" : "Changed", clip(x), clip(y), ""]);
      }
      report = { title: "Pages that differ", headers, rows, empty: "The two files have the same text." };
      note = `These files differ in too many places to list each change, so pages are compared one by one | ${pagesNote}`;
    } else {
      report = { title: "Differences", headers, rows: res.rows, empty: "No differences in the text. Both files have the same words in the same order." };
      note = [
        res.rows.length ? plural(res.rows.length, "difference") : "Same text",
        res.tooMany ? `first ${MAX_ROWS} shown` : "",
        pagesNote,
        "pictures and layout are not compared",
      ].filter(Boolean).join(" | ");
    }
    const data = toCsv(report.headers, report.rows);
    ctx.onProgress(100, "Done");
    return { ok: true, data, report, stats: { bytesIn: first.bytes.byteLength + second.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 2, itemsOut: report.rows.length, note } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return fail("cancelled", "Cancelled. Nothing was saved.");
    ctx.logger.error("compare-pdf failed", e);
    return fail("processing_failed", "The files could not be compared. Please try again.");
  }
}
