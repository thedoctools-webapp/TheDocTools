import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseColor } from "../shared/colorMath";
import { InvalidImageInput, MAX_PIXELS, crop, makeRaster, numberBetween, scaleTo, type PixelCodec, type PixelMime, type Raster } from "../shared/pixelImage";

export interface Options {
  columns: "auto" | "1" | "2" | "3" | "4" | "5"; shape: "square" | "wide" | "tall"; cell: number; gap: number; corner: number;
  color: string; fit: "fill" | "inside"; saveAs: "png" | "jpg";
}
export const DEFAULT_OPTIONS: Options = { columns: "auto", shape: "square", cell: 600, gap: 8, corner: 8, color: "#ffffff", fit: "fill", saveAs: "png" };
export const MIN_PICTURES = 2, MAX_PICTURES = 12;
const SHAPES = { square: 1, wide: 3 / 4, tall: 4 / 3 } as const; // cell height divided by cell width

export interface Grid { columns: number; rows: number; cellWidth: number; cellHeight: number; gap: number; corner: number; width: number; height: number; lastRow: number }
/** The grid for `count` pictures. Every picture gets a cell; a short last row is centred. `k` scales all sizes for a preview. */
export function collageGrid(count: number, options: Options, k = 1): Grid {
  if (!Number.isInteger(count) || count < MIN_PICTURES) throw new InvalidImageInput(`Add at least ${MIN_PICTURES} pictures.`);
  if (count > MAX_PICTURES) throw new InvalidImageInput(`A collage holds at most ${MAX_PICTURES} pictures; you added ${count}.`);
  if (!Object.prototype.hasOwnProperty.call(SHAPES, options.shape)) throw new InvalidImageInput("Choose a cell shape.");
  if (!/^(auto|[1-5])$/.test(options.columns)) throw new InvalidImageInput("Choose the number of columns.");
  const columns = options.columns === "auto" ? Math.ceil(Math.sqrt(count)) : Number(options.columns);
  if (columns > count) throw new InvalidImageInput(`You added ${count} pictures, so use at most ${count} columns.`);
  const cell = numberBetween(options.cell, 100, 2000, "Cell width"), gap = numberBetween(options.gap, 0, 200, "Gap");
  const fullHeight = Math.round(cell * SHAPES[options.shape]);
  const corner = numberBetween(options.corner, 0, Math.floor(Math.min(cell, fullHeight) / 2), "Rounded corners");
  const rows = Math.ceil(count / columns);
  const fullW = columns * cell + (columns + 1) * gap, fullH = rows * fullHeight + (rows + 1) * gap;
  if (fullW * fullH > MAX_PIXELS) throw new InvalidImageInput(`This collage would be ${fullW} x ${fullH} pixels. The limit is ${MAX_PIXELS / 1_000_000} million pixels; use a smaller cell width.`);
  const cellWidth = Math.max(1, Math.round(cell * k)), cellHeight = Math.max(1, Math.round(fullHeight * k)), g = Math.round(gap * k);
  return { columns, rows, cellWidth, cellHeight, gap: g, corner: Math.min(Math.round(corner * k), Math.floor(Math.min(cellWidth, cellHeight) / 2)), width: columns * cellWidth + (columns + 1) * g, height: rows * cellHeight + (rows + 1) * g, lastRow: count - (rows - 1) * columns };
}
/** Top left corner of cell `index`. */
export function cellAt(grid: Grid, index: number): { x: number; y: number } {
  const row = Math.floor(index / grid.columns), col = index % grid.columns;
  const shift = row === grid.rows - 1 ? Math.round(((grid.columns - grid.lastRow) * (grid.cellWidth + grid.gap)) / 2) : 0;
  return { x: grid.gap + col * (grid.cellWidth + grid.gap) + shift, y: grid.gap + row * (grid.cellHeight + grid.gap) };
}

/** The picture at the size it has in its cell: trimmed evenly to the cell's shape, or scaled to fit inside it. Never stretched. */
export function fitToCell(r: Raster, width: number, height: number, fit: Options["fit"]): Raster {
  if (fit !== "fill" && fit !== "inside") throw new InvalidImageInput("Choose how pictures fit their cell.");
  if (fit === "inside") {
    const k = Math.min(width / r.width, height / r.height);
    return scaleTo(r, Math.max(1, Math.min(width, Math.round(r.width * k))), Math.max(1, Math.min(height, Math.round(r.height * k))));
  }
  let cw = r.width, ch = r.height;
  if (r.width * height > r.height * width) cw = Math.max(1, Math.min(r.width, Math.round((r.height * width) / height)));
  else ch = Math.max(1, Math.min(r.height, Math.round((r.width * height) / width)));
  return scaleTo(crop(r, { x: Math.floor((r.width - cw) / 2), y: Math.floor((r.height - ch) / 2), width: cw, height: ch }), width, height);
}

/** How much of pixel (x, y) lies inside a box with rounded corners of this radius, 0 to 1. */
function cornerCover(x: number, y: number, w: number, h: number, radius: number): number {
  if (radius <= 0) return 1;
  const px = x + 0.5, py = y + 0.5;
  const cx = px < radius ? radius : px > w - radius ? w - radius : px, cy = py < radius ? radius : py > h - radius ? h - radius : py;
  if (cx === px || cy === py) return 1;
  const over = radius + 0.5 - Math.hypot(px - cx, py - cy);
  return over <= 0 ? 0 : over >= 1 ? 1 : over;
}

export function compose(pictures: Raster[], options: Options, k = 1): Raster {
  const grid = collageGrid(pictures.length, options, k);
  let bg;
  try { bg = parseColor(options.color); } catch (e) { throw new InvalidImageInput((e as Error).message); }
  if (bg.a < 1) throw new InvalidImageInput("Use a solid background colour.");
  const paint = [Math.round(bg.r), Math.round(bg.g), Math.round(bg.b)];
  const out = makeRaster(grid.width, grid.height), o = out.data;
  for (let i = 0; i < o.length; i += 4) { o[i] = paint[0]; o[i + 1] = paint[1]; o[i + 2] = paint[2]; o[i + 3] = 255; }
  pictures.forEach((picture, index) => {
    const part = fitToCell(picture, grid.cellWidth, grid.cellHeight, options.fit), at = cellAt(grid, index);
    const left = at.x + Math.floor((grid.cellWidth - part.width) / 2), top = at.y + Math.floor((grid.cellHeight - part.height) / 2);
    const radius = Math.min(grid.corner, Math.floor(Math.min(part.width, part.height) / 2));
    for (let y = 0; y < part.height; y++) for (let x = 0; x < part.width; x++) {
      const s = (y * part.width + x) * 4, a = (part.data[s + 3] / 255) * cornerCover(x, y, part.width, part.height, radius);
      if (a === 0) continue;
      const t = ((top + y) * grid.width + left + x) * 4;
      for (let c = 0; c < 3; c++) o[t + c] = Math.round(part.data[s + c] * a + o[t + c] * (1 - a));
    }
  });
  return out;
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> {
  try {
    const grid = collageGrid(input.length, options);
    if (options.saveAs !== "png" && options.saveAs !== "jpg") throw new InvalidImageInput("Choose a file type to save as.");
    const io = codec ?? (await import("../shared/pixelImageBrowser")).browserCodec;
    const pictures: Raster[] = [];
    for (let i = 0; i < input.length; i++) {
      throwIfAborted(ctx.signal);
      ctx.onProgress(5 + Math.round((55 * i) / input.length), `Reading picture ${i + 1} of ${input.length}`);
      let raster: Raster;
      try { raster = await io.decode(input[i].bytes, input[i].name); }
      catch (e) {
        if (e instanceof InvalidImageInput) throw e;
        ctx.logger.warn("picture decode failed", { name: input[i].name });
        return { ok: false, error: { code: "processing_failed", message: `${input[i].name} could not be read as a picture. It may be damaged or of a type this browser cannot open.` } };
      }
      // Each picture is cut down to its cell at once, so twelve large photos are never held in full.
      pictures.push(fitToCell(raster, grid.cellWidth, grid.cellHeight, options.fit));
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(65, "Building the collage");
    const collage = compose(pictures, options);
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving");
    const mime: PixelMime = options.saveAs === "jpg" ? "image/jpeg" : "image/png", name = `collage.${options.saveAs}`;
    const data = await io.encode(collage, mime, 0.92);
    ctx.onProgress(100, "Done");
    const empty = grid.columns * grid.rows - input.length;
    return {
      ok: true, data, files: [{ name, data, mime }],
      stats: { bytesIn: input.reduce((s, f) => s + f.bytes.byteLength, 0), bytesOut: data.byteLength, itemsIn: input.length, itemsOut: 1,
        note: `${input.length} pictures in ${grid.columns} ${grid.columns === 1 ? "column" : "columns"} and ${grid.rows} ${grid.rows === 1 ? "row" : "rows"}, ${grid.width} x ${grid.height} pixels${empty ? `; the last row holds ${grid.lastRow} and is centred` : ""}` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    if (e instanceof InvalidImageInput) return { ok: false, error: { code: "invalid_input", message: e.message } };
    ctx.logger.error("collage failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The collage could not be made. Please try again." } };
  }
}
