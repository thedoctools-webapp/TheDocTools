// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, planDuplicate } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });

/** Page i is (100 + i) wide so pages can be told apart after copying. */
async function makePdf(n = 4) {
  const doc = await PDFDocument.create();
  for (let i = 1; i <= n; i++) doc.addPage([100 + i, 200]);
  return doc.save();
}
const widths = async (bytes: Uint8Array) => (await PDFDocument.load(bytes)).getPages().map((p) => p.getWidth() - 100);

describe("duplicate-pdf-pages engine", () => {
  it("repeats chosen pages right after themselves", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf() }], { pages: "2, 4", copies: 3 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(await widths(res.data)).toEqual([1, 2, 2, 2, 3, 4, 4, 4]);
    expect(res.stats.note).toBe("4 pages added | 8 in total");
  });

  it("gives each copy its own page so they can be edited separately", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(1) }], { pages: "1", copies: 2 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const out = await PDFDocument.load(res.data);
    const [a, b] = out.getPages();
    expect(a.ref.toString()).not.toBe(b.ref.toString());
  });

  it("explains bad input in plain words", () => {
    expect(planDuplicate({ pages: "3-1", copies: 2 }, 4)).toBe('"3-1": the first page must not be after the last.');
    expect(planDuplicate({ pages: "9", copies: 2 }, 4)).toBe('"9": this PDF has only 4 pages.');
    expect(planDuplicate({ pages: "1", copies: 1 }, 4)).toBe("Choose between 2 and 20 copies.");
    expect(planDuplicate({ pages: "1-4", copies: 20 }, 120)).toEqual(expect.any(Array));
    expect(planDuplicate({ pages: "1-120", copies: 20 }, 120)).toBe("That would make 2400 pages. The limit is 2000.");
  });

  it("honours cancel", async () => {
    const ac = new AbortController(); ac.abort();
    const r = await run([{ name: "a.pdf", bytes: await makePdf() }], { pages: "1", copies: 2 }, ctx(ac.signal));
    if (!("error" in r)) throw new Error("expected cancel"); else expect(r.error.code).toBe("cancelled");
  });
});
