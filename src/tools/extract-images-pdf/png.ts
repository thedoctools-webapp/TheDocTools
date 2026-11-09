// Minimal PNG writer. Pure, no DOM. Rows are written unfiltered (filter byte 0) and zlib-packed with fflate.
import { zlibSync } from "fflate";

/** PNG colour types: 0 gray, 2 RGB, 3 palette, 4 gray+alpha, 6 RGBA. */
export type PngColorType = 0 | 2 | 3 | 4 | 6;

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array, start: number, end: number) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  v.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}

const CHANNELS: Record<PngColorType, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/** Bytes per row of packed samples (no filter byte). */
export function rowBytes(width: number, colorType: PngColorType, bitDepth: number) {
  return Math.ceil((width * CHANNELS[colorType] * bitDepth) / 8);
}

/**
 * Encodes packed samples (row after row, each row padded to a whole byte, big-endian 16-bit) as a PNG.
 * `palette` is RGB triplets, required for colour type 3.
 */
export function encodePng(width: number, height: number, bitDepth: number, colorType: PngColorType, samples: Uint8Array, palette?: Uint8Array): Uint8Array {
  const rb = rowBytes(width, colorType, bitDepth);
  const raw = new Uint8Array((rb + 1) * height);
  for (let y = 0; y < height; y++) raw.set(samples.subarray(y * rb, (y + 1) * rb), y * (rb + 1) + 1);
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, width);
  v.setUint32(4, height);
  ihdr[8] = bitDepth;
  ihdr[9] = colorType;
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    ...(colorType === 3 && palette ? [chunk("PLTE", palette)] : []),
    chunk("IDAT", zlibSync(raw, { level: 6 })),
    chunk("IEND", new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** Undoes PNG-style row prediction (PDF /Predictor 10-15). Returns packed rows without filter bytes. */
export function unpredictPng(data: Uint8Array, rowLen: number, bpp: number): Uint8Array | null {
  const stride = rowLen + 1;
  const rows = Math.floor(data.length / stride);
  const out = new Uint8Array(rows * rowLen);
  for (let y = 0; y < rows; y++) {
    const f = data[y * stride];
    const src = y * stride + 1;
    const dst = y * rowLen;
    for (let x = 0; x < rowLen; x++) {
      const raw = data[src + x];
      const a = x >= bpp ? out[dst + x - bpp] : 0;
      const b = y > 0 ? out[dst - rowLen + x] : 0;
      const c = y > 0 && x >= bpp ? out[dst - rowLen + x - bpp] : 0;
      let val: number;
      switch (f) {
        case 0: val = raw; break;
        case 1: val = raw + a; break;
        case 2: val = raw + b; break;
        case 3: val = raw + ((a + b) >> 1); break;
        case 4: {
          const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          val = raw + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
          break;
        }
        default: return null;
      }
      out[dst + x] = val & 0xff;
    }
  }
  return out;
}
