import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { normRotation, visualSize, type Box } from "../shared/pageGeometry";

export type BookletLayout = "sheets" | "order";
export interface BookletOptions { layout?: BookletLayout }

/** Most pages a booklet may have (keeps memory sane on phones). */
export const MAX_PAGES = 2000;

/**
 * Pure: page pairs [left, right] for each printed side, front then back of every sheet.
 * Indices >= total are blank padding.
 */
export function bookletSides(total: number): [number, number][] {
  const n = Math.max(4, Math.ceil(total / 4) * 4);
  const sides: [number, number][] = [];
  for (let k = 0; k < n / 4; k++) {
    sides.push([n - 1 - 2 * k, 2 * k]);       // front
    sides.push([2 * k + 1, n - 2 - 2 * k]);   // back
  }
  return sides;
}

/**
 * Pure: where to draw a stored page (w x h, turned `rotation` for viewing) so it looks upright,
 * scaled to fit and centred inside `cell`. `rotate` is counter-clockwise degrees for pdf-lib drawPage.
 */
export function placeInCell(w: number, h: number, rotation: number, cell: Box) {
  const r = normRotation(rotation);
  const v = visualSize({ x: 0, y: 0, width: w, height: h }, r);
  const s = Math.min(cell.width / v.width, cell.height / v.height);
  const dw = v.width * s, dh = v.height * s;
  const ox = cell.x + (cell.width - dw) / 2, oy = cell.y + (cell.height - dh) / 2;
  const width = w * s, height = h * s;
  switch (r) {
    case 90: return { x: ox, y: oy + width, width, height, rotate: -90 };
    case 180: return { x: ox + width, y: oy + height, width, height, rotate: -180 };
    case 270: return { x: ox + height, y: oy, width, height, rotate: -270 };
    default: return { x: ox, y: oy, width, height, rotate: 0 };
  }
}

export async function run(input: FileInput[], o: BookletOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const { PDFDocument, degrees } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(5, `Reading ${file.name}`);
    let src;
    try {
      src = await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const total = src.getPageCount();
    if (total < 2) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" has only 1 page. A booklet needs at least 2.` } };
    if (total > MAX_PAGES) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" has ${total} pages. Booklets can have up to ${MAX_PAGES}.` } };

    const pages = src.getPages();
    const sides = bookletSides(total);
    const padded = sides.length * 2;
    const blanks = padded - total;
    const out = await PDFDocument.create();

    if ((o.layout ?? "sheets") === "order") {
      const first = visualSize(pages[0].getCropBox(), pages[0].getRotation().angle);
      const order = sides.flat();
      const real = order.filter((i) => i < total);
      const copied = await out.copyPages(src, real);
      let c = 0;
      for (const i of order) {
        if (i < total) out.addPage(copied[c++]);
        else out.addPage([first.width, first.height]);
      }
    } else {
      // Each half of the sheet is as big as the largest page, as the viewer sees it.
      let cw = 0, ch = 0;
      for (const p of pages) {
        const v = visualSize(p.getCropBox(), p.getRotation().angle);
        cw = Math.max(cw, v.width); ch = Math.max(ch, v.height);
      }
      for (let s = 0; s < sides.length; s++) {
        throwIfAborted(ctx.signal);
        ctx.onProgress(10 + Math.round((s / sides.length) * 80), `Laying out side ${s + 1} of ${sides.length}`);
        const sheet = out.addPage([cw * 2, ch]);
        for (let half = 0; half < 2; half++) {
          const i = sides[s][half];
          if (i >= total) continue;
          const p = pages[i];
          // A page with no drawing instructions is blank; there is nothing to place.
          if (!p.node.Contents()) continue;
          const box = p.getCropBox();
          const emb = await out.embedPage(p, { left: box.x, bottom: box.y, right: box.x + box.width, top: box.y + box.height });
          const at = placeInCell(box.width, box.height, p.getRotation().angle, { x: half * cw, y: 0, width: cw, height: ch });
          sheet.drawPage(emb, { x: at.x, y: at.y, width: at.width, height: at.height, rotate: degrees(at.rotate) });
        }
      }
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(92, "Saving PDF");
    const data = await out.save();
    ctx.onProgress(100, "Done");
    const sheets = padded / 4;
    const blankNote = blanks ? ` | ${blanks} blank page${blanks === 1 ? "" : "s"} added at the end` : "";
    return {
      ok: true,
      data,
      stats: {
        bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: out.getPageCount(),
        note: `${sheets} sheet${sheets === 1 ? "" : "s"} of paper, print on both sides${blankNote}`,
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-booklet-creator failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The booklet could not be made. Please try again." } };
  }
}
