// Writes PNG files itself so a picture can be stored as small as PNG allows without losing a pixel:
// a palette when it has 256 colours or fewer (with 1, 2, 4 or 8 bits per pixel), otherwise full colour
// with the row filter that packs best. Compression is the platform's own (CompressionStream), so it
// runs in browsers and in Node tests alike.
import type { Raster } from "./pixelImage";
import { crc32 } from "./pictureMetadata";

async function zlib(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length), view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

const paeth = (a: number, b: number, c: number) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };

/** Full-colour rows, each stored with whichever of the five PNG filters leaves the smallest numbers. */
function filteredRows(pixels: Uint8Array, width: number, height: number, bpp: number): Uint8Array {
  const stride = width * bpp, out = new Uint8Array((stride + 1) * height);
  const tries = [0, 1, 2, 3, 4].map(() => new Uint8Array(stride));
  for (let y = 0; y < height; y++) {
    const row = y * stride;
    let best = 0, bestSum = Infinity;
    for (let f = 0; f < 5; f++) {
      const t = tries[f];
      let sum = 0;
      for (let x = 0; x < stride; x++) {
        const cur = pixels[row + x], left = x >= bpp ? pixels[row + x - bpp] : 0, up = y ? pixels[row - stride + x] : 0, upLeft = y && x >= bpp ? pixels[row - stride + x - bpp] : 0;
        const v = (f === 0 ? cur : f === 1 ? cur - left : f === 2 ? cur - up : f === 3 ? cur - ((left + up) >> 1) : cur - paeth(left, up, upLeft)) & 255;
        t[x] = v; sum += v < 128 ? v : 256 - v;
        if (sum >= bestSum) break;
      }
      if (sum < bestSum) { bestSum = sum; best = f; }
    }
    out[y * (stride + 1)] = best;
    // The winning try may have been cut short by a later, worse one; recompute it in full.
    const t = out.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const cur = pixels[row + x], left = x >= bpp ? pixels[row + x - bpp] : 0, up = y ? pixels[row - stride + x] : 0, upLeft = y && x >= bpp ? pixels[row - stride + x - bpp] : 0;
      t[x] = (best === 0 ? cur : best === 1 ? cur - left : best === 2 ? cur - up : best === 3 ? cur - ((left + up) >> 1) : cur - paeth(left, up, upLeft)) & 255;
    }
  }
  return out;
}

export interface PngWritten { bytes: Uint8Array; colours: number | null; kind: "palette" | "colour" | "colour with see-through" }

/**
 * Every visible pixel comes back exactly. Fully see-through pixels are stored as plain see-through,
 * without the colour hidden under them, which cannot be seen and only makes the file larger.
 */
export async function encodePng(r: Raster): Promise<PngWritten> {
  const { width, height, data } = r, count = width * height;
  const index = new Map<number, number>(), palette: number[] = [];
  let hasAlpha = false, indexed: Uint8Array | null = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const a = data[i * 4 + 3];
    if (a !== 255) hasAlpha = true;
    if (!indexed) continue;
    const key = a === 0 ? 0 : ((data[i * 4] << 24) | (data[i * 4 + 1] << 16) | (data[i * 4 + 2] << 8) | a) >>> 0;
    let at = index.get(key);
    if (at === undefined) {
      if (palette.length === 256) { indexed = null; continue; }
      at = palette.length; index.set(key, at); palette.push(key);
    }
    indexed[i] = at;
  }
  const head = new Uint8Array(13), hv = new DataView(head.buffer);
  hv.setUint32(0, width); hv.setUint32(4, height);
  const parts: Uint8Array[] = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])];
  let kind: PngWritten["kind"], raw: Uint8Array;
  if (indexed) {
    // See-through colours go first, so the list of alpha values can stop at the last one that needs it.
    const order = palette.map((key, i) => i).sort((x, y) => Number((palette[x] & 255) === 255) - Number((palette[y] & 255) === 255) || x - y);
    const place = new Uint8Array(palette.length); order.forEach((old, now) => { place[old] = now; });
    const bits = palette.length <= 2 ? 1 : palette.length <= 4 ? 2 : palette.length <= 16 ? 4 : 8;
    const stride = Math.ceil((width * bits) / 8);
    raw = new Uint8Array((stride + 1) * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const v = place[indexed[y * width + x]], at = y * (stride + 1) + 1 + ((x * bits) >> 3);
      raw[at] |= v << (8 - bits - ((x * bits) & 7));
    }
    const plte = new Uint8Array(palette.length * 3), trns: number[] = [];
    order.forEach((old, now) => { const key = palette[old]; plte.set([key >>> 24, (key >>> 16) & 255, (key >>> 8) & 255], now * 3); if ((key & 255) !== 255) trns[now] = key & 255; });
    head[8] = bits; head[9] = 3;
    parts.push(chunk("IHDR", head), chunk("PLTE", plte));
    if (trns.length) parts.push(chunk("tRNS", Uint8Array.from(trns)));
    kind = "palette";
  } else {
    const bpp = hasAlpha ? 4 : 3, pixels = new Uint8Array(count * bpp);
    for (let i = 0; i < count; i++) {
      const a = data[i * 4 + 3];
      if (hasAlpha) { if (a !== 0) pixels.set([data[i * 4], data[i * 4 + 1], data[i * 4 + 2], a], i * 4); }
      else { pixels[i * 3] = data[i * 4]; pixels[i * 3 + 1] = data[i * 4 + 1]; pixels[i * 3 + 2] = data[i * 4 + 2]; }
    }
    raw = filteredRows(pixels, width, height, bpp);
    head[8] = 8; head[9] = hasAlpha ? 6 : 2;
    parts.push(chunk("IHDR", head));
    kind = hasAlpha ? "colour with see-through" : "colour";
  }
  parts.push(chunk("IDAT", await zlib(raw)), chunk("IEND", new Uint8Array()));
  const bytes = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { bytes.set(p, at); at += p.length; }
  return { bytes, colours: indexed ? palette.length : null, kind };
}
