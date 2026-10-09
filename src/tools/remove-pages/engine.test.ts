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
const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const marks = async (b: Uint8Array) => (await PDFDocument.load(b)).getPages().map((p) => p.getWidth() - 200);

describe("remove-pages engine", () => {
  it("drops the picked pages and names the output", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(5) }], { pages: [1, 3] }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(await marks(res.data)).toEqual([0, 2, 4]);
    expect(res.files?.[0].name).toBe("trimmed_a.pdf");
  });

  it("refuses to remove every page or none", async () => {
    const all = await run([{ name: "a.pdf", bytes: await makePdf(2) }], { pages: [0, 1] }, ctx());
    const none = await run([{ name: "a.pdf", bytes: await makePdf(2) }], { pages: [] }, ctx());
    expect(all.ok).toBe(false);
    expect(none.ok).toBe(false);
    if ("error" in all) expect(all.error.message).toContain("at least one page");
  });

  it("stops when cancelled", async () => {
    const ac = new AbortController(); ac.abort();
    const res = await run([{ name: "a.pdf", bytes: await makePdf(2) }], { pages: [0] }, ctx(ac.signal));
    if ("error" in res) expect(res.error.code).toBe("cancelled"); else throw new Error("expected cancel");
  });
});
