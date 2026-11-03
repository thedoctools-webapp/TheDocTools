// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, shuffleOrder } from "./engine";
import { silentLogger } from "../types";

async function makePdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200 + i, 300]);
  return doc.save();
}
const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
const marks = async (b: Uint8Array) => (await PDFDocument.load(b)).getPages().map((p) => p.getWidth() - 200);

describe("pdf-page-shuffle engine", () => {
  it("keeps every page once and always changes the order", () => {
    for (let seed = 1; seed < 50; seed++) {
      const o = shuffleOrder(3, seed);
      expect([...o].sort()).toEqual([0, 1, 2]);
      expect(o).not.toEqual([0, 1, 2]);
    }
  });

  it("repeats the same order for the same shuffle number", () => {
    expect(shuffleOrder(12, 42)).toEqual(shuffleOrder(12, 42));
  });

  it("keeps the first and last page in place when asked", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(6) }], { seed: 7, keepFirst: true, keepLast: true }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const m = await marks(res.data);
    expect(m[0]).toBe(0);
    expect(m[5]).toBe(5);
    expect([...m].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(res.stats.note).toContain("shuffle number 7");
  });

  it("explains when there is nothing to shuffle", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(2) }], { keepFirst: true }, ctx());
    if (!("error" in res)) throw new Error("expected error");
    expect(res.error.message).toContain("nothing to shuffle");
  });
});
