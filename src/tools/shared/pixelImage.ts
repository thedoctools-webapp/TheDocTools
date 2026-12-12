// Pure pixel work for picture tools. A Raster is plain RGBA bytes, so every
// function here runs in Node tests; reading and writing picture files is the
// codec's job (the browser codec lives in pixelImageBrowser.ts).
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { sniffPicture } from "./pictureSniff";

export interface Raster { width: number; height: number; data: Uint8ClampedArray }
export interface PixelCodec {
  /** Reads a picture file as the viewer sees it (a stored turn marker already applied). */
  decode(bytes: Uint8Array, name: string): Promise<Raster>;
  encode(raster: Raster, mime: PixelMime, quality?: number): Promise<Uint8Array>;
}
export type PixelMime = "image/png" | "image/jpeg" | "image/webp";
/** quality is 0 to 1 for JPG and WebP (0.92 when left out); PNG ignores it. */
export type PixelOutput = { name: string; raster: Raster; mime?: PixelMime; quality?: number } | { name: string; text: string; mime: string } | { name: string; bytes: Uint8Array; mime: string };

/** A setting or file the user has to change before the tool can run. */
export class InvalidImageInput extends Error {
  constructor(message: string) { super(message); this.name = "InvalidImageInput"; }
}

export const MAX_PIXELS = 40_000_000;

export const makeRaster = (width: number, height: number): Raster => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
const copyOf = (r: Raster): Raster => ({ width: r.width, height: r.height, data: new Uint8ClampedArray(r.data) });

/** Checks a typed number; an empty box arrives as NaN and gets the same plain message. */
export function numberBetween(value: number, min: number, max: number, label: string, whole = true): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new InvalidImageInput(`${label}: type a number from ${min} to ${max}.`);
  if (whole && !Number.isInteger(value)) throw new InvalidImageInput(`${label}: use a whole number from ${min} to ${max}.`);
  if (value < min || value > max) throw new InvalidImageInput(`${label}: use a number from ${min} to ${max}.`);
  return value;
}

/** Brightness of a colour as stored (Rec. 601 weights), 0 to 255. Whole-number weights keep a grey exactly at its own value. */
export const luma = (r: number, g: number, b: number) => (299 * r + 587 * g + 114 * b) / 1000;

/** Applies one lookup table to red, green and blue; transparency is untouched. */
function mapColour(r: Raster, table: Uint8ClampedArray): Raster {
  const out = copyOf(r), d = out.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = table[d[i]]; d[i + 1] = table[d[i + 1]]; d[i + 2] = table[d[i + 2]]; }
  return out;
}
const tableOf = (fn: (v: number) => number) => { const t = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) t[v] = Math.round(fn(v)); return t; };

/** strength 100 is a full negative, 50 is flat mid grey, 0 changes nothing. */
export const invert = (r: Raster, strength: number) => mapColour(r, tableOf((v) => v + (255 - 2 * v) * (strength / 100)));
/** gamma above 1 brightens the middle tones, below 1 darkens them; black and white stay. */
export const gamma = (r: Raster, value: number) => mapColour(r, tableOf((v) => 255 * Math.pow(v / 255, 1 / value)));
/** Each of red, green and blue is snapped to the nearest of `levels` evenly spaced values. */
export const posterize = (r: Raster, levels: number) => { const step = 255 / (levels - 1); return mapColour(r, tableOf((v) => Math.round(v / step) * step)); };

/** Pixels at least as bright as `level` turn white, the rest black. Returns how many turned white. */
export function threshold(r: Raster, level: number): { raster: Raster; white: number; counted: number } {
  const out = copyOf(r), d = out.data;
  let white = 0, counted = 0;
  for (let i = 0; i < d.length; i += 4) {
    const on = luma(d[i], d[i + 1], d[i + 2]) >= level;
    d[i] = d[i + 1] = d[i + 2] = on ? 255 : 0;
    if (d[i + 3] > 0) { counted++; if (on) white++; }
  }
  return { raster: out, white, counted };
}

export type Channel = "red" | "green" | "blue" | "alpha";
const OFFSET: Record<Channel, number> = { red: 0, green: 1, blue: 2, alpha: 3 };
/** One channel on its own: in its own colour (others set to 0) or as grey. Alpha is always shown as opaque grey. */
export function channel(r: Raster, which: Channel, look: "colour" | "grey"): Raster {
  const out = copyOf(r), d = out.data, at = OFFSET[which];
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i + at];
    if (which === "alpha") { d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    else if (look === "grey") { d[i] = d[i + 1] = d[i + 2] = v; }
    else { d[i] = at === 0 ? v : 0; d[i + 1] = at === 1 ? v : 0; d[i + 2] = at === 2 ? v : 0; }
  }
  return out;
}
export function hasTransparency(r: Raster): boolean {
  for (let i = 3; i < r.data.length; i += 4) if (r.data[i] < 255) return true;
  return false;
}

export interface Histogram { red: Uint32Array; green: Uint32Array; blue: Uint32Array; brightness: Uint32Array; counted: number; skipped: number }
/** Counts each value 0 to 255. Fully see-through pixels have no visible colour and are left out. */
export function histogram(r: Raster): Histogram {
  const h: Histogram = { red: new Uint32Array(256), green: new Uint32Array(256), blue: new Uint32Array(256), brightness: new Uint32Array(256), counted: 0, skipped: 0 };
  const d = r.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) { h.skipped++; continue; }
    h.red[d[i]]++; h.green[d[i + 1]]++; h.blue[d[i + 2]]++;
    h.brightness[Math.round(luma(d[i], d[i + 1], d[i + 2]))]++;
    h.counted++;
  }
  return h;
}
export type HistogramView = "rgb" | "red" | "green" | "blue" | "brightness";
const CHART = { bar: 2, height: 200, pad: 10, dark: 20, lit: 235 };
/** A 532 x 220 chart: one 2-pixel bar per value, the tallest bar of the shown channels fills the height. */
export function drawHistogram(h: Histogram, view: HistogramView): Raster {
  const shown = view === "rgb" ? [h.red, h.green, h.blue] : [h[view]];
  let top = 0;
  for (const c of shown) for (let v = 0; v < 256; v++) if (c[v] > top) top = c[v];
  const out = makeRaster(256 * CHART.bar + CHART.pad * 2, CHART.height + CHART.pad * 2), d = out.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = CHART.dark; d[i + 3] = 255; }
  const barOf = (c: Uint32Array, v: number) => (c[v] === 0 || top === 0 ? 0 : Math.max(1, Math.round((c[v] / top) * CHART.height)));
  for (let v = 0; v < 256; v++) {
    const bars = shown.map((c) => barOf(c, v));
    for (let k = 0; k < CHART.height; k++) {
      const y = CHART.pad + CHART.height - 1 - k;
      for (let px = 0; px < CHART.bar; px++) {
        const i = (y * out.width + CHART.pad + v * CHART.bar + px) * 4;
        if (view === "rgb") { for (let c = 0; c < 3; c++) if (k < bars[c]) d[i + c] = CHART.lit; }
        else if (k < bars[0]) {
          if (view === "brightness") d[i] = d[i + 1] = d[i + 2] = CHART.lit;
          else d[i + OFFSET[view]] = CHART.lit;
        }
      }
    }
  }
  return out;
}
export function histogramCsv(h: Histogram): string {
  const rows = ["Value,Red,Green,Blue,Brightness"];
  for (let v = 0; v < 256; v++) rows.push(`${v},${h.red[v]},${h.green[v]},${h.blue[v]},${h.brightness[v]}`);
  return rows.join("\r\n") + "\r\n";
}

/**
 * Reduces the picture to at most `colours` colours by median cut: the colours
 * are split into groups of similar colour and each group becomes its average.
 * A picture that already has few enough colours is returned unchanged.
 */
export function quantize(r: Raster, colours: number): { raster: Raster; used: number; unchanged: boolean } {
  const d = r.data;
  const exact = new Set<number>();
  for (let i = 0; i < d.length && exact.size <= colours; i += 4) if (d[i + 3] !== 0) exact.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
  if (exact.size <= colours) return { raster: copyOf(r), used: exact.size, unchanged: true };

  const BINS = 32768; // 5 bits per channel
  const count = new Uint32Array(BINS), sums = [new Float64Array(BINS), new Float64Array(BINS), new Float64Array(BINS)];
  const keyAt = (i: number) => ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const k = keyAt(i);
    count[k]++; sums[0][k] += d[i]; sums[1][k] += d[i + 1]; sums[2][k] += d[i + 2];
  }
  const coord = (k: number, axis: number) => (k >> (10 - 5 * axis)) & 31;
  interface Box { keys: number[]; total: number; axis: number; range: number }
  const boxOf = (keys: number[]): Box => {
    let total = 0, axis = 0, range = -1;
    for (const k of keys) total += count[k];
    for (let a = 0; a < 3; a++) {
      let lo = 31, hi = 0;
      for (const k of keys) { const c = coord(k, a); if (c < lo) lo = c; if (c > hi) hi = c; }
      if (hi - lo > range) { range = hi - lo; axis = a; }
    }
    return { keys, total, axis, range };
  };
  const all: number[] = [];
  for (let k = 0; k < BINS; k++) if (count[k] > 0) all.push(k);
  const boxes: Box[] = [boxOf(all)];
  while (boxes.length < colours) {
    let pick = -1, best = -1;
    boxes.forEach((b, i) => { if (b.keys.length > 1) { const score = (b.range + 1) * b.total; if (score > best) { best = score; pick = i; } } });
    if (pick < 0) break;
    const box = boxes[pick];
    const keys = [...box.keys].sort((x, y) => coord(x, box.axis) - coord(y, box.axis) || x - y);
    let run = 0, cut = 1;
    for (let i = 0; i < keys.length - 1; i++) { run += count[keys[i]]; cut = i + 1; if (run >= box.total / 2) break; }
    boxes.splice(pick, 1, boxOf(keys.slice(0, cut)), boxOf(keys.slice(cut)));
  }
  const palette = new Uint8ClampedArray(BINS * 3);
  const used = new Set<number>();
  for (const b of boxes) {
    const avg = [0, 1, 2].map((a) => Math.round(b.keys.reduce((s, k) => s + sums[a][k], 0) / b.total));
    used.add((avg[0] << 16) | (avg[1] << 8) | avg[2]);
    for (const k of b.keys) palette.set(avg, k * 3);
  }
  const out = copyOf(r), o = out.data;
  for (let i = 0; i < o.length; i += 4) {
    if (o[i + 3] === 0) continue;
    const k = keyAt(i) * 3;
    o[i] = palette[k]; o[i + 1] = palette[k + 1]; o[i + 2] = palette[k + 2];
  }
  return { raster: out, used: used.size, unchanged: false };
}

export interface EdgeOptions { look: "lines" | "strength"; level: number; darkLines: boolean }
/**
 * Sobel edge strength of the picture's brightness (see-through areas count as
 * white; pixels beyond the border repeat the border, so the frame is not an edge).
 * "lines" marks pixels stronger than `level`; "strength" shows the strength itself, capped at 255.
 */
export function edges(r: Raster, opt: EdgeOptions): Raster {
  const { width: w, height: h, data: d } = r;
  const grey = new Float32Array(w * h);
  for (let p = 0, i = 0; p < grey.length; p++, i += 4) { const a = d[i + 3] / 255; grey[p] = luma(d[i], d[i + 1], d[i + 2]) * a + 255 * (1 - a); }
  const at = (x: number, y: number) => grey[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  const out = makeRaster(w, h), o = out.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gx = -at(x - 1, y - 1) + at(x + 1, y - 1) - 2 * at(x - 1, y) + 2 * at(x + 1, y) - at(x - 1, y + 1) + at(x + 1, y + 1);
    const gy = -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
    const mag = Math.sqrt(gx * gx + gy * gy);
    let v = opt.look === "lines" ? (mag > opt.level ? 255 : 0) : Math.min(255, Math.round(mag));
    if (opt.darkLines) v = 255 - v;
    const i = (y * w + x) * 4;
    o[i] = o[i + 1] = o[i + 2] = v; o[i + 3] = 255;
  }
  return out;
}

/** Redraws a picture stored with turn marker 1 to 8 (EXIF Orientation) the way it is meant to be seen. */
export function applyOrientation(r: Raster, marker: number): Raster {
  if (marker < 2 || marker > 8) return copyOf(r);
  const { width: W, height: H, data: d } = r;
  const swap = marker >= 5;
  const out = makeRaster(swap ? H : W, swap ? W : H), o = out.data;
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    let sx = x, sy = y;
    if (marker === 2) sx = W - 1 - x;
    else if (marker === 3) { sx = W - 1 - x; sy = H - 1 - y; }
    else if (marker === 4) sy = H - 1 - y;
    else if (marker === 5) { sx = y; sy = x; }
    else if (marker === 6) { sx = y; sy = H - 1 - x; }
    else if (marker === 7) { sx = W - 1 - y; sy = H - 1 - x; }
    else { sx = W - 1 - y; sy = x; }
    const s = (sy * W + sx) * 4, t = (y * out.width + x) * 4;
    o[t] = d[s]; o[t + 1] = d[s + 1]; o[t + 2] = d[s + 2]; o[t + 3] = d[s + 3];
  }
  return out;
}
/** Mirrors a picture left to right, top to bottom, or both (the same as a half turn). */
export type FlipWay = "horizontal" | "vertical" | "both";
export function flip(r: Raster, way: FlipWay): Raster {
  if (way !== "horizontal" && way !== "vertical" && way !== "both") throw new InvalidImageInput("Choose which way to flip.");
  return applyOrientation(r, way === "horizontal" ? 2 : way === "vertical" ? 4 : 3);
}
/** Adds a frame of one colour around a picture. `color` channels are 0 to 255, `a` 0 to 1. */
export function addBorder(r: Raster, width: number, color: { r: number; g: number; b: number; a: number }): Raster {
  const W = r.width + 2 * width, H = r.height + 2 * width;
  if (W * H > MAX_PIXELS) throw new InvalidImageInput(`With this border the picture would be ${W} x ${H} pixels. The limit is ${MAX_PIXELS / 1_000_000} million pixels; use a thinner border or a smaller picture.`);
  const out = makeRaster(W, H), o = out.data;
  const paint = [Math.round(color.r), Math.round(color.g), Math.round(color.b), Math.round(color.a * 255)];
  for (let i = 0; i < o.length; i += 4) { o[i] = paint[0]; o[i + 1] = paint[1]; o[i + 2] = paint[2]; o[i + 3] = paint[3]; }
  for (let y = 0; y < r.height; y++) o.set(r.data.subarray(y * r.width * 4, (y + 1) * r.width * 4), ((y + width) * W + width) * 4);
  return out;
}
/** Lays a picture over one solid colour, so no see-through pixel is left. Returns how many pixels were see-through. */
export function flatten(r: Raster, color: { r: number; g: number; b: number }): { raster: Raster; filled: number } {
  const out = copyOf(r), o = out.data;
  let filled = 0;
  for (let i = 0; i < o.length; i += 4) {
    const a = o[i + 3];
    if (a === 255) continue;
    filled++;
    o[i] = Math.round((o[i] * a + color.r * (255 - a)) / 255);
    o[i + 1] = Math.round((o[i + 1] * a + color.g * (255 - a)) / 255);
    o[i + 2] = Math.round((o[i + 2] * a + color.b * (255 - a)) / 255);
    o[i + 3] = 255;
  }
  return { raster: out, filled };
}
/** Counts solid, partly see-through and fully see-through pixels, and the box that holds everything visible. */
export function alphaReport(r: Raster) {
  const d = r.data;
  let clear = 0, partly = 0, lowest = 255, left = r.width, top = r.height, right = -1, bottom = -1;
  for (let y = 0, i = 3; y < r.height; y++) for (let x = 0; x < r.width; x++, i += 4) {
    const a = d[i];
    if (a < lowest) lowest = a;
    if (a === 0) { clear++; continue; }
    if (a < 255) partly++;
    if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
  }
  const total = r.width * r.height;
  return { total, clear, partly, solid: total - clear - partly, lowest, box: right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 } };
}
/** Turns a picture clockwise by 0, 90, 180 or 270 degrees. */
export const turnClockwise = (r: Raster, degrees: number) => applyOrientation(r, degrees === 90 ? 6 : degrees === 180 ? 3 : degrees === 270 ? 8 : 1);

/** Reads what a JPEG file says about itself: its stored size and its turn marker (null when it has none). */
export function readJpegInfo(bytes: Uint8Array): { width: number; height: number; orientation: number | null } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 2, orientation: number | null = null;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) { at++; continue; }
    const size = view.getUint16(at + 2);
    if (size < 2 || at + 2 + size > bytes.length) return null;
    if (marker === 0xe1 && orientation === null && size >= 16 && String.fromCharCode(...bytes.subarray(at + 4, at + 8)) === "Exif") {
      orientation = exifOrientation(view, at + 10, at + 2 + size);
    }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: view.getUint16(at + 5), width: view.getUint16(at + 7), orientation };
    }
    if (marker === 0xda) return null;
    at += 2 + size;
  }
  return null;
}
function exifOrientation(view: DataView, tiff: number, end: number): number | null {
  if (tiff + 8 > end) return null;
  const order = view.getUint16(tiff);
  if (order !== 0x4949 && order !== 0x4d4d) return null;
  const little = order === 0x4949;
  if (view.getUint16(tiff + 2, little) !== 42) return null;
  const ifd = tiff + view.getUint32(tiff + 4, little);
  if (ifd + 2 > end) return null;
  const entries = view.getUint16(ifd, little);
  for (let i = 0; i < entries; i++) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > end) return null;
    if (view.getUint16(e, little) === 0x0112) {
      const value = view.getUint16(e + 8, little);
      return view.getUint16(e + 2, little) === 3 && value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}

export const baseName = (name: string) => name.replace(/\.[^./\\]+$/, "") || "picture";
export const sizeText = (r: Raster) => `${r.width} x ${r.height}`;

/** Shared run for picture tools: read one file, let the tool work on its pixels, write the outputs. */
export async function runPixelTool(
  input: FileInput[], ctx: EngineContext, codec: PixelCodec | undefined,
  work: (raster: Raster, base: string, file: FileInput) => { outputs: PixelOutput[]; note: string } | Promise<{ outputs: PixelOutput[]; note: string }>,
): Promise<EngineResult> {
  try {
    if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one picture." } };
    const file = input[0];
    throwIfAborted(ctx.signal);
    ctx.onProgress(5, "Reading picture");
    const io = codec ?? (await import("./pixelImageBrowser")).browserCodec;
    let raster: Raster;
    try { raster = await io.decode(file.bytes, file.name); }
    catch (e) {
      if (e instanceof InvalidImageInput) throw e;
      ctx.logger.warn("picture decode failed", { name: file.name });
      return { ok: false, error: { code: "processing_failed", message: `${file.name} could not be read as a picture. It may be damaged or of a type this browser cannot open.` } };
    }
    if (raster.width < 1 || raster.height < 1) return { ok: false, error: { code: "processing_failed", message: `${file.name} has no pixels.` } };
    throwIfAborted(ctx.signal);
    ctx.onProgress(35, "Working on pixels");
    const { outputs, note } = await work(raster, baseName(file.name), file);
    throwIfAborted(ctx.signal);
    const files: { name: string; data: Uint8Array; mime: string }[] = [];
    for (let i = 0; i < outputs.length; i++) {
      const o = outputs[i];
      ctx.onProgress(60 + Math.round((35 * i) / outputs.length), "Saving");
      if ("text" in o) files.push({ name: o.name, data: new TextEncoder().encode(o.text), mime: o.mime });
      else if ("bytes" in o) files.push({ name: o.name, data: o.bytes, mime: o.mime });
      else { const mime = o.mime ?? "image/png"; files.push({ name: o.name, data: await io.encode(o.raster, mime, o.quality ?? 0.92), mime }); }
      throwIfAborted(ctx.signal);
    }
    ctx.onProgress(100, "Done");
    return { ok: true, data: files[0].data, files, stats: { bytesIn: file.bytes.byteLength, bytesOut: files.reduce((s, f) => s + f.data.byteLength, 0), itemsIn: 1, itemsOut: files.length, note } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    if (e instanceof InvalidImageInput) return { ok: false, error: { code: "invalid_input", message: e.message } };
    ctx.logger.error("picture tool failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The picture could not be processed. Please try again." } };
  }
}

// ---------- adjustments (same formulas as the CSS filter functions of the same name) ----------

/** 100 changes nothing; every colour value is multiplied by percent / 100. */
export const brightness = (r: Raster, percent: number) => mapColour(r, tableOf((v) => (v * percent) / 100));
/** 100 changes nothing; values move away from (or towards) mid grey by percent / 100. */
export const contrast = (r: Raster, percent: number) => mapColour(r, tableOf((v) => ((v - 127.5) * percent) / 100 + 127.5));

type Step = (c: [number, number, number]) => void;
const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
const matrixStep = (m: number[]): Step => (c) => {
  const [r, g, b] = c;
  c[0] = clamp255(m[0] * r + m[1] * g + m[2] * b); c[1] = clamp255(m[3] * r + m[4] * g + m[5] * b); c[2] = clamp255(m[6] * r + m[7] * g + m[8] * b);
};
const saturateStep = (s: number) => matrixStep([0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s]);
const greyStep = () => matrixStep([0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722]);
const sepiaStep = (a: number) => { const k = 1 - a; return matrixStep([0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k, 0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k, 0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k]); };
const contrastStep = (f: number): Step => (c) => { for (let i = 0; i < 3; i++) c[i] = clamp255((c[i] - 127.5) * f + 127.5); };
const brightnessStep = (f: number): Step => (c) => { for (let i = 0; i < 3; i++) c[i] = clamp255(c[i] * f); };
function runSteps(r: Raster, steps: Step[]): Raster {
  const out = copyOf(r), d = out.data, c: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) {
    c[0] = d[i]; c[1] = d[i + 1]; c[2] = d[i + 2];
    for (const step of steps) step(c);
    d[i] = Math.round(c[0]); d[i + 1] = Math.round(c[1]); d[i + 2] = Math.round(c[2]);
  }
  return out;
}
/** 0 is grey, 100 changes nothing, above 100 is more vivid. */
export const saturate = (r: Raster, percent: number) => runSteps(r, [saturateStep(percent / 100)]);

export type FilterName = "grayscale" | "sepia" | "vintage" | "bw";
export const FILTER_RECIPES: Record<FilterName, string> = {
  grayscale: "every colour becomes the grey of the same brightness",
  sepia: "full sepia tone",
  vintage: "half sepia, contrast 90%, brightness 90%, saturation 80%",
  bw: "grey with contrast raised to 120%",
};
export function filter(r: Raster, name: FilterName): Raster {
  if (name === "grayscale") return runSteps(r, [greyStep()]);
  if (name === "sepia") return runSteps(r, [sepiaStep(1)]);
  if (name === "vintage") return runSteps(r, [sepiaStep(0.5), contrastStep(0.9), brightnessStep(0.9), saturateStep(0.8)]);
  if (name === "bw") return runSteps(r, [greyStep(), contrastStep(1.2)]);
  throw new InvalidImageInput("Choose a filter.");
}

// ---------- blur, sharpen, pixelate ----------

/** One blur pass along rows or columns; pixels beyond the border repeat the border. */
function linePass(src: Float32Array, dst: Float32Array, w: number, h: number, horizontal: boolean, kernel: Float32Array | number) {
  const len = horizontal ? w : h, lines = horizontal ? h : w, stride = horizontal ? 1 : w;
  for (let line = 0; line < lines; line++) {
    const base = horizontal ? line * w : line;
    const at = (x: number) => src[base + (x < 0 ? 0 : x >= len ? len - 1 : x) * stride];
    if (typeof kernel === "number") {
      const radius = kernel, size = 2 * radius + 1;
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += at(k);
      dst[base] = sum / size;
      for (let x = 1; x < len; x++) { sum += at(x + radius) - at(x - radius - 1); dst[base + x * stride] = sum / size; }
    } else {
      const radius = (kernel.length - 1) / 2;
      for (let x = 0; x < len; x++) {
        let sum = 0;
        for (let k = -radius; k <= radius; k++) sum += at(x + k) * kernel[k + radius];
        dst[base + x * stride] = sum;
      }
    }
  }
}
/** Blurs one plane in place. Small strengths use a true Gaussian kernel; larger ones three box passes, a close and fast stand-in. */
function blurPlane(plane: Float32Array, tmp: Float32Array, w: number, h: number, sigma: number) {
  if (sigma < 2) {
    const radius = Math.max(1, Math.ceil(sigma * 3)), kernel = new Float32Array(2 * radius + 1);
    let total = 0;
    for (let k = -radius; k <= radius; k++) { kernel[k + radius] = Math.exp(-(k * k) / (2 * sigma * sigma)); total += kernel[k + radius]; }
    for (let k = 0; k < kernel.length; k++) kernel[k] /= total;
    linePass(plane, tmp, w, h, true, kernel); linePass(tmp, plane, w, h, false, kernel);
    return;
  }
  let low = Math.floor(Math.sqrt((12 * sigma * sigma) / 3 + 1));
  if (low % 2 === 0) low--;
  const lowCount = Math.round((12 * sigma * sigma - 3 * low * low - 12 * low - 9) / (-4 * low - 4));
  for (let pass = 0; pass < 3; pass++) {
    const radius = ((pass < lowCount ? low : low + 2) - 1) / 2;
    linePass(plane, tmp, w, h, true, radius); linePass(tmp, plane, w, h, false, radius);
  }
}
/** Gaussian-style blur; `sigma` is the strength in pixels. See-through pixels do not bleed their hidden colour. */
export function blur(r: Raster, sigma: number): Raster {
  const out = copyOf(r);
  if (!(sigma > 0)) return out;
  const { width: w, height: h, data: d } = r, o = out.data, n = w * h;
  const plane = new Float32Array(n), tmp = new Float32Array(n);
  const seeThrough = hasTransparency(r);
  // The blurred transparency is kept unrounded: dividing by a rounded value would shift colours by one step.
  const alpha = seeThrough ? new Float32Array(n) : null;
  if (alpha) {
    for (let p = 0; p < n; p++) alpha[p] = d[p * 4 + 3];
    blurPlane(alpha, tmp, w, h, sigma);
    for (let p = 0; p < n; p++) o[p * 4 + 3] = Math.round(alpha[p]);
  }
  for (let c = 0; c < 3; c++) {
    for (let p = 0; p < n; p++) plane[p] = alpha ? (d[p * 4 + c] * d[p * 4 + 3]) / 255 : d[p * 4 + c];
    blurPlane(plane, tmp, w, h, sigma);
    for (let p = 0; p < n; p++) o[p * 4 + c] = !alpha ? Math.round(plane[p]) : alpha[p] < 0.5 ? 0 : Math.round((plane[p] * 255) / alpha[p]);
  }
  return out;
}
/** Unsharp mask: each colour value moves away from its blurred value by amount percent. Flat areas do not change. */
export function sharpen(r: Raster, amountPercent: number, radius: number): Raster {
  const soft = blur(r, radius), out = copyOf(r), o = out.data, s = soft.data, d = r.data, k = amountPercent / 100;
  for (let i = 0; i < o.length; i += 4) for (let c = 0; c < 3; c++) o[i + c] = Math.round(d[i + c] + k * (d[i + c] - s[i + c]));
  return out;
}
/** Every block of size x size pixels (counted from the top left) becomes its average colour. A fractional size is used by the reduced preview. */
export function pixelate(r: Raster, size: number): Raster {
  const out = copyOf(r), { width: w, height: h, data: d } = r, o = out.data;
  if (!(size > 1)) return out;
  const cols = Math.ceil(w / size), rows = Math.ceil(h / size);
  const sums = new Float64Array(cols * rows * 5); // r, g, b (alpha-weighted), alpha, pixel count
  const blockOf = (x: number, y: number) => (Math.min(rows - 1, Math.floor(y / size)) * cols + Math.min(cols - 1, Math.floor(x / size))) * 5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, k = blockOf(x, y), a = d[i + 3];
    sums[k] += d[i] * a; sums[k + 1] += d[i + 1] * a; sums[k + 2] += d[i + 2] * a; sums[k + 3] += a; sums[k + 4]++;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, k = blockOf(x, y), sa = sums[k + 3];
    o[i] = sa ? Math.round(sums[k] / sa) : 0; o[i + 1] = sa ? Math.round(sums[k + 1] / sa) : 0; o[i + 2] = sa ? Math.round(sums[k + 2] / sa) : 0; o[i + 3] = Math.round(sa / sums[k + 4]);
  }
  return out;
}
/**
 * Blurs everything outside an oval in the middle of the picture. `sizePercent`
 * is the oval's width and height as a share of the picture. With `soft`, the
 * blur fades in over a quarter of the oval's radius instead of starting at a hard line.
 */
export function focusBlur(r: Raster, sigma: number, sizePercent: number, soft: boolean): Raster {
  const blurred = blur(r, sigma), out = copyOf(r), { width: w, height: h, data: d } = r, o = out.data, b = blurred.data;
  const cx = (w - 1) / 2, cy = (h - 1) / 2, rx = Math.max(0.5, (w * sizePercent) / 200), ry = Math.max(0.5, (h * sizePercent) / 200);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dist = Math.hypot((x - cx) / rx, (y - cy) / ry);
    let f = dist > 1 ? 1 : 0;
    if (soft) { const t = Math.min(1, Math.max(0, (dist - 1) / 0.25)); f = t * t * (3 - 2 * t); }
    if (f === 0) continue;
    const i = (y * w + x) * 4;
    for (let c = 0; c < 4; c++) o[i + c] = Math.round(d[i + c] + (b[i + c] - d[i + c]) * f);
  }
  return out;
}

export type SaveAs = "auto" | "png" | "jpg";
/**
 * Names a single result. "auto" keeps a JPG as JPG and saves every other type as PNG.
 * Whether the source is a JPG is read from its content; the name decides only when the content cannot be told.
 */
export function saved(base: string, suffix: string, raster: Raster, source: FileInput | string, saveAs: SaveAs): PixelOutput {
  if (saveAs !== "auto" && saveAs !== "png" && saveAs !== "jpg") throw new InvalidImageInput("Choose a file type to save as.");
  const name = typeof source === "string" ? source : source.name;
  const found = typeof source === "string" ? "unknown" : sniffPicture(source.bytes).type;
  const sourceIsJpg = found === "jpeg" || (found === "unknown" && /\.jpe?g$/i.test(name));
  const jpg = saveAs === "jpg" || (saveAs === "auto" && sourceIsJpg);
  return { name: `${base}-${suffix}.${jpg ? "jpg" : "png"}`, raster, mime: jpg ? "image/jpeg" : "image/png" };
}

/**
 * A smaller copy by averaging the pixels each new pixel covers (see-through pixels weigh nothing),
 * so fine detail blends instead of flickering. Only makes pictures smaller.
 */
export function shrink(r: Raster, width: number, height: number): Raster {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > r.width || height > r.height) throw new InvalidImageInput("The new size must be at least 1 pixel and no larger than the picture.");
  if (width === r.width && height === r.height) return { width, height, data: new Uint8ClampedArray(r.data) };
  const out = makeRaster(width, height), sx = r.width / width, sy = r.height / height;
  for (let y = 0; y < height; y++) {
    const y0 = y * sy, y1 = (y + 1) * sy;
    for (let x = 0; x < width; x++) {
      const x0 = x * sx, x1 = (x + 1) * sx;
      let red = 0, green = 0, blue = 0, alpha = 0, area = 0;
      for (let yy = Math.floor(y0); yy < Math.ceil(y1) && yy < r.height; yy++) {
        const hy = Math.min(yy + 1, y1) - Math.max(yy, y0);
        for (let xx = Math.floor(x0); xx < Math.ceil(x1) && xx < r.width; xx++) {
          const w = hy * (Math.min(xx + 1, x1) - Math.max(xx, x0)), i = (yy * r.width + xx) * 4, a = r.data[i + 3] * w;
          red += r.data[i] * a; green += r.data[i + 1] * a; blue += r.data[i + 2] * a; alpha += a; area += w;
        }
      }
      const o = (y * width + x) * 4;
      if (alpha > 0) { out.data[o] = Math.round(red / alpha); out.data[o + 1] = Math.round(green / alpha); out.data[o + 2] = Math.round(blue / alpha); }
      out.data[o + 3] = Math.round(alpha / area);
    }
  }
  return out;
}

/** The size that fits the longest side into `maxSide` pixels, keeping the shape. 0 keeps the size. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  if (!maxSide || Math.max(width, height) <= maxSide) return { width, height };
  const k = maxSide / Math.max(width, height);
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

// ---------- cutting and resizing ----------

export interface CropBox { x: number; y: number; width: number; height: number }
/** The part of a picture inside the box. The box is in whole pixels of the picture as it is seen, counted from the top left. */
export function crop(r: Raster, box: CropBox): Raster {
  for (const [label, v] of [["Left", box.x], ["Top", box.y], ["Width", box.width], ["Height", box.height]] as const) {
    if (typeof v !== "number" || !Number.isFinite(v)) throw new InvalidImageInput(`${label}: type a whole number of pixels.`);
    if (!Number.isInteger(v)) throw new InvalidImageInput(`${label}: use a whole number of pixels.`);
  }
  if (box.x < 0 || box.y < 0) throw new InvalidImageInput("Left and Top cannot be below 0.");
  if (box.width < 1 || box.height < 1) throw new InvalidImageInput("The crop box must be at least 1 pixel wide and high.");
  if (box.x + box.width > r.width) throw new InvalidImageInput(`The crop box reaches past the right edge: the picture is ${r.width} pixels wide, and Left plus Width is ${box.x + box.width}.`);
  if (box.y + box.height > r.height) throw new InvalidImageInput(`The crop box reaches past the bottom edge: the picture is ${r.height} pixels high, and Top plus Height is ${box.y + box.height}.`);
  const out = makeRaster(box.width, box.height);
  for (let y = 0; y < box.height; y++) {
    const from = ((box.y + y) * r.width + box.x) * 4;
    out.data.set(r.data.subarray(from, from + box.width * 4), y * box.width * 4);
  }
  return out;
}

/** smooth: neighbouring pixels are blended (photos). blocks: every pixel becomes a larger square (pixel art, screenshots of small text). */
export type ScaleLook = "smooth" | "blocks";

/** Catmull-Rom weights for the four pixels around a point `t` (0 to 1) between the middle two. */
const cubicWeights = (t: number) => [((-t + 2) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((-3 * t + 4) * t + 1) * t / 2, ((t - 1) * t * t) / 2];

/** Enlarges along one direction. See-through pixels add no colour to their neighbours. */
function enlargeAxis(r: Raster, size: number, across: boolean, look: ScaleLook): Raster {
  const from = across ? r.width : r.height;
  if (size === from) return r;
  const out = across ? makeRaster(size, r.height) : makeRaster(r.width, size), d = r.data, o = out.data;
  const lines = across ? r.height : r.width, step = across ? 4 : r.width * 4, outStep = across ? 4 : out.width * 4;
  const taps = new Int32Array(size * 4), weights = new Float32Array(size * 4);
  for (let i = 0; i < size; i++) {
    const at = ((i + 0.5) * from) / size - 0.5, base = Math.floor(at);
    const w = look === "blocks" ? [0, 1, 0, 0] : cubicWeights(at - base);
    const near = look === "blocks" ? Math.min(from - 1, Math.floor(((i + 0.5) * from) / size)) : base;
    for (let k = 0; k < 4; k++) { taps[i * 4 + k] = Math.min(from - 1, Math.max(0, near - 1 + k)); weights[i * 4 + k] = w[k]; }
  }
  for (let line = 0; line < lines; line++) {
    const start = across ? line * r.width * 4 : line * 4, outStart = across ? line * out.width * 4 : line * 4;
    for (let i = 0; i < size; i++) {
      let red = 0, green = 0, blue = 0, alpha = 0;
      for (let k = 0; k < 4; k++) {
        const w = weights[i * 4 + k];
        if (w === 0) continue;
        const s = start + taps[i * 4 + k] * step, a = d[s + 3] * w;
        red += d[s] * a; green += d[s + 1] * a; blue += d[s + 2] * a; alpha += a;
      }
      const t = outStart + i * outStep;
      if (alpha > 0.5) { o[t] = Math.round(red / alpha); o[t + 1] = Math.round(green / alpha); o[t + 2] = Math.round(blue / alpha); o[t + 3] = Math.round(alpha); }
    }
  }
  return out;
}

/**
 * A copy of the picture at exactly width x height. Directions that get smaller are averaged (see `shrink`);
 * directions that get larger are blended or repeated as blocks. Enlarging never adds detail.
 */
export function scaleTo(r: Raster, width: number, height: number, look: ScaleLook = "smooth"): Raster {
  if (look !== "smooth" && look !== "blocks") throw new InvalidImageInput("Choose how to enlarge: smooth or blocks.");
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new InvalidImageInput("The new size must be whole numbers of at least 1 pixel.");
  if (width * height > MAX_PIXELS) throw new InvalidImageInput(`${width} x ${height} is ${(width * height / 1_000_000).toFixed(1)} million pixels. The largest result this tool makes is ${MAX_PIXELS / 1_000_000} million pixels.`);
  let out = width < r.width || height < r.height ? shrink(r, Math.min(width, r.width), Math.min(height, r.height)) : r;
  out = enlargeAxis(enlargeAxis(out, width, true, look), height, false, look);
  return out === r ? copyOf(r) : out;
}
