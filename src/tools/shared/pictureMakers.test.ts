// @vitest-environment node
import { describe, expect, it } from "vitest";
import { silentLogger, type EngineContext } from "../types";
import { makeRaster, type PixelCodec, type Raster } from "./pixelImage";
import { placeBlock, wrapLines, type TextTools } from "./textLayer";
import { addText, DEFAULT_OPTIONS as TEXT, run as runText, textPlan } from "../add-text-to-photo/engine";
import { borderColor, DEFAULT_OPTIONS as CUT, removeBackground, run as runCut } from "../remove-background/engine";
import { cellAt, collageGrid, compose, DEFAULT_OPTIONS as GRID, fitToCell, run as runCollage } from "../photo-collage/engine";
import { DEFAULT_OPTIONS as STORY, frame, run as runStory, story, tint } from "../instagram-story-maker/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const solid = (w: number, h: number, c: number[]): Raster => { const r = makeRaster(w, h); for (let i = 0; i < r.data.length; i += 4) r.data.set([c[0], c[1], c[2], c[3] ?? 255], i); return r; };
const box = (r: Raster, x0: number, y0: number, x1: number, y1: number, c: number[]) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) r.data.set([c[0], c[1], c[2], c[3] ?? 255], (y * r.width + x) * 4); return r; };
const at = (r: Raster, x: number, y: number) => Array.from(r.data.subarray((y * r.width + x) * 4, (y * r.width + x) * 4 + 4));

/** Every character is half as wide as it is high and is drawn as a filled box. */
const tools: TextTools = {
  measure: (text, fontPx) => [...text].length * fontPx * 0.5,
  draw(width, height, lines, strokePx) {
    const mask = new Uint8ClampedArray(width * height);
    for (const l of lines) {
      const w = [...l.text].length * l.fontPx * 0.5, left = l.align === "left" ? l.x : l.align === "right" ? l.x - w : l.x - w / 2;
      for (let y = Math.max(0, Math.round(l.y - l.fontPx / 2 - strokePx)); y < Math.min(height, Math.round(l.y + l.fontPx / 2 + strokePx)); y++)
        for (let x = Math.max(0, Math.round(left - strokePx)); x < Math.min(width, Math.round(left + w + strokePx)); x++) mask[y * width + x] = 255;
    }
    return mask;
  },
};
/** A stand-in codec: files are "w,h,r,g,b" text and results are kept as rasters. */
const saved: Raster[] = [];
const codec: PixelCodec = {
  async decode(bytes) { const [w, h, r, g, b] = new TextDecoder().decode(bytes).split(",").map(Number); if (!w) throw new Error("bad"); return solid(w, h, [r, g, b]); },
  async encode(raster) { saved.push(raster); return new Uint8Array([saved.length]); },
};
const file = (name: string, spec: string) => ({ name, bytes: new TextEncoder().encode(spec) });

describe("text on a picture", () => {
  const count = (s: string) => [...s].length * 10;
  it("wraps at spaces, keeps typed line breaks and splits a word that is too long", () => {
    expect(wrapLines("one two three", 70, count)).toEqual(["one two", "three"]);
    expect(wrapLines("\n\nfirst\n\nsecond\n", 500, count)).toEqual(["first", "", "second"]);
    expect(wrapLines("abcdefghij", 40, count)).toEqual(["abcd", "efgh", "ij"]);
  });
  it("centres a block on its position", () => {
    const b = placeBlock(["aaaa", "aa"], { x: 100, y: 50, fontPx: 20, style: { face: "sans", bold: false, italic: false }, align: "left" }, tools);
    expect([b.left, b.right, b.top, b.bottom]).toEqual([80, 120, 25, 75]);
    expect(b.lines.map((l) => [l.x, l.y])).toEqual([[80, 37.5], [80, 62.5]]);
  });
  it("draws the text in its colour and leaves the rest of the picture byte for byte", () => {
    const src = solid(200, 100, [10, 20, 30]);
    const out = addText(src, { ...TEXT, text: "abcd", size: 10, color: "#ff0000", edge: "none" }, tools);
    expect(at(out, 100, 50)).toEqual([255, 0, 0, 255]);
    expect(at(out, 5, 5)).toEqual([10, 20, 30, 255]);
    expect(at(out, 100, 80)).toEqual([10, 20, 30, 255]);
  });
  it("wraps long text instead of running off the picture", () => {
    const plan = textPlan({ ...TEXT, text: "aaaa aaaa aaaa aaaa", size: 10, wrap: 50 }, 200, 400, tools);
    expect(plan.block.lines.map((l) => l.text)).toEqual(["aaaa aaaa", "aaaa aaaa"]);
    expect(plan.block.right - plan.block.left).toBeLessThanOrEqual(100);
  });
  it("keeps the same look at preview size", () => {
    const full = textPlan({ ...TEXT, text: "abcd abcd", size: 8 }, 1000, 500, tools), small = textPlan({ ...TEXT, text: "abcd abcd", size: 8 }, 250, 125, tools);
    expect(small.fontPx * 4).toBeCloseTo(full.fontPx);
    expect(small.block.left * 4).toBeCloseTo(full.block.left);
  });
  it("refuses text that leaves the picture, empty text and unreadable settings", () => {
    expect(() => addText(solid(200, 100, [0, 0, 0]), { ...TEXT, text: "abcd", size: 10, x: 2 }, tools)).toThrow(/past the left edge/);
    expect(() => addText(solid(200, 100, [0, 0, 0]), { ...TEXT, text: "a\nb\nc\nd\ne\nf", size: 20 }, tools)).toThrow(/past the top edge/);
    expect(() => addText(solid(200, 100, [0, 0, 0]), { ...TEXT, text: "  " }, tools)).toThrow(/Type the text/);
    expect(() => addText(solid(200, 100, [0, 0, 0]), { ...TEXT, color: "nope" }, tools)).toThrow();
    expect(() => addText(solid(200, 100, [0, 0, 0]), { ...TEXT, size: NaN }, tools)).toThrow(/Text size/);
  });
  it("puts a dark outline under light text", () => {
    const out = addText(solid(200, 100, [100, 100, 100]), { ...TEXT, text: "abcd", size: 10, edge: "outline" }, tools);
    expect(at(out, 100, 50)).toEqual([255, 255, 255, 255]);
    expect(at(out, 100, 38)).toEqual([0, 0, 0, 255]);
  });
  it("names the result and keeps a JPG name ending for an unknown source", async () => {
    const res = await runText([file("trip.jpg", "200,100,1,2,3")], { ...TEXT, text: "abcd" }, ctx(), codec, tools);
    expect(res.ok && res.files?.[0].name).toBe("trip-text.jpg");
    expect(res.ok && res.stats.note).toContain("1 line of text");
  });
});

describe("remove background", () => {
  // White page, a red square with a white hole in its middle.
  const subject = () => box(box(solid(40, 40, [255, 255, 255]), 10, 10, 30, 30, [200, 0, 0]), 18, 18, 22, 22, [255, 255, 255]);
  it("removes only what touches the border and leaves no colour behind", () => {
    const res = removeBackground(subject(), { ...CUT, soft: false });
    expect(at(res.raster, 2, 2)).toEqual([0, 0, 0, 0]);
    expect(at(res.raster, 20, 20)).toEqual([255, 255, 255, 255]);
    expect(at(res.raster, 12, 12)).toEqual([200, 0, 0, 255]);
    expect(res.removed).toBe(40 * 40 - 20 * 20);
  });
  it("removes the colour everywhere when asked", () => {
    const res = removeBackground(subject(), { ...CUT, where: "all", soft: false });
    expect(at(res.raster, 20, 20)).toEqual([0, 0, 0, 0]);
    expect(res.removed).toBe(40 * 40 - 20 * 20 + 16);
  });
  it("takes the colour most of the border has, not an average of the corners", () => {
    const r = box(solid(40, 40, [250, 250, 250]), 0, 0, 6, 6, [0, 0, 0]);
    const found = borderColor(r)!;
    expect(found.color).toEqual({ r: 250, g: 250, b: 250 });
    expect(found.share).toBeGreaterThan(0.8);
    expect(at(removeBackground(r, CUT).raster, 2, 2)).toEqual([0, 0, 0, 255]);
  });
  it("fades one ring of nearly matching pixels when softening is on", () => {
    const r = box(box(solid(40, 40, [255, 255, 255]), 10, 10, 30, 30, [200, 0, 0]), 9, 9, 31, 10, [200, 200, 200]);
    const hard = removeBackground(r, { ...CUT, soft: false }), soft = removeBackground(r, CUT);
    expect(at(hard.raster, 20, 9)[3]).toBe(255);
    expect(at(soft.raster, 20, 9)[3]).toBeGreaterThan(0);
    expect(at(soft.raster, 20, 9)[3]).toBeLessThan(255);
    expect(at(soft.raster, 20, 20)).toEqual([200, 0, 0, 255]);
  });
  it("uses a typed colour and refuses a run that changes nothing or removes everything", () => {
    expect(at(removeBackground(subject(), { ...CUT, pick: "color", color: "#c80000", where: "all" }).raster, 12, 12)[3]).toBe(0);
    expect(() => removeBackground(subject(), { ...CUT, pick: "color", color: "#00ff00", tolerance: 5 })).toThrow(/Nothing was removed/);
    expect(() => removeBackground(solid(8, 8, [9, 9, 9]), CUT)).toThrow(/nothing would be left/);
    expect(() => removeBackground(subject(), { ...CUT, tolerance: 0 })).toThrow(/Tolerance/);
    expect(() => removeBackground(solid(8, 8, [9, 9, 9, 0]), CUT)).toThrow(/already see-through/);
  });
  it("saves a PNG named after the picture", async () => {
    const res = await runCut([file("cat.jpg", "20,20,255,255,255")], { ...CUT, pick: "color", color: "#ffffff" }, ctx(), { ...codec, async decode() { return box(solid(20, 20, [255, 255, 255]), 5, 5, 15, 15, [0, 0, 255]); } });
    expect(res.ok && res.files?.[0].name).toBe("cat-no-background.png");
    expect(res.ok && Array.from(res.data.subarray(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);
    expect(res.ok && res.stats.note).toContain("75.0% of the picture made see-through");
  });
});

describe("photo collage", () => {
  const three = () => [solid(300, 100, [255, 0, 0]), solid(100, 300, [0, 255, 0]), solid(50, 50, [0, 0, 255])];
  const opts = { ...GRID, cell: 100, gap: 10, corner: 0 };
  it("gives every picture a cell and centres a short last row", () => {
    const grid = collageGrid(3, opts);
    expect([grid.columns, grid.rows, grid.width, grid.height, grid.lastRow]).toEqual([2, 2, 230, 230, 1]);
    expect(cellAt(grid, 2)).toEqual({ x: 65, y: 120 });
    const out = compose(three(), opts);
    expect(at(out, 60, 60)).toEqual([255, 0, 0, 255]);
    expect(at(out, 170, 60)).toEqual([0, 255, 0, 255]);
    expect(at(out, 115, 170)).toEqual([0, 0, 255, 255]);
    expect(at(out, 20, 170)).toEqual([255, 255, 255, 255]);
    expect(at(out, 5, 5)).toEqual([255, 255, 255, 255]);
  });
  it("trims evenly to fill a cell and never stretches", () => {
    const wide = box(box(solid(400, 100, [0, 0, 0]), 0, 0, 150, 100, [255, 0, 0]), 250, 0, 400, 100, [0, 0, 255]);
    const filled = fitToCell(wide, 100, 100, "fill");
    expect([filled.width, filled.height]).toEqual([100, 100]);
    expect(at(filled, 0, 50)).toEqual([0, 0, 0, 255]);
    expect(at(filled, 99, 50)).toEqual([0, 0, 0, 255]);
    const whole = fitToCell(wide, 100, 100, "inside");
    expect([whole.width, whole.height]).toEqual([100, 25]);
  });
  it("shows the background around a picture fitted inside and in rounded corners", () => {
    const inside = compose([solid(200, 100, [255, 0, 0]), solid(100, 100, [0, 255, 0])], { ...opts, fit: "inside", color: "#000080" });
    expect(at(inside, 60, 60)).toEqual([255, 0, 0, 255]);
    expect(at(inside, 60, 15)).toEqual([0, 0, 128, 255]);
    const round = compose([solid(100, 100, [255, 0, 0]), solid(100, 100, [0, 255, 0])], { ...opts, corner: 30 });
    expect(at(round, 10, 10)).toEqual([255, 255, 255, 255]);
    expect(at(round, 60, 60)).toEqual([255, 0, 0, 255]);
  });
  it("scales every size for a preview", () => {
    const grid = collageGrid(4, { ...GRID, cell: 600, gap: 20 }, 0.25);
    expect([grid.cellWidth, grid.gap, grid.width]).toEqual([150, 5, 315]);
  });
  it("refuses layouts that do not fit instead of dropping pictures", () => {
    expect(() => collageGrid(2, { ...opts, columns: "3" })).toThrow(/at most 2 columns/);
    expect(() => collageGrid(1, opts)).toThrow(/at least 2/);
    expect(() => collageGrid(13, opts)).toThrow(/at most 12/);
    expect(() => collageGrid(12, { ...opts, cell: 2000, columns: "4" })).toThrow(/million pixels/);
    expect(() => collageGrid(4, { ...opts, corner: 51 })).toThrow(/Rounded corners/);
    expect(() => compose(three(), { ...opts, color: "#ffffff80" })).toThrow(/solid/);
  });
  it("uses all the files in the order given", async () => {
    saved.length = 0;
    const res = await runCollage([file("a.png", "10,10,255,0,0"), file("b.png", "10,10,0,255,0"), file("c.png", "10,10,0,0,255"), file("d.png", "10,10,9,9,9"), file("e.png", "10,10,7,7,7")], { ...opts, saveAs: "jpg" }, ctx(), codec);
    expect(res.ok && res.files?.[0].name).toBe("collage.jpg");
    expect(res.ok && res.stats.note).toBe("5 pictures in 3 columns and 2 rows, 340 x 230 pixels; the last row holds 2 and is centred");
    const out = saved[0];
    expect(at(out, 280, 60)).toEqual([0, 0, 255, 255]);
    expect(at(out, 225, 170)).toEqual([7, 7, 7, 255]);
    const bad = await runCollage([file("a.png", "10,10,1,1,1"), file("b.png", "x")], opts, ctx(), codec);
    expect("error" in bad && bad.error.message).toContain("b.png could not be read");
  });
});

describe("story maker", () => {
  it("fills 9:16 by trimming, keeping the part asked for", () => {
    const wide = box(solid(400, 160, [0, 0, 255]), 0, 0, 90, 160, [255, 0, 0]);
    const left = frame(wide, { fit: "fill", keep: 0, color: "#000" }, 90);
    expect([left.raster.width, left.raster.height]).toEqual([90, 160]);
    expect(at(left.raster, 45, 80)).toEqual([255, 0, 0, 255]);
    expect(left.enlarged).toBe(1);
    expect(at(frame(wide, { fit: "fill", keep: 100, color: "#000" }, 90).raster, 45, 80)).toEqual([0, 0, 255, 255]);
  });
  it("shows the whole picture on a colour when asked", () => {
    const whole = frame(solid(180, 90, [255, 0, 0]), { fit: "inside", keep: 50, color: "#00ff00" }, 90);
    expect(at(whole.raster, 45, 80)).toEqual([255, 0, 0, 255]);
    expect(at(whole.raster, 45, 10)).toEqual([0, 255, 0, 255]);
    expect(whole.enlarged).toBe(0.5);
  });
  it("lays the dark fade over the lower part only", () => {
    const out = tint(solid(9, 160, [200, 200, 200]), "dark-fade");
    expect(at(out, 4, 30)).toEqual([200, 200, 200, 255]);
    expect(at(out, 4, 159)[0]).toBeLessThan(45);
    expect(at(tint(solid(9, 16, [0, 0, 0]), "sunset"), 4, 0).slice(0, 3)).toEqual([77, 29, 17]);
  });
  it("wraps a long headline inside the frame", () => {
    const made = story(solid(1080, 1920, [50, 50, 50]), { ...STORY, overlay: "none", texts: [{ text: "a".repeat(20) + " " + "b".repeat(20), kind: "headline", y: 50 }] }, tools);
    expect(made.lines).toBe(2);
    expect([made.raster.width, made.raster.height]).toEqual([1080, 1920]);
    expect(at(made.raster, 540, 915)).toEqual([255, 255, 255, 255]);
    expect(at(made.raster, 20, 915)).toEqual([50, 50, 50, 255]);
  });
  it("refuses text past the top or bottom, an empty text and too many texts", () => {
    const src = solid(90, 160, [1, 1, 1]);
    expect(() => story(src, { ...STORY, texts: [{ text: "hi", kind: "headline", y: 100 }] }, tools)).toThrow(/Text 1 reaches past the bottom edge/);
    expect(() => story(src, { ...STORY, texts: [{ text: "ok", kind: "subtitle", y: 50 }, { text: " ", kind: "headline", y: 50 }] }, tools)).toThrow(/Text 2 is empty/);
    expect(() => story(src, { ...STORY, texts: Array(5).fill({ text: "x", kind: "hashtag", y: 50 }) }, tools)).toThrow(/at most 4/);
    expect(story(src, { ...STORY, texts: [] }, tools).lines).toBe(0);
  });
  it("saves at 1080 x 1920 and says when the picture had to be enlarged", async () => {
    saved.length = 0;
    const res = await runStory([file("beach.png", "540,960,10,20,30")], { ...STORY, saveAs: "jpg" }, ctx(), codec, tools);
    expect(res.ok && res.files?.[0].name).toBe("beach-story.jpg");
    expect([saved[0].width, saved[0].height]).toEqual([1080, 1920]);
    expect(res.ok && res.stats.note).toContain("enlarged 2.0 times");
  });
});
