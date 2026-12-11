// SVG to pixels. The size maths and checks are pure; drawing needs a browser (svgRasterBrowser).
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseColor, toHex } from "./colorMath";
import { InvalidImageInput, MAX_PIXELS, baseName, flatten, hasTransparency, numberBetween, type PixelCodec, type Raster } from "./pixelImage";
import { sniffPicture } from "./pictureSniff";
import { parseXml, xmlAttributes, type XmlNode } from "./xmlText";

const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

export interface SvgSize { width: number; height: number; from: "size" | "viewBox" | "default"; viewBox: boolean }
export interface SvgConvertOptions { width: number; quality: number; background: string }
export type SvgRasterizer = (svg: string, natural: SvgSize, width: number, height: number) => Promise<Raster>;

const UNIT: Record<string, number> = { "": 1, px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, pt: 96 / 72, pc: 16 };
const length = (text: string | undefined): number | null => {
  const m = /^\s*([+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z%]*)\s*$/i.exec(text ?? "");
  if (!m || !has(UNIT, m[2].toLowerCase())) return null;
  const value = Number(m[1]) * UNIT[m[2].toLowerCase()];
  return Number.isFinite(value) && value > 0 ? value : null;
};

/** The size the SVG states for itself in CSS pixels: its width and height, else its viewBox, else the browser default of 300 x 150. */
export function readSvgSize(text: string): SvgSize {
  let nodes: XmlNode[];
  try { nodes = parseXml(text); } catch { throw new InvalidImageInput("The SVG has a mistake in its markup and cannot be drawn."); }
  const root = nodes.find((n) => n.type === "element");
  if (!root || root.type !== "element" || !/^(?:[\w.-]+:)?svg$/.test(root.name)) throw new InvalidImageInput("This file has no <svg> element at its top, so it is not an SVG picture.");
  const attrs = new Map(xmlAttributes(root.open));
  const box = (attrs.get("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  const view = box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0 ? { w: box[2], h: box[3] } : null;
  const w = length(attrs.get("width")), h = length(attrs.get("height"));
  if (w && h) return { width: w, height: h, from: "size", viewBox: !!view };
  if (view) {
    if (w) return { width: w, height: (w * view.h) / view.w, from: "size", viewBox: true };
    if (h) return { width: (h * view.w) / view.h, height: h, from: "size", viewBox: true };
    return { width: view.w, height: view.h, from: "viewBox", viewBox: true };
  }
  return { width: w ?? 300, height: h ?? 150, from: w || h ? "size" : "default", viewBox: false };
}

/** The pixel size of the result: the SVG's own size, or the asked width with the height that keeps the shape. */
export function targetSize(natural: SvgSize, width: number): { width: number; height: number } {
  const w = width === 0 ? Math.max(1, Math.round(natural.width)) : numberBetween(width, 1, 16384, "Width");
  const h = Math.max(1, Math.round((w * natural.height) / natural.width));
  if (h > 16384) throw new InvalidImageInput(`The result would be ${w} x ${h} pixels. Each side can be at most 16,384 pixels; choose a smaller width.`);
  if (w * h > MAX_PIXELS) throw new InvalidImageInput(`The result would be ${w} x ${h} pixels. This tool makes pictures up to ${MAX_PIXELS / 1_000_000} million pixels; choose a smaller width.`);
  return { width: w, height: h };
}

const fail = (message: string): EngineResult => ({ ok: false, error: { code: "invalid_input", message } });

export async function runSvgConvert(input: FileInput[], options: SvgConvertOptions, ctx: EngineContext, to: "png" | "jpg", deps?: { rasterize?: SvgRasterizer; codec?: PixelCodec }): Promise<EngineResult> {
  if (input.length !== 1) return fail("Add one SVG file.");
  const file = input[0];
  try {
    const found = sniffPicture(file.bytes);
    if (found.type !== "svg") return fail(found.type === "unknown" ? `${file.name} is not an SVG picture.` : `${file.name} is a ${found.label} file, not an SVG, whatever its name says. Use Image Converter for other types.`);
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(file.bytes); } catch { return fail(`${file.name} is not UTF-8 text, so it cannot be read as SVG.`); }
    const natural = readSvgSize(text);
    const size = targetSize(natural, options.width);
    let fill: { r: number; g: number; b: number } | null = null, quality: number | undefined;
    if (to === "jpg") {
      quality = numberBetween(options.quality, 1, 100, "Quality") / 100;
      let c;
      try { c = parseColor(options.background); } catch (e) { return fail((e as Error).message); }
      if (c.a < 1) return fail("JPG has no see-through areas, so the background colour must be solid. Remove the opacity from the colour.");
      fill = c;
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(20, "Drawing the SVG");
    const rasterize = deps?.rasterize ?? (await import("./svgRasterBrowser")).rasterizeSvg;
    let raster: Raster;
    try { raster = await rasterize(text, natural, size.width, size.height); }
    catch (e) {
      if (e instanceof InvalidImageInput) throw e;
      return { ok: false, error: { code: "processing_failed", message: `${file.name} could not be drawn. The SVG may be damaged.` } };
    }
    throwIfAborted(ctx.signal);
    const notes = [`SVG to ${to === "jpg" ? "JPG" : "PNG"}`, `${size.width} x ${size.height}`];
    if (options.width === 0) notes.push(natural.from === "size" ? "the size the SVG states" : natural.from === "viewBox" ? "size taken from the viewBox because the SVG states no width and height" : "the SVG states no size, so the browser default of 300 x 150 was used");
    if (fill) {
      const flat = flatten(raster, fill);
      raster = flat.raster;
      if (flat.filled > 0) notes.push(`see-through areas laid over ${toHex({ ...fill, a: 1 })}`);
      notes.push(`quality ${options.quality}`);
    } else if (hasTransparency(raster)) notes.push("see-through areas kept");
    ctx.onProgress(70, "Saving");
    const codec = deps?.codec ?? (await import("./pixelImageBrowser")).browserCodec;
    const mime = to === "jpg" ? "image/jpeg" : "image/png";
    const data = await codec.encode(raster, mime, quality ?? 0.92);
    ctx.onProgress(100, "Done");
    return { ok: true, data, files: [{ name: `${baseName(file.name)}.${to}`, data, mime }], stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: 1, note: notes.join(", ") } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    if (e instanceof InvalidImageInput) return fail(file.name ? `${file.name}: ${e.message}` : e.message);
    ctx.logger.error("svg convert failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The SVG could not be converted. Please try again." } };
  }
}
