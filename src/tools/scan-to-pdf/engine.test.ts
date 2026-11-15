// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";
import config from "./tool.config";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const pixel = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

describe("scan-to-pdf engine", () => {
  it("accepts one to 200 photos, up to 50 MB each", () => {
    expect(config.input.minFiles).toBe(1);
    expect(config.input.maxFiles).toBe(200);
    expect(config.input.maxSizeMb).toBe(50);
  });

  it("combines uploaded photos into ordered image-backed PDF pages", async () => {
    const result = await run([
      { name: "first.png", bytes: pixel },
      { name: "second.png", bytes: pixel },
    ], {}, ctx());
    if ("error" in result) throw new Error(result.error.message);
    const output = await PDFDocument.load(result.data);
    expect(output.getPageCount()).toBe(2);
    expect(output.getPages().map((page) => [page.getWidth(), page.getHeight()])).toEqual([[1, 1], [1, 1]]);
    expect(result.stats.itemsOut).toBe(2);
    expect(result.stats.note).toBe("2 scanned pages added to PDF");
  });

  it("rejects missing photos and files with unsupported signatures", async () => {
    const empty = await run([], {}, ctx());
    expect("error" in empty && empty.error.code).toBe("invalid_input");
    const invalid = await run([{ name: "notes.png", bytes: new Uint8Array([1, 2, 3, 4]) }], {}, ctx());
    expect("error" in invalid && invalid.error.message).toContain("not a JPG or PNG picture");
  });

  it("honors cancellation before creating the document", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await run([{ name: "photo.png", bytes: pixel }], {}, ctx(controller.signal));
    expect("error" in result && result.error.code).toBe("cancelled");
  });
});