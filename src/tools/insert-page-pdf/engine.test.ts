// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, planInsert } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

/** Pages are `base + i` wide so they can be told apart. */
async function makePdf(n: number, base: number) {
  const doc = await PDFDocument.create();
  for (let i = 1; i <= n; i++) doc.addPage([base + i, 200]);
  return doc.save();
}
const widths = async (b: Uint8Array) => (await PDFDocument.load(b)).getPages().map((p) => p.getWidth());

describe("insert-page-pdf engine", () => {
  it("adds every new page after the chosen page", async () => {
    const res = await run([{ name: "main.pdf", bytes: await makePdf(3, 100) }, { name: "new.pdf", bytes: await makePdf(2, 500) }], { after: 1 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(await widths(res.data)).toEqual([101, 501, 502, 102, 103]);
    expect(res.stats.note).toBe("2 pages added after page 1");
  });

  it("adds at the start with 0 and at the end with the last page number", async () => {
    const files = async () => [{ name: "main.pdf", bytes: await makePdf(2, 100) }, { name: "new.pdf", bytes: await makePdf(1, 500) }];
    const start = await run(await files(), { after: 0 }, ctx());
    const end = await run(await files(), { after: 2 }, ctx());
    if ("error" in start || "error" in end) throw new Error("expected ok");
    expect(await widths(start.data)).toEqual([501, 101, 102]);
    expect(await widths(end.data)).toEqual([101, 102, 501]);
    expect(start.stats.note).toBe("1 page added at the start");
  });

  it("rejects positions past the end or not whole numbers", () => {
    expect(planInsert(4, 3)).toBe("Your PDF has only 3 pages. Type a number from 0 to 3.");
    expect(planInsert(-1, 3)).toBe("Type a whole page number, or 0 to add at the start.");
    expect(planInsert(Number.NaN, 3)).toBe("Type a whole page number, or 0 to add at the start.");
  });

  it("needs two files and names an unreadable one", async () => {
    const one = await run([{ name: "main.pdf", bytes: await makePdf(1, 100) }], { after: 0 }, ctx());
    if (!("error" in one)) throw new Error("expected error"); else expect(one.error.message).toContain("Add two PDFs");
    const bad = await run([{ name: "main.pdf", bytes: await makePdf(1, 100) }, { name: "bad.pdf", bytes: new Uint8Array([1]) }], { after: 0 }, ctx());
    if (!("error" in bad)) throw new Error("expected error"); else expect(bad.error.message).toContain("bad.pdf");
  });
});
