// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { run, planCrop } from "./engine";
import { MM } from "../shared/pageGeometry";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.01);

describe("crop-pdf engine", () => {
  it("trims each side by the given millimetres", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([600, 800]); doc.addPage([600, 800]);
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { top: 10, right: 20, bottom: 30, left: 40 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const box = (await PDFDocument.load(res.data)).getPage(1).getCropBox();
    near(box.x, 40 * MM); near(box.y, 30 * MM);
    near(box.width, 600 - 60 * MM); near(box.height, 800 - 40 * MM);
    expect(res.stats.note).toBe("2 pages cropped");
  });

  it("crops inside an existing crop area instead of starting from the page corner", () => {
    const b = planCrop({ x: 50, y: 60, width: 400, height: 500 }, 0, { top: 0, right: 0, bottom: 10, left: 10 });
    if (typeof b === "string") throw new Error(b);
    near(b.x, 50 + 10 * MM); near(b.y, 60 + 10 * MM);
  });

  it("trims the side that looks like the top on a turned page", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([600, 800]).setRotation(degrees(90));
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { top: 10, right: 0, bottom: 0, left: 0 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const box = (await PDFDocument.load(res.data)).getPage(0).getCropBox();
    // With a 90 degree turn the visible top is the stored left edge.
    near(box.x, 10 * MM); near(box.y, 0); near(box.width, 600 - 10 * MM); near(box.height, 800);
  });

  it("refuses margins that would remove the whole page, or no margins at all", async () => {
    expect(planCrop({ x: 0, y: 0, width: 200, height: 200 }, 0, { top: 0, right: 40, bottom: 0, left: 40 }))
      .toBe("Those margins would remove the whole page. This page is 71 x 71 mm.");
    const doc = await PDFDocument.create(); doc.addPage();
    const none = await run([{ name: "a.pdf", bytes: await doc.save() }], { top: 0, right: 0, bottom: 0, left: 0 }, ctx());
    if (!("error" in none)) throw new Error("expected error"); else expect(none.error.message).toBe("Set at least one margin above 0.");
  });
});
