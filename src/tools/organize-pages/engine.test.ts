// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";

async function makePdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200 + i, 300]);
  return doc.save();
}
const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
const marks = async (b: Uint8Array) => (await PDFDocument.load(b)).getPages().map((p) => p.getWidth() - 200);

describe("organize-pages engine", () => {
  it("reorders and drops pages", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(4) }], { order: [3, 0, 2] }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(await marks(res.data)).toEqual([3, 0, 2]);
    expect(res.stats.note).toBe("3 pages, 1 removed");
    expect(res.files?.[0].name).toBe("organized_a.pdf");
  });

  it("needs at least one page", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(2) }], { order: [] }, ctx());
    if ("error" in res) expect(res.error.message).toContain("at least one page"); else throw new Error("expected error");
  });
});
