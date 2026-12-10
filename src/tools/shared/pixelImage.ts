// Pure pixel work for picture tools. A Raster is plain RGBA bytes, so every
// function here runs in Node tests; reading and writing picture files is the
// codec's job (the browser codec lives in pixelImageBrowser.ts).
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export interface Raster { width: number; height: number; data: Uint8ClampedArray }
export interface PixelCodec {
  /** Reads a picture file as the viewer sees it (a stored turn marker already applied). */
  decode(bytes: Uint8Array, name: string): Promise<Raster>;
  encode(raster: Raster, mime: "image/png" | "image/jpeg", quality?: number): Promise<Uint8Array>;
}
export type PixelOutput = { name: string; raster: Raster; mime?: "image/png" | "image/jpeg" } | { name: string; text: string; mime: string };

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
  work: (raster: Raster, base: string, file: FileInput) => { outputs: PixelOutput[]; note: string },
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
    const { outputs, note } = work(raster, baseName(file.name), file);
    throwIfAborted(ctx.signal);
    const files: { name: string; data: Uint8Array; mime: string }[] = [];
    for (let i = 0; i < outputs.length; i++) {
      const o = outputs[i];
      ctx.onProgress(60 + Math.round((35 * i) / outputs.length), "Saving");
      if ("text" in o) files.push({ name: o.name, data: new TextEncoder().encode(o.text), mime: o.mime });
      else { const mime = o.mime ?? "image/png"; files.push({ name: o.name, data: await io.encode(o.raster, mime, 0.92), mime }); }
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
