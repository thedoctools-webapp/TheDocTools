import { describe, expect, it } from "vitest";
import { silentLogger, type EngineContext, type FileInput } from "../types";
import { addBorder, alphaReport, flatten, flip, makeRaster, type PixelCodec, type Raster } from "./pixelImage";
import { endingFits, sniffPicture } from "./pictureSniff";
import { shareText, sizeWithBytes } from "./pictureReport";
import { encodeBmp, encodeGif } from "./pictureFiles";
import { run as pngToJpg } from "../png-to-jpg/engine";
import { run as jpgToPng } from "../jpg-to-png/engine";
import { run as pngToWebp } from "../png-to-webp/engine";
import { run as gifToJpg } from "../gif-to-jpg/engine";
import { run as bmpToPng } from "../bmp-to-png/engine";
import { apply as rotate, run as runRotate } from "../image-rotator/engine";
import { apply as flipApply } from "../image-flipper/engine";
import { apply as border, run as runBorder } from "../image-border/engine";
import { run as runAlpha } from "../image-transparency-checker/engine";
import { run as runDetect } from "../image-format-detector/engine";
import { printSize, run as runDpi } from "../image-dpi-checker/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const picture = (rows: number[][][]): Raster => {
  const r = makeRaster(rows[0].length, rows.length);
  rows.forEach((row, y) => row.forEach((p, x) => r.data.set([p[0], p[1], p[2], p[3] ?? 255], (y * r.width + x) * 4)));
  return r;
};
const pixels = (r: Raster) => Array.from({ length: r.width * r.height }, (_, i) => Array.from(r.data.subarray(i * 4, i * 4 + 4)));
/** Stand-in for the browser: "decodes" to a fixed picture and "encodes" as type letter, quality, width, height, pixels. */
const codecFor = (raster: Raster): PixelCodec => ({
  decode: async () => raster,
  encode: async (r, mime, q) => new Uint8Array([mime.charCodeAt(6), Math.round((q ?? 0) * 100), r.width, r.height, ...r.data]),
});
const A = [10, 20, 30], B = [40, 50, 60], C = [70, 80, 90], D = [100, 110, 120];
const be32 = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const chunk = (name: string, body: number[]) => [...be32(body.length), ...Array.from(name, (c) => c.charCodeAt(0)), ...body, 0, 0, 0, 0];
const SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
/** A PNG header only (no pixel data): enough for the signature, size and blocks that come before the pixels. */
const pngHead = (w: number, h: number, colourType = 6, extra: number[] = []) => new Uint8Array([...SIG, ...chunk("IHDR", [...be32(w), ...be32(h), 8, colourType, 0, 0, 0]), ...extra, ...chunk("IDAT", [0])]);
/** A JPG header only: JFIF density, optional EXIF turn note, then the frame header with the size. */
const jpgHead = (w: number, h: number, o: { unit?: number; x?: number; y?: number; orientation?: number } = {}) => {
  const jfif = [0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, o.unit ?? 0, (o.x ?? 1) >> 8, (o.x ?? 1) & 255, (o.y ?? 1) >> 8, (o.y ?? 1) & 255, 0, 0];
  const exif = o.orientation ? [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o.orientation, 0, 0, 0, 0, 0, 0] : [];
  return new Uint8Array([0xff, 0xd8, ...jfif, ...exif, 0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0, 0xff, 0xd9]);
};
const file = (name: string, bytes: Uint8Array): FileInput[] => [{ name, bytes }];
const failure = (res: Awaited<ReturnType<typeof runDetect>>) => ("error" in res ? res.error : undefined);
const rowsOf = (res: Awaited<ReturnType<typeof runDetect>>) => (res.ok ? Object.fromEntries(res.report!.rows) : {});

describe("reading the real type of a picture file", () => {
  it("reads type, size and see-through flag from a PNG header", () => {
    expect(sniffPicture(pngHead(640, 480))).toMatchObject({ type: "png", label: "PNG", width: 640, height: 480, alpha: true, animated: false });
    expect(sniffPicture(pngHead(3, 2, 2))).toMatchObject({ alpha: false });
    // A palette or plain-colour PNG is see-through when it carries a tRNS block.
    expect(sniffPicture(pngHead(3, 2, 3, chunk("tRNS", [0])))).toMatchObject({ alpha: true });
    expect(sniffPicture(pngHead(3, 2, 6, chunk("acTL", [...be32(5), ...be32(0)])))).toMatchObject({ animated: true, frames: 5 });
  });
  it("needs the whole PNG signature, not just its first two bytes", () => {
    expect(sniffPicture(new Uint8Array([0x89, 0x50, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).type).toBe("unknown");
  });
  it("reads size and the stored turn note from a JPG", () => {
    expect(sniffPicture(jpgHead(4000, 3000, { orientation: 6 }))).toMatchObject({ type: "jpeg", width: 4000, height: 3000, orientation: 6, alpha: false });
    expect(sniffPicture(jpgHead(10, 20)).orientation).toBeUndefined();
  });
  it("counts GIF frames and reads GIF and BMP files this app writes itself", () => {
    const one = picture([[A, B], [C, D]]);
    expect(sniffPicture(encodeGif(one).bytes)).toMatchObject({ type: "gif", width: 2, height: 2, frames: 1, animated: false });
    expect(sniffPicture(encodeBmp(one))).toMatchObject({ type: "bmp", width: 2, height: 2 });
    // Two image blocks after a 2-colour table: header, table, then twice (descriptor, code size, one data block, end).
    const frame = [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x4c, 0x01, 0];
    const two = new Uint8Array([...Array.from("GIF89a", (c) => c.charCodeAt(0)), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255, 0x21, 0xf9, 4, 1, 0, 0, 0, 0, ...frame, ...frame, 0x3b]);
    expect(sniffPicture(two)).toMatchObject({ frames: 2, animated: true, alpha: true });
  });
  it("tells WebP from other RIFF files and reads its flags", () => {
    const riff = (kind: string, body: number[]) => new Uint8Array([...Array.from("RIFF", (c) => c.charCodeAt(0)), 0, 0, 0, 0, ...Array.from(kind, (c) => c.charCodeAt(0)), ...body]);
    const vp8x = [...Array.from("VP8X", (c) => c.charCodeAt(0)), 10, 0, 0, 0, 0x12, 0, 0, 0, 99, 0, 0, 49, 0, 0];
    expect(sniffPicture(riff("WEBP", vp8x))).toMatchObject({ type: "webp", width: 100, height: 50, alpha: true, animated: true });
    expect(sniffPicture(riff("WAVE", vp8x)).type).toBe("unknown");
  });
  it("recognises HEIC, AVIF, TIFF, ICO, PSD and SVG, and nothing in plain text or a PDF", () => {
    const ftyp = (brand: string) => new Uint8Array([0, 0, 0, 16, ...Array.from(`ftyp${brand}`, (c) => c.charCodeAt(0)), 0, 0, 0, 0]);
    expect(sniffPicture(ftyp("heic")).type).toBe("heic");
    expect(sniffPicture(ftyp("avif")).type).toBe("avif");
    expect(sniffPicture(ftyp("isom")).type).toBe("unknown");
    expect(sniffPicture(new Uint8Array([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 2, 0, 0, 1, 3, 0, 1, 0, 0, 0, 0x20, 3, 0, 0, 1, 1, 3, 0, 1, 0, 0, 0, 0x58, 2, 0, 0]))).toMatchObject({ type: "tiff", width: 800, height: 600 });
    expect(sniffPicture(new Uint8Array([0, 0, 1, 0, 2, 0, 16, 16, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toMatchObject({ type: "ico", width: 16, height: 16, frames: 2 });
    expect(sniffPicture(new TextEncoder().encode("8BPS")).type).toBe("psd");
    const svg = (s: string) => sniffPicture(new TextEncoder().encode(s)).type;
    expect(svg('<?xml version="1.0"?>\n<!-- made by hand -->\n<!DOCTYPE svg>\n<svg xmlns="http://www.w3.org/2000/svg"/>')).toBe("svg");
    expect(svg("\uFEFF  <svg>")).toBe("svg");
    expect(svg("<html><body><svg></svg></body></html>")).toBe("unknown");
    expect(svg("A note that mentions <svg> tags")).toBe("unknown");
    expect(svg("%PDF-1.7")).toBe("unknown");
    expect(sniffPicture(new Uint8Array(0)).type).toBe("unknown");
    // "BM" alone is two ordinary letters; a BMP also needs a valid header size.
    expect(svg("BMW cars are made in Germany, among other places")).toBe("unknown");
  });
  it("compares the name ending with the real type", () => {
    const found = sniffPicture(jpgHead(1, 1));
    expect(endingFits("photo.JPEG", found)).toBe(true);
    expect(endingFits("photo.png", found)).toBe(false);
    expect(endingFits("photo", found)).toBe(false);
  });
});

describe("format detector", () => {
  it("reports a PNG named .jpg as a PNG whose name does not match", async () => {
    const res = await runDetect(file("holiday.jpg", pngHead(640, 480)), {}, ctx());
    const rows = rowsOf(res);
    expect(rows["Real file type"]).toBe("PNG");
    expect(rows["Does the name match the content"]).toBe("No: the name ends in .jpg but the content is PNG");
    expect(rows["Pixel size stored in the file"]).toBe("640 x 480");
    expect(rows["MIME type"]).toBe("image/png");
    expect(rows["First bytes"].startsWith("89 50 4E 47 0D 0A 1A 0A")).toBe(true);
    expect(res.ok && res.stats.note).toBe("holiday.jpg is really a PNG file. Its name does not match.");
  });
  it("reports an unknown file as a result, without inventing a type from its name", async () => {
    const res = await runDetect(file("report.png", new TextEncoder().encode("%PDF-1.7 hello")), {}, ctx());
    const rows = rowsOf(res);
    expect(rows["Real file type"]).toBe("Unknown: not a picture type this tool recognises");
    expect(rows["MIME type"]).toBeUndefined();
    expect(rows["File size"]).toBe("14 bytes");
  });
  it("writes sizes on the 1,024 basis with the exact byte count", () => {
    expect(sizeWithBytes(1023)).toBe("1,023 bytes");
    expect(sizeWithBytes(1536)).toBe("1.5 KB (1,536 bytes)");
    expect(sizeWithBytes(1048576)).toBe("1.00 MB (1,048,576 bytes)");
  });
});

describe("converters", () => {
  const png = pngHead(2, 1);
  it("lays see-through pixels over the typed colour for JPG and says how many", async () => {
    const src = picture([[[200, 0, 0, 255], [200, 0, 0, 0], [200, 100, 0, 51]]]);
    const res = await pngToJpg(file("logo.png", png), { quality: 80, background: "#0000ff" }, ctx(), codecFor(src));
    expect(res.ok && res.files?.[0].name).toBe("logo.jpg");
    expect(res.ok && res.files?.[0].mime).toBe("image/jpeg");
    // type letter "j", quality 80, 3 x 1, then pixels: solid kept, clear becomes blue, 20% opaque mixes 1 part picture to 4 parts blue.
    expect(res.ok && Array.from(res.data)).toEqual([106, 80, 3, 1, 200, 0, 0, 255, 0, 0, 255, 255, 40, 20, 204, 255]);
    expect(res.ok && res.stats.note).toBe("PNG to JPG, 3 x 1, 2 see-through pixels laid over #0000ff, quality 80");
  });
  it("refuses a file that is not the named type, whatever it is called", async () => {
    const res = await pngToJpg(file("photo.png", jpgHead(4, 4)), { quality: 92, background: "#fff" }, ctx(), codecFor(picture([[A]])));
    expect(res).toEqual({ ok: false, error: { code: "invalid_input", message: "photo.png is a JPG file, not a PNG, whatever its name says. It is already the type this tool makes." } });
    const other = await jpgToPng(file("photo.jpg", encodeGif(picture([[A]])).bytes), { quality: 92, background: "#fff" }, ctx(), codecFor(picture([[A]])));
    expect(failure(other)?.message).toBe("photo.jpg is a GIF file, not a JPG, whatever its name says. Use Image Converter for other types.");
    const text = await bmpToPng(file("a.bmp", new TextEncoder().encode("BM is not enough")), { quality: 92, background: "#fff" }, ctx(), codecFor(picture([[A]])));
    expect(failure(text)?.code).toBe("invalid_input");
  });
  it("refuses a quality outside 1 to 100, an unreadable colour and a see-through background", async () => {
    const run = (o: { quality: number; background: string }) => pngToJpg(file("a.png", png), o, ctx(), codecFor(picture([[A]])));
    for (const o of [{ quality: 0, background: "#fff" }, { quality: 101, background: "#fff" }, { quality: 92, background: "whiteish" }, { quality: 92, background: "#ffffff80" }]) {
      const res = await run(o);
      expect(failure(res)?.code).toBe("invalid_input");
    }
  });
  it("keeps see-through areas for PNG and WebP and passes the WebP quality on", async () => {
    const src = picture([[[1, 2, 3, 0], [4, 5, 6, 255]]]);
    const webp = await pngToWebp(file("a.png", png), { quality: 75, background: "ignored" }, ctx(), codecFor(src));
    expect(webp.ok && Array.from(webp.data)).toEqual([119, 75, 2, 1, 1, 2, 3, 0, 4, 5, 6, 255]);
    expect(webp.ok && webp.files?.[0]).toMatchObject({ name: "a.webp", mime: "image/webp" });
    expect(webp.ok && webp.stats.note).toBe("PNG to WebP, 2 x 1, see-through areas kept, quality 75");
    const exact = await bmpToPng(file("scan.bmp", encodeBmp(src)), { quality: 1, background: "" }, ctx(), codecFor(src));
    expect(exact.ok && exact.files?.[0]).toMatchObject({ name: "scan.png", mime: "image/png" });
  });
  it("says when only the first frame of an animated GIF was saved", async () => {
    const frame = [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x4c, 0x01, 0];
    const two = new Uint8Array([...Array.from("GIF89a", (c) => c.charCodeAt(0)), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255, ...frame, ...frame, ...frame, 0x3b]);
    const res = await gifToJpg(file("dance.gif", two), { quality: 92, background: "white" }, ctx(), codecFor(picture([[A]])));
    expect(res.ok && res.stats.note).toBe("GIF to JPG, 1 x 1, quality 92, animated file: only the first frame of 3 was converted");
  });
});

describe("rotate, flip and border", () => {
  const src = picture([[A, B], [C, D]]);
  it("turns right, left and upside down without changing a pixel", () => {
    expect(pixels(rotate(src, { turn: "90", saveAs: "auto" })).map((p) => p[0])).toEqual([70, 10, 100, 40]);
    expect(pixels(rotate(src, { turn: "270", saveAs: "auto" })).map((p) => p[0])).toEqual([40, 100, 10, 70]);
    expect(pixels(rotate(src, { turn: "180", saveAs: "auto" })).map((p) => p[0])).toEqual([100, 70, 40, 10]);
    const wide = rotate(picture([[A, B, C]]), { turn: "90", saveAs: "auto" });
    expect([wide.width, wide.height]).toEqual([1, 3]);
    expect(() => rotate(src, { turn: "45" as never, saveAs: "auto" })).toThrow("Choose a turn");
  });
  it("keeps a JPG a JPG when turned and names the result", async () => {
    const res = await runRotate(file("IMG_1.JPG", jpgHead(2, 2)), { turn: "90", saveAs: "auto" }, ctx(), codecFor(src));
    expect(res.ok && res.files?.[0]).toMatchObject({ name: "IMG_1-rotated.jpg", mime: "image/jpeg" });
    expect(res.ok && res.stats.note).toBe("turned a quarter turn right, 2 x 2 to 2 x 2");
  });
  it("mirrors left to right, top to bottom, and both as a half turn", () => {
    expect(pixels(flipApply(src, { way: "horizontal", saveAs: "auto" })).map((p) => p[0])).toEqual([40, 10, 100, 70]);
    expect(pixels(flipApply(src, { way: "vertical", saveAs: "auto" })).map((p) => p[0])).toEqual([70, 100, 10, 40]);
    expect(pixels(flip(src, "both"))).toEqual(pixels(rotate(src, { turn: "180", saveAs: "auto" })));
    expect(pixels(flip(flip(src, "horizontal"), "horizontal"))).toEqual(pixels(src));
  });
  it("adds the border outside the picture in the typed colour", () => {
    const out = border(picture([[A]]), { width: 2, color: "rgb(255 0 0 / 50%)", saveAs: "png" });
    expect([out.width, out.height]).toEqual([5, 5]);
    expect(pixels(out)[0]).toEqual([255, 0, 0, 128]);
    expect(pixels(out)[12]).toEqual([10, 20, 30, 255]);
    expect(pixels(out).filter((p) => p[0] === 255).length).toBe(24);
    expect(pixels(addBorder(src, 1, { r: 1, g: 2, b: 3, a: 1 }))[5]).toEqual([10, 20, 30, 255]);
  });
  it("shrinks the border with the preview but never below one pixel", () => {
    expect(border(picture([[A]]), { width: 20, color: "black", saveAs: "auto" }, 0.5).width).toBe(21);
    expect(border(picture([[A]]), { width: 3, color: "black", saveAs: "auto" }, 0.1).width).toBe(3);
  });
  it("refuses a mistyped colour, a width out of range and a result past the size limit", async () => {
    expect(() => border(src, { width: 5, color: "blak", saveAs: "auto" })).toThrow();
    expect(() => border(src, { width: 0, color: "black", saveAs: "auto" })).toThrow("Border width");
    expect(() => border(src, { width: 2.5, color: "black", saveAs: "auto" })).toThrow();
    const big = { width: 6000, height: 6000, data: new Uint8ClampedArray(0) } as Raster;
    expect(() => addBorder(big, 200, { r: 0, g: 0, b: 0, a: 1 })).toThrow("6400 x 6400");
    const res = await runBorder(file("a.png", pngHead(2, 2)), { width: 5, color: "blak", saveAs: "auto" }, ctx(), codecFor(src));
    expect(failure(res)?.code).toBe("invalid_input");
  });
});

describe("transparency checker", () => {
  it("counts fully and partly see-through pixels and finds the visible area", async () => {
    const T = [0, 0, 0, 0];
    const src = picture([[T, T, T, T], [T, [9, 9, 9, 255], [9, 9, 9, 100], T], [T, T, T, T]]);
    expect(alphaReport(src)).toEqual({ total: 12, clear: 10, partly: 1, solid: 1, lowest: 0, box: { left: 1, top: 1, width: 2, height: 1 } });
    const res = await runAlpha(file("logo.png", pngHead(4, 3)), {}, ctx(), codecFor(src));
    const rows = rowsOf(res);
    expect(rows["See-through areas"]).toBe("Yes");
    expect(rows["Fully see-through pixels"]).toBe("10 (83.33%)");
    expect(rows["Partly see-through pixels"]).toBe("1 (8.33%)");
    expect(rows["Area that holds everything visible"]).toBe("2 x 1 pixels, starting 1 from the left and 1 from the top");
    expect(res.ok && res.stats.note).toBe("This picture has see-through areas: 11 of 12 pixels.");
  });
  it("says a solid picture has none and that JPG cannot hold any", async () => {
    const res = await runAlpha(file("photo.jpg", jpgHead(2, 2)), {}, ctx(), codecFor(picture([[A, B], [C, D]])));
    const rows = rowsOf(res);
    expect(rows["See-through areas"]).toBe("No");
    expect(rows["Can this type hold see-through areas"]).toBe("No");
    expect(rows["Lowest opacity found"]).toBe("255 of 255");
    expect(rows["Solid pixels"]).toBe("4 (100%)");
  });
  it("never rounds a real count to 0% or up to 100%", () => {
    expect(shareText(1, 40_000_000)).toBe("under 0.01%");
    expect(shareText(39_999_999, 40_000_000)).toBe("99.99%");
    expect(shareText(0, 10)).toBe("0%");
    expect(shareText(10, 10)).toBe("100%");
    expect(flatten(picture([[[100, 100, 100, 0]]]), { r: 1, g: 2, b: 3 })).toMatchObject({ filled: 1 });
  });
});

describe("DPI checker", () => {
  it("reads the stored DPI and works out the print size", async () => {
    const res = await runDpi(file("print.jpg", jpgHead(3000, 2400, { unit: 1, x: 300, y: 300 })), { printDpi: 150 }, ctx());
    const rows = rowsOf(res);
    expect(rows["Horizontal DPI"]).toBe("300");
    expect(rows["Where the DPI is stored"]).toBe("JFIF block of the JPG");
    expect(rows["Print size at the stored DPI"]).toBe("10.00 x 8.00 in (25.40 x 20.32 cm)");
    expect(rows["Print size at 150 DPI"]).toBe("20.00 x 16.00 in (50.80 x 40.64 cm)");
    expect(printSize(600, 300, 300, 150)).toBe("2.00 x 2.00 in (5.08 x 5.08 cm)");
  });
  it("converts dots per centimetre and PNG dots per metre", async () => {
    const cm = rowsOf(await runDpi(file("a.jpg", jpgHead(100, 100, { unit: 2, x: 100, y: 100 })), { printDpi: 300 }, ctx()));
    expect(cm["Horizontal DPI"]).toBe("254");
    const phys = chunk("pHYs", [...be32(11811), ...be32(11811), 1]);
    const png = rowsOf(await runDpi(file("a.png", pngHead(600, 600, 6, phys)), { printDpi: 300 }, ctx()));
    expect(png["Horizontal DPI"]).toBe("300");
    expect(png["Where the DPI is stored"]).toBe("pHYs block of the PNG");
  });
  it("assumes nothing when the file stores no DPI", async () => {
    // JFIF unit 0 gives only a pixel shape, not a DPI.
    const res = await runDpi(file("web.jpg", jpgHead(800, 600, { unit: 0, x: 72, y: 72 })), { printDpi: 300 }, ctx());
    const rows = rowsOf(res);
    expect(rows["Horizontal DPI"]).toBe("Not stored in this file");
    expect(rows["Print size at the stored DPI"]).toBe("Unknown: no DPI is stored");
    expect(rows["Print size at 300 DPI"]).toBe("2.67 x 2.00 in (6.77 x 5.08 cm)");
    expect(res.ok && res.stats.note).toBe("web.jpg stores no DPI. Nothing is assumed.");
  });
  it("uses the size as seen for a photo stored on its side", async () => {
    const rows = rowsOf(await runDpi(file("tall.jpg", jpgHead(4000, 3000, { unit: 1, x: 200, y: 100, orientation: 6 })), { printDpi: 300 }, ctx()));
    expect(rows["Pixel size"]).toBe("3000 x 4000 (as seen, after the stored turn)");
    expect(rows["Horizontal DPI"]).toBe("100");
    expect(rows["Print size at the stored DPI"]).toBe("30.00 x 20.00 in (76.20 x 50.80 cm)");
  });
  it("refuses other types and a print DPI out of range", async () => {
    const gif = await runDpi(file("a.png", encodeGif(picture([[A]])).bytes), { printDpi: 300 }, ctx());
    expect(gif).toEqual({ ok: false, error: { code: "invalid_input", message: "a.png is a GIF file. This tool reads the DPI of JPG and PNG files only." } });
    const bad = await runDpi(file("a.jpg", jpgHead(1, 1)), { printDpi: 0 }, ctx());
    expect(failure(bad)?.code).toBe("invalid_input");
  });
});

describe("choosing the saved type from the content", () => {
  it("saves a PNG named .jpg as PNG, so its see-through areas are not lost", async () => {
    const src = picture([[[1, 2, 3, 0]]]);
    const png = await runRotate(file("logo.jpg", pngHead(1, 1)), { turn: "180", saveAs: "auto" }, ctx(), codecFor(src));
    expect(png.ok && png.files?.[0]).toMatchObject({ name: "logo-rotated.png", mime: "image/png" });
    const jpg = await runRotate(file("photo.png", jpgHead(1, 1)), { turn: "180", saveAs: "auto" }, ctx(), codecFor(src));
    expect(jpg.ok && jpg.files?.[0]).toMatchObject({ name: "photo-rotated.jpg", mime: "image/jpeg" });
  });
});
