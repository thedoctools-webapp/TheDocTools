// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFArray, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { run, hexToRgb } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

/** Text of each content stream on a page, in drawing order. */
function streams(doc: PDFDocument, i: number) {
  const arr = doc.getPage(i).node.lookup(PDFName.of("Contents"));
  const refs = arr instanceof PDFArray ? arr.asArray() : [doc.getPage(i).node.get(PDFName.of("Contents"))];
  return refs.map((r) => {
    const s = doc.context.lookup(r as never) as PDFRawStream;
    return new TextDecoder().decode(decodePDFRawStream(s).decode());
  });
}

async function makePdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200, 300]).drawText(`Page ${i + 1}`, { x: 20, y: 20 });
  return doc.save();
}

describe("add-background-pdf engine", () => {
  it("reads colours", () => {
    expect(hexToRgb("#ff0000")).toEqual([1, 0, 0]);
    expect(hexToRgb("nope")).toBeNull();
  });

  it("draws the colour first, behind the existing text", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(1) }], { color: "#ff0000" }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const s = streams(await PDFDocument.load(res.data), 0);
    expect(s[0]).toMatch(/1 0 0 rg\s+0 0 200 300 re\s+f/);
    expect(s.slice(1).join("")).toContain("Tj");
  });

  it("colours only the chosen pages", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(3) }], { color: "#00ff00", pages: "some", range: "2" }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const d = await PDFDocument.load(res.data);
    expect(streams(d, 0).join("")).not.toContain("0 1 0 rg");
    expect(streams(d, 1)[0]).toContain("0 1 0 rg");
    expect(res.stats.note).toBe("1 of 3 pages coloured");
  });

  it("explains a bad page range", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf(2) }], { color: "#000000", pages: "some", range: "5" }, ctx());
    if (!("error" in res)) throw new Error("expected error");
    expect(res.error.message).toContain("only 2 pages");
  });
});
