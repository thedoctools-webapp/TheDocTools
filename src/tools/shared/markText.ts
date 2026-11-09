// Shared engine for Highlight PDF, Underline PDF Text and Strikethrough PDF Text.
// Finds the typed words on each page and adds real PDF markup notes (Highlight, Underline,
// StrikeOut) over exactly those words. Readers list them as comments, so they can be removed later.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseRanges } from "../split-pdf/engine";
import { hexToRgb } from "../add-background-pdf/engine";
import { loadPdfJs, type TextItemLike } from "./pdfText";

export type MarkKind = "Highlight" | "Underline" | "StrikeOut";

export interface MarkOptions {
  query: string;
  matchCase: boolean;
  wholeWord: boolean;
  /** #rrggbb */
  color: string;
  pages: "all" | "some";
  range?: string;
}

export const MAX_MARKS = 5000;

interface CharRef { item: number; ch: number }

/** Pure: page text built from pdf.js pieces, with each character pointing back to its piece. */
export function indexItems(items: TextItemLike[]): { text: string; map: (CharRef | null)[] } {
  let text = "";
  const map: (CharRef | null)[] = [];
  let prev: { endX: number; y: number; size: number } | null = null;
  items.forEach((it, idx) => {
    if (typeof it.str !== "string" || !it.str) { if (it.hasEOL) { text += "\n"; map.push(null); } return; }
    const x = it.transform[4], y = it.transform[5];
    const size = Math.max(Math.hypot(it.transform[2], it.transform[3]) || it.height || 1, 1);
    if (prev) {
      const newLine = Math.abs(y - prev.y) > prev.size * 0.5;
      if ((newLine || x - prev.endX > prev.size * 0.15) && !/\s$/.test(text) && !/^\s/.test(it.str)) { text += newLine ? "\n" : " "; map.push(null); }
    }
    for (let k = 0; k < it.str.length; k++) { text += it.str[k]; map.push({ item: idx, ch: k }); }
    if (it.hasEOL && !/\s$/.test(text)) { text += "\n"; map.push(null); }
    prev = { endX: x + it.width, y, size };
  });
  return { text, map };
}

/** Pure: the search as a regular expression. Spaces match any spacing or line break. */
export function buildPattern(query: string, matchCase: boolean, wholeWord: boolean): RegExp | null {
  const q = query.trim();
  if (!q) return null;
  const body = q.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+");
  const src = wholeWord ? `(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])` : body;
  return new RegExp(src, `gu${matchCase ? "" : "i"}`);
}

/**
 * Pure: the four corners (in page space) around characters [from, to) of one text piece.
 * Character widths are estimated evenly across the piece. Order follows the PDF convention:
 * top-left, top-right, bottom-left, bottom-right.
 */
export function quadFor(it: TextItemLike, from: number, to: number): number[] {
  const [a, b, c, d, e, f] = it.transform;
  const len = Math.max(1, it.str.length);
  const sx = Math.hypot(a, b) || 1;
  const ux = a / sx, uy = b / sx;                     // along the text
  const h = Math.hypot(c, d) || it.height || sx;
  const vx = -uy, vy = ux;                             // up from the baseline
  const per = it.width / len;
  const x0 = e + ux * per * from, y0 = f + uy * per * from;
  const x1 = e + ux * per * to, y1 = f + uy * per * to;
  const lo = -0.22 * h, hi = 0.9 * h;
  return [
    x0 + vx * hi, y0 + vy * hi, x1 + vx * hi, y1 + vy * hi,
    x0 + vx * lo, y0 + vy * lo, x1 + vx * lo, y1 + vy * lo,
  ];
}

/** Pure: every match on one page as a list of quads (one per text piece the match touches). */
export function findMatches(items: TextItemLike[], pattern: RegExp): number[][][] {
  const { text, map } = indexItems(items);
  const out: number[][][] = [];
  pattern.lastIndex = 0;
  for (const m of text.matchAll(pattern)) {
    if (!m[0]) continue;
    const quads: number[][] = [];
    let cur: { item: number; from: number; to: number } | null = null;
    for (let i = m.index!; i < m.index! + m[0].length; i++) {
      const r = map[i];
      if (!r) continue;
      if (cur && cur.item === r.item && r.ch === cur.to) cur.to++;
      else { if (cur) quads.push(quadFor(items[cur.item], cur.from, cur.to)); cur = { item: r.item, from: r.ch, to: r.ch + 1 }; }
    }
    if (cur) quads.push(quadFor(items[cur.item], cur.from, cur.to));
    if (quads.length) out.push(quads);
  }
  return out;
}

const VERB: Record<MarkKind, { done: string; one: string }> = {
  Highlight: { done: "Highlighted", one: "highlight" },
  Underline: { done: "Underlined", one: "underline" },
  StrikeOut: { done: "Struck through", one: "strike-through" },
};

export async function runMark(input: FileInput[], o: MarkOptions, kind: MarkKind, prefix: string, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  const pattern = buildPattern(o.query, o.matchCase, o.wholeWord);
  if (!pattern) return { ok: false, error: { code: "invalid_input", message: "Type the words to find." } };
  const c = hexToRgb(o.color);
  if (!c) return { ok: false, error: { code: "invalid_input", message: "Pick a colour." } };
  try {
    const lib = await import("pdf-lib");
    const { PDFDocument, PDFName, PDFString, PDFNumber } = lib;
    throwIfAborted(ctx.signal);
    ctx.onProgress(5, `Reading ${file.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(file.bytes);
    } catch (e) {
      const locked = /encrypt/i.test(String((e as Error)?.message));
      return { ok: false, error: { code: "invalid_input", message: locked ? `"${file.name}" is locked. Unlock it first with Unlock PDF.` : `"${file.name}" could not be read. It may be damaged.` } };
    }
    const pages = doc.getPages();
    let targets = pages.map((_, i) => i);
    if (o.pages === "some") {
      const r = parseRanges(o.range ?? "", pages.length);
      if (typeof r === "string") return { ok: false, error: { code: "invalid_input", message: r } };
      targets = [...new Set(r.flat())].sort((a, b) => a - b);
    }

    const pdfjs = await loadPdfJs();
    const pdf = await pdfjs.getDocument({ data: file.bytes.slice(), isEvalSupported: false, useSystemFonts: false, verbosity: 0 } as Parameters<typeof pdfjs.getDocument>[0]).promise;
    const cx = doc.context;
    const gs = cx.obj({ Type: "ExtGState", CA: 1, ca: kind === "Highlight" ? 0.45 : 1, BM: kind === "Highlight" ? "Multiply" : "Normal" });
    const now = PDFString.fromDate(new Date());
    let total = 0, onPages = 0;
    try {
      for (let n = 0; n < targets.length; n++) {
        throwIfAborted(ctx.signal);
        const i = targets[n];
        const page = await pdf.getPage(i + 1);
        const content = await page.getTextContent();
        page.cleanup();
        const matches = findMatches(content.items as TextItemLike[], pattern);
        if (matches.length) onPages++;
        for (const quads of matches) {
          if (total >= MAX_MARKS) break;
          const xs = quads.flatMap((q) => [q[0], q[2], q[4], q[6]]), ys = quads.flatMap((q) => [q[1], q[3], q[5], q[7]]);
          const rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
          const ops: string[] = ["q", "/G0 gs", `${c[0]} ${c[1]} ${c[2]} rg`, `${c[0]} ${c[1]} ${c[2]} RG`];
          for (const q of quads) {
            const [tlx, tly, trx, try_, blx, bly, brx, bry] = q;
            const h = Math.hypot(tlx - blx, tly - bly);
            if (kind === "Highlight") {
              ops.push(`${tlx} ${tly} m ${trx} ${try_} l ${brx} ${bry} l ${blx} ${bly} l h f`);
            } else {
              // Line from the left edge to the right edge at underline or strike height.
              const t = kind === "Underline" ? 0.14 : 0.52;
              const lx = blx + (tlx - blx) * t, ly = bly + (tly - bly) * t, rx = brx + (trx - brx) * t, ry = bry + (try_ - bry) * t;
              ops.push(`${Math.max(0.6, h * 0.07).toFixed(2)} w ${lx} ${ly} m ${rx} ${ry} l S`);
            }
          }
          ops.push("Q");
          const ap = cx.flateStream(ops.join("\n"), {
            Type: "XObject", Subtype: "Form", BBox: rect, Resources: { ExtGState: { G0: gs } },
          });
          const annot = cx.obj({
            Type: "Annot", Subtype: kind, Rect: rect, QuadPoints: quads.flat(), C: [...c], F: 4,
            CA: kind === "Highlight" ? 0.45 : 1, M: now, P: pages[i].ref, AP: { N: cx.register(ap) },
          });
          annot.set(PDFName.of("Contents"), PDFString.of(o.query.trim().slice(0, 200)));
          if (kind === "Highlight") annot.set(PDFName.of("CA"), PDFNumber.of(1));
          pages[i].node.addAnnot(cx.register(annot));
          total++;
        }
        ctx.onProgress(10 + Math.round(((n + 1) / targets.length) * 75), `Searching page ${i + 1}`);
        if (total >= MAX_MARKS) break;
      }
    } finally {
      await pdf.destroy();
    }
    if (total === 0) {
      return { ok: false, error: { code: "invalid_input", message: `"${o.query.trim()}" was not found${o.pages === "some" ? " on those pages" : ""}. Check the spelling, or turn off Match case and Whole words only. Scanned pages need OCR PDF first.` } };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(90, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    const capped = total >= MAX_MARKS ? ` (stopped at ${MAX_MARKS})` : "";
    return {
      ok: true,
      data,
      files: [{ name: `${prefix}${file.name}`, data }],
      stats: {
        bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: total,
        note: `${VERB[kind].done} ${total} ${total === 1 ? "match" : "matches"} on ${onPages} ${onPages === 1 ? "page" : "pages"}${capped}`,
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error(`mark-text (${kind}) failed`, e);
    return { ok: false, error: { code: "processing_failed", message: `The ${VERB[kind].one} could not be added. Please try again.` } };
  }
}
