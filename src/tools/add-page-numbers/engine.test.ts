// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, formatLabel } from "./engine";
import { silentLogger } from "../types";

async function makePdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 400]);
  return doc.save({ useObjectStreams: false });
}
const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });

describe("add-page-numbers engine", () => {
  it("formats labels", () => {
    expect(formatLabel("n", 3, 9)).toBe("3");
    expect(formatLabel("page-n", 3, 9)).toBe("Page 3");
    expect(formatLabel("n-of-total", 3, 9)).toBe("3 of 9");
  });

  it("adds content to every page and keeps the page count", async () => {
    const src = await makePdf(3);
    const res = await run([{ name: "a.pdf", bytes: src }], { position: "bottom-right", format: "n-of-total", startAt: 5 }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const out = await PDFDocument.load(res.data);
    expect(out.getPageCount()).toBe(3);
    expect(res.data.byteLength).toBeGreaterThan(src.byteLength);
    expect(res.stats.note).toBe("3 pages numbered");
  });

  it("names an unreadable file and honours cancel", async () => {
    const bad = await run([{ name: "bad.pdf", bytes: new Uint8Array([1]) }], { position: "top-left" }, ctx());
    if ("error" in bad) expect(bad.error.message).toContain("bad.pdf"); else throw new Error("expected error");
    const ac = new AbortController(); ac.abort();
    const c = await run([{ name: "a.pdf", bytes: await makePdf(1) }], { position: "top-left" }, ctx(ac.signal));
    if ("error" in c) expect(c.error.code).toBe("cancelled"); else throw new Error("expected cancel");
  });
});
