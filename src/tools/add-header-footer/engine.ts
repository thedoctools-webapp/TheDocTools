import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { placeLabel } from "../add-page-numbers/engine";
import { visualSize } from "../shared/pageGeometry";

export type Align = "left" | "center" | "right";

export interface HeaderFooterOptions {
  header: string;
  footer: string;
  align: Align;
  fontSize: number;
  /** Leave the first page (often a cover) blank. */
  skipFirst: boolean;
}

/** {page} and {total} become the page number and page count. */
export function fillTokens(text: string, page: number, total: number) {
  return text.replace(/\{page\}/gi, String(page)).replace(/\{total\}/gi, String(total));
}

const MARGIN = 30;

/** Pure: font size that keeps the text inside the page's side margins. */
export function fitSize(widthAt1: number, wanted: number, pageWidth: number) {
  const room = pageWidth - 2 * MARGIN;
  return widthAt1 * wanted <= room ? wanted : Math.max(4, room / widthAt1);
}

/** Pure: prints header and footer text on every page, upright and inside the visible area. */
export async function run(input: FileInput[], o: HeaderFooterOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const header = o.header.trim();
  const footer = o.footer.trim();
  if (!header && !footer) return { ok: false, error: { code: "invalid_input", message: "Type a header, a footer or both." } };
  const [file] = input;
  const wanted = Math.min(24, Math.max(6, o.fontSize || 10));
  try {
    const { PDFDocument, StandardFonts, rgb, degrees } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    let doc;
    try { doc = await PDFDocument.load(file.bytes); } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (const [label, text] of [["header", header], ["footer", footer]] as const) {
      try { font.widthOfTextAtSize(fillTokens(text, 1, 1), 10); } catch {
        return { ok: false, error: { code: "invalid_input", message: `The ${label} uses characters this tool can't print, like emoji or non-Latin letters. Use plain Latin letters, numbers and punctuation.` } };
      }
    }
    const pages = doc.getPages();
    const total = pages.length;
    let stamped = 0;
    for (let i = 0; i < total; i++) {
      if (o.skipFirst && i === 0) continue;
      const page = pages[i];
      const box = page.getCropBox();
      const rot = page.getRotation().angle;
      const vw = visualSize(box, rot).width;
      for (const [edge, raw] of [["top", header], ["bottom", footer]] as const) {
        if (!raw) continue;
        const text = fillTokens(raw, i + 1, total);
        const size = fitSize(font.widthOfTextAtSize(text, 1), wanted, vw);
        const at = placeLabel(box, rot, `${edge}-${o.align}`, font.widthOfTextAtSize(text, size), size);
        page.drawText(text, { x: at.x, y: at.y, size, font, color: rgb(0.25, 0.25, 0.25), rotate: degrees(at.rotate) });
      }
      stamped++;
      if (i % 25 === 0) { throwIfAborted(ctx.signal); ctx.onProgress(15 + Math.round((i / total) * 65), `Page ${i + 1} of ${total}`); }
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: total, note: `${stamped} page${stamped === 1 ? "" : "s"} stamped` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("add-header-footer failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The header and footer could not be added. Please try again." } };
  }
}
