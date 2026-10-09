// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";

async function makePdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200, 200]);
  return doc.save();
}
const ctx = (signal = new AbortController().signal, progress: number[] = []) => ({
  signal,
  logger: silentLogger,
  onProgress: (p: number) => progress.push(p),
});

describe("merge-pdf engine", () => {
  it("merges pages in order and reports progress", async () => {
    const progress: number[] = [];
    const res = await run(
      [{ name: "a.pdf", bytes: await makePdf(2) }, { name: "b.pdf", bytes: await makePdf(3) }],
      {},
      ctx(undefined, progress),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const out = await PDFDocument.load(res.data);
    expect(out.getPageCount()).toBe(5);
    expect(res.stats.itemsOut).toBe(5);
    expect(progress.at(-1)).toBe(100);
  });

  it("rejects fewer than two files", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(1) }], {}, ctx());
    expect(res.ok).toBe(false);
    if ("error" in res) expect(res.error.code).toBe("invalid_input");
  });

  it("reports an unreadable file by name", async () => {
    const res = await run(
      [{ name: "a.pdf", bytes: await makePdf(1) }, { name: "bad.pdf", bytes: new Uint8Array([1, 2, 3]) }],
      {},
      ctx(),
    );
    expect(res.ok).toBe(false);
    if ("error" in res) expect(res.error.message).toContain("bad.pdf");
  });

  it("stops when cancelled", async () => {
    const ac = new AbortController();
    ac.abort();
    const res = await run(
      [{ name: "a.pdf", bytes: await makePdf(1) }, { name: "b.pdf", bytes: await makePdf(1) }],
      {},
      ctx(ac.signal),
    );
    expect(res.ok).toBe(false);
    if ("error" in res) expect(res.error.code).toBe("cancelled");
  });
});
