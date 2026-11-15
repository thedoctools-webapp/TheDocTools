// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { encodePng } from "../extract-images-pdf/png";
import { readPageTexts } from "../shared/pdfText";
import { run, findRedactionBoxes, type RedactPage, type RedactRenderer } from "./engine";
import type { TextItemLike } from "../shared/pdfText";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const options = { terms: ["secret"], matchCase: false, wholeWord: true };
const png = encodePng(2, 2, 8, 6, new Uint8Array(16).fill(255));

function fakeRenderer(pages: RedactPage[], received: { boxes: number[][] } = { boxes: [] }): RedactRenderer {
  return {
    async open() {
      return {
        numPages: pages.length,
        page: async (number) => ({
          ...pages[number - 1],
          render: async (_scale, boxes) => { received.boxes.push(boxes.map((box) => box.x)); return png; },
        }),
        close() {},
      };
    },
  };
}

async function sourcePdf() {
  const doc = await PDFDocument.create();
  doc.setTitle("Secret client file");
  doc.setAuthor("Private Author");
  const page = doc.addPage([300, 200]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText("Secret account", { x: 20, y: 100, size: 16, font });
  const field = doc.getForm().createTextField("answer");
  field.setText("secret answer");
  field.addToPage(page, { x: 20, y: 50, width: 160, height: 20 });
  return doc.save();
}

const textItems: TextItemLike[] = [
  { str: "Secret account", transform: [16, 0, 0, 16, 20, 100], width: 100, height: 16 },
  { str: "unrelated", transform: [16, 0, 0, 16, 20, 80], width: 70, height: 16 },
];

describe("redact-pdf engine", () => {
  it("finds text split across pieces and matching visible form/comment rectangles", () => {
    const pieces: TextItemLike[] = [
      { str: "Sec", transform: [12, 0, 0, 12, 10, 40], width: 20, height: 12 },
      { str: "ret account", transform: [12, 0, 0, 12, 30, 40], width: 60, height: 12 },
    ];
    const found = findRedactionBoxes(pieces, [
      { fieldValue: "A secret answer", rect: [20, 50, 180, 70] },
      { contents: "A secret note", rect: [30, 80, 100, 95] },
    ], options);
    expect(found.matches).toBe(3);
    expect(found.overflow).toBe(false);
    expect(found.boxes).toHaveLength(4);
    expect(found.boxes[0].x).toBeLessThanOrEqual(10);
    expect(found.boxes[0].width).toBeGreaterThan(20);
  });

  it("saves a new picture-only PDF with no original text, form values, or document details", async () => {
    const original = await sourcePdf();
    const received = { boxes: [] as number[][] };
    const page: RedactPage = { widthPt: 300, heightPt: 200, textItems, annotations: [], render: async () => png };
    const result = await run([{ name: "client.pdf", bytes: original }], options, ctx(), fakeRenderer([page], received));
    if ("error" in result) throw new Error(result.error.message);

    expect(result.stats.itemsOut).toBe(1);
    expect(result.files?.[0].name).toBe("redacted_client.pdf");
    expect(received.boxes[0]).toHaveLength(1);
    const rebuilt = await PDFDocument.load(result.data, { updateMetadata: false });
    expect(rebuilt.getPageCount()).toBe(1);
    expect(rebuilt.getForm().getFields()).toHaveLength(0);
    expect(rebuilt.getTitle()).toBeUndefined();
    expect(rebuilt.getAuthor()).toBeUndefined();
    expect(Buffer.from(result.data).includes(Buffer.from("Secret account"))).toBe(false);
    expect((await readPageTexts(result.data)).join(" ")).not.toMatch(/secret|unrelated/i);
  });

  it("refuses to create an apparently successful output when no term matches", async () => {
    const page: RedactPage = { widthPt: 300, heightPt: 200, textItems: [{ ...textItems[1], str: "ordinary text" }], annotations: [], render: async () => png };
    const result = await run([{ name: "plain.pdf", bytes: await sourcePdf() }], options, ctx(), fakeRenderer([page]));
    if (!("error" in result)) throw new Error("expected a no-match error");
    expect(result.error.code).toBe("invalid_input");
    expect(result.error.message).toContain("No matching text was found");
  });

  it("honours cancellation before reading the PDF", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await run([{ name: "client.pdf", bytes: await sourcePdf() }], options, ctx(controller.signal), fakeRenderer([]));
    if (!("error" in result)) throw new Error("expected cancellation");
    expect(result.error.code).toBe("cancelled");
  });
});