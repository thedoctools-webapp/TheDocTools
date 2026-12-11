import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { loadPdfJs } from "../shared/pdfText";

export interface BlankPageOptions {
  /** Count a page whose only text is a page number ("5", "- 5 -", "Page 5 of 9", "iv") as blank. */
  ignorePageNumbers: boolean;
}

/** Pure: true when the text is only a page number such as "5", "- 5 -", "Page 5 of 9" or "iv". */
export function isPageNumberOnly(text: string): boolean {
  const t = text.replace(/[\s\-|–.·:/]/g, "").toLowerCase();
  if (!t) return true;
  return t.length <= 14 && (/^(page|p)?\d{1,4}(of\d{1,4})?$/.test(t) || /^[ivxlcdm]{1,6}$/.test(t));
}

const near = (c: ArrayLike<number> | undefined) => !!c && c.length >= 3 && c[0] >= 250 && c[1] >= 250 && c[2] >= 250;

/**
 * Pure: true when a page's drawing commands put anything visible on it. White fills (a plain
 * white background) do not count; any picture, line, shape or coloured fill does.
 */
export function hasVisibleMarks(fnArray: number[], argsArray: unknown[], OPS: Record<string, number>): boolean {
  const images = new Set([
    OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject, OPS.paintInlineImageXObjectGroup,
    OPS.paintImageXObjectRepeat, OPS.paintImageMaskXObjectGroup, OPS.paintImageMaskXObjectRepeat, OPS.paintSolidColorImageMask,
    OPS.shadingFill,
  ].filter((v) => v !== undefined));
  const fills = new Set([OPS.fill, OPS.eoFill].filter((v) => v !== undefined));
  const strokes = new Set([OPS.stroke, OPS.closeStroke].filter((v) => v !== undefined));
  const both = new Set([OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke].filter((v) => v !== undefined));
  let fillWhite = false, strokeWhite = false;
  const stack: [boolean, boolean][] = [];
  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i];
    const args = argsArray[i] as ArrayLike<number> | null;
    if (fn === OPS.save) stack.push([fillWhite, strokeWhite]);
    else if (fn === OPS.restore) [fillWhite, strokeWhite] = stack.pop() ?? [false, false];
    else if (fn === OPS.setFillRGBColor) fillWhite = near(args ?? undefined);
    else if (fn === OPS.setStrokeRGBColor) strokeWhite = near(args ?? undefined);
    else if (fn === OPS.setFillColorN || fn === OPS.setFillTransparent) fillWhite = false;
    else if (fn === OPS.setStrokeColorN || fn === OPS.setStrokeTransparent) strokeWhite = false;
    else if (images.has(fn)) return true;
    else if (fills.has(fn) && !fillWhite) return true;
    else if (strokes.has(fn) && !strokeWhite) return true;
    else if (both.has(fn) && !(fillWhite && strokeWhite)) return true;
  }
  return false;
}

/** Pure: "3, 5-7" style list from one-based page numbers. */
export function listPages(pages: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    let j = i; while (j + 1 < pages.length && pages[j + 1] === pages[j] + 1) j++;
    out.push(i === j ? `${pages[i]}` : `${pages[i]}-${pages[j]}`); i = j;
  }
  return out.join(", ");
}

/** Finds pages with nothing visible on them and removes them, keeping forms, links and bookmarks of the other pages. */
export async function run(input: FileInput[], options: BlankPageOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    ctx.onProgress(5, `Reading ${file.name}`);
    const pdfjs = await loadPdfJs();
    let doc;
    try {
      doc = await pdfjs.getDocument({ data: file.bytes.slice(), isEvalSupported: false, useSystemFonts: false, verbosity: 0 } as Parameters<typeof pdfjs.getDocument>[0]).promise;
    } catch (e) {
      ctx.logger.warn("pdf-blank-page-remover could not open file", e);
      if ((e as Error)?.name === "PasswordException") return { ok: false, error: { code: "invalid_input", message: `"${file.name}" needs a password to open. Remove it with Unlock PDF first, then try again.` } };
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged.` } };
    }
    const blank: number[] = [];
    const total = doc.numPages;
    try {
      for (let i = 1; i <= total; i++) {
        throwIfAborted(ctx.signal);
        const page = await doc.getPage(i);
        const [text, ops, annots] = await Promise.all([page.getTextContent(), page.getOperatorList(), page.getAnnotations()]);
        const words = (text.items as { str?: string }[]).map((t) => t.str ?? "").join(" ");
        const textEmpty = options.ignorePageNumbers ? isPageNumberOnly(words) : !words.trim();
        const notes = (annots as { subtype?: string }[]).some((a) => a.subtype !== "Link" && a.subtype !== "Popup");
        if (textEmpty && !notes && !hasVisibleMarks(ops.fnArray, ops.argsArray, pdfjs.OPS as unknown as Record<string, number>)) blank.push(i);
        page.cleanup();
        ctx.onProgress(5 + Math.round((i / total) * 75), `Checking page ${i} of ${total}`);
      }
    } finally {
      await doc.destroy();
    }
    throwIfAborted(ctx.signal);

    if (blank.length === 0) {
      ctx.onProgress(100, "Done");
      return { ok: true, data: file.bytes, stats: { bytesIn: file.bytes.byteLength, bytesOut: file.bytes.byteLength, itemsIn: 1, itemsOut: total, note: `No blank pages found in ${total} ${total === 1 ? "page" : "pages"}, the file is unchanged` } };
    }
    if (blank.length === total) {
      return { ok: false, error: { code: "invalid_input", message: `Every page of "${file.name}" looks blank. If it is a scan, the pages are pictures: nothing was removed.` } };
    }

    ctx.onProgress(85, "Removing blank pages");
    const { PDFDocument } = await import("pdf-lib");
    let out;
    try {
      out = await PDFDocument.load(file.bytes);
    } catch (e) {
      ctx.logger.warn("pdf-blank-page-remover pdf-lib load failed", e);
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" has editing limits. Remove them with Remove PDF Restrictions first, then try again.` } };
    }
    // A page judged blank can still hold a page number or white shapes: it leaves the file, not only the page list.
    const { removePagesFully } = await import("../shared/pruneUnused");
    removePagesFully(await import("pdf-lib"), out, blank.map((p) => p - 1));
    throwIfAborted(ctx.signal);
    const data = await out.save();
    ctx.onProgress(100, "Done");
    const kept = total - blank.length;
    return {
      ok: true,
      data,
      stats: {
        bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: kept,
        note: `Removed ${blank.length} blank ${blank.length === 1 ? "page" : "pages"} (${blank.length === 1 ? "page" : "pages"} ${listPages(blank)}), ${kept} of ${total} kept`,
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-blank-page-remover failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The blank pages could not be removed. Please try again." } };
  }
}
