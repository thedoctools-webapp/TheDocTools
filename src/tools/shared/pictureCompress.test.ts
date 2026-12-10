// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import type { EngineContext, EngineResult, EngineSuccess, FileInput } from "../types";
import { silentLogger } from "../types";
import { fitWithin, makeRaster, shrink, type PixelCodec, type Raster } from "./pixelImage";
import { encodePng } from "./pngWrite";
import { savingText, sizeText } from "./compressPicture";
import { crc32, orientationExif, readExif, readPictureMetadata, stripPictureMetadata } from "./pictureMetadata";
import { run as jpgCompress } from "../jpg-compressor/engine";
import { run as pngCompress } from "../png-compressor/engine";
import { run as webpCompress } from "../webp-compressor/engine";
import { run as anyCompress } from "../image-compressor/engine";
import { run as clean } from "../remove-image-metadata/engine";
import { run as view } from "../image-metadata-viewer/engine";
import { palette, run as paletteRun } from "../image-color-palette/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const good = (res: EngineResult): EngineSuccess => { if ("error" in res) throw new Error(`expected success, got: ${res.error.message}`); return res; };
const failure = (res: EngineResult) => { if (!("error" in res)) throw new Error("expected a refusal"); return res.error; };
const fixture = (name: string): FileInput => ({ name, bytes: new Uint8Array(readFileSync(`tests/fixtures/${name}`)) });
const picture = (width: number, height: number, at: (x: number, y: number) => number[]): Raster => {
  const r = makeRaster(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const p = at(x, y); r.data.set([p[0], p[1], p[2], p[3] ?? 255], (y * width + x) * 4); }
  return r;
};
const decoded = (bytes: Uint8Array) => PNG.sync.read(Buffer.from(bytes));

/** Stands in for the browser: decoding gives a set picture, and a saved file is one byte per pixel per quality point. */
const fakeCodec = (raster: Raster): PixelCodec & { saved: { width: number; mime: string; quality?: number }[] } => {
  const saved: { width: number; mime: string; quality?: number }[] = [];
  return { saved, decode: async () => raster, encode: async (r, mime, quality) => { saved.push({ width: r.width, mime, quality }); return new Uint8Array(Math.round(r.width * r.height * (quality ?? 1))); } };
};

describe("writing PNG files", () => {
  it("stores few colours with a palette and gives every pixel back", async () => {
    const r = picture(9, 5, (x, y) => (x < 4 ? [255, 0, 0] : y < 2 ? [0, 0, 255, 128] : [10, 20, 30, 0]));
    const png = await encodePng(r);
    expect([png.kind, png.colours]).toEqual(["palette", 3]);
    const back = decoded(png.bytes);
    expect([back.width, back.height]).toEqual([9, 5]);
    for (let i = 0; i < 45; i++) {
      const want = r.data[i * 4 + 3] === 0 ? [0, 0, 0, 0] : Array.from(r.data.subarray(i * 4, i * 4 + 4));
      expect(Array.from(back.data.subarray(i * 4, i * 4 + 4)), `pixel ${i}`).toEqual(want);
    }
  });
  it("uses one bit per pixel for two colours", async () => {
    const png = await encodePng(picture(64, 64, (x, y) => ((x + y) % 2 ? [0, 0, 0] : [255, 255, 255])));
    expect(png.bytes[24]).toBe(1); // bit depth in the header
    expect(decoded(png.bytes).data[4]).toBe(0);
  });
  it("keeps full colour exactly when there are more than 256 colours", async () => {
    const r = picture(40, 40, (x, y) => [x * 6, y * 6, (x * y) % 256]);
    const png = await encodePng(r);
    expect(png.kind).toBe("colour");
    expect(Array.from(decoded(png.bytes).data)).toEqual(Array.from(r.data));
    const alpha = picture(40, 40, (x, y) => [x * 6, y * 6, (x * y) % 256, 1 + ((x + y) % 255)]);
    const second = await encodePng(alpha);
    expect(second.kind).toBe("colour with see-through");
    expect(Array.from(decoded(second.bytes).data)).toEqual(Array.from(alpha.data));
  });
  it("computes the standard CRC", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
});

describe("making a picture smaller", () => {
  it("averages the pixels each new pixel covers", () => {
    const r = picture(4, 2, (x) => (x < 2 ? [0, 0, 0] : [200, 100, 50]));
    expect(Array.from(shrink(r, 2, 1).data)).toEqual([0, 0, 0, 255, 200, 100, 50, 255]);
    expect(Array.from(shrink(r, 1, 1).data)).toEqual([100, 50, 25, 255]);
  });
  it("does not let see-through pixels darken their neighbours", () => {
    const r = picture(2, 1, (x) => (x ? [255, 0, 0, 255] : [0, 0, 0, 0]));
    expect(Array.from(shrink(r, 1, 1).data)).toEqual([255, 0, 0, 128]);
  });
  it("fits the longest side and keeps the shape", () => {
    expect(fitWithin(4000, 3000, 1000)).toEqual({ width: 1000, height: 750 });
    expect(fitWithin(300, 200, 1000)).toEqual({ width: 300, height: 200 });
    expect(fitWithin(300, 200, 0)).toEqual({ width: 300, height: 200 });
    expect(() => shrink(picture(2, 2, () => [0, 0, 0]), 3, 1)).toThrow();
  });
});

describe("compressors", () => {
  it("describes sizes and savings without rounding a saving up", () => {
    expect(sizeText(1023)).toBe("1023 bytes"); expect(sizeText(1536)).toBe("1.5 KB"); expect(sizeText(1048576)).toBe("1.00 MB");
    expect(savingText(1000, 400)).toBe("60% smaller"); expect(savingText(1000, 995)).toBe("under 1% smaller");
    expect(savingText(1000, 1000)).toBe("the same size"); expect(savingText(1000, 3048)).toBe("2.0 KB larger");
    expect(savingText(1000, 401)).toBe("59% smaller");
  });
  it("returns the original untouched when the result would not be smaller", async () => {
    const file = fixture("sample.jpg"), codec = fakeCodec(picture(64, 48, () => [1, 2, 3]));
    const res = good(await jpgCompress([file], { quality: 90, maxSide: 0 }, ctx(), codec)); // 64*48*0.9 = 2765 bytes > 678
    expect(res.files![0].name).toBe("sample.jpg");
    expect(res.data).toBe(file.bytes);
    expect(res.stats.note).toContain("could not be made smaller with these settings");
  });
  it("saves a smaller JPG at the typed quality and size", async () => {
    const file = fixture("compression-noise.jpg"), codec = fakeCodec(picture(1190, 1190, () => [1, 2, 3]));
    const res = good(await jpgCompress([file], { quality: 40, maxSide: 595 }, ctx(), codec));
    expect(codec.saved).toEqual([{ width: 595, mime: "image/jpeg", quality: 0.4 }]);
    expect(res.files![0].name).toBe("compression-noise-compressed.jpg");
    expect(res.stats.note).toBe("756.7 KB to 138.3 KB (81% smaller), made smaller from 1190 x 1190 to 595 x 595 pixels, JPG quality 40");
  });
  it("judges the file by its content and refuses bad settings", async () => {
    const codec = fakeCodec(picture(8, 8, () => [0, 0, 0]));
    expect(failure(await jpgCompress([fixture("quad-named-png.jpg")], { quality: 80, maxSide: 0 }, ctx(), codec)).message).toBe("quad-named-png.jpg is a PNG file, whatever its name says. This tool takes JPG. Use Image Compressor for other types.");
    expect(failure(await jpgCompress([fixture("sample.jpg")], { quality: 0, maxSide: 0 }, ctx(), codec)).message).toBe("Quality: use a number from 1 to 100.");
    expect(failure(await jpgCompress([fixture("sample.jpg")], { quality: 80, maxSide: 5 }, ctx(), codec)).message).toBe("Longest side: use a number from 16 to 20000.");
    expect(failure(await webpCompress([fixture("quad-3frames.gif")], { quality: 80, maxSide: 0 }, ctx(), codec)).code).toBe("invalid_input");
  });
  it("keeps the type or changes it as asked, and lays see-through areas over white for JPG", async () => {
    const see = picture(100, 100, (x) => (x < 50 ? [9, 9, 9, 0] : [9, 9, 9, 255]));
    const codec = fakeCodec(see), file = fixture("meta.png");
    const res = good(await anyCompress([file], { quality: 1, maxSide: 0, format: "jpg" }, ctx(), codec));
    expect(res.files![0].name).toBe("meta-compressed.jpg");
    expect(res.stats.note).toContain("see-through areas laid over white, because JPG cannot hold them");
    expect(res.stats.note).toContain("camera details and other hidden information not carried over");
    const webp = good(await anyCompress([fixture("sample.jpg")], { quality: 1, maxSide: 0, format: "webp" }, ctx(), codec));
    expect(webp.files![0].name).toBe("sample-compressed.webp");
    const same = good(await anyCompress([fixture("compression-noise.jpg")], { quality: 50, maxSide: 0, format: "same" }, ctx(), codec));
    expect(same.files![0].name).toBe("compression-noise-compressed.jpg");
  });
  it("says so plainly when changing the type makes the file larger", async () => {
    const codec = fakeCodec(picture(64, 48, () => [1, 2, 3]));
    const res = good(await webpCompress([fixture("sample.jpg")], { quality: 100, maxSide: 0 }, ctx(), codec));
    expect(res.stats.note).toContain("678 bytes to 3.0 KB (2.3 KB larger)");
  });
  it("repacks a PNG without losing a pixel, or with fewer colours when asked", async () => {
    const r = picture(120, 80, (x, y) => [x * 2, y * 3, (x + y) % 256]);
    const big = { name: "shot.png", bytes: new Uint8Array(PNG.sync.write(Object.assign(new PNG({ width: 120, height: 80 }), { data: Buffer.from(r.data) }), { deflateLevel: 0 })) };
    const codec = fakeCodec(r);
    const exact = good(await pngCompress([big], { colours: 0, maxSide: 0 }, ctx(), codec));
    expect(exact.files![0].name).toBe("shot-compressed.png");
    expect(exact.data.byteLength).toBeLessThan(big.bytes.byteLength);
    expect(Array.from(decoded(exact.data).data)).toEqual(Array.from(r.data));
    expect(exact.stats.note).toContain("every pixel kept");
    // A smooth picture packs better with every colour than with 16, so nothing is thrown away.
    const smooth = good(await pngCompress([big], { colours: 16, maxSide: 0 }, ctx(), codec));
    expect(smooth.data).toEqual(exact.data);
    expect(smooth.stats.note).toContain("reducing to 16 colours would not make this picture smaller, so every colour is kept");
    // A noisy picture does get smaller with fewer colours.
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % 256;
    const noisy = picture(120, 80, () => [rnd(), rnd(), rnd()]);
    const noisyFile = { name: "noise.png", bytes: new Uint8Array(PNG.sync.write(Object.assign(new PNG({ width: 120, height: 80 }), { data: Buffer.from(noisy.data) }))) };
    const few = good(await pngCompress([noisyFile], { colours: 16, maxSide: 0 }, ctx(), fakeCodec(noisy)));
    const back = decoded(few.data), seen = new Set<number>();
    for (let i = 0; i < back.data.length; i += 4) seen.add((back.data[i] << 16) | (back.data[i + 1] << 8) | back.data[i + 2]);
    expect(seen.size).toBeLessThanOrEqual(16);
    expect(few.data.byteLength).toBeLessThan(noisyFile.bytes.byteLength / 2);
    expect(few.stats.note).toContain("colours reduced to 16");
    expect(failure(await pngCompress([big], { colours: 300, maxSide: 0 }, ctx(), codec)).message).toBe("Colours: use a number from 2 to 256.");
  });
});

describe("hidden information in pictures", () => {
  it("reads camera, date and location from a JPG", () => {
    const m = readPictureMetadata(fixture("meta.jpg").bytes);
    const value = (label: string) => m.items.find((i) => i.label === label)?.value;
    expect(value("Camera maker")).toBe("TestCam"); expect(value("Camera model")).toBe("Model X");
    expect(value("Taken")).toBe("2024:03:05 13:45:00"); expect(value("Exposure time")).toBe("1/250 s");
    expect(value("Aperture")).toBe("f/2.8"); expect(value("ISO")).toBe("200"); expect(value("Focal length")).toBe("50 mm");
    expect(value("Where it was taken")).toBe("48.858200, -2.294500 (latitude, longitude)"); expect(value("Altitude")).toBe("35 m");
    expect(value("Comment")).toBe("shot for the audit"); expect(value("Artist")).toBe("Ana Writer");
    expect(m.orientation).toBe(6);
    expect(m.location!.latitude).toBeCloseTo(48.8582, 6); expect(m.location!.longitude).toBeCloseTo(-2.2945, 6);
  });
  it("reads the same from PNG and WebP, including PNG text notes", () => {
    const png = readPictureMetadata(fixture("meta.png").bytes), webp = readPictureMetadata(fixture("meta.webp").bytes);
    expect(png.items.find((i) => i.label === "Text note: Author")?.value).toBe("Ana Writer");
    expect(png.blocks.map((b) => b.name)).toContain("XMP (editing history and descriptions)");
    expect(png.location).not.toBeNull(); expect(webp.location).not.toBeNull();
    expect(webp.items.find((i) => i.label === "Camera model")?.value).toBe("Model X");
  });
  it("ignores broken EXIF instead of guessing", () => {
    expect(readExif(new Uint8Array([1, 2, 3]))).toEqual({ items: [], location: null, orientation: null });
    expect(readExif(new Uint8Array([0x49, 0x49, 0x2a, 0, 0xff, 0xff, 0xff, 0x7f]))).toEqual({ items: [], location: null, orientation: null });
    expect(readExif(orientationExif(8)).orientation).toBe(8);
    expect(readPictureMetadata(new TextEncoder().encode("not a picture")).readable).toBe(false);
  });
  it("removes everything but the picture, the colour profile and the right-way-up marker", () => {
    for (const name of ["meta.jpg", "meta.png", "meta.webp"]) {
      const before = fixture(name).bytes, done = stripPictureMetadata(before)!;
      const after = readPictureMetadata(done.bytes);
      expect(after.location, name).toBeNull();
      expect(after.items.filter((i) => i.label !== "Stored turn marker"), name).toEqual([]);
      expect(done.hadLocation, name).toBe(true);
      expect(done.bytes.byteLength, name).toBeLessThan(before.byteLength);
      expect(stripPictureMetadata(done.bytes)!.bytes, name).toEqual(done.bytes); // cleaning twice changes nothing
    }
    expect(readPictureMetadata(stripPictureMetadata(fixture("meta.jpg").bytes)!.bytes).orientation).toBe(6);
    expect(readPictureMetadata(stripPictureMetadata(fixture("meta.png").bytes)!.bytes).orientation).toBeNull(); // 1 means upright: nothing to keep
  });
  it("leaves the picture data byte for byte", () => {
    const before = fixture("meta.png").bytes, after = stripPictureMetadata(before)!.bytes;
    expect(Array.from(decoded(after).data)).toEqual(Array.from(decoded(before).data));
    const plain = fixture("sample.jpg").bytes;
    expect(stripPictureMetadata(plain)!.bytes).toEqual(plain);
  });
  it("cleans through the tool and names what was removed", async () => {
    const res = good(await clean([fixture("meta.jpg")], {}, ctx()));
    expect(res.files![0].name).toBe("meta-clean.jpg");
    expect(res.stats.note).toBe("2 blocks of hidden information removed (414 bytes): EXIF (camera details, dates, location); Comment, the location where it was taken is gone, the right-way-up marker is kept so the picture is not shown sideways, the picture itself is untouched");
    const none = good(await clean([fixture("sample.png")], {}, ctx()));
    expect(none.stats.note).toContain("no hidden information was found");
    expect(failure(await clean([fixture("quad.bmp")], {}, ctx())).message).toBe("quad.bmp is a BMP file. This tool cleans JPG, PNG and WebP files, judged by their content.");
  });
  it("shows the findings as a table with the location first", async () => {
    const res = good(await view([fixture("meta.jpg")], {}, ctx()));
    const rows = Object.fromEntries(res.report!.rows);
    expect(res.report!.rows[3][0]).toBe("Location: Where it was taken");
    expect(rows["Camera: Camera model"]).toBe("Model X");
    expect(rows["Stored block: EXIF (camera details, dates, location)"]).toBe("392 bytes");
    expect(res.stats.note).toBe("meta.jpg holds the place where it was taken, plus 12 other details. Remove Image Metadata takes them out.");
    expect(good(await view([fixture("sample.png")], {}, ctx())).stats.note).toBe("sample.png holds no hidden information this tool can find.");
    expect(good(await view([fixture("sideways.jpg")], {}, ctx())).stats.note).toBe("sideways.jpg holds only its right-way-up marker.");
    expect(good(await view([fixture("quad.bmp")], {}, ctx())).stats.note).toContain("hidden information is read for JPG, PNG and WebP files only");
  });
});

describe("Image Color Palette", () => {
  it("lists exact colours with their share and skips see-through pixels", async () => {
    const r = picture(10, 10, (x, y) => (y < 5 ? [255, 0, 0] : x < 4 ? [0, 0, 255] : x < 8 ? [0, 128, 0] : [7, 7, 7, 0]));
    const found = palette(r, 8);
    expect(found.exact).toBe(true); expect(found.visible).toBe(90);
    expect(found.list.map((c) => [c.hex, c.pixels])).toEqual([["#FF0000", 50], ["#0000FF", 20], ["#008000", 20]]);
    const res = good(await paletteRun([{ name: "flag.png", bytes: new Uint8Array(1) }], { colours: 8 }, ctx(), fakeCodec(r)));
    expect(res.report!.rows[0]).toEqual(["#FF0000", "rgb(255, 0, 0)", "55.55%", "50"]);
    expect(res.stats.note).toBe("flag.png has 3 colours in all; each is listed exactly.");
  });
  it("groups a picture with many colours into the number asked for", async () => {
    const r = picture(64, 64, (x, y) => [x * 4, y * 4, 128]);
    const res = good(await paletteRun([{ name: "g.png", bytes: new Uint8Array(1) }], { colours: 5 }, ctx(), fakeCodec(r)));
    expect(res.report!.rows).toHaveLength(5);
    expect(res.report!.rows.reduce((n, row) => n + Number(row[3].replace(/,/g, "")), 0)).toBe(4096);
    expect(res.stats.note).toContain("may not match any single pixel exactly");
    expect(failure(await paletteRun([{ name: "g.png", bytes: new Uint8Array(1) }], { colours: 1 }, ctx(), fakeCodec(r))).message).toBe("Number of colours: use a number from 2 to 32.");
  });
});
