// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, placeWatermark, fitSize } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
async function makePdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([600, 800]);
  return doc.save();
}

describe("add-watermark engine", () => {
  it("centres straight-across text on the page", () => {
    expect(placeWatermark({ x: 0, y: 0, width: 600, height: 800 }, 0, 0, 200, 40)).toEqual({ x: 200, y: 386, rotate: 0 });
  });

  it("centres the text on the visible part of a cropped page", () => {
    const at = placeWatermark({ x: 100, y: 100, width: 200, height: 200 }, 0, 0, 100, 20);
    expect(at).toEqual({ x: 150, y: 193, rotate: 0 });
  });

  it("adds the page's built-in turn so the text reads the same way on screen", () => {
    expect(placeWatermark({ x: 0, y: 0, width: 600, height: 800 }, 90, 45, 100, 20).rotate).toBe(135);
  });

  it("shrinks text that would run off the page and keeps the size that fits", () => {
    expect(fitSize(10, 48, 600, 800, 0)).toBe(48);
    expect(fitSize(30, 48, 600, 800, 0)).toBe(18);
  });

  it("stamps every page and keeps the page count", async () => {
    const src = await makePdf(3);
    const res = await run([{ name: "a.pdf", bytes: src }], { text: "DRAFT", fontSize: 48, opacity: 30 }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect((await PDFDocument.load(res.data)).getPageCount()).toBe(3);
    expect(res.data.byteLength).toBeGreaterThan(src.byteLength);
    expect(res.stats.note).toBe("3 pages stamped");
  });

  it("asks for text when it is empty and explains unsupported characters", async () => {
    const empty = await run([{ name: "a.pdf", bytes: await makePdf(1) }], { text: "  ", fontSize: 48, opacity: 30 }, ctx());
    if ("error" in empty) expect(empty.error.message).toBe("Type the watermark text first."); else throw new Error("expected error");
    const emoji = await run([{ name: "a.pdf", bytes: await makePdf(1) }], { text: "秘密", fontSize: 48, opacity: 30 }, ctx());
    if ("error" in emoji) expect(emoji.error.code).toBe("invalid_input"); else throw new Error("expected error");
  });

  it("honours cancel", async () => {
    const ac = new AbortController(); ac.abort();
    const c = await run([{ name: "a.pdf", bytes: await makePdf(1) }], { text: "X", fontSize: 48, opacity: 30 }, ctx(ac.signal));
    if ("error" in c) expect(c.error.code).toBe("cancelled"); else throw new Error("expected cancel");
  });
});
