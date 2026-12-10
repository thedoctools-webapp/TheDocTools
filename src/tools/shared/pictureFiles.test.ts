import { describe, expect, it } from "vitest";
import { makeRaster, type Raster } from "./pixelImage";
import { encodeBmp, encodeGif, wrapPngAsIco } from "./pictureFiles";

const picture = (rows: number[][][]): Raster => {
  const r = makeRaster(rows[0].length, rows.length);
  rows.forEach((row, y) => row.forEach((p, x) => r.data.set([p[0], p[1], p[2], p[3] ?? 255], (y * r.width + x) * 4)));
  return r;
};

/** Reads a single-frame GIF back into RGBA pixels, to prove the file really decodes. */
function decodeGif(b: Uint8Array) {
  const w = b[6] | (b[7] << 8), h = b[8] | (b[9] << 8), bits = (b[10] & 7) + 1;
  let at = 13;
  const table = b.subarray(at, at + (3 << bits)); at += 3 << bits;
  let clearSlot = -1;
  if (b[at] === 0x21) { clearSlot = b[at + 6]; at += 8; }
  expect(b[at]).toBe(0x2c); at += 10;
  const minCode = b[at++];
  const data: number[] = [];
  while (b[at] !== 0) { data.push(...b.subarray(at + 1, at + 1 + b[at])); at += 1 + b[at]; }
  expect(b[at + 1]).toBe(0x3b); expect(at + 2).toBe(b.length);
  const clear = 1 << minCode, end = clear + 1;
  let size = minCode + 1, dict: number[][] = [], acc = 0, accBits = 0, pos = 0, prev: number[] | null = null;
  const reset = () => { dict = []; for (let i = 0; i < clear; i++) dict[i] = [i]; dict[clear] = []; dict[end] = []; size = minCode + 1; prev = null; };
  reset();
  const out: number[] = [];
  for (;;) {
    while (accBits < size) { acc |= data[pos++] << accBits; accBits += 8; }
    const code = acc & ((1 << size) - 1); acc >>>= size; accBits -= size;
    if (code === clear) { reset(); continue; }
    if (code === end) break;
    const entry: number[] = code < dict.length ? dict[code] : [...prev!, prev![0]];
    out.push(...entry);
    if (prev) { dict.push([...prev, entry[0]]); if (dict.length === (1 << size) && size < 12) size++; }
    prev = entry;
  }
  const pixels = out.map((k) => (k === clearSlot ? [0, 0, 0, 0] : [table[k * 3], table[k * 3 + 1], table[k * 3 + 2], 255]));
  return { w, h, pixels };
}

describe("picture file writers", () => {
  it("writes a BMP with the right header, bottom-up padded rows and BGR order", () => {
    const b = encodeBmp(picture([[[255, 0, 0], [0, 255, 0], [0, 0, 255]], [[10, 20, 30], [0, 0, 0, 0], [255, 255, 255]]]));
    expect(b.length).toBe(54 + 12 * 2);
    expect([b[0], b[1], b[2], b[10], b[18], b[22], b[28]]).toEqual([0x42, 0x4d, 78, 54, 3, 2, 24]);
    // The bottom row comes first: (10,20,30) as B,G,R, then the see-through pixel on white, then white, then 3 padding bytes.
    expect(Array.from(b.subarray(54, 66))).toEqual([30, 20, 10, 255, 255, 255, 255, 255, 255, 0, 0, 0]);
    expect(Array.from(b.subarray(66, 75))).toEqual([0, 0, 255, 0, 255, 0, 255, 0, 0]);
  });

  it("wraps a PNG as an ICO with one entry pointing at the PNG", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const ico = wrapPngAsIco(png, 256, 32);
    expect(Array.from(ico.subarray(0, 22))).toEqual([0, 0, 1, 0, 1, 0, 0, 32, 0, 0, 1, 0, 32, 0, 7, 0, 0, 0, 22, 0, 0, 0]);
    expect(Array.from(ico.subarray(22))).toEqual(Array.from(png));
    expect(() => wrapPngAsIco(png, 300, 10)).toThrow();
  });

  it("writes a GIF that decodes back to the same pixels, including see-through ones", () => {
    const src = picture([[[255, 0, 0], [0, 255, 0], [0, 0, 255], [0, 0, 0, 0]], [[255, 0, 0], [255, 0, 0], [9, 9, 9, 200], [9, 9, 9, 100]]]);
    const gif = encodeGif(src);
    expect(String.fromCharCode(...gif.bytes.subarray(0, 6))).toBe("GIF89a");
    expect([gif.colours, gif.reduced, gif.seeThrough]).toEqual([4, false, true]);
    const back = decodeGif(gif.bytes);
    expect([back.w, back.h]).toEqual([4, 2]);
    expect(back.pixels).toEqual([[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [0, 0, 0, 0], [255, 0, 0, 255], [255, 0, 0, 255], [9, 9, 9, 255], [0, 0, 0, 0]]);
  });

  it("reduces a many-coloured picture to 256 colours and survives the code table filling up", () => {
    // 120 x 120 with 14,400 different colours and little repetition: the 4,096-code table fills and is cleared.
    const src = makeRaster(120, 120);
    for (let y = 0; y < 120; y++) for (let x = 0; x < 120; x++) src.data.set([x * 2, y * 2, (x * 7 + y * 13) % 256, 255], (y * 120 + x) * 4);
    const gif = encodeGif(src);
    expect(gif.reduced).toBe(true);
    expect(gif.colours).toBeLessThanOrEqual(256); expect(gif.colours).toBeGreaterThan(200);
    const back = decodeGif(gif.bytes);
    expect(back.pixels.length).toBe(14400);
    expect(new Set(back.pixels.map((p) => p.join())).size).toBe(gif.colours);
    // Each pixel stays close to its source colour (within one colour group).
    const first = back.pixels[0], mid = back.pixels[60 * 120 + 60];
    expect(Math.abs(first[0] - 0) + Math.abs(first[1] - 0)).toBeLessThan(60);
    expect(Math.abs(mid[0] - 120) + Math.abs(mid[1] - 120)).toBeLessThan(60);
  });

  it("writes a one-colour GIF", () => {
    const back = decodeGif(encodeGif(picture([[[7, 8, 9], [7, 8, 9]], [[7, 8, 9], [7, 8, 9]]])).bytes);
    expect(back.pixels).toEqual([[7, 8, 9, 255], [7, 8, 9, 255], [7, 8, 9, 255], [7, 8, 9, 255]]);
  });
});
