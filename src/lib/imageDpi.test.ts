// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readImageDpi } from "./imageDpi";

const buf = (bytes: number[]) => Uint8Array.from(bytes).buffer;
const jfif = (units: number, x: number, y: number) => buf([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, units, x >> 8, x & 255, y >> 8, y & 255, 0, 0, 0xff, 0xd9]);
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const png = (x: number, y: number, unit: number) => buf([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...u32(13), 0x49, 0x48, 0x44, 0x52, ...new Array(13).fill(0), ...u32(0), ...u32(9), 0x70, 0x48, 0x59, 0x73, ...u32(x), ...u32(y), unit, ...u32(0), ...u32(0), 0x49, 0x45, 0x4e, 0x44, ...u32(0)]);

describe("image DPI reader", () => {
  it("reads a JPEG that declares dots per inch or per centimetre", () => {
    expect(readImageDpi(jfif(1, 300, 300))).toEqual({ dpiX: 300, dpiY: 300, source: "JFIF" });
    expect(readImageDpi(jfif(2, 118, 118))).toEqual({ dpiX: 300, dpiY: 300, source: "JFIF" });
  });
  it("does not report a DPI when a JPEG only declares a pixel shape (unit 0)", () => {
    expect(readImageDpi(jfif(0, 1, 1))).toBeNull();
    expect(readImageDpi(jfif(0, 72, 72))).toBeNull();
  });
  it("reads PNG pixels per metre and ignores a PNG with no real unit", () => {
    expect(readImageDpi(png(11811, 11811, 1))).toEqual({ dpiX: 300, dpiY: 300, source: "PNG" });
    expect(readImageDpi(png(3780, 3780, 1))?.dpiX).toBe(96);
    expect(readImageDpi(png(4, 3, 0))).toBeNull();
  });
  it("prefers the EXIF resolution of a camera JPEG", () => {
    // TIFF little-endian, IFD0 with XResolution 240/1, YResolution 240/1, unit inches.
    const tiff = [0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 3, 0,
      0x1a, 0x01, 5, 0, 1, 0, 0, 0, 50, 0, 0, 0,
      0x1b, 0x01, 5, 0, 1, 0, 0, 0, 58, 0, 0, 0,
      0x28, 0x01, 3, 0, 1, 0, 0, 0, 2, 0, 0, 0,
      0, 0, 0, 0,
      240, 0, 0, 0, 1, 0, 0, 0, 240, 0, 0, 0, 1, 0, 0, 0];
    const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
    const file = buf([0xff, 0xd8, 0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255, ...body, 0xff, 0xd9]);
    expect(readImageDpi(file)).toEqual({ dpiX: 240, dpiY: 240, source: "EXIF" });
  });
  it("returns nothing for other files", () => {
    expect(readImageDpi(buf([1, 2, 3]))).toBeNull();
    expect(readImageDpi(buf(new Array(64).fill(0x47)))).toBeNull();
  });
});
