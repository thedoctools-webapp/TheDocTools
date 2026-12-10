import { describe, expect, it } from "vitest";
import { silentLogger, type EngineContext, type FileInput } from "../types";
import { blur, brightness, contrast, filter, focusBlur, makeRaster, pixelate, saturate, sharpen, type PixelCodec, type Raster } from "./pixelImage";
import { apply as applyBlur, run as runBlur } from "../blur-image/engine";
import { apply as applyPixelate } from "../image-pixelate/engine";
import { run as runBrightness } from "../adjust-brightness/engine";
import { run as runSharpen } from "../sharpen-image/engine";
import { run as runFilters } from "../image-filters/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const picture = (rows: number[][][]): Raster => {
  const r = makeRaster(rows[0].length, rows.length);
  rows.forEach((row, y) => row.forEach((p, x) => r.data.set([p[0], p[1], p[2], p[3] ?? 255], (y * r.width + x) * 4)));
  return r;
};
const flat = (w: number, h: number, p: number[]) => picture(Array.from({ length: h }, () => Array.from({ length: w }, () => p)));
const px = (r: Raster, x: number, y: number) => Array.from(r.data.subarray((y * r.width + x) * 4, (y * r.width + x) * 4 + 4));
const codecFor = (raster: Raster): PixelCodec => ({ decode: async () => raster, encode: async (r, mime) => new Uint8Array([mime === "image/jpeg" ? 74 : 80, r.width, r.height, ...r.data]) });
const file = (name: string): FileInput[] => [{ name, bytes: new Uint8Array([1]) }];

describe("adjustments", () => {
  it("brightness multiplies and stops at full strength; 100 changes nothing", () => {
    expect(px(brightness(picture([[[100, 200, 0, 9]]]), 150), 0, 0)).toEqual([150, 255, 0, 9]);
    expect(px(brightness(picture([[[100, 200, 7]]]), 100), 0, 0)).toEqual([100, 200, 7, 255]);
    expect(px(brightness(picture([[[100, 200, 7]]]), 0), 0, 0)).toEqual([0, 0, 0, 255]);
  });

  it("contrast moves values away from mid grey; 0 gives flat grey", () => {
    expect(px(contrast(picture([[[100, 200, 128]]]), 200), 0, 0)).toEqual([73, 255, 129, 255]); // (100 - 127.5) x 2 + 127.5 = 72.5
    expect(px(contrast(picture([[[0, 255, 60]]]), 0), 0, 0)).toEqual([128, 128, 128, 255]);
    expect(px(contrast(picture([[[10, 250, 60]]]), 100), 0, 0)).toEqual([10, 250, 60, 255]);
  });

  it("saturation 0 gives the grey of the same brightness, 100 nothing, and greys never gain colour", () => {
    expect(px(saturate(picture([[[255, 0, 0]]]), 0), 0, 0)).toEqual([54, 54, 54, 255]); // 0.213 x 255 = 54.3
    expect(px(saturate(picture([[[200, 100, 50]]]), 100), 0, 0)).toEqual([200, 100, 50, 255]);
    expect(px(saturate(picture([[[90, 90, 90]]]), 300), 0, 0)).toEqual([90, 90, 90, 255]);
    const vivid = px(saturate(picture([[[150, 100, 100]]]), 200), 0, 0);
    expect(vivid[0]).toBeGreaterThan(150); expect(vivid[1]).toBeLessThan(100);
  });

  it("filters follow their stated recipes", () => {
    expect(px(filter(picture([[[255, 0, 0]]]), "grayscale"), 0, 0)).toEqual([54, 54, 54, 255]); // 0.2126 x 255
    expect(px(filter(picture([[[255, 255, 255]]]), "sepia"), 0, 0)).toEqual([255, 255, 239, 255]); // blue row sums to 0.937
    expect(px(filter(picture([[[100, 100, 100]]]), "bw"), 0, 0)).toEqual([95, 95, 95, 255]); // (100 - 127.5) x 1.2 + 127.5 = 94.5
    const g = px(filter(picture([[[10, 200, 90]]]), "bw"), 0, 0);
    expect(g[0] === g[1] && g[1] === g[2]).toBe(true);
  });
});

describe("blur, sharpen, pixelate", () => {
  it("blur leaves a flat picture flat and spreads one bright pixel evenly", () => {
    const even = blur(flat(9, 9, [77, 120, 3]), 4);
    expect(px(even, 0, 0)).toEqual([77, 120, 3, 255]); expect(px(even, 4, 4)).toEqual([77, 120, 3, 255]);
    const dot = flat(9, 9, [0, 0, 0]); dot.data.set([255, 255, 255, 255], (4 * 9 + 4) * 4);
    const soft = blur(dot, 1);
    // Gaussian weights for strength 1: centre 0.39905 per direction, so 255 x 0.39905 squared = 40.6
    expect(px(soft, 4, 4)[0]).toBe(41);
    expect(px(soft, 3, 4)[0]).toBe(px(soft, 5, 4)[0]); expect(px(soft, 4, 3)[0]).toBe(px(soft, 3, 4)[0]);
    expect(px(soft, 3, 4)[0]).toBe(25); // 255 x 0.39905 x 0.24204 = 24.6
    expect(px(soft, 0, 0)[0]).toBe(0);
  });

  it("a strong blur (box passes) keeps the overall brightness and is symmetric", () => {
    const dot = flat(41, 41, [0, 0, 0]); dot.data.set([255, 255, 255, 255], (20 * 41 + 20) * 4);
    const wide = blur(dot, 4);
    expect(px(wide, 16, 20)[0]).toBe(px(wide, 24, 20)[0]); expect(px(wide, 20, 16)[0]).toBe(px(wide, 24, 20)[0]);
    expect(px(wide, 20, 20)[0]).toBeGreaterThan(px(wide, 28, 20)[0]); // 8 pixels out a Gaussian is down to 0.3
    // A true Gaussian of strength 4 has a centre of 255 / (2 x pi x 16) = 2.5
    expect(px(wide, 20, 20)[0]).toBeGreaterThanOrEqual(2); expect(px(wide, 20, 20)[0]).toBeLessThanOrEqual(3);
    const half = picture(Array.from({ length: 8 }, () => [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [200, 200, 200], [200, 200, 200], [200, 200, 200], [200, 200, 200]]));
    const mixed = blur(half, 3);
    expect(px(mixed, 3, 4)[0] + px(mixed, 4, 4)[0]).toBe(200); // mirror pair around the edge
  });

  it("blur does not let the hidden colour of see-through pixels bleed in", () => {
    const src = picture([[[255, 0, 0, 255], [0, 255, 0, 0], [0, 255, 0, 0]]]);
    const out = blur(src, 1);
    expect(px(out, 0, 0).slice(0, 3)).toEqual([255, 0, 0]);
    expect(px(out, 1, 0).slice(0, 3)).toEqual([255, 0, 0]);
    expect(px(out, 1, 0)[3]).toBeLessThan(255);
  });

  it("sharpen leaves flat areas alone and overshoots on both sides of an edge", () => {
    expect(px(sharpen(flat(6, 6, [90, 90, 90]), 200, 2), 3, 3)).toEqual([90, 90, 90, 255]);
    const edge = picture(Array.from({ length: 6 }, () => [[100, 100, 100], [100, 100, 100], [100, 100, 100], [200, 200, 200], [200, 200, 200], [200, 200, 200]]));
    const crisp = sharpen(edge, 100, 1);
    expect(px(crisp, 2, 3)[0]).toBeLessThan(100); expect(px(crisp, 3, 3)[0]).toBeGreaterThan(200);
    expect(px(crisp, 2, 3)[0] + px(crisp, 3, 3)[0]).toBe(300);
    expect(px(sharpen(edge, 300, 1), 2, 3)[0]).toBeLessThan(px(crisp, 2, 3)[0]);
  });

  it("pixelate fills each block with its average, including part blocks at the edges", () => {
    const src = picture([[[0, 0, 0], [100, 0, 0], [50, 0, 0]], [[200, 0, 0], [100, 0, 0], [70, 0, 0]], [[10, 0, 0], [30, 0, 0], [99, 0, 0]]]);
    const out = pixelate(src, 2);
    expect([px(out, 0, 0)[0], px(out, 1, 1)[0]]).toEqual([100, 100]);
    expect([px(out, 2, 0)[0], px(out, 2, 1)[0]]).toEqual([60, 60]);
    expect([px(out, 0, 2)[0], px(out, 1, 2)[0], px(out, 2, 2)[0]]).toEqual([20, 20, 99]);
    const glass = pixelate(picture([[[255, 0, 0, 255], [0, 255, 0, 0]]]), 2);
    expect(px(glass, 0, 0)).toEqual([255, 0, 0, 128]);
  });

  it("background blur keeps the middle exact and blurs the corners", () => {
    const rows = Array.from({ length: 21 }, (_, y) => Array.from({ length: 21 }, (_, x) => ((x + y) % 2 ? [255, 255, 255] : [0, 0, 0])));
    const src = picture(rows);
    const hard = focusBlur(src, 3, 50, false);
    expect(px(hard, 10, 10)).toEqual(px(src, 10, 10)); expect(px(hard, 12, 10)).toEqual(px(src, 12, 10));
    expect(px(hard, 0, 0)[0]).toBeGreaterThan(60); expect(px(hard, 0, 0)[0]).toBeLessThan(195);
    const softEdge = focusBlur(src, 3, 50, true);
    expect(px(softEdge, 10, 10)).toEqual(px(src, 10, 10));
    expect(px(softEdge, 0, 0)).toEqual(px(hard, 0, 0));
  });
});

describe("adjustment engines", () => {
  it("keeps a JPG as JPG, saves other types as PNG, and follows an explicit choice", async () => {
    const codec = codecFor(picture([[[100, 100, 100]]]));
    const jpg = await runBrightness(file("a.JPG"), { percent: 150, saveAs: "auto" }, ctx(), codec);
    expect(jpg.ok && jpg.files?.[0]).toMatchObject({ name: "a-brightness.jpg", mime: "image/jpeg" });
    const webp = await runBrightness(file("a.webp"), { percent: 150, saveAs: "auto" }, ctx(), codec);
    expect(webp.ok && webp.files?.[0]).toMatchObject({ name: "a-brightness.png", mime: "image/png" });
    expect(webp.ok && Array.from(webp.data)).toEqual([80, 1, 1, 150, 150, 150, 255]);
    const forced = await runBrightness(file("a.jpg"), { percent: 150, saveAs: "png" }, ctx(), codec);
    expect(forced.ok && forced.files?.[0].name).toBe("a-brightness.png");
  });

  it("refuses empty or out-of-range settings", async () => {
    const codec = codecFor(picture([[[100, 100, 100]]]));
    for (const res of [
      await runBrightness(file("a.png"), { percent: Number.NaN, saveAs: "auto" }, ctx(), codec),
      await runBlur(file("a.png"), { strength: 0, saveAs: "auto" }, ctx(), codec),
      await runSharpen(file("a.png"), { amount: 100, radius: 11, saveAs: "auto" }, ctx(), codec),
      await runFilters(file("a.png"), { filter: "neon" as never, saveAs: "auto" }, ctx(), codec),
    ]) expect("error" in res && res.error.code).toBe("invalid_input");
  });

  it("the preview shrinks size-based settings with the picture", () => {
    const rows = Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => [x * 30, y * 30, 0]));
    const small = picture(rows);
    // Block size 40 on a preview a tenth of the size acts like blocks of 4.
    expect(applyPixelate(small, { size: 40, saveAs: "auto" }, 0.1)).toEqual(pixelate(small, 4));
    expect(applyBlur(small, { strength: 10, saveAs: "auto" }, 0.1)).toEqual(blur(small, 1));
  });
});
