// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { toStored, arrowHead, type DrawOptions } from "./drawShapes";
import { run as shapes } from "../add-shapes-pdf/engine";
import { run as arrows } from "../add-arrows-pdf/engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
const base: DrawOptions = { shape: "rectangle", x1: 10, y1: 10, x2: 50, y2: 30, color: "#ff0000", filled: true, thickness: 3, opacity: 1, pages: "first" };
async function makePdf(pages: number, rotate = 0) {
  const d = await PDFDocument.create();
  for (let i = 0; i < pages; i++) d.addPage([600, 800]).setRotation(degrees(rotate));
  return d.save();
}
/** Bytes of each page's content, so we can see which pages got drawings. */
const contentSizes = async (b: Uint8Array) => {
  const d = await PDFDocument.load(b);
  return d.getPages().map((p) => (p.node.Contents() ? 1 : 0));
};

describe("draw shapes engine", () => {
  it("maps points from the page as seen to the stored page", () => {
    const box = { x: 0, y: 0, width: 600, height: 800 };
    expect(toStored(box, 0, { x: 10, y: 20 })).toEqual({ x: 10, y: 20 });
    expect(toStored(box, 90, { x: 10, y: 20 })).toEqual({ x: 580, y: 10 });
    expect(toStored(box, 180, { x: 10, y: 20 })).toEqual({ x: 590, y: 780 });
    expect(toStored({ x: 30, y: 40, width: 500, height: 700 }, 0, { x: 0, y: 0 })).toEqual({ x: 30, y: 40 });
  });

  it("builds an arrow head at the tip, pointing the right way", () => {
    const h = arrowHead({ x: 0, y: 0 }, { x: 100, y: 0 }, 2);
    expect(h.tip).toEqual({ x: 100, y: 0 });
    expect(h.base.x).toBeLessThan(100);
    expect(h.left.y).toBeGreaterThan(0);
    expect(h.right.y).toBeLessThan(0);
  });

  it("draws only on the picked pages", async () => {
    const res = await shapes([{ name: "a.pdf", bytes: await makePdf(3) }], { ...base, pages: "some", range: "2" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(await contentSizes(res.data)).toEqual([0, 1, 0]);
    expect(res.files?.[0].name).toBe("shapes_a.pdf");
  });

  it("draws arrows with one or two heads, also on turned pages", async () => {
    for (const shape of ["arrow", "double-arrow"] as const) {
      const res = await arrows([{ name: "a.pdf", bytes: await makePdf(1, 90) }], { ...base, shape, x1: 10, y1: 50, x2: 90, y2: 50 }, ctx());
      if ("error" in res) throw new Error(res.error.message);
      expect(res.stats.note).toBe("Arrow added to 1 page");
    }
  });

  it("refuses shapes with no size and arrows with no length", async () => {
    const flat = await shapes([{ name: "a.pdf", bytes: await makePdf(1) }], { ...base, y2: 10 }, ctx());
    const dot = await arrows([{ name: "a.pdf", bytes: await makePdf(1) }], { ...base, shape: "arrow", x2: 10, y2: 10 }, ctx());
    expect("error" in flat && flat.error.code).toBe("invalid_input");
    expect("error" in dot && dot.error.message).toContain("same spot");
  });
});
