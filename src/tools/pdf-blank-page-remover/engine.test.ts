// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { run, isPageNumberOnly } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const widths = async (b: Uint8Array) => (await PDFDocument.load(b)).getPages().map((p) => p.getWidth());

// Page widths mark each page: 201 text, 202 empty, 203 white background, 204 drawn line,
// 205 page number only, 206 small black box, 207 form field.
async function sample() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([201, 300]).drawText("Hello", { x: 20, y: 150, size: 12, font });
  doc.addPage([202, 300]);
  doc.addPage([203, 300]).drawRectangle({ x: 0, y: 0, width: 203, height: 300, color: rgb(1, 1, 1) });
  doc.addPage([204, 300]).drawLine({ start: { x: 0, y: 0 }, end: { x: 50, y: 50 }, thickness: 1 });
  doc.addPage([205, 300]).drawText("- 5 -", { x: 90, y: 20, size: 10, font });
  doc.addPage([206, 300]).drawRectangle({ x: 10, y: 10, width: 8, height: 8, color: rgb(0, 0, 0) });
  const p7 = doc.addPage([207, 300]);
  doc.getForm().createTextField("name").addToPage(p7, { x: 20, y: 150, width: 100, height: 20, borderWidth: 0 });
  return doc.save();
}

describe("pdf-blank-page-remover engine", () => {
  it("removes empty and white-background pages, keeps text, lines, shapes and form fields", async () => {
    const res = await run([{ name: "a.pdf", bytes: await sample() }], { ignorePageNumbers: false }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(await widths(res.data)).toEqual([201, 204, 205, 206, 207]);
    expect(res.stats.note).toContain("pages 2-3");
  });

  it("also removes page-number-only pages when that switch is on", async () => {
    const res = await run([{ name: "a.pdf", bytes: await sample() }], { ignorePageNumbers: true }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(await widths(res.data)).toEqual([201, 204, 206, 207]);
  });

  it("recognises page numbers but not real words", () => {
    for (const t of ["5", "- 12 -", "Page 3 of 9", "iv", "  "]) expect(isPageNumberOnly(t)).toBe(true);
    for (const t of ["Hi", "Total 5", "Chapter 1"]) expect(isPageNumberOnly(t)).toBe(false);
  });

  it("refuses when every page is blank, returns the file unchanged when none are", async () => {
    const empty = await PDFDocument.create(); empty.addPage(); empty.addPage();
    const all = await run([{ name: "e.pdf", bytes: await empty.save() }], { ignorePageNumbers: true }, ctx());
    expect(all.ok).toBe(false);
    const full = await PDFDocument.create();
    full.addPage().drawLine({ start: { x: 0, y: 0 }, end: { x: 9, y: 9 } });
    const bytes = await full.save();
    const none = await run([{ name: "f.pdf", bytes }], { ignorePageNumbers: true }, ctx());
    if ("error" in none) throw new Error("expected ok");
    expect(none.data).toBe(bytes);
    expect(none.stats.note).toContain("No blank pages");
  });

  it("stops when cancelled", async () => {
    const ac = new AbortController(); ac.abort();
    const res = await run([{ name: "a.pdf", bytes: await sample() }], { ignorePageNumbers: true }, ctx(ac.signal));
    if ("error" in res) expect(res.error.code).toBe("cancelled"); else throw new Error("expected cancel");
  });
});
