// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, readExifOrientation, orientationMatrix, layout, imageKind } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });

/** Minimal JPEG header (enough for pdf-lib) with an optional EXIF orientation. */
function jpeg(w: number, h: number, orientation?: number, littleEndian = false) {
  const parts: number[] = [0xff, 0xd8];
  if (orientation) {
    const t = littleEndian
      ? [0x49, 0x49, 0x2a, 0x00, 0x08, 0, 0, 0, 0x01, 0x00, 0x12, 0x01, 0x03, 0x00, 0x01, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0]
      : [0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 0x08, 0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0, 0, 0, 0x01, 0, orientation, 0, 0, 0, 0, 0, 0];
    const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...t];
    const len = body.length + 2;
    parts.push(0xff, 0xe1, len >> 8, len & 0xff, ...body);
  }
  parts.push(0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 0xff, w >> 8, w & 0xff, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1);
  parts.push(0xff, 0xd9);
  return new Uint8Array(parts);
}
const PNG_1x1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

describe("jpg-to-pdf engine", () => {
  it("reads the phone orientation note in both byte orders", () => {
    expect(readExifOrientation(jpeg(40, 20, 6))).toBe(6);
    expect(readExifOrientation(jpeg(40, 20, 8, true))).toBe(8);
    expect(readExifOrientation(jpeg(40, 20))).toBe(1);
    expect(imageKind(PNG_1x1)).toBe("png");
    expect(imageKind(new Uint8Array([1, 2, 3, 4]))).toBeNull();
  });

  it("maps image corners so each orientation looks upright", () => {
    // Apply [a b c d e f] to a unit-square point.
    const at = (m: number[], u: number, v: number) => [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]];
    // Stored top-left corner is (0,1). Orientation 6 = turned a quarter clockwise, so it lands top-right.
    expect(at(orientationMatrix(6, 20, 40), 0, 1)).toEqual([20, 40]);
    expect(at(orientationMatrix(8, 20, 40), 0, 1)).toEqual([0, 0]);
    expect(at(orientationMatrix(3, 40, 20), 0, 1)).toEqual([40, 0]);
    expect(at(orientationMatrix(1, 40, 20, 5, 7), 0, 1)).toEqual([5, 27]);
  });

  it("makes one page per picture in order, with sideways photos given upright pages", async () => {
    const res = await run([
      { name: "wide.jpg", bytes: jpeg(400, 200) },
      { name: "phone.jpg", bytes: jpeg(400, 200, 6) },
      { name: "dot.png", bytes: PNG_1x1 },
    ], { pageSize: "image" }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const out = await PDFDocument.load(res.data);
    expect(out.getPages().map((p) => [p.getWidth(), p.getHeight()])).toEqual([[400, 200], [200, 400], [1, 1]]);
    expect(res.stats.note).toBe("3 pages | 1 phone photo turned upright");
  });

  it("fits pictures on A4 with a border, turning the sheet for wide pictures", () => {
    const L = layout(400, 200, { pageSize: "a4", orientation: "auto", margin: "small" });
    expect([L.pageW, L.pageH]).toEqual([841.89, 595.28]);
    expect(L.w).toBeCloseTo(841.89 - 36);
    expect(L.x).toBeCloseTo(18);
    expect(layout(20000, 100, { pageSize: "image" }).pageW).toBe(14400);
  });

  it("names a file that is not a picture and honours cancel", async () => {
    const bad = await run([{ name: "notes.jpg", bytes: new Uint8Array([1, 2, 3, 4]) }], {}, ctx());
    if (!("error" in bad)) throw new Error("expected error");
    expect(bad.error.message).toBe('"notes.jpg" is not a JPG or PNG picture.');
    const ac = new AbortController(); ac.abort();
    const c = await run([{ name: "a.jpg", bytes: jpeg(10, 10) }], {}, ctx(ac.signal));
    if (!("error" in c)) throw new Error("expected cancel");
    expect(c.error.code).toBe("cancelled");
  });
});
