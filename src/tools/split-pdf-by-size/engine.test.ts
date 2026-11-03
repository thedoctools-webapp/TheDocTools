// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, planParts } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

describe("split-pdf-by-size engine", () => {
  it("packs as many whole pages as fit under the limit", async () => {
    // page sizes 3,3,3,9,1,1 with a limit of 7
    const sizes = [3, 3, 3, 9, 1, 1];
    const sizeOf = async (s: number, e: number) => sizes.slice(s, e + 1).reduce((a, b) => a + b, 0);
    const plan = await planParts(6, 7, sizeOf);
    expect(plan.map((p) => [p.start, p.end])).toEqual([[0, 1], [2, 2], [3, 3], [4, 5]]);
    expect(plan[2].size).toBe(9); // too big alone, still its own part
  });

  it("every part of a real file stays under the limit and no page is lost", async () => {
    const doc = await PDFDocument.create();
    const noise = (n: number) => Array.from({ length: n }, (_, i) => String.fromCharCode(33 + ((i * 7919) % 90))).join("");
    for (let i = 0; i < 12; i++) doc.addPage([300, 300]).drawText(noise(1500), { x: 5, y: 150, size: 4, maxWidth: 290 });
    const bytes = await doc.save();
    const limitMb = bytes.byteLength / 3 / 1048576;
    const res = await run([{ name: "big.pdf", bytes }], { maxMb: Math.max(0.1, limitMb) }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const counts = await Promise.all(res.files!.map(async (f) => (await PDFDocument.load(f.data)).getPageCount()));
    expect(counts.reduce((a, b) => a + b, 0)).toBe(12);
    expect(res.files![0].name).toMatch(/^big_part1_pages1-\d+\.pdf$/);
  });

  it("explains when the file is already small enough", async () => {
    const doc = await PDFDocument.create();
    doc.addPage(); doc.addPage();
    const res = await run([{ name: "small.pdf", bytes: await doc.save() }], { maxMb: 5 }, ctx());
    if (!("error" in res)) throw new Error("expected error");
    expect(res.error.message).toContain("already under 5 MB");
  });

  it("rejects sizes out of range", async () => {
    const res = await run([{ name: "a.pdf", bytes: new Uint8Array(10) }], { maxMb: 0 }, ctx());
    if (!("error" in res)) throw new Error("expected error");
    expect(res.error.message).toContain("between 0.1 and 500 MB");
  });
});
