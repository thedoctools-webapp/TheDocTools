// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, fillTokens, fitSize } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const opts = { header: "Acme Ltd", footer: "Page {page} of {total}", align: "center" as const, fontSize: 10, skipFirst: false };

async function makePdf(n = 3) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < n; i++) doc.addPage([300, 400]);
  return doc.save();
}

describe("add-header-footer engine", () => {
  it("fills page tokens", () => {
    expect(fillTokens("Page {page} of {TOTAL}", 2, 9)).toBe("Page 2 of 9");
  });

  it("stamps every page, or every page but the cover", async () => {
    const all = await run([{ name: "a.pdf", bytes: await makePdf() }], opts, ctx());
    const skip = await run([{ name: "a.pdf", bytes: await makePdf() }], { ...opts, skipFirst: true }, ctx());
    if ("error" in all || "error" in skip) throw new Error("expected ok");
    expect(all.stats.note).toBe("3 pages stamped");
    expect(skip.stats.note).toBe("2 pages stamped");
    expect((await PDFDocument.load(all.data)).getPageCount()).toBe(3);
  });

  it("shrinks long text to stay inside the page", () => {
    expect(fitSize(5, 10, 300)).toBe(10);          // 50pt wide fits in 240pt
    expect(fitSize(40, 10, 300)).toBe(6);          // 400pt would not fit: 240 / 40
  });

  it("explains empty text and characters it can't print", async () => {
    const empty = await run([{ name: "a.pdf", bytes: await makePdf() }], { ...opts, header: " ", footer: "" }, ctx());
    if (!("error" in empty)) throw new Error("expected error"); else expect(empty.error.message).toBe("Type a header, a footer or both.");
    const emoji = await run([{ name: "a.pdf", bytes: await makePdf() }], { ...opts, header: "Hi 😀" }, ctx());
    if (!("error" in emoji)) throw new Error("expected error"); else expect(emoji.error.message).toContain("The header uses characters");
  });

  it("honours cancel", async () => {
    const ac = new AbortController(); ac.abort();
    const r = await run([{ name: "a.pdf", bytes: await makePdf() }], opts, ctx(ac.signal));
    if (!("error" in r)) throw new Error("expected cancel"); else expect(r.error.code).toBe("cancelled");
  });
});
