// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import JSZip from "jszip";
import { PNG } from "pngjs";
import type { EngineContext, EngineResult, EngineSuccess, FileInput } from "../types";
import { silentLogger } from "../types";
import { makeRaster, type PixelCodec, type Raster } from "./pixelImage";
import { sniffPicture } from "./pictureSniff";
import { run as wordCompress } from "../word-compressor/engine";
import { run as pptCompress } from "../ppt-compressor/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const good = (res: EngineResult): EngineSuccess => { if ("error" in res) throw new Error(`expected success, got: ${res.error.message}`); return res; };
const failure = (res: EngineResult) => { if (!("error" in res)) throw new Error("expected a refusal"); return res.error; };
const fixture = (name: string) => new Uint8Array(readFileSync(`tests/fixtures/${name}`));

const logo = (() => { const r = makeRaster(300, 200); for (let i = 0; i < 300 * 200; i++) r.data.set(i % 300 < 150 ? [20, 90, 200, 255] : [0, 0, 0, 0], i * 4); return r; })();
const logoPng = new Uint8Array(PNG.sync.write(Object.assign(new PNG({ width: 300, height: 200 }), { data: Buffer.from(logo.data) }), { deflateLevel: 0 }));
const RELS = '<Relationships><Relationship Id="rId1" Target="media/image1.png"/><Relationship Id="rId2" Target="media/image2.jpg"/></Relationships>';

/** PNG pictures are really decoded; a JPG "decodes" to a set picture and is "saved" as one byte per 100 pixels per quality point. */
const codec: PixelCodec & { jpgSaves: { width: number; quality?: number }[] } = {
  jpgSaves: [],
  async decode(bytes): Promise<Raster> {
    if (sniffPicture(bytes).type === "png") { const p = PNG.sync.read(Buffer.from(bytes)); return { width: p.width, height: p.height, data: new Uint8ClampedArray(p.data) }; }
    return makeRaster(1190, 1190);
  },
  async encode(r, _mime, quality) { codec.jpgSaves.push({ width: r.width, quality }); return new Uint8Array(Math.round((r.width * r.height * (quality ?? 1)) / 100)); },
};

async function office(main: string, mediaDir: string, extra: Record<string, Uint8Array | string> = {}): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", '<Types><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/></Types>');
  zip.file(main, "<doc>Hello</doc>");
  zip.file(`${mediaDir}../_rels/document.xml.rels`.replace("media/../", ""), RELS);
  zip.file(`${mediaDir}image1.png`, logoPng);
  zip.file(`${mediaDir}image2.jpg`, fixture("compression-noise.jpg"));
  zip.file(`${mediaDir}image3.emf`, new Uint8Array(5000).fill(7));
  zip.file(`${mediaDir}image4.jpg`, fixture("sideways.jpg"));
  for (const [name, data] of Object.entries(extra)) zip.file(name, data);
  return zip.generateAsync({ type: "uint8array" });
}

describe("Word and PowerPoint compressors", () => {
  it("makes pictures smaller without renaming them or touching anything else", async () => {
    codec.jpgSaves.length = 0;
    const before = await office("word/document.xml", "word/media/");
    const res = good(await wordCompress([{ name: "report.docx", bytes: before }], { quality: 60, maxSide: 0 }, ctx(), codec));
    expect(res.files![0].name).toBe("report-compressed.docx");
    expect(res.data.byteLength).toBeLessThan(before.byteLength);
    const was = await JSZip.loadAsync(before), now = await JSZip.loadAsync(res.data);
    expect(Object.keys(now.files).sort()).toEqual(Object.keys(was.files).sort()); // the document still finds every picture
    expect(await now.file("word/_rels/document.xml.rels")!.async("string")).toBe(RELS);
    expect(await now.file("word/document.xml")!.async("string")).toBe("<doc>Hello</doc>");
    const png = await now.file("word/media/image1.png")!.async("uint8array");
    expect(sniffPicture(png).type).toBe("png");
    expect(png.byteLength).toBeLessThan(logoPng.byteLength);
    const back = PNG.sync.read(Buffer.from(png));
    for (let i = 0; i < 300 * 200; i += 37) expect(Array.from(back.data.subarray(i * 4, i * 4 + 4)), `pixel ${i}`).toEqual(i % 300 < 150 ? [20, 90, 200, 255] : [0, 0, 0, 0]);
    expect((await now.file("word/media/image2.jpg")!.async("uint8array")).byteLength).toBe(Math.round((1190 * 1190 * 0.6) / 100));
    expect(await now.file("word/media/image3.emf")!.async("uint8array")).toEqual(new Uint8Array(5000).fill(7));
    expect(await now.file("word/media/image4.jpg")!.async("uint8array")).toEqual(fixture("sideways.jpg")); // sideways photo left alone
    expect(codec.jpgSaves).toEqual([{ width: 1190, quality: 0.6 }]);
    expect(res.stats.note).toContain("2 of 3 pictures made smaller. Text, layout and picture names are untouched");
  });
  it("scales down pictures larger than the longest side", async () => {
    codec.jpgSaves.length = 0;
    const before = await office("ppt/presentation.xml", "ppt/media/");
    const res = good(await pptCompress([{ name: "deck.pptx", bytes: before }], { quality: 80, maxSide: 595 }, ctx(), codec));
    expect(codec.jpgSaves).toEqual([{ width: 595, quality: 0.8 }]);
    expect(res.files![0].name).toBe("deck-compressed.pptx");
    const png = await (await JSZip.loadAsync(res.data)).file("ppt/media/image1.png")!.async("uint8array");
    expect(PNG.sync.read(Buffer.from(png)).width).toBe(300); // already within the limit
  });
  it("returns the original when nothing can be made smaller", async () => {
    const zip = new JSZip(); zip.file("word/document.xml", "<doc/>"); zip.file("word/media/image1.jpg", fixture("sample.jpg"));
    const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 9 } });
    const file: FileInput = { name: "small.docx", bytes };
    const res = good(await wordCompress([file], { quality: 100, maxSide: 0 }, ctx(), codec));
    expect(res.data).toBe(bytes);
    expect(res.files![0].name).toBe("small.docx");
    expect(res.stats.note).toContain("0 of 1 picture made smaller. It could not be made smaller with these settings, so the original is returned unchanged");
  });
  it("refuses other files by content, and bad settings", async () => {
    const deck = await office("ppt/presentation.xml", "ppt/media/");
    expect(failure(await wordCompress([{ name: "deck.docx", bytes: deck }], { quality: 75, maxSide: 0 }, ctx(), codec)).message).toBe("deck.docx is a PowerPoint presentation, not a Word document.");
    expect(failure(await wordCompress([{ name: "old.docx", bytes: new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]) }], { quality: 75, maxSide: 0 }, ctx(), codec)).message).toBe("old.docx is in the old .doc format or is protected with a password. Save it as .docx without a password first.");
    expect(failure(await pptCompress([{ name: "notes.pptx", bytes: new TextEncoder().encode("hello") }], { quality: 75, maxSide: 0 }, ctx(), codec)).message).toBe("notes.pptx is not a PowerPoint presentation, whatever its name says.");
    expect(failure(await wordCompress([{ name: "report.docx", bytes: deck }], { quality: 101, maxSide: 0 }, ctx(), codec)).message).toBe("Picture quality: use a number from 1 to 100.");
  });
});
