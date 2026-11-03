// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { run, bookletSides, placeInCell } from "./engine";
import { silentLogger } from "../types";

async function makePdf(pages: number, size: [number, number] = [200, 300]) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([size[0] + i, size[1]]).drawText(`Page ${i + 1}`, { x: 20, y: 20 });
  return doc.save();
}
const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

describe("pdf-booklet-creator engine", () => {
  it("pairs pages so a folded stack reads in order", () => {
    expect(bookletSides(8)).toEqual([[7, 0], [1, 6], [5, 2], [3, 4]]);
    // 5 pages round up to 8, padding indices 5-7 are blank
    expect(bookletSides(5)).toEqual([[7, 0], [1, 6], [5, 2], [3, 4]]);
    expect(bookletSides(2)).toEqual([[3, 0], [1, 2]]);
  });

  it("puts 2 pages on each landscape side and adds blanks", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(5) }], { layout: "sheets" }, ctx());
    if (!res.ok) throw new Error(res.error.message);
    const doc = await PDFDocument.load(res.data);
    expect(doc.getPageCount()).toBe(4); // 2 sheets, front + back
    expect(doc.getPage(0).getSize()).toEqual({ width: 408, height: 300 }); // widest page 204 x 2
    expect(res.stats.note).toBe("2 sheets of paper, print on both sides | 3 blank pages added at the end");
  });

  it("page order only keeps one page per side, blanks matching the first page", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(4) }], { layout: "order" }, ctx());
    if (!res.ok) throw new Error(res.error.message);
    const widths = (await PDFDocument.load(res.data)).getPages().map((p) => p.getWidth() - 200);
    expect(widths).toEqual([3, 0, 1, 2]);
  });

  it("draws turned pages upright inside their half", () => {
    const cell = { x: 0, y: 0, width: 300, height: 200 };
    // stored 200 wide x 300 tall, shown turned a quarter: looks 300 x 200, fills the cell exactly
    const at = placeInCell(200, 300, 90, cell);
    expect(at).toEqual({ x: 0, y: 200, width: 200, height: 300, rotate: -90 });
    // Clockwise quarter turn about (x, y) maps (w, 0) -> (x, y - w) and (0, h) -> (x + h, y): both corners stay in the cell.
    expect(at.y - at.width).toBe(0);
    expect(at.x + at.height).toBe(300);
    const up = placeInCell(100, 100, 0, cell);
    expect(up).toEqual({ x: 50, y: 0, width: 200, height: 200, rotate: 0 });
  });

  it("keeps a turned page in landscape halves", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([200, 300]);
    const t = doc.addPage([300, 200]);
    t.drawText("Turned", { x: 20, y: 20 });
    t.setRotation(degrees(90));
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], {}, ctx());
    if (!res.ok) throw new Error(res.error.message);
    // Both pages look 200 x 300 to the viewer, so each half is 200 x 300.
    expect((await PDFDocument.load(res.data)).getPage(0).getSize()).toEqual({ width: 400, height: 300 });
  });

  it("needs at least 2 pages", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(1) }], {}, ctx());
    if (res.ok) throw new Error("expected error");
    expect(res.error.message).toContain("at least 2");
  });
});
