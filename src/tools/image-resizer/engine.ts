import type { EngineContext, EngineResult, FileInput } from "../types";
import { InvalidImageInput, MAX_PIXELS, crop, numberBetween, runPixelTool, saved, scaleTo, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

/** fit: inside the box, shape kept. cover: fills the box, overflow trimmed evenly. exact: stretched to the box. percent: both sides by the same share. */
export type Mode = "fit" | "cover" | "exact" | "percent";
export interface Options { mode: Mode; width: number; height: number; percent: number; saveAs: SaveAs }
export const MAX_SIDE = 16384;

/** Common sizes; choosing one fills in width and height and fills the box. Sizes change over time, so the list says where each is used, not that it is required. */
export const PRESETS: ReadonlyArray<{ label: string; width: number; height: number }> = [
  { label: "Square 1080", width: 1080, height: 1080 },
  { label: "Portrait 4:5", width: 1080, height: 1350 },
  { label: "Story 9:16", width: 1080, height: 1920 },
  { label: "HD 16:9", width: 1280, height: 720 },
  { label: "Full HD 16:9", width: 1920, height: 1080 },
  { label: "Link preview", width: 1200, height: 630 },
];

export interface Plan { width: number; height: number; /** Size before the overflow is trimmed (cover only). */ scaled?: { width: number; height: number } }

/** The size a picture of `w` x `h` pixels gets. */
export function plan(w: number, h: number, o: Options): Plan {
  if (o.mode === "percent") {
    const p = numberBetween(o.percent, 1, 1000, "Percent", false);
    return checked({ width: Math.max(1, Math.round((w * p) / 100)), height: Math.max(1, Math.round((h * p) / 100)) });
  }
  if (o.mode !== "fit" && o.mode !== "cover" && o.mode !== "exact") throw new InvalidImageInput("Choose how to resize.");
  const W = numberBetween(o.width, 1, MAX_SIDE, "Width"), H = numberBetween(o.height, 1, MAX_SIDE, "Height");
  if (o.mode === "exact") return checked({ width: W, height: H });
  if (o.mode === "fit") {
    const k = Math.min(W / w, H / h);
    return checked({ width: Math.min(W, Math.max(1, Math.round(w * k))), height: Math.min(H, Math.max(1, Math.round(h * k))) });
  }
  const k = Math.max(W / w, H / h);
  return checked({ width: W, height: H, scaled: { width: Math.max(W, Math.round(w * k)), height: Math.max(H, Math.round(h * k)) } });
}
function checked(p: Plan): Plan {
  const big = p.scaled ?? p;
  if (big.width > MAX_SIDE || big.height > MAX_SIDE) throw new InvalidImageInput(`The result would be ${big.width} x ${big.height} pixels. A side can be at most ${MAX_SIDE.toLocaleString("en-US")} pixels.`);
  if (big.width * big.height > MAX_PIXELS) throw new InvalidImageInput(`The result would be ${big.width} x ${big.height}, which is ${(big.width * big.height / 1_000_000).toFixed(1)} million pixels. The largest result is ${MAX_PIXELS / 1_000_000} million pixels.`);
  return p;
}

function resize(raster: Raster, p: Plan): Raster {
  if (!p.scaled) return scaleTo(raster, p.width, p.height);
  const big = scaleTo(raster, p.scaled.width, p.scaled.height);
  return crop(big, { x: Math.floor((big.width - p.width) / 2), y: Math.floor((big.height - p.height) / 2), width: p.width, height: p.height });
}

/** Preview: the shape of the full-size result, drawn on the small copy (`scale` is copy size divided by full size). */
export function apply(raster: Raster, o: Options, scale = 1): Raster {
  if (scale === 1) return resize(raster, plan(raster.width, raster.height, o));
  const full = plan(Math.round(raster.width / scale), Math.round(raster.height / scale), o);
  const k = Math.min(scale, 360 / Math.max(full.width, full.height));
  const small = (v: number) => Math.max(1, Math.round(v * k));
  return resize(raster, { width: small(full.width), height: small(full.height), ...(full.scaled ? { scaled: { width: Math.max(small(full.width), small(full.scaled.width)), height: Math.max(small(full.height), small(full.scaled.height)) } } : {}) });
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => {
  const p = plan(raster.width, raster.height, options), out = resize(raster, p);
  const notes = [`${sizeText(raster)} to ${sizeText(out)}`];
  const big = p.scaled ?? p;
  if (p.scaled && (p.scaled.width > p.width || p.scaled.height > p.height)) notes.push(`${p.scaled.width > p.width ? `${p.scaled.width - p.width} pixels trimmed from the sides` : `${p.scaled.height - p.height} pixels trimmed from top and bottom`}`);
  if (options.mode === "exact" && Math.abs(out.width / out.height - raster.width / raster.height) > 0.01) notes.push("shape changed, so the picture is stretched");
  if (big.width > raster.width || big.height > raster.height) notes.push("enlarged, which adds no detail");
  if (out.width === raster.width && out.height === raster.height) notes.push("the size was already this, nothing was resized");
  return { outputs: [saved(base, `${out.width}x${out.height}`, out, file, options.saveAs)], note: notes.join(", ") };
});
