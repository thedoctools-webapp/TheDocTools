// @vitest-environment node
import { expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";
import { run } from "./engine";
import { silentLogger } from "../types";

it("uses the shared PDF compression engine and preserves readable PDF output", async () => {
  const jpg = new Uint8Array(await readFile(new URL("../../../tests/fixtures/compression-noise.jpg", import.meta.url)));
  const source = new Uint8Array(await readFile(new URL("../../../tests/fixtures/compression-sample.pdf", import.meta.url)));
  const result = await run([{ name: "images.pdf", bytes: source }], { preset: "balanced" }, {
    signal: new AbortController().signal, logger: silentLogger, onProgress: vi.fn(),
  }, { open: async () => ({ pageCount: 3, page: async () => ({ widthPt: 612, heightPt: 792, renderJpeg: async () => jpg }), close() {} }) });
  if ("error" in result) throw new Error(result.error.message);
  const output = await PDFDocument.load(result.data);
  expect(output.getPageCount()).toBe(3);
  expect(result.stats.bytesOut).toBeLessThan(source.length);
});