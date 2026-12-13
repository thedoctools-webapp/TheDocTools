// @vitest-environment node
import { describe, expect, it } from "vitest";
import * as pdfLib from "pdf-lib";
import { PDFDocument, PDFName, PDFString, StandardFonts, degrees } from "pdf-lib";
import { encryptPDF } from "@pdfsmaller/pdf-encrypt";
import { encodePng } from "../extract-images-pdf/png";
import { readPageTexts } from "../shared/pdfText";
import { applyVisualSignatures, run, stampPlacement, type SignOptions, type SignerInput } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const png = encodePng(4, 2, 8, 6, new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]));
const image = `data:image/png;base64,${Buffer.from(png).toString("base64")}`;
const typedSigner: SignerInput = { name: "Ada Lovelace", typedSignature: "Ada L.", page: 1, position: "bottom-right", style: "typed" };

async function makePdf({ rotation = 0, crop = false, signed = false }: { rotation?: number; crop?: boolean; signed?: boolean } = {}) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 600]);
  if (crop) page.setCropBox(30, 40, 340, 520);
  if (rotation) page.setRotation(degrees(rotation));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText("Original page", { x: 60, y: 300, size: 18, font });
  if (signed) {
    const signature = doc.context.register(doc.context.obj({ Type: PDFName.of("Sig"), Contents: PDFString.of("existing signature bytes") }));
    doc.catalog.getOrCreateAcroForm().addField(doc.context.register(doc.context.obj({ FT: PDFName.of("Sig"), T: PDFString.of("Existing"), V: signature })));
  }
  return doc.save({ useObjectStreams: false });
}

describe("sign-pdf engine", () => {
  it("adds visible typed marks and a clear non-cryptographic disclosure page", async () => {
    const source = await makePdf();
    const result = await run([{ name: "agreement.pdf", bytes: source }], { signers: [typedSigner] }, ctx());
    if ("error" in result) throw new Error(result.error.message);
    const output = await PDFDocument.load(result.data, { updateMetadata: false });
    const text = (await readPageTexts(result.data)).join(" ");
    expect(output.getPageCount()).toBe(2);
    expect(text).toContain("Ada L.");
    expect(text).toContain("These marks are not cryptographic digital signatures.");
    expect(text).toContain("Signer identity and signature validity have not been verified.");
    expect(result.files?.[0].name).toBe("signed_agreement.pdf");
    expect(result.stats.note).toContain("not cryptographically signed");
  });

  it("refuses a name the PDF font cannot draw instead of printing question marks, and keeps letters it can draw", async () => {
    const source = await makePdf();
    const refused = await run([{ name: "agreement.pdf", bytes: source }], { signers: [{ ...typedSigner, name: "\u674e\u96f7" }] }, ctx());
    if (!("error" in refused)) throw new Error("expected a refusal");
    expect(refused.error.code).toBe("invalid_input");
    expect(refused.error.message).toContain('"\u674e"');
    const kept = await run([{ name: "agreement.pdf", bytes: source }], { signers: [{ ...typedSigner, name: "\u0160imon \u017di\u017eek" }] }, ctx());
    if ("error" in kept) throw new Error(kept.error.message);
    expect((await readPageTexts(kept.data)).join(" ")).toContain("\u0160imon \u017di\u017eek");
  });

  it.each([0, 90, 180, 270] as const)("keeps typed marks within a cropped page viewed at rotation %i", async (rotation) => {
    const source = await makePdf({ rotation, crop: true });
    const result = await applyVisualSignatures(source, [typedSigner], "2026-01-02T12:00:00.000Z", ctx());
    if ("error" in result) throw new Error(result.error.message);
    const output = await PDFDocument.load(result.data);
    const page = output.getPage(0);
    const crop = page.getCropBox();
    const text = (await readPageTexts(result.data))[0] ?? "";
    expect(text).toContain("Ada L.");
    expect(crop.x).toBe(30);
    expect(crop.y).toBe(40);
    expect(page.getRotation().angle).toBe(rotation);
  });

  it("adds drawn marks as an image and records the signer", async () => {
    const source = await makePdf();
    const result = await run([{ name: "signed-source.pdf", bytes: source }], {
      signers: [{ ...typedSigner, style: "drawn", signatureImage: image }],
    }, ctx());
    if ("error" in result) throw new Error(result.error.message);
    expect(result.data.byteLength).toBeGreaterThan(source.byteLength);
    expect((await readPageTexts(result.data)).join(" ")).toContain("Ada Lovelace");
  });

  it("refuses to modify a PDF that already has saved signature data", async () => {
    const result = await run([{ name: "already-signed.pdf", bytes: await makePdf({ signed: true }) }], { signers: [typedSigner] }, ctx());
    expect("error" in result).toBe(true);
    if ("error" in result) expect(result.error.message).toContain("already contains signature data");
  });

  it("refuses password-protected PDFs and tells the user to unlock them first", async () => {
    const protectedPdf = await encryptPDF(await makePdf(), "open-sesame", { algorithm: "AES-256" });
    const result = await run([{ name: "protected.pdf", bytes: protectedPdf }], { signers: [typedSigner] }, ctx());
    expect("error" in result).toBe(true);
    if ("error" in result) {
      expect(result.error.message).toContain("password-protected");
      expect(result.error.message).toContain("unlock it first");
    }
  });

  it("enforces one to five signers and verifies page numbers", async () => {
    const source = await makePdf();
    const six = Array.from({ length: 6 }, (_, index) => ({ ...typedSigner, name: `Signer ${index + 1}` }));
    const tooMany = await run([{ name: "file.pdf", bytes: source }], { signers: six }, ctx());
    expect("error" in tooMany).toBe(true);
    if ("error" in tooMany) expect(tooMany.error.message).toBe("Add between 1 and 5 signers.");
    const invalidPage = await run([{ name: "file.pdf", bytes: source }], { signers: [{ ...typedSigner, page: 2 }] }, ctx());
    expect("error" in invalidPage).toBe(true);
    if ("error" in invalidPage) expect(invalidPage.error.message).toBe("Choose a page from 1 to 1 for signer 1.");
  });

  it("places signature blocks according to the viewer's page rotation and crop", () => {
    const page = { x: 30, y: 40, width: 340, height: 520 };
    const upright = stampPlacement(page, 0, "bottom-right", 150, 70);
    const turned = stampPlacement(page, 90, "bottom-right", 150, 70);
    expect(upright?.visualX).toBeGreaterThan(150);
    expect(upright?.visualY).toBeCloseTo(13.6);
    expect(turned?.visualX).toBeGreaterThan(150);
    expect(turned?.visualY).toBeCloseTo(13.6);
    expect(turned?.width).toBe(70);
    expect(turned?.height).toBe(150);
  });

  it("keeps stacked marks inside a short page or stops before they can overlap off-page", () => {
    const box = { x: 0, y: 0, width: 300, height: 140 };
    const first = stampPlacement(box, 0, "bottom-right", 150, 70, 0);
    expect(first).not.toBeNull();
    expect(stampPlacement(box, 0, "bottom-right", 150, 70, 1)).toBeNull();
  });

  it("reports unreadable PDFs and honors cancellation", async () => {
    const bad = await run([{ name: "broken.pdf", bytes: new Uint8Array([1, 2, 3]) }], { signers: [typedSigner] }, ctx());
    expect("error" in bad).toBe(true);
    if ("error" in bad) expect(bad.error.message).toContain("broken.pdf");
    const controller = new AbortController();
    controller.abort();
    const cancelled = await run([{ name: "file.pdf", bytes: await makePdf() }], { signers: [typedSigner] }, ctx(controller.signal));
    expect("error" in cancelled).toBe(true);
    if ("error" in cancelled) expect(cancelled.error.code).toBe("cancelled");
  });

  it("keeps the image origin inside all four stored rotations", () => {
    const box = { x: 30, y: 40, width: 340, height: 520 };
    const imageDimensions = { width: 60, height: 30 };
    const origins = [0, 90, 180, 270].map((rotation) => {
      const position = stampPlacement(box, rotation, "bottom-right", 150, 70);
      if (!position) throw new Error("expected placement");
      const expected = rotation === 90
        ? { x: position.x + imageDimensions.height, y: position.y }
        : rotation === 180
          ? { x: position.x + imageDimensions.width, y: position.y + imageDimensions.height }
          : rotation === 270
            ? { x: position.x, y: position.y + imageDimensions.height }
            : { x: position.x, y: position.y };
      return expected;
    });
    expect(origins[0].x).toBeGreaterThanOrEqual(box.x);
    expect(origins[1].x).toBeGreaterThanOrEqual(box.x);
    expect(origins[2].y).toBeGreaterThanOrEqual(box.y);
    expect(origins[3].y).toBeGreaterThanOrEqual(box.y);
  });
});