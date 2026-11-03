// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, planReplace } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

async function makePdf(n: number, base: number) {
  const doc = await PDFDocument.create();
  for (let i = 1; i <= n; i++) doc.addPage([base + i, 200]);
  return doc.save();
}
const widths = async (b: Uint8Array) => (await PDFDocument.load(b)).getPages().map((p) => p.getWidth());

describe("replace-pdf-page engine", () => {
  it("swaps one page for the new pages in the same spot", async () => {
    const res = await run([{ name: "main.pdf", bytes: await makePdf(4, 100) }, { name: "new.pdf", bytes: await makePdf(1, 500) }], { pages: "3" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(await widths(res.data)).toEqual([101, 102, 501, 104]);
    expect(res.stats.note).toBe("1 page replaced with 1 new page");
  });

  it("swaps a run of pages", async () => {
    const res = await run([{ name: "main.pdf", bytes: await makePdf(5, 100) }, { name: "new.pdf", bytes: await makePdf(2, 500) }], { pages: "2-4" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(await widths(res.data)).toEqual([101, 501, 502, 105]);
    expect(res.stats.note).toBe("3 pages replaced with 2 new pages");
  });

  it("can replace every page", async () => {
    const res = await run([{ name: "main.pdf", bytes: await makePdf(2, 100) }, { name: "new.pdf", bytes: await makePdf(1, 500) }], { pages: "1-2" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(await widths(res.data)).toEqual([501]);
  });

  it("explains bad page choices", () => {
    expect(planReplace("6", 5)).toBe("Your PDF has only 5 pages.");
    expect(planReplace("4-2", 5)).toBe('"4-2": the first page must not be after the last.');
    expect(planReplace("1, 3", 5)).toBe("Type one page like 3, or a run of pages like 3-5.");
    expect(planReplace("0", 5)).toBe("Pages start at 1.");
  });
});
