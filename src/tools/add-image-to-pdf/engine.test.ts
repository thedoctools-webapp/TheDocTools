// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFDict, degrees } from "pdf-lib";
import { run, placeImage, sniff } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
// 1x1 red PNG
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
async function makePdf(pages: number) {
  const d = await PDFDocument.create();
  for (let i = 0; i < pages; i++) d.addPage([600, 800]);
  return d.save();
}
const imagesOn = async (b: Uint8Array) => (await PDFDocument.load(b)).getPages().map((p) => {
  const res = p.node.Resources();
  const xo = res?.lookup(PDFName.of("XObject"));
  return xo instanceof PDFDict ? xo.keys().length : 0;
});

describe("add-image-to-pdf engine", () => {
  it("tells PDFs and pictures apart by their bytes", async () => {
    expect(sniff(PNG)).toBe("png");
    expect(sniff(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(sniff(await makePdf(1))).toBe("pdf");
    expect(sniff(new TextEncoder().encode("hello"))).toBeNull();
  });

  it("places the picture at the picked corner, upright on turned pages", () => {
    const box = { x: 0, y: 0, width: 600, height: 800 };
    expect(placeImage(box, 0, "bottom-right", 100, 50, 10)).toEqual({ x: 490, y: 10, rotate: 0 });
    expect(placeImage(box, 0, "top-left", 100, 50, 10)).toEqual({ x: 10, y: 740, rotate: 0 });
    // Turned 90: the visible page is 800 wide, 600 tall. Visible bottom-left corner of the picture (690, 10)
    expect(placeImage(box, 90, "bottom-right", 100, 50, 10)).toEqual({ x: 590, y: 690, rotate: 90 });
    // Pre-cropped page: offsets follow the crop box
    expect(placeImage({ x: 50, y: 60, width: 500, height: 700 }, 0, "bottom-left", 10, 10, 0)).toEqual({ x: 50, y: 60, rotate: 0 });
  });

  it("adds the picture to the picked pages only, in either file order", async () => {
    const res = await run([{ name: "logo.png", bytes: PNG }, { name: "a.pdf", bytes: await makePdf(4) }],
      { position: "middle-center", sizePct: 20, marginMm: 5, opacity: 0.5, pages: "some", range: "2-3" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(await imagesOn(res.data)).toEqual([0, 1, 1, 0]);
    expect(res.files?.[0].name).toBe("image_added_a.pdf");
  });

  it("asks for a PDF and a picture when one is missing", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(1) }, { name: "b.pdf", bytes: await makePdf(1) }],
      { position: "middle-center", sizePct: 20, marginMm: 5, opacity: 1, pages: "first" }, ctx());
    if (!("error" in res)) throw new Error("expected failure");
    expect(res.error.message).toContain("one PDF and one JPG or PNG");
  });

  it("keeps the picture upright on a page saved turned", async () => {
    const d = await PDFDocument.create(); d.addPage([600, 800]).setRotation(degrees(90));
    const res = await run([{ name: "a.pdf", bytes: await d.save() }, { name: "p.png", bytes: PNG }],
      { position: "bottom-right", sizePct: 10, marginMm: 0, opacity: 1, pages: "first" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(await imagesOn(res.data)).toEqual([1]);
  });
});
