// Writers for picture file types the browser cannot save itself (it silently
// writes a PNG instead). Pure byte work on a Raster, so Node tests cover it.
import { quantize, type Raster } from "./pixelImage";

const le16 = (v: number) => [v & 255, (v >> 8) & 255];
const le32 = (v: number) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];

/** 24-bit uncompressed BMP. BMP has no dependable transparency, so see-through areas are placed on white. */
export function encodeBmp(r: Raster): Uint8Array {
  const { width: w, height: h, data: d } = r;
  const rowSize = Math.ceil((w * 3) / 4) * 4, size = 54 + rowSize * h;
  const out = new Uint8Array(size);
  out.set([0x42, 0x4d, ...le32(size), 0, 0, 0, 0, ...le32(54), ...le32(40), ...le32(w), ...le32(h), ...le16(1), ...le16(24), ...le32(0), ...le32(rowSize * h), ...le32(2835), ...le32(2835), ...le32(0), ...le32(0)]);
  for (let y = 0; y < h; y++) {
    let at = 54 + (h - 1 - y) * rowSize; // rows are stored bottom to top
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, a = d[i + 3] / 255;
      out[at++] = Math.round(d[i + 2] * a + 255 * (1 - a)); out[at++] = Math.round(d[i + 1] * a + 255 * (1 - a)); out[at++] = Math.round(d[i] * a + 255 * (1 - a));
    }
  }
  return out;
}

/** Wraps PNG bytes of a picture up to 256 x 256 as a one-picture ICO file (PNG inside ICO is the standard for modern icons). */
export function wrapPngAsIco(png: Uint8Array, width: number, height: number): Uint8Array {
  if (width < 1 || height < 1 || width > 256 || height > 256) throw new Error("An ICO picture is at most 256 x 256 pixels.");
  const out = new Uint8Array(22 + png.length);
  out.set([0, 0, 1, 0, 1, 0, width & 255, height & 255, 0, 0, ...le16(1), ...le16(32), ...le32(png.length), ...le32(22)]);
  out.set(png, 22);
  return out;
}

/**
 * Single-frame GIF. GIF holds at most 256 colours and only fully see-through
 * or fully solid pixels: the picture is reduced to its 256 (or 255) best-fitting
 * colours without dithering, and pixels less than half solid become see-through.
 */
export function encodeGif(r: Raster): { bytes: Uint8Array; colours: number; reduced: boolean; seeThrough: boolean } {
  const { width: w, height: h } = r;
  if (w > 65535 || h > 65535) throw new Error("A GIF is at most 65,535 pixels wide and high.");
  const src = { width: w, height: h, data: new Uint8ClampedArray(r.data) }, d = src.data;
  let seeThrough = false;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) { d[i + 3] = 0; seeThrough = true; } else d[i + 3] = 255; }
  const q = quantize(src, seeThrough ? 255 : 256), p = q.raster.data;
  const index = new Map<number, number>(), palette: number[] = [];
  const pixels = new Uint8Array(w * h);
  for (let n = 0, i = 0; n < pixels.length; n++, i += 4) {
    if (p[i + 3] === 0) continue; // filled in below once the see-through slot is known
    const key = (p[i] << 16) | (p[i + 1] << 8) | p[i + 2];
    let k = index.get(key);
    if (k === undefined) { k = index.size; index.set(key, k); palette.push(p[i], p[i + 1], p[i + 2]); }
    pixels[n] = k;
  }
  const colours = index.size, clearSlot = colours;
  if (seeThrough) { palette.push(0, 0, 0); for (let n = 0, i = 3; n < pixels.length; n++, i += 4) if (p[i] === 0) pixels[n] = clearSlot; }
  const entries = palette.length / 3;
  let bits = 1;
  while ((1 << bits) < entries) bits++;
  const table = new Uint8Array(3 << bits); table.set(palette);
  const minCode = Math.max(2, bits);

  // LZW: codes grow from minCode + 1 bits up to 12, then the table is cleared.
  const data: number[] = [];
  let acc = 0, accBits = 0;
  const clear = 1 << minCode, end = clear + 1;
  let next = end + 1, codeSize = minCode + 1;
  const emit = (code: number) => { acc |= code << accBits; accBits += codeSize; while (accBits >= 8) { data.push(acc & 255); acc >>>= 8; accBits -= 8; } };
  let codes = new Map<number, number>();
  emit(clear);
  let prefix = pixels[0];
  for (let n = 1; n < pixels.length; n++) {
    const key = (prefix << 8) | pixels[n], found = codes.get(key);
    if (found !== undefined) { prefix = found; continue; }
    emit(prefix);
    if (next === 4096) { emit(clear); next = end + 1; codeSize = minCode + 1; codes = new Map(); }
    else { if (next >= (1 << codeSize)) codeSize++; codes.set(key, next++); }
    prefix = pixels[n];
  }
  emit(prefix); emit(end);
  if (accBits > 0) data.push(acc & 255);

  const head = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61, ...le16(w), ...le16(h), 0x80 | 0x70 | (bits - 1), 0, 0];
  const control = seeThrough ? [0x21, 0xf9, 4, 1, 0, 0, clearSlot, 0] : [];
  const image = [0x2c, 0, 0, 0, 0, ...le16(w), ...le16(h), 0, minCode];
  const blocks = Math.ceil(data.length / 255);
  const out = new Uint8Array(head.length + table.length + control.length + image.length + data.length + blocks + 2);
  let at = 0;
  out.set(head, at); at += head.length; out.set(table, at); at += table.length; out.set(control, at); at += control.length; out.set(image, at); at += image.length;
  for (let b = 0; b < data.length; b += 255) { const len = Math.min(255, data.length - b); out[at++] = len; for (let k = 0; k < len; k++) out[at++] = data[b + k]; }
  out[at++] = 0; out[at] = 0x3b;
  return { bytes: out, colours, reduced: !q.unchanged, seeThrough };
}
