// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { run, toWords, compareWords } from "./engine";
import { diffTokens, toHunks } from "./diff";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

async function pdf(pages: string[][]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const lines of pages) {
    const p = doc.addPage([400, 400]);
    lines.forEach((l, i) => p.drawText(l, { x: 20, y: 360 - i * 20, size: 12, font }));
  }
  return doc.save();
}

describe("compare-pdf", () => {
  it("finds the smallest set of word changes", () => {
    const a = "the quick brown fox jumps".split(" "), b = "the slow brown fox leaps high".split(" ");
    const ops = diffTokens(a, b, 100)!;
    expect(ops.filter((o) => o.kind === "same").map((o) => a[o.a])).toEqual(["the", "brown", "fox"]);
    expect(toHunks(ops)).toHaveLength(2);
    expect(diffTokens("a b c d".split(" "), "w x y z".split(" "), 3)).toBeNull();
  });

  it("reports changed, added and removed words with pages on both sides", () => {
    const A = toWords(["Price is 10 dollars", "Delivery in five days"]);
    const B = toWords(["Price is 12 dollars", "", "Delivery in five days", "Thank you"]);
    const res = compareWords(A, B, false)!;
    expect(res.rows.map((r) => r.slice(0, 5))).toEqual([
      ["1", "1", "Changed", "10", "12"],
      ["2", "4", "Added", "", "Thank you"],
    ]);
  });

  it("does not count text that only moved to another line", () => {
    const A = toWords(["one two three\nfour five"]);
    const B = toWords(["one two\nthree four five"]);
    expect(compareWords(A, B, false)!.rows).toEqual([]);
  });

  it("can ignore upper and lower case", () => {
    const A = toWords(["Hello World"]), B = toWords(["hello world"]);
    expect(compareWords(A, B, false)!.rows).toHaveLength(1);
    expect(compareWords(A, B, true)!.rows).toHaveLength(0);
  });

  it("compares two real PDFs and gives a CSV", async () => {
    const a = await pdf([["Contract for services"], ["Payment due in 30 days"]]);
    const b = await pdf([["Contract for services"], ["Payment due in 45 days", "Late fees apply"]]);
    const res = await run([{ name: "v1.pdf", bytes: a }, { name: "v2.pdf", bytes: b }], { ignoreCase: false }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(res.report!.rows.map((r) => r.slice(0, 5))).toEqual([["2", "2", "Changed", "30 days", "45 days Late fees apply"]]); // changes one word apart read as one
    expect(new TextDecoder().decode(res.data)).toContain("Late fees apply");
  });

  it("explains when neither file has text", async () => {
    const blank = await pdf([[]]);
    const res = await run([{ name: "a.pdf", bytes: blank }, { name: "b.pdf", bytes: blank }], { ignoreCase: false }, ctx());
    expect("error" in res && res.error.message).toMatch(/OCR PDF/);
  });
});
