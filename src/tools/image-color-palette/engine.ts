import type { EngineContext, EngineResult, FileInput, ToolReport } from "../types";
import { throwIfAborted } from "../types";
import { toCsv } from "../shared/csv";
import { InvalidImageInput, numberBetween, quantize, type PixelCodec, type Raster } from "../shared/pixelImage";
import { shareText } from "../shared/pictureReport";

export interface Options { colours: number }
export interface PaletteColour { hex: string; red: number; green: number; blue: number; pixels: number }

const hex2 = (n: number) => n.toString(16).padStart(2, "0");

/** The main colours of the visible pixels, most common first. Fully see-through pixels are not counted. */
export function palette(r: Raster, colours: number): { list: PaletteColour[]; visible: number; exact: boolean } {
  const q = quantize(r, colours), d = q.raster.data, tally = new Map<number, number>();
  let visible = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (r.data[i + 3] === 0) continue;
    const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    tally.set(key, (tally.get(key) ?? 0) + 1); visible++;
  }
  const list = [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([key, pixels]) => {
    const red = key >> 16, green = (key >> 8) & 255, blue = key & 255;
    return { hex: `#${hex2(red)}${hex2(green)}${hex2(blue)}`.toUpperCase(), red, green, blue, pixels };
  });
  return { list, visible, exact: q.unchanged };
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one picture." } };
  const file = input[0];
  try {
    const colours = numberBetween(options.colours, 2, 32, "Number of colours");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, "Reading picture");
    const io = codec ?? (await import("../shared/pixelImageBrowser")).browserCodec;
    let raster: Raster;
    try { raster = await io.decode(file.bytes, file.name); }
    catch (e) { if (e instanceof InvalidImageInput) throw e; return { ok: false, error: { code: "processing_failed", message: `${file.name} could not be read as a picture. It may be damaged or of a type this browser cannot open.` } }; }
    throwIfAborted(ctx.signal);
    ctx.onProgress(50, "Finding the main colours");
    const found = palette(raster, colours);
    if (!found.visible) return { ok: false, error: { code: "invalid_input", message: `${file.name} is fully see-through, so it has no colours to list.` } };
    const headers = ["Colour", "RGB", "Share of the picture", "Pixels"];
    const rows = found.list.map((c) => [c.hex, `rgb(${c.red}, ${c.green}, ${c.blue})`, shareText(c.pixels, found.visible), c.pixels.toLocaleString("en-US")]);
    const report: ToolReport = { title: "Colour palette", headers, rows };
    const data = toCsv(headers, rows);
    const note = found.exact
      ? `${file.name} has ${found.list.length === 1 ? "1 colour" : `${found.list.length} colours`} in all; each is listed exactly.`
      : `The ${found.list.length} main colours of ${file.name}. Each is the average of a group of similar colours, so it may not match any single pixel exactly.`;
    ctx.onProgress(100, "Done");
    return { ok: true, data, report, stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: rows.length, note } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    if (e instanceof InvalidImageInput) return { ok: false, error: { code: "invalid_input", message: e.message } };
    ctx.logger.error("palette failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The picture could not be read. Please try again." } };
  }
}
