import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { buildPattern, indexItems, quadFor } from "../shared/markText";
import { planScale } from "../shared/renderPages";
import type { TextItemLike } from "../shared/pdfText";

export interface RedactOptions {
  terms: string[];
  matchCase: boolean;
  wholeWord: boolean;
}

export interface RedactionBox { x: number; y: number; width: number; height: number }
export interface RedactionAnnotation { contents?: unknown; fieldValue?: unknown; rect?: unknown }
export interface RedactPage {
  widthPt: number;
  heightPt: number;
  textItems: TextItemLike[];
  annotations: RedactionAnnotation[];
  render(scale: number, boxes: RedactionBox[], mask: "black" | "white"): Promise<Uint8Array>;
}
export interface RedactDocument {
  numPages: number;
  page(number: number): Promise<RedactPage>;
  close(): Promise<void> | void;
}
export interface RedactRenderer {
  open(bytes: Uint8Array): Promise<RedactDocument | { needsPassword: true }>;
}

export const MAX_REDACT_PAGES = 100;
export const MAX_REDACTION_BOXES = 10_000;
export const MAX_TOTAL_PIXELS = 32_000_000;
const MAX_FILE_BYTES = 200 * 1024 * 1024;
const DEFAULT_DPI = 200;

function usablePatterns(options: RedactOptions): RegExp[] {
  return [...new Set(options.terms.map((term) => term.trim()).filter(Boolean))]
    .map((term) => buildPattern(term, options.matchCase, options.wholeWord))
    .filter((pattern): pattern is RegExp => pattern !== null);
}

/** Pure: locates matching text and annotation rectangles without editing the source PDF. */
export function findRedactionBoxes(
  textItems: TextItemLike[],
  annotations: RedactionAnnotation[],
  options: RedactOptions,
): { boxes: RedactionBox[]; matches: number; overflow: boolean } {
  const patterns = usablePatterns(options);
  const boxes: RedactionBox[] = [];
  const seen = new Set<string>();
  const seenMatches = new Set<string>();
  let annotationMatches = 0;

  const add = (box: RedactionBox) => {
    if (![box.x, box.y, box.width, box.height].every(Number.isFinite) || box.width <= 0 || box.height <= 0) return false;
    const key = [box.x, box.y, box.width, box.height].map((n) => Math.round(n * 2) / 2).join(":");
    if (seen.has(key)) return false;
    seen.add(key);
    boxes.push(box);
    return boxes.length > MAX_REDACTION_BOXES;
  };

  const indexed = indexItems(textItems);
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    for (const match of indexed.text.matchAll(pattern)) {
      if (!match[0]) continue;
      const start = match.index ?? 0;
      const matchKey = `${start}:${start + match[0].length}`;
      if (seenMatches.has(matchKey)) continue;
      seenMatches.add(matchKey);
      if (seenMatches.size > MAX_REDACTION_BOXES) return { boxes, matches: seenMatches.size, overflow: true };

      // pdf.js exposes the width of a text run, not exact glyph positions. Redact each
      // entire run touched by a match, rather than estimating glyph widths and risking
      // a few sensitive characters remaining visible at an edge.
      const itemIndexes = new Set<number>();
      for (let i = start; i < start + match[0].length; i++) {
        const ref = indexed.map[i];
        if (ref) itemIndexes.add(ref.item);
      }
      for (const itemIndex of itemIndexes) {
        const item = textItems[itemIndex];
        const quad = quadFor(item, 0, item.str.length);
        const quads = [quad];
        const xs = quads.flatMap((quad) => [quad[0], quad[2], quad[4], quad[6]]);
        const ys = quads.flatMap((quad) => [quad[1], quad[3], quad[5], quad[7]]);
        if (add({
          x: Math.min(...xs) - 1,
          y: Math.min(...ys) - 1,
          width: Math.max(...xs) - Math.min(...xs) + 2,
          height: Math.max(...ys) - Math.min(...ys) + 2,
        })) return { boxes, matches: seenMatches.size + annotationMatches, overflow: true };
      }
    }
  }

  const hasMatch = (value: unknown) => {
    if (typeof value !== "string" || !value) return false;
    return patterns.some((pattern) => {
      pattern.lastIndex = 0;
      return pattern.test(value);
    });
  };
  for (const annotation of annotations) {
    if (!hasMatch(annotation.contents) && !hasMatch(annotation.fieldValue)) continue;
    if (!Array.isArray(annotation.rect) || annotation.rect.length < 4) continue;
    const [x1, y1, x2, y2] = annotation.rect.map(Number);
    annotationMatches++;
    if (add({ x: Math.min(x1, x2) - 1, y: Math.min(y1, y2) - 1, width: Math.abs(x2 - x1) + 2, height: Math.abs(y2 - y1) + 2 })) {
      return { boxes, matches: seenMatches.size + annotationMatches, overflow: true };
    }
  }
  return { boxes, matches: seenMatches.size + annotationMatches, overflow: false };
}

function outputName(source: string) {
  const safe = source.replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim().slice(0, 100) || "document";
  return `redacted_${safe}.pdf`;
}

export async function run(
  input: FileInput[], options: RedactOptions, ctx: EngineContext, renderer?: RedactRenderer,
): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  const terms = options.terms.map((term) => term.trim()).filter(Boolean);
  if (!terms.length) return { ok: false, error: { code: "invalid_input", message: "Add at least one word or phrase to redact." } };
  if (terms.length > 20) return { ok: false, error: { code: "invalid_input", message: "Add no more than 20 search terms at a time." } };
  if (file.bytes.byteLength > MAX_FILE_BYTES) return { ok: false, error: { code: "invalid_input", message: "This PDF is larger than 200 MB. Choose a smaller file." } };
  if (!usablePatterns({ ...options, terms }).length) return { ok: false, error: { code: "invalid_input", message: "Type a word or phrase to find." } };

  let source: RedactDocument | undefined;
  try {
    throwIfAborted(ctx.signal);
    const pdfRenderer = renderer ?? (await import("./renderPagesBrowser")).redactBrowserRenderer;
    ctx.onProgress(3, `Opening ${file.name}`);
    let opened: Awaited<ReturnType<RedactRenderer["open"]>>;
    try {
      opened = await pdfRenderer.open(file.bytes);
    } catch (error) {
      const message = String((error as Error)?.message ?? error);
      const locked = /password|encrypt/i.test(message);
      return { ok: false, error: { code: "invalid_input", message: locked ? `"${file.name}" needs a password. Unlock it first, then try again.` : `"${file.name}" could not be read. It may be damaged.` } };
    }
    if ("needsPassword" in opened) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" needs a password. Unlock it first, then try again.` } };
    source = opened;
    if (source.numPages > MAX_REDACT_PAGES) {
      return { ok: false, error: { code: "invalid_input", message: `This PDF has ${source.numPages} pages. Redact files with up to ${MAX_REDACT_PAGES} pages at a time.` } };
    }

    const pages: { page: RedactPage; boxes: RedactionBox[]; matches: number; scale: number }[] = [];
    let totalMatches = 0;
    let pixelBudget = 0;
    for (let i = 1; i <= source.numPages; i++) {
      throwIfAborted(ctx.signal);
      const page = await source.page(i);
      const found = findRedactionBoxes(page.textItems, page.annotations, { ...options, terms });
      if (found.overflow) return { ok: false, error: { code: "invalid_input", message: `More than ${MAX_REDACTION_BOXES} matches were found on one page. Add more specific search terms.` } };
      const plan = planScale(page.widthPt, page.heightPt, { dpi: DEFAULT_DPI });
      pixelBudget += plan.w * plan.h;
      totalMatches += found.matches;
      pages.push({ page, boxes: found.boxes, matches: found.matches, scale: plan.scale });
      ctx.onProgress(5 + Math.round((i / source.numPages) * 30), `Checking page ${i} of ${source.numPages}`);
    }
    if (totalMatches === 0) {
      return { ok: false, error: { code: "invalid_input", message: "No matching text was found. Check the spelling, or turn off Match case and Whole words only. Scanned pages need OCR first." } };
    }

    const reduction = pixelBudget > MAX_TOTAL_PIXELS ? Math.sqrt(MAX_TOTAL_PIXELS / pixelBudget) : 1;
    const effectiveDpi = Math.max(1, Math.floor(DEFAULT_DPI * reduction));
    const lib = await import("pdf-lib");
    const output = await lib.PDFDocument.create({ updateMetadata: false });
    let completedMatches = 0;
    let pagesWithMatches = 0;
    for (let i = 0; i < pages.length; i++) {
      throwIfAborted(ctx.signal);
      const item = pages[i];
      if (item.matches) pagesWithMatches++;
      completedMatches += item.matches;
      const png = await item.page.render(item.scale * reduction, item.boxes, "black");
      throwIfAborted(ctx.signal);
      const image = await output.embedPng(png);
      const page = output.addPage([item.page.widthPt, item.page.heightPt]);
      page.drawImage(image, { x: 0, y: 0, width: item.page.widthPt, height: item.page.heightPt });
      ctx.onProgress(38 + Math.round(((i + 1) / pages.length) * 54), `Rebuilding page ${i + 1} of ${pages.length}`);
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(95, "Saving redacted PDF");
    const data = await output.save({ useObjectStreams: true });
    const name = outputName(file.name);
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      files: [{ name, data, mime: "application/pdf" }],
      stats: {
        bytesIn: file.bytes.byteLength,
        bytesOut: data.byteLength,
        itemsIn: 1,
        itemsOut: completedMatches,
        note: `Removed ${completedMatches} ${completedMatches === 1 ? "match" : "matches"} on ${pagesWithMatches} ${pagesWithMatches === 1 ? "page" : "pages"} | up to ${effectiveDpi} dpi raster copy`,
      },
    };
  } catch (error) {
    if ((error as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("redact-pdf failed", error);
    return { ok: false, error: { code: "processing_failed", message: "This PDF could not be safely rebuilt. Please try another file." } };
  } finally {
    try { await source?.close(); } catch { /* already closed */ }
  }
}