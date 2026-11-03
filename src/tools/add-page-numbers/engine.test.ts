// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, formatLabel, placeLabel } from "./engine";
import { silentLogger } from "../types";

async function makePdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 400]);
  return doc.save({ useObjectStreams: false });
}
const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });

describe("add-page-numbers engine", () => {
  it("formats labels", () => {
    expect(formatLabel("n", 3, 9)).toBe("3");
    expect(formatLabel("page-n", 3, 9)).toBe("Page 3");
    expect(formatLabel("n-of-total", 3, 9)).toBe("3 of 9");
  });

  it("adds content to every page and keeps the page count", async () => {
    const src = await makePdf(3);
    const res = await run([{ name: "a.pdf", bytes: src }], { position: "bottom-right", format: "n-of-total", startAt: 5 }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const out = await PDFDocument.load(res.data);
    expect(out.getPageCount()).toBe(3);
    expect(res.data.byteLength).toBeGreaterThan(src.byteLength);
    expect(res.stats.note).toBe("3 pages numbered");
  });

  it("centres the number at the bottom of an upright page", () => {
    expect(placeLabel({ x: 0, y: 0, width: 600, height: 800 }, 0, "bottom-center", 20, 10)).toEqual({ x: 290, y: 30, rotate: 0 });
  });

  it("keeps the number inside the visible area of a cropped page", () => {
    expect(placeLabel({ x: 50, y: 100, width: 400, height: 500 }, 0, "bottom-left", 20, 10)).toEqual({ x: 80, y: 130, rotate: 0 });
  });

  it("puts the number at the visual bottom of a page saved turned 90 degrees", () => {
    // 600x800 page shown as 800 wide x 600 tall; visual bottom edge is the page's right edge (x = 600).
    expect(placeLabel({ x: 0, y: 0, width: 600, height: 800 }, 90, "bottom-center", 20, 10)).toEqual({ x: 570, y: 390, rotate: 90 });
  });

  it("puts the number at the visual top-right of a page saved upside down", () => {
    expect(placeLabel({ x: 0, y: 0, width: 600, height: 800 }, 180, "top-right", 20, 10)).toEqual({ x: 50, y: 40, rotate: 180 });
  });

  it("puts the number at the visual bottom-left of a page saved turned 270 degrees", () => {
    expect(placeLabel({ x: 0, y: 0, width: 600, height: 800 }, 270, "bottom-left", 20, 10)).toEqual({ x: 30, y: 770, rotate: 270 });
  });

  it("names an unreadable file and honours cancel", async () => {
    const bad = await run([{ name: "bad.pdf", bytes: new Uint8Array([1]) }], { position: "top-left" }, ctx());
    if ("error" in bad) expect(bad.error.message).toContain("bad.pdf"); else throw new Error("expected error");
    const ac = new AbortController(); ac.abort();
    const c = await run([{ name: "a.pdf", bytes: await makePdf(1) }], { position: "top-left" }, ctx(ac.signal));
    if ("error" in c) expect(c.error.code).toBe("cancelled"); else throw new Error("expected cancel");
  });
});
