// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, StandardFonts, degrees } from "pdf-lib";
import { buildPattern, findMatches, type MarkOptions } from "./markText";
import type { TextItemLike } from "./pdfText";
import { run as highlight } from "../highlight-pdf/engine";
import { run as underline } from "../underline-pdf-text/engine";
import { run as strike } from "../strikethrough-pdf-text/engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
const base: MarkOptions = { query: "total", matchCase: false, wholeWord: false, color: "#ffeb3b", pages: "all" };

async function sample(rotate = 0) {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const p1 = d.addPage([600, 800]); p1.setRotation(degrees(rotate));
  p1.drawText("The Total is 40. Subtotal is 30.", { x: 100, y: 700, size: 20, font: f });
  d.addPage([600, 800]).drawText("Nothing here", { x: 100, y: 700, size: 20, font: f });
  d.addPage([600, 800]).drawText("total again", { x: 100, y: 700, size: 20, font: f });
  return d.save();
}
const annots = async (b: Uint8Array) => {
  const pdfjs = (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as typeof import("pdfjs-dist");
  const doc = await pdfjs.getDocument({ data: b.slice(), verbosity: 0 }).promise;
  const out: { page: number; subtype: string; rect: number[] }[] = [];
  for (let i = 1; i <= doc.numPages; i++) for (const a of await (await doc.getPage(i)).getAnnotations()) out.push({ page: i, subtype: a.subtype, rect: a.rect });
  await doc.destroy();
  return out;
};

describe("mark text engine", () => {
  it("builds searches that respect case, whole words and spacing", () => {
    const text = "The Total is 40. Subtotal\nis 30.";
    expect(text.match(buildPattern("total", false, false)!)?.length).toBe(2);
    expect(text.match(buildPattern("total", true, false)!)?.length).toBe(1);
    expect(text.match(buildPattern("total", false, true)!)?.length).toBe(1);
    expect(text.match(buildPattern("subtotal is", false, false)!)?.length).toBe(1);
    expect(buildPattern("  ", false, false)).toBeNull();
  });

  it("puts a match's box over just the matched letters, across split pieces", () => {
    const items: TextItemLike[] = [
      { str: "Hel", transform: [10, 0, 0, 10, 100, 500], width: 30, height: 10 },
      { str: "lo world", transform: [10, 0, 0, 10, 130, 500], width: 80, height: 10 },
    ];
    const m = findMatches(items, buildPattern("hello", false, true)!);
    expect(m.length).toBe(1);
    expect(m[0].length).toBe(2);           // spans two pieces
    expect(m[0][0][0]).toBeCloseTo(100);   // starts at the H
    expect(m[0][1][2]).toBeCloseTo(130 + (80 * 778) / 3445); // ends after "lo", by letter widths
  });

  it("adds real highlight comments on every match, only where the words are", async () => {
    const res = await highlight([{ name: "a.pdf", bytes: await sample() }], base, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const a = await annots(res.data);
    expect(a.map((x) => [x.page, x.subtype])).toEqual([[1, "Highlight"], [1, "Highlight"], [3, "Highlight"]]);
    for (const x of a) { expect(x.rect[1]).toBeGreaterThan(690); expect(x.rect[3]).toBeLessThan(725); }
    expect(res.stats.note).toBe("Highlighted 3 matches on 2 pages");
  });

  it("underlines and strikes through, with whole words and page choice", async () => {
    const u = await underline([{ name: "a.pdf", bytes: await sample() }], { ...base, wholeWord: true, pages: "some", range: "1" }, ctx());
    if ("error" in u) throw new Error(u.error.message);
    expect((await annots(u.data)).map((x) => x.subtype)).toEqual(["Underline"]);
    const s = await strike([{ name: "a.pdf", bytes: await sample(90) }], base, ctx());
    if ("error" in s) throw new Error(s.error.message);
    expect((await annots(s.data)).every((x) => x.subtype === "StrikeOut")).toBe(true);
  });

  it("says plainly when nothing matches", async () => {
    const res = await highlight([{ name: "a.pdf", bytes: await sample() }], { ...base, query: "zebra" }, ctx());
    if (!("error" in res)) throw new Error("expected failure");
    expect(res.error.code).toBe("invalid_input");
    expect(res.error.message).toContain("was not found");
  });
});
