// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { run, planResize, PAGE_SIZES } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.01);
const [A4W, A4H] = PAGE_SIZES.A4;

describe("pdf-page-size-changer engine", () => {
  it("makes Letter pages A4 and scales content to fit, centred", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]);
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { size: "A4", orientation: "auto", mode: "fit" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const page = (await PDFDocument.load(res.data)).getPage(0);
    const box = page.getMediaBox();
    near(box.width, A4W); near(box.height, A4H);
    // Letter is wider, so width decides: scale = 595.28 / 612. Content spans 0..595.28 across.
    const s = A4W / 612;
    near(box.x, 0);
    near(box.y, -(A4H - 792 * s) / 2);
    expect(res.stats.note).toBe("1 page set to A4");
  });

  it("keeps landscape pages landscape on auto and follows a forced direction", () => {
    const wide = { x: 0, y: 0, width: 800, height: 500 };
    expect(planResize(wide, 0, { size: "A4", orientation: "auto", mode: "fit" }).visual).toEqual({ width: A4H, height: A4W });
    expect(planResize(wide, 0, { size: "A4", orientation: "portrait", mode: "fit" }).visual).toEqual({ width: A4W, height: A4H });
  });

  it("handles a page stored turned so it looks right in the viewer", () => {
    // Stored 800 wide x 500 high, turned 90: the viewer shows it 500 x 800 (portrait).
    const p = planResize({ x: 0, y: 0, width: 800, height: 500 }, 90, { size: "A4", orientation: "auto", mode: "fit" });
    expect(p.visual).toEqual({ width: A4W, height: A4H });
    near(p.box.width, A4H); near(p.box.height, A4W);
  });

  it("keep mode leaves content at its size and reports cut edges", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([1000, 1400]);
    doc.getPage(0).setRotation(degrees(0));
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { size: "A4", orientation: "auto", mode: "keep" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const box = (await PDFDocument.load(res.data)).getPage(0).getMediaBox();
    near(box.x, (1000 - A4W) / 2); near(box.y, (1400 - A4H) / 2);
    expect(res.stats.note).toBe("1 page set to A4 | edges cut off on 1");
  });
});
