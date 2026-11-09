// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFNumber, PDFHexString, PDFArray, PDFDict } from "pdf-lib";
import { zlibSync, unzlibSync } from "fflate";
import { run, cmykToRgb } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });

function jpeg(w: number, h: number) {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 0xff, w >> 8, w & 0xff, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9]);
}

/** Reads a PNG back: header fields, palette and unfiltered pixel rows (writer uses filter 0). */
function readPng(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset);
  let o = 8; let w = 0, h = 0, depth = 0, type = 0; let pal: Uint8Array | undefined; const idat: Uint8Array[] = [];
  while (o < b.length) {
    const len = v.getUint32(o); const t = String.fromCharCode(...b.subarray(o + 4, o + 8)); const d = b.subarray(o + 8, o + 8 + len);
    if (t === "IHDR") { w = v.getUint32(o + 8); h = v.getUint32(o + 12); depth = b[o + 16]; type = b[o + 17]; }
    if (t === "PLTE") pal = d;
    if (t === "IDAT") idat.push(d);
    o += 12 + len;
  }
  const raw = unzlibSync(idat[0]);
  const rb = raw.length / h - 1;
  const rows = Array.from({ length: h }, (_, y) => raw.subarray(y * (rb + 1) + 1, (y + 1) * (rb + 1)));
  return { w, h, depth, type, pal, rows };
}

/** Puts a raw picture stream on a page and draws it, returning the PDF. */
async function pdfWithRaw(dicts: Record<string, unknown>[], pixels: Uint8Array[], pages = 1) {
  const doc = await PDFDocument.create();
  const refs = dicts.map((d, i) => doc.context.register(doc.context.flateStream(pixels[i], { Type: "XObject", Subtype: "Image", ...d })));
  for (let p = 0; p < pages; p++) {
    const page = doc.addPage([200, 200]);
    refs.forEach((r, i) => page.node.setXObject(PDFName.of(`Im${i}`), r));
  }
  return doc.save();
}

describe("extract-images-pdf engine", () => {
  it("copies JPG photos byte for byte and names them by page", async () => {
    const doc = await PDFDocument.create();
    const j1 = jpeg(300, 200), j2 = jpeg(120, 90);
    const a = await doc.embedJpg(j1), b = await doc.embedJpg(j2);
    doc.addPage([200, 200]).drawImage(a, { x: 0, y: 0, width: 50, height: 50 });
    for (let i = 0; i < 9; i++) doc.addPage([200, 200]);
    doc.getPage(9).drawImage(b, { x: 0, y: 0, width: 50, height: 50 });
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { pages: "all", minPx: 24 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(res.files!.map((f) => f.name)).toEqual(["page01_image1.jpg", "page10_image1.jpg"]);
    expect([...res.files![0].data]).toEqual([...j1]);
    expect(res.files![1].mime).toBe("image/jpeg");
  });

  it("saves a PNG with its see-through parts", async () => {
    const doc = await PDFDocument.create();
    const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
    const img = await doc.embedPng(png);
    doc.addPage([100, 100]).drawImage(img, { x: 0, y: 0, width: 10, height: 10 });
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { pages: "all", minPx: 0 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const p = readPng(res.files![0].data);
    expect(p.type).toBe(6);
    expect(p.w).toBe(1);
    expect(p.rows[0][3]).toBeLessThan(255); // the source pixel is partly see-through
  });

  it("keeps palette pictures and converts CMYK to RGB", async () => {
    const lookup = PDFHexString.of("ff0000" + "0000ff");
    const pdf = await pdfWithRaw(
      [
        { Width: 8, Height: 1, BitsPerComponent: 1, ColorSpace: ["Indexed", "DeviceRGB", 1, lookup] },
        { Width: 2, Height: 1, BitsPerComponent: 8, ColorSpace: "DeviceCMYK" },
      ],
      [new Uint8Array([0b10100000]), new Uint8Array([0, 0, 0, 0, 0, 255, 255, 0])],
    );
    const res = await run([{ name: "a.pdf", bytes: pdf }], { pages: "all", minPx: 0 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const pal = readPng(res.files![0].data);
    expect([pal.type, pal.depth]).toEqual([3, 1]);
    expect([...pal.pal!]).toEqual([255, 0, 0, 0, 0, 255]);
    expect(pal.rows[0][0]).toBe(0b10100000);
    const rgb = readPng(res.files![1].data);
    expect([...rgb.rows[0]]).toEqual([255, 255, 255, ...cmykToRgb(0, 255, 255, 0)]);
  });

  it("undoes PNG-style row prediction", async () => {
    // 2x2 gray, rows "Sub" filtered: [10, +5] and "Up" filtered: [+1, +1]
    const predicted = new Uint8Array([1, 10, 5, 2, 1, 1]);
    const doc = await PDFDocument.create();
    const s = doc.context.stream(zlibSync(predicted), {
      Type: "XObject", Subtype: "Image", Width: 2, Height: 2, BitsPerComponent: 8, ColorSpace: "DeviceGray",
      Filter: "FlateDecode", DecodeParms: { Predictor: 15, Colors: 1, BitsPerComponent: 8, Columns: 2 },
    });
    doc.addPage([100, 100]).node.setXObject(PDFName.of("Im0"), doc.context.register(s));
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { pages: "all", minPx: 0 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const p = readPng(res.files![0].data);
    expect(p.rows.map((r) => [...r])).toEqual([[10, 15], [11, 16]]);
  });

  it("saves a picture used on many pages once, finds pictures inside reused drawings, and honours page choice", async () => {
    const doc = await PDFDocument.create();
    const img = await doc.embedJpg(jpeg(64, 64));
    await img.embed();
    const res0 = new PDFDict(new Map(), doc.context);
    const xo = doc.context.obj({ Im0: img.ref });
    res0.set(PDFName.of("XObject"), xo);
    const form = doc.context.register(doc.context.stream("q Q", { Type: "XObject", Subtype: "Form", BBox: [0, 0, 10, 10], Resources: res0 }));
    for (let i = 0; i < 3; i++) doc.addPage([100, 100]).node.setXObject(PDFName.of("Fm0"), form);
    const bytes = await doc.save();
    const all = await run([{ name: "a.pdf", bytes }], { pages: "all", minPx: 24 }, ctx());
    if ("error" in all) throw new Error(all.error.message);
    expect(all.files!.map((f) => f.name)).toEqual(["page1_image1.jpg"]);
    const some = await run([{ name: "a.pdf", bytes }], { pages: "some", range: "3" }, ctx());
    if ("error" in some) throw new Error(some.error.message);
    expect(some.files!.map((f) => f.name)).toEqual(["page3_image1.jpg"]);
  });

  it("skips tiny pictures and explains formats it can't save", async () => {
    const pdf = await pdfWithRaw([{ Width: 4, Height: 4, BitsPerComponent: 8, ColorSpace: "DeviceGray" }], [new Uint8Array(16)]);
    const tiny = await run([{ name: "a.pdf", bytes: pdf }], { pages: "all", minPx: 24 }, ctx());
    expect("error" in tiny && tiny.error.code).toBe("invalid_input");
    expect("error" in tiny && tiny.error.message).toMatch(/smaller than 24 px/);

    const doc = await PDFDocument.create();
    const fax = doc.context.stream(new Uint8Array([0]), { Type: "XObject", Subtype: "Image", Width: 100, Height: 100, BitsPerComponent: 1, ColorSpace: "DeviceGray", Filter: "CCITTFaxDecode" });
    doc.addPage([100, 100]).node.setXObject(PDFName.of("Im0"), doc.context.register(fax));
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { pages: "all", minPx: 0 }, ctx());
    expect("error" in res && res.error.message).toMatch(/fax/);
  });

  it("tells the visitor when a PDF has no pictures", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([100, 100]).drawText("Hello");
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { pages: "all", minPx: 24 }, ctx());
    expect("error" in res && res.error.message).toMatch(/No pictures were found.*PDF to JPG/);
  });
});

// keep imports used
void PDFNumber; void PDFArray;
