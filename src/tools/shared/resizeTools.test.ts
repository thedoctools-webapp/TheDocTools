// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import type { EngineContext, EngineResult, EngineSuccess, FileInput } from "../types";
import { silentLogger } from "../types";
import { crop, makeRaster, scaleTo, type PixelCodec, type Raster } from "./pixelImage";
import { sniffPicture } from "./pictureSniff";
import { readHeic } from "./heicRead";
import { run as heicToJpg } from "../heic-to-jpg/engine";
import { run as heicToPng } from "../heic-to-png/engine";
import { run as convert } from "../image-converter/engine";
import { apply as resizePreview, plan, run as resize, type Options as ResizeOptions } from "../image-resizer/engine";
import { apply as upscale, run as runUpscale } from "../image-upscaler/engine";
import { centredBox, run as runCrop } from "../image-cropper/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const good = (res: EngineResult): EngineSuccess => { if ("error" in res) throw new Error(`expected success, got: ${res.error.message}`); return res; };
const refusal = (res: EngineResult) => { if (!("error" in res)) throw new Error("expected a refusal"); expect(res.error.code).toBe("invalid_input"); return res.error.message; };
const fixture = (name: string, as = name): FileInput => ({ name: as, bytes: new Uint8Array(readFileSync(`tests/fixtures/${name}`)) });
const picture = (width: number, height: number, at: (x: number, y: number) => number[]): Raster => {
  const r = makeRaster(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const p = at(x, y); r.data.set([p[0], p[1], p[2], p[3] ?? 255], (y * width + x) * 4); }
  return r;
};
const at = (r: { width: number; data: Uint8Array | Uint8ClampedArray }, x: number, y: number) => Array.from(r.data.subarray((y * r.width + x) * 4, (y * r.width + x) * 4 + 4));
const near = (got: number[], want: number[], slack = 6) => got.every((v, i) => Math.abs(v - want[i]) <= slack);
const png = (bytes: Uint8Array) => PNG.sync.read(Buffer.from(bytes));
/** Reads PNG files for real; a JPG or WebP "file" is its type letter, quality, then the size, so tests can see what was asked for. */
const saved: { mime: string; quality?: number; raster: Raster }[] = [];
const codec: PixelCodec = {
  decode: async (bytes) => { const p = png(bytes); return { width: p.width, height: p.height, data: new Uint8ClampedArray(p.data) }; },
  encode: async (raster, mime, quality) => { saved.push({ mime, quality, raster }); return mime === "image/png" ? new Uint8Array(PNG.sync.write(Object.assign(new PNG({ width: raster.width, height: raster.height }), { data: Buffer.from(raster.data) }))) : new Uint8Array([mime.charCodeAt(6), Math.round((quality ?? 0) * 100)]); },
};
const fixed = (raster: Raster): PixelCodec => ({ ...codec, decode: async () => raster });
const RED = [255, 0, 0, 255], GREEN = [0, 255, 0, 255], BLUE = [0, 0, 255, 255], WHITE = [255, 255, 255, 255];
const numbered = picture(6, 4, (x, y) => [x * 10, y * 10, 7]);

describe("cutting a box out of a picture", () => {
  it("returns exactly the pixels inside the box", () => {
    const out = crop(numbered, { x: 2, y: 1, width: 3, height: 2 });
    expect([out.width, out.height]).toEqual([3, 2]);
    expect(at(out, 0, 0)).toEqual([20, 10, 7, 255]);
    expect(at(out, 2, 1)).toEqual([40, 20, 7, 255]);
  });
  it("refuses a box that reaches past an edge instead of saving empty pixels", () => {
    expect(() => crop(numbered, { x: 4, y: 0, width: 3, height: 2 })).toThrow(/past the right edge: the picture is 6 pixels wide, and Left plus Width is 7/);
    expect(() => crop(numbered, { x: 0, y: 3, width: 1, height: 2 })).toThrow(/past the bottom edge/);
    expect(() => crop(numbered, { x: -1, y: 0, width: 1, height: 1 })).toThrow(/below 0/);
    expect(() => crop(numbered, { x: 0, y: 0, width: 0, height: 1 })).toThrow(/at least 1 pixel/);
    expect(() => crop(numbered, { x: 0, y: 0, width: Number.NaN, height: 1 })).toThrow(/Width: type a whole number/);
    expect(() => crop(numbered, { x: 0.5, y: 0, width: 1, height: 1 })).toThrow(/Left: use a whole number/);
  });
  it("finds the largest centred box of a shape", () => {
    expect(centredBox(400, 300, 1)).toEqual({ x: 50, y: 0, width: 300, height: 300 });
    expect(centredBox(300, 400, 16 / 9)).toEqual({ x: 0, y: 115, width: 300, height: 169 });
    expect(centredBox(400, 300, null)).toEqual({ x: 0, y: 0, width: 400, height: 300 });
  });
  it("names the result, keeps a PNG as PNG and says what was cut", async () => {
    const res = good(await runCrop([fixture("quad.png")], { x: 0, y: 0, width: 4, height: 3, saveAs: "auto" }, ctx(), codec));
    expect(res.files![0].name).toBe("quad-cropped.png");
    const out = png(res.files![0].data);
    expect([out.width, out.height]).toEqual([4, 3]);
    expect(at(out, 3, 2)).toEqual(RED);
    expect(res.stats.note).toMatch(/8 x 6 cut to 4 x 3.*nothing outside the box is in the saved file/);
    expect(refusal(await runCrop([fixture("quad.png")], { x: 6, y: 0, width: 4, height: 3, saveAs: "auto" }, ctx(), codec))).toMatch(/past the right edge/);
  });
});

describe("resizing pixels", () => {
  it("keeps a flat colour flat at any size", () => {
    const flat = picture(5, 3, () => [12, 200, 77, 255]);
    for (const [w, h] of [[10, 6], [17, 3], [2, 9], [5, 3]]) {
      const out = scaleTo(flat, w, h);
      expect([out.width, out.height]).toEqual([w, h]);
      for (let i = 0; i < w * h; i++) expect(at(out, i % w, Math.floor(i / w))).toEqual([12, 200, 77, 255]);
    }
  });
  it("repeats every pixel as a square in blocks mode", () => {
    const out = scaleTo(numbered, 18, 12, "blocks");
    for (let y = 0; y < 12; y++) for (let x = 0; x < 18; x++) expect(at(out, x, y)).toEqual(at(numbered, Math.floor(x / 3), Math.floor(y / 3)));
  });
  it("blends between neighbours when smoothing, without leaving the range of the two sides", () => {
    const step = picture(4, 1, (x) => (x < 2 ? [0, 0, 0] : [200, 200, 200]));
    const out = scaleTo(step, 16, 1);
    expect(at(out, 0, 0)[0]).toBe(0);
    expect(at(out, 15, 0)[0]).toBe(200);
    const middle = at(out, 7, 0)[0] + at(out, 8, 0)[0];
    expect(middle).toBeGreaterThan(150); expect(middle).toBeLessThan(250);
  });
  it("does not let the colour hidden under see-through pixels bleed into visible ones", () => {
    const half = picture(4, 2, (x) => (x < 2 ? RED : [0, 255, 0, 0]));
    const out = scaleTo(half, 12, 6);
    for (let x = 0; x < 12; x++) { const p = at(out, x, 2); if (p[3] > 0) expect(p.slice(0, 3)).toEqual([255, 0, 0]); }
    expect(at(out, 0, 0)).toEqual(RED);
    expect(at(out, 11, 0)[3]).toBe(0);
  });
  it("averages when one side shrinks while the other grows", () => {
    const out = scaleTo(picture(4, 2, (x) => (x % 2 ? WHITE : [0, 0, 0])), 2, 4);
    expect([out.width, out.height]).toEqual([2, 4]);
    expect(at(out, 0, 0)).toEqual([128, 128, 128, 255]);
  });
  it("refuses sizes it cannot make", () => {
    expect(() => scaleTo(numbered, 0, 4)).toThrow(/at least 1 pixel/);
    expect(() => scaleTo(numbered, 10000, 10000)).toThrow(/100\.0 million pixels/);
  });
});

describe("Image Resizer", () => {
  const o = (mode: ResizeOptions["mode"], width: number, height: number, percent = 50): ResizeOptions => ({ mode, width, height, percent, saveAs: "auto" });
  it("fits inside a box and keeps the shape", () => {
    expect(plan(4000, 3000, o("fit", 1080, 1080))).toEqual({ width: 1080, height: 810 });
    expect(plan(3000, 4000, o("fit", 1080, 1080))).toEqual({ width: 810, height: 1080 });
    expect(plan(100, 50, o("fit", 400, 400))).toEqual({ width: 400, height: 200 });
  });
  it("fills a box and trims the overflow evenly, instead of stretching", async () => {
    expect(plan(4000, 3000, o("cover", 1080, 1080))).toEqual({ width: 1080, height: 1080, scaled: { width: 1440, height: 1080 } });
    // 8 x 4: red, green, blue and white columns of two pixels. A square keeps the two middle colours.
    const stripes = picture(8, 4, (x) => [RED, GREEN, BLUE, WHITE][Math.floor(x / 2)]);
    const res = good(await resize([fixture("quad.png")], o("cover", 4, 4), ctx(), fixed(stripes)));
    const out = png(res.files![0].data);
    expect([out.width, out.height]).toEqual([4, 4]);
    expect([at(out, 0, 0), at(out, 1, 3), at(out, 2, 0), at(out, 3, 3)]).toEqual([GREEN, GREEN, BLUE, BLUE]);
    expect(res.stats.note).toMatch(/8 x 4 to 4 x 4, 4 pixels trimmed from the sides/);
    expect(res.files![0].name).toBe("quad-4x4.png");
  });
  it("stretches only in exact mode and says so", async () => {
    expect(plan(4000, 3000, o("exact", 500, 500))).toEqual({ width: 500, height: 500 });
    const res = good(await resize([fixture("quad.png")], o("exact", 4, 6), ctx(), codec));
    expect(res.stats.note).toMatch(/8 x 6 to 4 x 6, shape changed, so the picture is stretched/);
  });
  it("resizes by percent and says when it enlarges", async () => {
    expect(plan(4000, 3000, o("percent", 0, 0, 25))).toEqual({ width: 1000, height: 750 });
    const res = good(await resize([fixture("quad.png")], o("percent", 0, 0, 200), ctx(), codec));
    expect(res.stats.note).toMatch(/8 x 6 to 16 x 12, enlarged, which adds no detail/);
    expect(at(png(res.files![0].data), 0, 0)).toEqual(RED);
  });
  it("refuses empty, zero and oversized settings with the reason", async () => {
    expect(refusal(await resize([fixture("quad.png")], o("fit", Number.NaN, 100), ctx(), codec))).toMatch(/Width: type a number from 1 to 16384/);
    expect(refusal(await resize([fixture("quad.png")], o("exact", 0, 100), ctx(), codec))).toMatch(/Width: use a number from 1 to 16384/);
    expect(refusal(await resize([fixture("quad.png")], o("exact", 16000, 16000), ctx(), codec))).toMatch(/256\.0 million pixels/);
    expect(refusal(await resize([fixture("quad.png")], o("percent", 0, 0, 0), ctx(), codec))).toMatch(/Percent/);
  });
  it("previews the shape of the full-size result on a small copy", () => {
    const small = picture(40, 30, () => RED);
    const out = resizePreview(small, o("cover", 1080, 1080), 0.01); // stands for 4000 x 3000
    expect(out.width).toBe(out.height);
    const fit = resizePreview(small, o("fit", 2000, 2000), 0.01);
    expect(fit.width / fit.height).toBeCloseTo(4 / 3, 1);
  });
});

describe("Image Upscaler", () => {
  it("makes the picture exactly 2, 3 or 4 times as wide and high", async () => {
    for (const factor of ["2", "3", "4"] as const) {
      const res = good(await runUpscale([fixture("quad.png")], { factor, look: "smooth", sharpen: 0, saveAs: "auto" }, ctx(), codec));
      const out = png(res.files![0].data);
      expect([out.width, out.height]).toEqual([8 * Number(factor), 6 * Number(factor)]);
      expect(res.files![0].name).toBe(`quad-${factor}x.png`);
      expect(at(out, 0, 0)).toEqual(RED);
      expect(res.stats.note).toMatch(/no detail added/);
    }
  });
  it("leaves flat areas alone when sharpening", () => {
    const out = upscale(picture(6, 6, () => [90, 90, 90, 255]), { factor: "2", look: "smooth", sharpen: 150, saveAs: "auto" });
    expect(at(out, 5, 5)).toEqual([90, 90, 90, 255]);
  });
  it("refuses a result over the limit instead of quietly making a smaller one", async () => {
    const big = makeRaster(4000, 3000);
    expect(refusal(await runUpscale([fixture("quad.png")], { factor: "4", look: "smooth", sharpen: 0, saveAs: "auto" }, ctx(), fixed(big)))).toMatch(/4 times 4000 x 3000 is 16000 x 12000, which is 192\.0 million pixels/);
    expect(refusal(await runUpscale([fixture("quad.png")], { factor: "5" as "4", look: "smooth", sharpen: 0, saveAs: "auto" }, ctx(), codec))).toMatch(/2, 3 or 4 times/);
    expect(refusal(await runUpscale([fixture("quad.png")], { factor: "2", look: "smooth", sharpen: 500, saveAs: "auto" }, ctx(), codec))).toMatch(/Sharpen: use a number from 0 to 200/);
  });
});

describe("reading HEIC photos", () => {
  it("recognises the fixtures as HEIC from their content", () => {
    for (const name of ["quad.heic", "sideways.heic", "alpha.heic", "two.heic"]) expect(sniffPicture(fixture(name).bytes).type).toBe("heic");
  });
  it("decodes the real pixels", async () => {
    const { raster, count } = await readHeic(fixture("quad.heic").bytes, "quad.heic");
    expect([raster.width, raster.height, count]).toEqual([64, 48, 1]);
    expect(near(at(raster, 2, 2), RED) && near(at(raster, 61, 2), GREEN) && near(at(raster, 2, 45), BLUE) && near(at(raster, 61, 45), WHITE)).toBe(true);
  });
  it("shows a photo stored sideways the right way up", async () => {
    const { raster } = await readHeic(fixture("sideways.heic").bytes, "sideways.heic");
    expect([raster.width, raster.height]).toEqual([64, 48]);
    expect(near(at(raster, 2, 2), RED) && near(at(raster, 61, 45), WHITE)).toBe(true);
  });
  it("keeps see-through areas", async () => {
    const { raster } = await readHeic(fixture("alpha.heic").bytes, "alpha.heic");
    expect(near(at(raster, 2, 2), RED)).toBe(true);
    expect(at(raster, 29, 2)[3]).toBe(0);
  });
  it("refuses a damaged file with a plain message", async () => {
    const cut = fixture("quad.heic").bytes.slice(0, 300);
    await expect(readHeic(cut, "cut.heic")).rejects.toThrow(/cut\.heic could not be/);
  });
});

describe("HEIC to PNG and HEIC to JPG", () => {
  it("writes a real PNG with the photo's pixels", async () => {
    const res = good(await heicToPng([fixture("quad.heic")], { quality: 92, background: "#ffffff" }, ctx()));
    expect(res.files![0].name).toBe("quad.png");
    const out = png(res.files![0].data);
    expect([out.width, out.height]).toEqual([64, 48]);
    expect(near(at(out, 2, 2), RED) && near(at(out, 61, 45), WHITE)).toBe(true);
    expect(res.stats.note).toMatch(/^HEIC to PNG, 64 x 48/);
  });
  it("asks the browser for a JPG at the chosen quality, with see-through areas on the background colour", async () => {
    saved.length = 0;
    const res = good(await heicToJpg([fixture("alpha.heic")], { quality: 80, background: "#0000ff" }, ctx(), { codec }));
    expect(res.files![0].name).toBe("alpha.jpg");
    expect(saved[0]).toMatchObject({ mime: "image/jpeg", quality: 0.8 });
    expect(at(saved[0].raster, 29, 2)).toEqual(BLUE);
    expect(res.stats.note).toMatch(/see-through pixels laid over #0000ff/);
  });
  it("says when the file holds several pictures", async () => {
    const res = good(await heicToPng([fixture("two.heic")], { quality: 92, background: "#ffffff" }, ctx()));
    expect(res.stats.note).toMatch(/the file holds 2 pictures and the main one was converted/);
    expect(png(res.files![0].data).width).toBe(64);
  });
  it("refuses a file that is not HEIC, whatever its name", async () => {
    expect(refusal(await heicToJpg([fixture("quad.png", "photo.heic")], { quality: 92, background: "#ffffff" }, ctx(), { codec }))).toMatch(/photo\.heic is a PNG file, not a HEIC/);
    expect(refusal(await heicToJpg([fixture("quad.heic")], { quality: 0, background: "#ffffff" }, ctx(), { codec }))).toMatch(/Quality/);
  });
});

describe("Image Converter", () => {
  const to = (target: string, extra: Partial<{ quality: number; background: string }> = {}) => ({ to: target as "png", quality: 90, background: "#ffffff", ...extra });
  it("writes a real BMP, GIF and ICO, not a PNG under another name", async () => {
    const bmp = good(await convert([fixture("quad.png")], to("bmp"), ctx(), { codec }));
    expect(bmp.files![0].name).toBe("quad.bmp");
    expect(sniffPicture(bmp.files![0].data)).toMatchObject({ type: "bmp", width: 8, height: 6 });
    const gif = good(await convert([fixture("quad.png")], to("gif"), ctx(), { codec }));
    expect(sniffPicture(gif.files![0].data)).toMatchObject({ type: "gif", width: 8, height: 6 });
    expect(gif.stats.note).toMatch(/4 colours, none lost/);
    const ico = good(await convert([fixture("quad.png")], to("ico"), ctx(), { codec }));
    expect(sniffPicture(ico.files![0].data).type).toBe("ico");
    expect(ico.files![0].name).toBe("quad.ico");
  });
  it("makes an icon fit 256 pixels and says so", async () => {
    const res = good(await convert([fixture("quad.png")], to("ico"), ctx(), { codec: fixed(picture(512, 300, () => RED)) }));
    expect(res.stats.note).toMatch(/made smaller to 256 x 150, because an icon is at most 256 pixels/);
    const inner = png(res.files![0].data.subarray(22));
    expect([inner.width, inner.height]).toEqual([256, 150]);
  });
  it("converts a HEIC photo to an exact PNG", async () => {
    const res = good(await convert([fixture("quad.heic")], to("png"), ctx(), { codec }));
    expect(res.files![0].name).toBe("quad.png");
    expect(near(at(png(res.files![0].data), 61, 2), GREEN)).toBe(true);
    expect(res.stats.note).toMatch(/^HEIC to PNG, 64 x 48, every pixel stored exactly/);
  });
  it("passes quality to JPG and WebP and lays see-through areas over the colour for JPG", async () => {
    saved.length = 0;
    good(await convert([fixture("alpha.png")], to("jpg", { quality: 70, background: "#000000" }), ctx(), { codec }));
    expect(saved[0]).toMatchObject({ mime: "image/jpeg", quality: 0.7 });
    expect(at(saved[0].raster, 3, 0)).toEqual([0, 0, 0, 255]);
    const webp = good(await convert([fixture("alpha.png")], to("webp"), ctx(), { codec }));
    expect(saved[1]).toMatchObject({ mime: "image/webp", quality: 0.9 });
    expect(at(saved[1].raster, 3, 0)[3]).toBe(0);
    expect(webp.stats.note).toMatch(/see-through areas kept/);
  });
  it("refuses what it should not convert, with the reason", async () => {
    expect(refusal(await convert([fixture("quad.png")], to("png"), ctx(), { codec }))).toMatch(/already a PNG file\. Saving it again/);
    expect(refusal(await convert([fixture("quad-named-png.jpg")], to("png"), ctx(), { codec }))).toMatch(/already a PNG file, whatever its name says/);
    expect(refusal(await convert([fixture("sample.svg")], to("png"), ctx(), { codec }))).toMatch(/SVG drawing. Use SVG to PNG/);
    expect(refusal(await convert([fixture("sample.txt", "notes.png")], to("jpg"), ctx(), { codec }))).toMatch(/not a picture type this tool knows/);
    expect(refusal(await convert([fixture("quad.png")], to("jpg", { background: "rgba(0,0,0,0.5)" }), ctx(), { codec }))).toMatch(/must be solid/);
    expect(refusal(await convert([fixture("quad.png")], to("tiff"), ctx(), { codec }))).toMatch(/Choose a file type/);
    expect(refusal(await convert([fixture("quad.png")], to("webp", { quality: Number.NaN }), ctx(), { codec }))).toMatch(/Quality: type a number from 1 to 100/);
  });
  it("says so when the browser cannot open a type", async () => {
    const failing: PixelCodec = { ...codec, decode: async () => { throw new Error("nope"); } };
    expect(refusal(await convert([fixture("quad.bmp")], to("png"), ctx(), { codec: failing }))).toMatch(/quad\.bmp is a BMP file, and this browser could not open it/);
  });
});
