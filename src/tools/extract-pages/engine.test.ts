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

describe("extract-pages engine", () => {
  it("keeps only the picked pages in original order", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(5) }], { pages: [4, 0, 2] }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(await marks(res.data)).toEqual([0, 2, 4]);
    expect(res.files?.[0].name).toBe("extracted_a.pdf");
  });

  it("ignores page numbers past the end and needs at least one valid page", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(2) }], { pages: [9] }, ctx());
    expect(res.ok).toBe(false);
  });

  it("names an unreadable file", async () => {
    const res = await run([{ name: "bad.pdf", bytes: new Uint8Array([1]) }], { pages: [0] }, ctx());
    if ("error" in res) expect(res.error.message).toContain("bad.pdf"); else throw new Error("expected error");
  });
});
