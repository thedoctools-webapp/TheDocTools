// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, readMeta, splitKeywords, EMPTY_META } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });

async function makePdf() {
  const doc = await PDFDocument.create();
  doc.addPage();
  doc.setTitle("Old title");
  doc.setAuthor("Old author");
  doc.setProducer("Original Producer 1.0");
  return doc.save();
}

describe("pdf-metadata-editor engine", () => {
  it("reads the current details", async () => {
    const m = await readMeta(await makePdf());
    expect(m.title).toBe("Old title");
    expect(m.author).toBe("Old author");
  });

  it("writes new details, keeps multi-word keywords and the original producer", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf() }],
      { ...EMPTY_META, title: "Invoice 42", author: "Ada", keywords: "tax return, 2026 , ,receipts" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const out = await PDFDocument.load(res.data, { updateMetadata: false });
    expect(out.getTitle()).toBe("Invoice 42");
    expect(out.getAuthor()).toBe("Ada");
    expect(out.getKeywords()).toBe("tax return, 2026, receipts");
    expect(out.getProducer()).toBe("Original Producer 1.0");
    expect(res.stats.note).toBe("3 of 5 details filled in");
  });

  it("clears a field left empty", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf() }], { ...EMPTY_META, title: "Kept" }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const m = await readMeta(res.data);
    expect(m.title).toBe("Kept");
    expect(m.author).toBe("");
  });

  it("splits keywords on commas and semicolons", () => {
    expect(splitKeywords("a; b, c d ,")).toEqual(["a", "b", "c d"]);
  });

  it("names an unreadable file and honours cancel", async () => {
    const bad = await run([{ name: "bad.pdf", bytes: new Uint8Array([1]) }], EMPTY_META, ctx());
    if (!("error" in bad)) throw new Error("expected error"); else expect(bad.error.message).toContain("bad.pdf");
    const ac = new AbortController(); ac.abort();
    const c = await run([{ name: "a.pdf", bytes: await makePdf() }], EMPTY_META, ctx(ac.signal));
    if (!("error" in c)) throw new Error("expected cancel"); else expect(c.error.code).toBe("cancelled");
  });
});
