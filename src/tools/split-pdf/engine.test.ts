// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, parseRanges } from "./engine";
import { silentLogger } from "../types";

async function makePdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200 + i, 300]); // width marks the source page
  return doc.save();
}
const ctx = (signal = new AbortController().signal, progress: number[] = []) => ({
  signal, logger: silentLogger, onProgress: (p: number) => progress.push(p),
});
const widths = async (b: Uint8Array) => (await PDFDocument.load(b)).getPages().map((p) => p.getWidth() - 200);
const file = async (n: number) => [{ name: "a.pdf", bytes: await makePdf(n) }];

describe("split-pdf engine", () => {
  it("splits every page into its own file", async () => {
    const progress: number[] = [];
    const res = await run(await file(3), { mode: "all" }, ctx(undefined, progress));
    if (!res.ok) throw new Error("expected ok");
    expect(res.files?.map((f) => f.name)).toEqual(["page_1.pdf", "page_2.pdf", "page_3.pdf"]);
    expect(await widths(res.files![2].data)).toEqual([2]);
    expect(progress.at(-1)).toBe(100);
  });

  it("splits by ranges", async () => {
    const res = await run(await file(7), { mode: "range", ranges: "1-3, 4, 5-7" }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(await Promise.all(res.files!.map((f) => widths(f.data)))).toEqual([[0, 1, 2], [3], [4, 5, 6]]);
  });

  it("splits every N pages with a shorter last part", async () => {
    const res = await run(await file(5), { mode: "every", everyN: 2 }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(await Promise.all(res.files!.map((f) => widths(f.data)))).toEqual([[0, 1], [2, 3], [4]]);
  });

  it("joins picked pages into one file in page order", async () => {
    const res = await run(await file(4), { mode: "select", selected: [3, 1] }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(res.files).toHaveLength(1);
    expect(await widths(res.data)).toEqual([1, 3]);
  });

  it("explains bad ranges in plain words", () => {
    expect(parseRanges("5-2", 9)).toContain("first page");
    expect(parseRanges("12", 9)).toContain("only 9 pages");
    expect(parseRanges("a-b", 9)).toContain("not a page");
    expect(parseRanges("2-99", 9)).toEqual([[1, 2, 3, 4, 5, 6, 7, 8]]);
  });

  it("refuses an empty pick and unreadable files", async () => {
    const empty = await run(await file(2), { mode: "select", selected: [] }, ctx());
    expect(empty.ok).toBe(false);
    const bad = await run([{ name: "bad.pdf", bytes: new Uint8Array([1, 2]) }], { mode: "all" }, ctx());
    if ("error" in bad) expect(bad.error.message).toContain("bad.pdf"); else throw new Error("expected error");
  });

  it("stops when cancelled", async () => {
    const ac = new AbortController(); ac.abort();
    const res = await run(await file(2), { mode: "all" }, ctx(ac.signal));
    if ("error" in res) expect(res.error.code).toBe("cancelled"); else throw new Error("expected cancel");
  });
});
