import { describe, expect, it } from "vitest";
import { silentLogger, type EngineContext, type FileInput } from "../types";
import { applyOrientation, channel, drawHistogram, edges, gamma, histogram, invert, makeRaster, posterize, quantize, readJpegInfo, threshold, turnClockwise, type PixelCodec, type Raster } from "./pixelImage";
import { run as runInvert } from "../image-color-inverter/engine";
import { run as runThreshold } from "../image-threshold/engine";
import { run as runChannels } from "../image-channel-splitter/engine";
import { run as runHistogram } from "../image-histogram/engine";
import { run as runQuantize } from "../image-color-quantizer/engine";
import { run as runOrientation } from "../image-orientation-fixer/engine";
import { run as runGamma } from "../image-gamma/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
/** Builds a picture from rows of [r, g, b, a?] pixels. */
const picture = (rows: number[][][]): Raster => {
  const r = makeRaster(rows[0].length, rows.length);
  rows.forEach((row, y) => row.forEach((p, x) => r.data.set([p[0], p[1], p[2], p[3] ?? 255], (y * r.width + x) * 4)));
  return r;
};
const pixels = (r: Raster) => Array.from({ length: r.width * r.height }, (_, i) => Array.from(r.data.subarray(i * 4, i * 4 + 4)));
/** Stand-in for the browser: "decodes" to a fixed picture and "encodes" as width, height, pixels. */
const codecFor = (raster: Raster): PixelCodec => ({
  decode: async () => raster,
  encode: async (r, mime) => new Uint8Array([mime === "image/jpeg" ? 74 : 80, r.width, r.height, ...r.data]),
});
const file = (name = "photo.png", bytes: Uint8Array = new Uint8Array([1, 2, 3])): FileInput[] => [{ name, bytes }];
const BLACK = [0, 0, 0], WHITE = [255, 255, 255];

describe("pixel maths", () => {
  it("inverts fully at 100, to flat grey at 50, and not at all at 0; transparency is kept", () => {
    const src = picture([[[0, 100, 255, 40]]]);
    expect(pixels(invert(src, 100))).toEqual([[255, 155, 0, 40]]);
    expect(pixels(invert(src, 50))).toEqual([[128, 128, 128, 40]]);
    expect(pixels(invert(src, 0))).toEqual([[0, 100, 255, 40]]);
  });

  it("threshold turns pixels at or above the level white by weighted brightness", () => {
    // Pure green has brightness 0.587 x 255 = 149.7; pure blue 29.1. A plain average would call both 85.
    const t = threshold(picture([[[0, 255, 0], [0, 0, 255], [128, 128, 128], [127, 127, 127]]]), 128);
    expect(pixels(t.raster).map((p) => p[0])).toEqual([255, 0, 255, 0]);
    expect(t.white).toBe(2);
  });

  it("gamma above 1 brightens the middle and leaves black and white alone", () => {
    expect(pixels(gamma(picture([[[0, 64, 255]]]), 2))[0]).toEqual([0, 128, 255, 255]); // 255 x sqrt(64/255) = 127.7
    expect(pixels(gamma(picture([[[0, 128, 255]]]), 0.5))[0]).toEqual([0, 64, 255, 255]); // 255 x (128/255)^2 = 64.3
    expect(pixels(gamma(picture([[[10, 128, 200]]]), 1))[0]).toEqual([10, 128, 200, 255]);
  });

  it("posterize snaps each channel to evenly spaced levels", () => {
    expect(pixels(posterize(picture([[[0, 127, 128], [60, 200, 255]]]), 2))).toEqual([[0, 0, 255, 255], [0, 255, 255, 255]]);
    expect(pixels(posterize(picture([[[40, 90, 215]]]), 4))[0]).toEqual([0, 85, 255, 255]); // levels 0, 85, 170, 255
  });

  it("shows one channel in its own colour or as grey, and alpha as opaque grey", () => {
    const src = picture([[[10, 20, 30, 40]]]);
    expect(pixels(channel(src, "green", "colour"))).toEqual([[0, 20, 0, 40]]);
    expect(pixels(channel(src, "blue", "grey"))).toEqual([[30, 30, 30, 40]]);
    expect(pixels(channel(src, "alpha", "grey"))).toEqual([[40, 40, 40, 255]]);
  });

  it("counts a histogram and leaves out fully see-through pixels", () => {
    const h = histogram(picture([[[255, 0, 0], [255, 0, 0], [0, 0, 0, 0], [10, 10, 10, 1]]]));
    expect([h.counted, h.skipped]).toEqual([3, 1]);
    expect([h.red[255], h.red[10], h.green[0], h.brightness[76], h.brightness[10]]).toEqual([2, 1, 2, 2, 1]); // 0.299 x 255 = 76.2
  });

  it("draws the tallest bar at full height and others in proportion", () => {
    const src = picture([[[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [255, 255, 255], [255, 255, 255]]]);
    const chart = drawHistogram(histogram(src), "brightness");
    expect([chart.width, chart.height]).toEqual([532, 220]);
    const lit = (x: number, y: number) => chart.data[(y * chart.width + x) * 4] === 235;
    expect(lit(10, 10)).toBe(true); // value 0, top of the chart: 4 of 4
    expect(lit(10 + 255 * 2, 10 + 99)).toBe(false); // value 255 is half height
    expect(lit(10 + 255 * 2, 10 + 100)).toBe(true);
    expect(lit(10 + 100 * 2, 10 + 199)).toBe(false); // a value that never occurs has no bar
  });

  it("reduces to the asked number of colours and keeps a picture that already has few enough", () => {
    const row: number[][] = [];
    for (let i = 0; i < 64; i++) row.push([i * 4, 0, 0]);
    const few = quantize(picture([row]), 4);
    expect(few.unchanged).toBe(false);
    expect(few.used).toBe(4);
    expect(new Set(pixels(few.raster).map((p) => p.join())).size).toBe(4);
    // 16 pixels per group; the first group holds reds 0 to 60, average 30.
    expect(pixels(few.raster)[0]).toEqual([30, 0, 0, 255]);
    const same = quantize(picture([[[1, 2, 3], [200, 100, 50], [1, 2, 3]]]), 2);
    expect(same.unchanged).toBe(true);
    expect(pixels(same.raster)).toEqual([[1, 2, 3, 255], [200, 100, 50, 255], [1, 2, 3, 255]]);
  });

  it("keeps two colours apart when asked for two, even when one is rare", () => {
    const rows = Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => [...WHITE]));
    rows[0][0] = [...BLACK]; rows[0][1] = [250, 250, 250];
    const q = quantize(picture(rows), 2);
    expect(pixels(q.raster)[0]).toEqual([0, 0, 0, 255]);
    expect(q.used).toBe(2);
  });

  it("finds a vertical edge, marks no edge on a flat picture or at its border", () => {
    const half = picture(Array.from({ length: 4 }, () => [BLACK, BLACK, WHITE, WHITE]));
    const lines = edges(half, { look: "lines", level: 100, darkLines: false });
    expect(pixels(lines).map((p) => p[0])).toEqual([0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0]);
    expect(pixels(lines).every((p) => p[3] === 255)).toBe(true);
    const flat = edges(picture([[WHITE, WHITE], [WHITE, WHITE]]), { look: "strength", level: 0, darkLines: false });
    expect(pixels(flat).every((p) => p[0] === 0)).toBe(true);
    const dark = edges(half, { look: "lines", level: 100, darkLines: true });
    expect(pixels(dark).slice(0, 4).map((p) => p[0])).toEqual([255, 0, 0, 255]);
  });

  it("turns pictures and applies each stored turn marker", () => {
    const A = [1, 0, 0], B = [2, 0, 0], C = [3, 0, 0], D = [4, 0, 0], E = [5, 0, 0], F = [6, 0, 0];
    const src = picture([[A, B, C], [D, E, F]]);
    const reds = (r: Raster) => [r.width, r.height, ...pixels(r).map((p) => p[0])];
    expect(reds(turnClockwise(src, 90))).toEqual([2, 3, 4, 1, 5, 2, 6, 3]);
    expect(reds(turnClockwise(src, 180))).toEqual([3, 2, 6, 5, 4, 3, 2, 1]);
    expect(reds(turnClockwise(src, 270))).toEqual([2, 3, 3, 6, 2, 5, 1, 4]);
    expect(reds(applyOrientation(src, 2))).toEqual([3, 2, 3, 2, 1, 6, 5, 4]);
    expect(reds(applyOrientation(src, 4))).toEqual([3, 2, 4, 5, 6, 1, 2, 3]);
    expect(reds(applyOrientation(src, 5))).toEqual([2, 3, 1, 4, 2, 5, 3, 6]);
    expect(reds(applyOrientation(src, 7))).toEqual([2, 3, 6, 3, 5, 2, 4, 1]);
    expect(reds(turnClockwise(turnClockwise(src, 90), 270))).toEqual(reds(src));
  });
});

/** A minimal JPEG header: optional EXIF turn marker, then a frame header giving the stored size. */
function jpegHeader(width: number, height: number, orientation?: number, littleEndian = false): Uint8Array {
  const out: number[] = [0xff, 0xd8];
  if (orientation !== undefined) {
    const u16 = (v: number) => (littleEndian ? [v & 255, v >> 8] : [v >> 8, v & 255]);
    const u32 = (v: number) => (littleEndian ? [v & 255, 0, 0, 0] : [0, 0, 0, v & 255]);
    const tiff = [...(littleEndian ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(8), ...u16(1), ...u16(0x0112), ...u16(3), ...u32(1), ...u16(orientation), 0, 0, ...u32(0)];
    const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
    out.push(0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255, ...body);
  }
  out.push(0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 0x11, 0);
  return new Uint8Array(out);
}

describe("JPEG turn marker", () => {
  it("reads the stored size and marker in either byte order", () => {
    expect(readJpegInfo(jpegHeader(640, 480, 6))).toEqual({ width: 640, height: 480, orientation: 6 });
    expect(readJpegInfo(jpegHeader(640, 480, 8, true))).toEqual({ width: 640, height: 480, orientation: 8 });
    expect(readJpegInfo(jpegHeader(640, 480))).toEqual({ width: 640, height: 480, orientation: null });
    expect(readJpegInfo(jpegHeader(640, 480, 9))?.orientation).toBeNull();
    expect(readJpegInfo(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
  });
});

describe("picture tool engines", () => {
  it("names the result after the file and saves a PNG", async () => {
    const res = await runInvert(file("holiday.photo.jpg"), { strength: 100 }, ctx(), codecFor(picture([[[0, 0, 0]]])));
    expect(res.ok && res.files?.map((f) => [f.name, f.mime])).toEqual([["holiday.photo-inverted.png", "image/png"]]);
    expect(res.ok && Array.from(res.data)).toEqual([80, 1, 1, 255, 255, 255, 255]);
  });

  it("refuses an empty or out-of-range setting instead of guessing", async () => {
    const codec = codecFor(picture([[[0, 0, 0]]]));
    for (const res of [await runInvert(file(), { strength: Number.NaN }, ctx(), codec), await runThreshold(file(), { level: 0 }, ctx(), codec), await runGamma(file(), { gamma: 0 }, ctx(), codec), await runQuantize(file(), { colours: 2.5 }, ctx(), codec)]) {
      expect(res.ok).toBe(false);
      if ("error" in res) expect(res.error.code).toBe("invalid_input");
    }
  });

  it("reports a file the browser cannot read and a cancelled run", async () => {
    const broken: PixelCodec = { decode: async () => { throw new Error("bad"); }, encode: async () => new Uint8Array() };
    const res = await runInvert(file("x.png"), { strength: 100 }, ctx(), broken);
    expect("error" in res && res.error.code).toBe("processing_failed");
    expect("error" in res && res.error.message).toContain("x.png");
    const stop = new AbortController(); stop.abort();
    const cancelled = await runInvert(file(), { strength: 100 }, { ...ctx(), signal: stop.signal }, codecFor(picture([[[0, 0, 0]]])));
    expect("error" in cancelled && cancelled.error.code).toBe("cancelled");
  });

  it("splits every channel, adding alpha only when the picture has see-through areas", async () => {
    const solid = await runChannels(file("a.png"), { channel: "all", look: "grey" }, ctx(), codecFor(picture([[[10, 20, 30]]])));
    expect(solid.ok && solid.files?.map((f) => f.name)).toEqual(["a-red.png", "a-green.png", "a-blue.png"]);
    const glass = await runChannels(file("a.png"), { channel: "all", look: "grey" }, ctx(), codecFor(picture([[[10, 20, 30, 128]]])));
    expect(glass.ok && glass.files?.map((f) => f.name)).toEqual(["a-red.png", "a-green.png", "a-blue.png", "a-alpha.png"]);
  });

  it("writes exact histogram counts as CSV", async () => {
    const res = await runHistogram(file("a.png"), { view: "rgb", output: "csv" }, ctx(), codecFor(picture([[[255, 0, 0], [255, 0, 0], [0, 0, 0, 0]]])));
    expect(res.ok && res.files?.[0].name).toBe("a-histogram.csv");
    const lines = res.ok ? new TextDecoder().decode(res.data).split("\r\n") : [];
    expect(lines[0]).toBe("Value,Red,Green,Blue,Brightness");
    expect(lines[1]).toBe("0,0,2,2,0");
    expect(lines[77]).toBe("76,0,0,0,2");
    expect(lines[256]).toBe("255,2,0,0,0");
    expect(res.ok && res.stats.note).toContain("2 pixels counted, 1 see-through skipped");
  });

  it("orientation fixer: refuses a photo with nothing to fix, keeps JPG as JPG, applies a marker the browser missed", async () => {
    const A = [1, 0, 0], B = [2, 0, 0];
    const wide = picture([[A, B]]);
    const none = await runOrientation(file("p.jpg", jpegHeader(2, 1)), { turn: 0 }, ctx(), codecFor(wide));
    expect("error" in none && none.error.code).toBe("invalid_input");
    // Browser already applied marker 6: stored 2 x 1, decoded 1 x 2. Nothing more to do.
    const applied = await runOrientation(file("p.jpg", jpegHeader(2, 1, 6)), { turn: 0 }, ctx(), codecFor(picture([[A], [B]])));
    expect(applied.ok && applied.files?.[0].name).toBe("p-upright.jpg");
    expect(applied.ok && Array.from(applied.data.subarray(0, 3))).toEqual([74, 1, 2]);
    expect(applied.ok && applied.stats.note).toContain("stored turn note 6");
    // Browser did not apply it: decoded size equals stored size, so the engine turns it.
    const missed = await runOrientation(file("p.jpg", jpegHeader(2, 1, 6)), { turn: 0 }, ctx(), codecFor(wide));
    expect(missed.ok && Array.from(missed.data.subarray(0, 3))).toEqual([74, 1, 2]);
    expect(missed.ok && [missed.data[3], missed.data[7]]).toEqual([1, 2]);
    const png = await runOrientation(file("p.png"), { turn: 90 }, ctx(), codecFor(wide));
    expect(png.ok && png.files?.[0]).toMatchObject({ name: "p-upright.png", mime: "image/png" });
  });
});
