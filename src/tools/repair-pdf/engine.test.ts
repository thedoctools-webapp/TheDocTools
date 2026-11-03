// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFNumber, PDFDict } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const latin = (b: Uint8Array) => Buffer.from(b).toString("latin1");
const bytes = (s: string) => new Uint8Array(Buffer.from(s, "latin1"));

async function threePages() {
  const d = await PDFDocument.create();
  for (let i = 0; i < 3; i++) d.addPage([200 + i * 10, 300]);
  return d.save({ useObjectStreams: false });
}

describe("repair-pdf engine", () => {
  it("fixes a file with a broken index and one cut short before its ending", async () => {
    const s = latin(await threePages());
    const badIndex = s.replace(/xref[\s\S]*?trailer/, (m) => m.replace(/\d{10} 00000 n/g, "0000000001 00000 n"));
    const cut = s.slice(0, s.indexOf("xref"));
    for (const src of [badIndex, cut]) {
      const res = await run([{ name: "broken.pdf", bytes: bytes(src) }], {}, ctx());
      if (!res.ok) throw new Error("expected ok");
      const out = await PDFDocument.load(res.data);
      expect(out.getPages().map((p) => p.getWidth())).toEqual([200, 210, 220]);
      expect(res.stats.note).toBe("File rebuilt | 3 pages");
    }
  });

  it("recovers pages when the page list was lost", async () => {
    const d = await PDFDocument.load(await threePages());
    const tree = d.catalog.lookup(PDFName.of("Pages")) as PDFDict;
    tree.set(PDFName.of("Kids"), d.context.obj([]));
    tree.set(PDFName.of("Count"), PDFNumber.of(0));
    const lost = await d.save({ addDefaultPage: false });
    const res = await run([{ name: "lost.pdf", bytes: lost }], {}, ctx());
    if (!res.ok) throw new Error("expected ok");
    const out = await PDFDocument.load(res.data);
    expect(out.getPages().map((p) => p.getWidth())).toEqual([200, 210, 220]);
    expect(res.stats.note).toBe("Rebuilt a lost page list | 3 pages recovered");
  });

  it("names a file with nothing readable and honours cancel", async () => {
    const bad = await run([{ name: "junk.pdf", bytes: bytes("not a pdf at all") }], {}, ctx());
    if (!("error" in bad)) throw new Error("expected error");
    expect(bad.error.message).toContain("junk.pdf");
    const ac = new AbortController(); ac.abort();
    const c = await run([{ name: "a.pdf", bytes: await threePages() }], {}, ctx(ac.signal));
    if (!("error" in c)) throw new Error("expected cancel");
    expect(c.error.code).toBe("cancelled");
  });
});
