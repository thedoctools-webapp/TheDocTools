import type { EngineContext, EngineResult, FileInput } from "../types";
import { parseColor, toHex } from "../shared/colorMath";
import { InvalidImageInput, numberBetween, runPixelTool, sizeText, type PixelCodec, type Raster } from "../shared/pixelImage";

export interface Options { pick: "auto" | "color"; color: string; tolerance: number; where: "edge" | "all"; soft: boolean }
export const DEFAULT_OPTIONS: Options = { pick: "auto", color: "#ffffff", tolerance: 30, where: "edge", soft: true };

export interface Rgb { r: number; g: number; b: number }
/**
 * The colour most of the picture's border has: border pixels are grouped by similar colour
 * and the largest group is averaged. Returns null when the border is see-through already.
 */
export function borderColor(r: Raster): { color: Rgb; share: number } | null {
  const { width: w, height: h, data: d } = r, groups = new Map<number, [number, number, number, number]>();
  let seen = 0;
  const add = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    if (d[i + 3] < 128) return;
    seen++;
    const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4), g = groups.get(key);
    if (g) { g[0] += d[i]; g[1] += d[i + 1]; g[2] += d[i + 2]; g[3]++; } else groups.set(key, [d[i], d[i + 1], d[i + 2], 1]);
  };
  for (let x = 0; x < w; x++) { add(x, 0); if (h > 1) add(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { add(0, y); if (w > 1) add(w - 1, y); }
  let best: [number, number, number, number] | null = null;
  for (const g of groups.values()) if (!best || g[3] > best[3]) best = g;
  if (!best) return null;
  return { color: { r: Math.round(best[0] / best[3]), g: Math.round(best[1] / best[3]), b: Math.round(best[2] / best[3]) }, share: best[3] / seen };
}

export interface Removal { raster: Raster; color: Rgb; removed: number; softened: number; borderShare: number | null }
/**
 * Makes pixels close to one colour see-through. Tolerance 0 to 100 is the allowed colour distance
 * (100 is the distance from black to pure red). "edge" removes only areas that touch the picture's
 * border, so a similar colour inside the subject stays; "all" removes every close pixel.
 * Removed pixels keep no colour.
 */
export function removeBackground(r: Raster, options: Options): Removal {
  if (options.pick !== "auto" && options.pick !== "color") throw new InvalidImageInput("Choose how the background colour is found.");
  if (options.where !== "edge" && options.where !== "all") throw new InvalidImageInput("Choose which areas to remove.");
  const limit = numberBetween(options.tolerance, 1, 100, "Tolerance") * 2.55;
  let color: Rgb, borderShare: number | null = null;
  if (options.pick === "auto") {
    const found = borderColor(r);
    if (!found) throw new InvalidImageInput("The border of this picture is already see-through, so no background colour can be found there. Choose the colour yourself.");
    color = found.color; borderShare = found.share;
  } else {
    let typed;
    try { typed = parseColor(options.color); } catch (e) { throw new InvalidImageInput((e as Error).message); }
    if (typed.a < 1) throw new InvalidImageInput("Type a solid background colour.");
    color = { r: Math.round(typed.r), g: Math.round(typed.g), b: Math.round(typed.b) };
  }
  const { width: w, height: h, data: d } = r, n = w * h;
  const distance = (p: number) => Math.hypot(d[p * 4] - color.r, d[p * 4 + 1] - color.g, d[p * 4 + 2] - color.b);
  const close = (p: number) => d[p * 4 + 3] > 0 && distance(p) < limit;
  const gone = new Uint8Array(n);
  if (options.where === "all") { for (let p = 0; p < n; p++) if (close(p)) gone[p] = 1; }
  else {
    const stack = new Int32Array(n);
    let top = 0;
    const seed = (p: number) => { if (!gone[p] && close(p)) { gone[p] = 1; stack[top++] = p; } };
    for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
    while (top > 0) {
      const p = stack[--top], x = p % w;
      if (x > 0) seed(p - 1);
      if (x < w - 1) seed(p + 1);
      if (p >= w) seed(p - w);
      if (p < n - w) seed(p + w);
    }
  }
  const out = new Uint8ClampedArray(d);
  let removed = 0, softened = 0;
  for (let p = 0; p < n; p++) {
    if (gone[p]) { out[p * 4] = out[p * 4 + 1] = out[p * 4 + 2] = out[p * 4 + 3] = 0; removed++; continue; }
    if (!options.soft || d[p * 4 + 3] === 0) continue;
    // One ring of pixels beside a removed area fades out when its colour is still near the background.
    const x = p % w, y = (p - x) / w;
    let beside = false;
    for (let dy = -1; dy <= 1 && !beside; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && gone[yy * w + xx]) { beside = true; break; }
    }
    if (!beside) continue;
    const dist = distance(p);
    if (dist >= limit * 1.5) continue;
    const alpha = Math.round(((dist - limit) / (limit * 0.5)) * 255);
    if (alpha < out[p * 4 + 3]) { out[p * 4 + 3] = Math.max(1, alpha); softened++; }
  }
  const hex = toHex({ ...color, a: 1 });
  if (removed === 0) throw new InvalidImageInput(`Nothing was removed: no ${options.where === "edge" ? "area touching the border" : "pixel"} is within tolerance ${options.tolerance} of ${hex}. ${options.where === "edge" ? "Raise the tolerance, choose another colour, or remove that colour everywhere." : "Raise the tolerance or choose another colour."}`);
  if (removed === n) throw new InvalidImageInput(`The whole picture is within tolerance ${options.tolerance} of ${hex}, so nothing would be left. Lower the tolerance.`);
  return { raster: { width: w, height: h, data: out }, color, removed, softened, borderShare };
}

export const apply = (raster: Raster, options: Options): Raster => removeBackground(raster, options).raster;

export async function run(input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> {
  return runPixelTool(input, ctx, codec, async (raster, base) => {
    const result = removeBackground(raster, options), total = raster.width * raster.height;
    const share = (result.removed / total) * 100;
    const { encodePng } = await import("../shared/pngWrite");
    return {
      outputs: [{ name: `${base}-no-background.png`, bytes: (await encodePng(result.raster)).bytes, mime: "image/png" }],
      note: `${sizeText(raster)}, ${share < 0.1 ? "under 0.1" : share.toFixed(1)}% of the picture made see-through (colour ${toHex({ ...result.color, a: 1 })}${options.pick === "auto" ? ", found on the border" : ""}, tolerance ${options.tolerance})`,
    };
  });
}
