// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";
import type { CompressionRenderer } from "../shared/compressPdf";
import { readFile } from "node:fs/promises";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: vi.fn() });
const image = new Uint8Array(await readFile(new URL("../../../tests/fixtures/sample.jpg", import.meta.url)));
const renderer: CompressionRenderer = { open: async () => ({ pageCount: 1, page: async () => ({ widthPt: 612, heightPt: 792, renderJpeg: async (dpi, quality) => { expect(dpi).toBe(96); expect(quality).toBe(0.55); return image; } }), close() {} }) };

it("uses the selected optimization profile", async () => {
  const doc = await PDFDocument.create();
  doc.addPage([612, 792]);
  const result = await run([{ name: "web.pdf", bytes: new Uint8Array(await doc.save()) }], { preset: "balanced" }, ctx(), {
    open: async () => ({ pageCount: 1, page: async () => ({ widthPt: 612, heightPt: 792, renderJpeg: async (dpi, quality) => { expect(dpi).toBe(144); expect(quality).toBe(0.72); return image; } }), close() {} }),
  });
  expect(result.ok).toBe(true);
});