// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

describe("remove-unused-objects engine", () => {
  it("drops leftover objects and keeps the pages", async () => {
    const doc = await PDFDocument.create();
    doc.addPage().drawText("Keep me", { x: 20, y: 20 });
    doc.addPage();
    // A big leftover nothing points to.
    doc.context.register(doc.context.flateStream("x".repeat(50000)));
    doc.context.register(doc.context.obj({ Leftover: true }));
    const bytes = await doc.save();
    const res = await run([{ name: "a.pdf", bytes }], {}, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect((await PDFDocument.load(res.data)).getPageCount()).toBe(2);
    expect(res.stats.note).toMatch(/^Removed 2 unused parts/);
  });
});
