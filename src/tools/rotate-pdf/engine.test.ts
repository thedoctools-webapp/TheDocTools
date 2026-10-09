// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";

async function makePdf(pages: number, start = 0) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200, 300]).setRotation(degrees(start));
  return doc.save();
}
const ctx = (signal = new AbortController().signal, progress: number[] = []) => ({
  signal,
  logger: silentLogger,
  onProgress: (p: number) => progress.push(p),
});
const angles = async (bytes: Uint8Array) => (await PDFDocument.load(bytes)).getPages().map((p) => p.getRotation().angle);

describe("rotate-pdf engine", () => {
  it("rotates every page and reports progress", async () => {
    const progress: number[] = [];
    const res = await run([{ name: "a.pdf", bytes: await makePdf(3) }], { angle: 90 }, ctx(undefined, progress));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(await angles(res.data)).toEqual([90, 90, 90]);
    expect(progress.at(-1)).toBe(100);
  });

  it("adds to an existing rotation and wraps at 360", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(1, 270) }], { angle: 180 }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(await angles(res.data)).toEqual([90]);
  });

  it("applies per-page turns on top of the global angle", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(3) }], { angle: 0, perPage: [90, 0, 270] }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(await angles(res.data)).toEqual([90, 0, 270]);
    expect(res.stats.note).toBe("2 of 3 pages turned");
  });

  it("refuses when nothing would change", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(2) }], { angle: 0 }, ctx());
    expect(res.ok).toBe(false);
    if ("error" in res) expect(res.error.code).toBe("invalid_input");
  });

  it("reports an unreadable file by name", async () => {
    const res = await run([{ name: "bad.pdf", bytes: new Uint8Array([1, 2, 3]) }], { angle: 90 }, ctx());
    expect(res.ok).toBe(false);
    if ("error" in res) expect(res.error.message).toContain("bad.pdf");
  });

  it("stops when cancelled", async () => {
    const ac = new AbortController();
    ac.abort();
    const res = await run([{ name: "a.pdf", bytes: await makePdf(1) }], { angle: 90 }, ctx(ac.signal));
    expect(res.ok).toBe(false);
    if ("error" in res) expect(res.error.code).toBe("cancelled");
  });
});
