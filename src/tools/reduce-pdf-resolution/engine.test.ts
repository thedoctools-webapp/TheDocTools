// @vitest-environment node
import { expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";
import { run } from "./engine";
import { silentLogger } from "../types";

it("uses the shared PDF compression engine with a selectable resolution preset", async () => {
  const jpg = new Uint8Array(await readFile(new URL("../../../tests/fixtures/sample.jpg", import.meta.url)));
  const doc = await PDFDocument.create();
  doc.addPage([612, 792]);
  const result = await run([{ name: "resolution.pdf", bytes: new Uint8Array(await doc.save()) }], { preset: "print" }, {
    signal: new AbortController().signal, logger: silentLogger, onProgress: vi.fn(),
  }, { open: async () => ({ pageCount: 1, page: async () => ({ widthPt: 612, heightPt: 792, renderJpeg: async (dpi, quality) => { expect(dpi).toBe(220); expect(quality).toBe(0.84); return jpg; } }), close() {} }) });
  expect(result.ok).toBe(true);
});