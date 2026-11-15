// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { encodePng } from "../extract-images-pdf/png";
import { readPageTexts } from "../shared/pdfText";
import { run } from "./engine";
import type { RedactPage, RedactRenderer } from "../redact-pdf/engine";
import { silentLogger } from "../types";

const ctx = { signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} };
const png = encodePng(2, 2, 8, 6, new Uint8Array(16).fill(255));

async function makePdf() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 400]);
  page.setCropBox(50, 60, 200, 100);
  page.setRotation(degrees(90));
  return doc.save({ useObjectStreams: false });
}

function renderer(page: RedactPage): RedactRenderer {
  return {
    async open() {
      return { numPages: 1, page: async () => ({ ...page, render: async () => png }), close() {} };
    },
  };
}

describe("replace-text-pdf engine", () => {
  it("covers the selected source area and adds searchable replacement text to a flattened PDF", async () => {
    const source = await makePdf();
    const page: RedactPage = { widthPt: 100, heightPt: 200, textItems: [], annotations: [], render: async () => png };
    const result = await run([{ name: "source.pdf", bytes: source }], { regions: [{ page: 1, x: 10, y: 20, width: 60, height: 24, replacementText: "Revised", fontSize: 12 }] }, ctx, renderer(page));
    if (!("files" in result)) throw new Error("expected replacement PDF output");
    const output = await PDFDocument.load(result.data, { updateMetadata: false });
    expect(output.getPageCount()).toBe(1);
    const texts = (await readPageTexts(result.data)).join(" ");
    expect(texts).toContain("Revised");
    expect(texts).not.toContain("source");
    expect(result.stats.note).toContain("original page content is flattened");
  });

  it("does not produce an output when replacement text does not fit in the selected area", async () => {
    const page: RedactPage = { widthPt: 100, heightPt: 200, textItems: [], annotations: [], render: async () => png };
    const result = await run([{ name: "source.pdf", bytes: await makePdf() }], { regions: [{ page: 1, x: 10, y: 20, width: 10, height: 8, replacementText: "Long text", fontSize: 12 }] }, ctx, renderer(page));
    if (!("error" in result)) throw new Error("expected replacement fit error");
    expect(result.error.code).toBe("invalid_input");
    expect(result.error.message).toContain("does not fit");
  });
});