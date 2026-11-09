// @vitest-environment node
import { describe, it, expect } from "vitest";
import { planScale, pageFileName, runRenderPages, MAX_PIXELS, type Renderer, type RenderPagesOptions } from "./renderPages";
import { run as toJpg } from "../pdf-to-jpg/engine";
import { run as toPng } from "../pdf-to-png/engine";
import { run as thumbs } from "../pdf-thumbnail-generator/engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const file = { name: "Report.pdf", bytes: new Uint8Array([1, 2, 3]) };
const base: RenderPagesOptions = { pages: "all", format: "png", dpi: 150, quality: 0.9 };

/** Fake drawer: pages are A4 (595x842 pt) unless sizes are given; records the scale and format used. */
function fake(n: number, sizes: [number, number][] = [], calls: { page: number; scale: number; format: string }[] = []): Renderer {
  return {
    async open() {
      return {
        numPages: n,
        async page(p) {
          const [w, h] = sizes[p - 1] ?? [595, 842];
          return { widthPt: w, heightPt: h, draw: async (scale, format) => { calls.push({ page: p, scale, format }); return new Uint8Array([p]); } };
        },
        close() {},
      };
    },
  };
}

describe("renderPages", () => {
  it("draws at the chosen dpi and shrinks huge pages to fit phone browser limits", () => {
    expect(planScale(595, 842, { dpi: 300 })).toMatchObject({ scale: 300 / 72, reduced: false });
    const poster = planScale(2384, 3370, { dpi: 300 }); // A0 poster
    expect(poster.reduced).toBe(true);
    expect(poster.w * poster.h).toBeLessThanOrEqual(MAX_PIXELS);
    expect(Math.max(poster.w, poster.h)).toBeLessThanOrEqual(8192);
    expect(planScale(612, 792, { dpi: 72, width: 256 }).w).toBe(256);
  });

  it("names pictures in page order with safe names", () => {
    expect(pageFileName("Report.pdf", 3, 12, "jpg")).toBe("Report_page03.jpg");
    expect(pageFileName("a/b:c.pdf", 1, 1, "png", "thumb")).toBe("a_b_c_thumb1.png");
  });

  it("saves only the chosen pages, as JPG for PDF to JPG", async () => {
    const calls: { page: number; scale: number; format: string }[] = [];
    const res = await toJpg([file], { ...base, pages: "some", range: "4, 2-3, 3" }, ctx(), fake(5, [], calls));
    if ("error" in res) throw new Error(res.error.message);
    expect(calls.map((c) => c.page)).toEqual([2, 3, 4]);
    expect(res.files?.map((f) => f.name)).toEqual(["Report_page2.jpg", "Report_page3.jpg", "Report_page4.jpg"]);
    expect(res.files?.[0].mime).toBe("image/jpeg");
    expect(res.stats.note).toContain("3 pictures");
  });

  it("makes thumbnails the same width whatever the page size", async () => {
    const calls: { page: number; scale: number; format: string }[] = [];
    const res = await thumbs([file], { ...base, width: 128 }, ctx(), fake(2, [[595, 842], [842, 595]], calls));
    if ("error" in res) throw new Error(res.error.message);
    expect(calls.map((c) => Math.round(c.scale * (c.page === 1 ? 595 : 842)))).toEqual([128, 128]);
    expect(res.files?.[1].name).toBe("Report_thumb2.png");
  });

  it("explains password-locked files, bad ranges and damaged files in plain words", async () => {
    const locked: Renderer = { open: async () => ({ needsPassword: true }) };
    const a = await runRenderPages([file], base, ctx(), locked);
    expect("error" in a && a.error.message).toMatch(/Unlock PDF/);
    const b = await runRenderPages([file], { ...base, pages: "some", range: "9" }, ctx(), fake(3));
    expect("error" in b && b.error.code).toBe("invalid_input");
    const broken: Renderer = { open: async () => { throw new Error("bad xref"); } };
    const c = await runRenderPages([file], base, ctx(), broken);
    expect("error" in c && c.error.message).toMatch(/damaged/);
  });

  it("always saves PNG from PDF to PNG, even if JPG was asked", async () => {
    const res = await toPng([file], { ...base, format: "jpg" }, ctx(), fake(1));
    if ("error" in res) throw new Error(res.error.message);
    expect(res.files?.[0]).toMatchObject({ name: "Report_page1.png", mime: "image/png" });
  });

  it("stops when cancelled", async () => {
    const ac = new AbortController(); ac.abort();
    const res = await runRenderPages([file], base, ctx(ac.signal), fake(3));
    expect("error" in res && res.error.code).toBe("cancelled");
  });
});
