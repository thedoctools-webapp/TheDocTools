// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run } from "./engine";
import { buildNames, safeName } from "./names";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
const pdf = async () => { const d = await PDFDocument.create(); d.addPage(); return d.save(); };
const day = new Date("2026-11-09T12:00:00Z");

describe("batch-pdf-renamer", () => {
  it("numbers files in order with padding and a start number", () => {
    expect(buildNames(["x.pdf", "y.pdf", "z.pdf"], { pattern: "invoice-{n}", start: 9, digits: 3 }, day))
      .toEqual(["invoice-009.pdf", "invoice-010.pdf", "invoice-011.pdf"]);
  });

  it("fills {name} and {date}", () => {
    expect(buildNames(["Report.PDF"], { pattern: "{date}_{name}", start: 1, digits: 1 }, day)).toEqual(["2026-11-09_Report.pdf"]);
  });

  it("never repeats a name and never makes folders or bad characters", () => {
    expect(buildNames(["a.pdf", "b.pdf", "c.pdf"], { pattern: "same", start: 1, digits: 1 }, day)).toEqual(["same.pdf", "same (2).pdf", "same (3).pdf"]);
    expect(safeName("../q?:a/b")).toBe("-q--a-b.pdf");
    expect(safeName("   ")).toBe("document.pdf");
  });

  it("keeps the file contents byte for byte", async () => {
    const a = await pdf(), b = await pdf();
    const res = await run([{ name: "a.pdf", bytes: a }, { name: "b.pdf", bytes: b }], { pattern: "doc-{n}", start: 1, digits: 2 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect(res.files?.map((f) => f.name)).toEqual(["doc-01.pdf", "doc-02.pdf"]);
    expect(res.files?.[0].data).toBe(a);
    expect(res.files?.[1].data).toBe(b);
  });

  it("rejects files that are not PDFs", async () => {
    const res = await run([{ name: "note.pdf", bytes: new TextEncoder().encode("hello") }], { pattern: "{n}", start: 1, digits: 1 }, ctx());
    if (!("error" in res)) throw new Error("expected failure");
    expect(res.error.message).toContain("not a PDF");
  });
  it("inserts a file name exactly as it is, even when it looks like a pattern", () => {
    const day = new Date("2026-11-09T12:00:00Z");
    expect(buildNames(["Cost $& more $1.pdf"], { pattern: "{n}-{name}", start: 1, digits: 2 }, day)).toEqual(["01-Cost $& more $1.pdf"]);
    expect(buildNames(["{date} {n}.pdf"], { pattern: "{name}_{date}", start: 1, digits: 1 }, day)).toEqual(["{date} {n}_2026-11-09.pdf"]);
  });
});
