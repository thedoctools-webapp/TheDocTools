// @vitest-environment node
import { describe, expect, it } from "vitest";
import { inflateSync } from "node:zlib";
import { PDFDocument, PDFName, PDFRawStream, PDFArray, degrees } from "pdf-lib";
import { silentLogger, type EngineContext, type EngineResult } from "../types";
import { checkStrokes, placeStroke, run, simplify, type Stroke } from "./engine";
import { run as runBatch, PAGES_PER_FILE } from "../batch-pdf-converter/engine";
import type { Renderer } from "../shared/renderPages";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
/** The refusal of a run that was expected to be refused. */
const refusal = (r: EngineResult) => ("error" in r ? r.error : { code: "none", message: "" });
const line = (over: Partial<Stroke> = {}): Stroke => ({ page: 1, color: "#ff0000", width: 2, points: [0.1, 0.1, 0.5, 0.5], ...over });

async function pdf(pageCount = 2, turn = 0, crop?: [number, number, number, number]) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([600, 800]);
    page.drawText(`Page ${i + 1}`, { x: 50, y: 700 });
    if (turn) page.setRotation(degrees(turn));
    if (crop) page.setCropBox(...crop);
  }
  return { name: "doc.pdf", bytes: await doc.save({ useObjectStreams: false }) };
}

/** The drawing operators pdf-lib appended to a page, as text. */
async function lastStream(bytes: Uint8Array, pageIndex = 0) {
  const doc = await PDFDocument.load(bytes);
  const contents = doc.getPage(pageIndex).node.lookup(PDFName.of("Contents"));
  const refs = contents instanceof PDFArray ? contents.asArray() : [];
  const stream = doc.context.lookup(refs[refs.length - 1]) as PDFRawStream;
  const raw = stream.dict.has(PDFName.of("Filter")) ? inflateSync(stream.contents) : Buffer.from(stream.contents);
  return raw.toString("latin1");
}

describe("draw on pdf: rules", () => {
  it("drops points on a straight run and keeps the corners", () => {
    const pts = [{ x: 0, y: 0 }, { x: 1, y: 0.01 }, { x: 2, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 5 }];
    expect(simplify(pts, 0.25)).toEqual([{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 5 }]);
  });

  it("places a line from the top-left of the page as shown, on plain, turned and trimmed pages", () => {
    const box = { x: 0, y: 0, width: 600, height: 800 };
    // 10% across and 25% down a plain page: 60 from the left, 200 from the top.
    expect(placeStroke(box, 0, [0.1, 0.25])).toEqual([{ x: 60, y: 600 }]);
    // Turned a quarter: the visible page is 800 wide and 600 high.
    expect(placeStroke(box, 90, [0.1, 0.25])).toEqual([{ x: 150, y: 80 }]);
    expect(placeStroke(box, 180, [0.1, 0.25])).toEqual([{ x: 540, y: 200 }]);
    expect(placeStroke(box, 270, [0.1, 0.25])).toEqual([{ x: 450, y: 720 }]);
    // Trimmed page: shares count inside the visible part only.
    expect(placeStroke({ x: 100, y: 200, width: 400, height: 400 }, 0, [0.5, 0.5])).toEqual([{ x: 300, y: 400 }]);
  });

  it("refuses nothing drawn, a page the file lacks, an unreadable colour, a thickness out of range and a line off the page", () => {
    expect(checkStrokes([], 2)).toMatch(/Nothing is drawn/);
    expect(checkStrokes([line({ page: 3 })], 2)).toMatch(/page 3, but the file has 2 pages/);
    expect(checkStrokes([line({ color: "reddish" })], 2)).toMatch(/colour that cannot be read/);
    expect(checkStrokes([line({ width: 0.1 })], 2)).toMatch(/0\.5 to 40/);
    expect(checkStrokes([line({ width: 41 })], 2)).toMatch(/0\.5 to 40/);
    expect(checkStrokes([line({ points: [0.2, 1.2] })], 2)).toMatch(/leaves the page/);
    expect(checkStrokes([line()], 2)).toBeUndefined();
  });
});

describe("draw on pdf: saved file", () => {
  it("draws each line once, as one path with its own colour and thickness, on its own page", async () => {
    const file = await pdf(2);
    const r = await run([file], { strokes: [line(), line({ page: 2, color: "#0000ff", width: 5, points: [0.5, 0.5, 0.5, 0.75, 1, 0.75] })] }, ctx());
    if ("error" in r) throw new Error(r.error.message);
    expect(r.stats.note).toBe("2 lines drawn on 2 pages");
    expect(r.files?.[0].name).toBe("drawn_doc.pdf");
    const first = await lastStream(r.data, 0);
    expect(first).toMatch(/1 J\s+1 j\s+2 w\s+1 0 0 RG\s+60 720 m\s+300 400 l\s+S/);
    const second = await lastStream(r.data, 1);
    expect(second).toMatch(/5 w\s+0 0 1 RG\s+300 400 m\s+300 200 l\s+600 200 l\s+S/);
    expect((await PDFDocument.load(r.data)).getPageCount()).toBe(2);
  });

  it("draws a single tap as a dot", async () => {
    const r = await run([await pdf(1)], { strokes: [line({ points: [0.5, 0.5] })] }, ctx());
    if ("error" in r) throw new Error(r.error.message);
    expect(await lastStream(r.data)).toMatch(/300 400 m\s+300 400 l\s+S/);
  });

  it("refuses a damaged file and leaves a refused run without a result", async () => {
    const bad = await run([{ name: "x.pdf", bytes: new Uint8Array([1, 2, 3]) }], { strokes: [line()] }, ctx());
    expect(refusal(bad).code).toBe("invalid_input");
    const none = await run([await pdf(1)], { strokes: [] }, ctx());
    expect(refusal(none).message).toMatch(/Nothing is drawn/);
  });
});

describe("batch pdf converter", () => {
  const fake = (pages: number): Renderer => ({
    open: async () => ({
      numPages: pages,
      page: async (n) => ({ widthPt: 600, heightPt: 800, draw: async (scale, format) => new TextEncoder().encode(`${n}@${scale.toFixed(3)}.${format}`) }),
      close() {},
    }),
  });
  const o = { pages: "all" as const, range: "", format: "png" as const, dpi: 150, quality: 0.9 };

  it("names every page picture after its PDF and draws at the chosen sharpness", async () => {
    const r = await runBatch([{ name: "Report.pdf", bytes: new Uint8Array(4) }], o, ctx(), fake(12));
    if ("error" in r) throw new Error(r.error.message);
    expect(r.files?.map((f) => f.name).slice(0, 2)).toEqual(["Report_page01.png", "Report_page02.png"]);
    expect(r.files).toHaveLength(12);
    expect(new TextDecoder().decode(r.files![0].data)).toBe("1@2.083.png");
  });

  it("saves only the first page when asked", async () => {
    const r = await runBatch([{ name: "a.pdf", bytes: new Uint8Array(4) }], { ...o, pages: "some", range: "1", format: "jpg" }, ctx(), fake(40));
    if ("error" in r) throw new Error(r.error.message);
    expect(r.files?.map((f) => f.name)).toEqual(["a_page01.jpg"]);
  });

  it("refuses a PDF with more pages than a batch takes, naming the file", async () => {
    const r = await runBatch([{ name: "long.pdf", bytes: new Uint8Array(4) }], o, ctx(), fake(PAGES_PER_FILE + 1));
    expect(refusal(r).message).toMatch(/"long\.pdf" has 301 pages\. Up to 300 pages per file/);
    const cover = await runBatch([{ name: "long.pdf", bytes: new Uint8Array(4) }], { ...o, pages: "some", range: "1" }, ctx(), fake(PAGES_PER_FILE + 1));
    expect(cover.ok).toBe(true);
  });
});
