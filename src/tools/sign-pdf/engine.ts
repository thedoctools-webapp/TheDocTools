import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { dataUrlToBytes } from "@/lib/dataUrl";
import { hasExistingSignatureOrCertification } from "../shared/pdfSignatureSafety";
import { PRINTABLE_HINT, nameCharacters, unprintable } from "../shared/pdfNotes";

export const MAX_SIGNERS = 5;
export const MAX_SIGNATURE_PAGES = 500;
const MAX_FILE_BYTES = 100 * 1024 * 1024;
const MAX_BLOCK_WIDTH = 150;
const DRAWN_MARK_HEIGHT = 42;
const TYPED_MARK_HEIGHT = 28;
const MARGIN = 24;

export type SignaturePosition = "bottom-right" | "bottom-left" | "bottom-center" | "top-right" | "top-left";
export type SignatureStyle = "drawn" | "typed";

export interface SignerInput {
  name: string;
  page: number;
  position: SignaturePosition;
  style: SignatureStyle;
  signatureImage?: string;
  typedSignature?: string;
}

export interface SignOptions { signers: SignerInput[] }
interface PageBox { x: number; y: number; width: number; height: number }
export interface StampPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  visualX: number;
  visualY: number;
  visualWidth: number;
  visualHeight: number;
  rotation: number;
}

/** Returns the stored-page box for a signature mark positioned as the viewer sees the page. */
export function stampPlacement(box: PageBox, rotation: number, position: SignaturePosition, width: number, height: number, slot = 0): StampPlacement | null {
  const angle = (((Math.round(rotation / 90) * 90) % 360) + 360) % 360;
  const sideways = angle === 90 || angle === 270;
  const viewWidth = sideways ? box.height : box.width;
  const viewHeight = sideways ? box.width : box.height;
  const margin = Math.min(MARGIN, Math.max(8, Math.min(viewWidth, viewHeight) * 0.04));
  if (width > viewWidth - margin * 2 || (slot === 0 && height > viewHeight - margin * 2)) return null;
  const fit = Math.min(1, (viewWidth - margin * 2) / width);
  if (!Number.isFinite(fit) || fit <= 0) return null;
  const fittedWidth = width * fit;
  const fittedHeight = height * fit;
  const gap = Math.min(8, margin / 3);
  const stack = slot * (height + gap);
  const left = position.endsWith("left") ? margin : position.endsWith("right") ? viewWidth - margin - fittedWidth : (viewWidth - fittedWidth) / 2;
  const lower = position.startsWith("bottom") ? margin + stack : viewHeight - margin - fittedHeight - stack;
  if (lower < margin || lower + fittedHeight > viewHeight - margin) return null;

  const centerX = left + fittedWidth / 2;
  const centerY = lower + fittedHeight / 2;
  const stored = angle === 90
    ? { x: box.width - centerY, y: centerX }
    : angle === 180
      ? { x: box.width - centerX, y: box.height - centerY }
      : angle === 270
        ? { x: centerY, y: box.height - centerX }
        : { x: centerX, y: centerY };

  const storedWidth = sideways ? fittedHeight : fittedWidth;
  const storedHeight = sideways ? fittedWidth : fittedHeight;
  return {
    x: box.x + stored.x - storedWidth / 2,
    y: box.y + stored.y - storedHeight / 2,
    width: storedWidth,
    height: storedHeight,
    visualX: left,
    visualY: lower,
    visualWidth: fittedWidth,
    visualHeight: fittedHeight,
    rotation: angle,
  };
}

function toStoredPoint(box: PageBox, rotation: number, x: number, y: number) {
  const angle = (((Math.round(rotation / 90) * 90) % 360) + 360) % 360;
  const point = angle === 90
    ? { x: box.width - y, y: x }
    : angle === 180
      ? { x: box.width - x, y: box.height - y }
      : angle === 270
        ? { x: y, y: box.height - x }
        : { x, y };
  return { x: box.x + point.x, y: box.y + point.y };
}

function imageOrigin(placement: StampPlacement, rotation: number) {
  const angle = (((Math.round(rotation / 90) * 90) % 360) + 360) % 360;
  if (angle === 90) return { x: placement.x + placement.height, y: placement.y };
  if (angle === 180) return { x: placement.x + placement.width, y: placement.y + placement.height };
  if (angle === 270) return { x: placement.x, y: placement.y + placement.height };
  return { x: placement.x, y: placement.y };
}

function textRotationForPage(rotation: number) {
  return (((Math.round(rotation / 90) * 90) % 360) + 360) % 360;
}

/** Line breaks and control characters become spaces. Letters are never swapped: a name the font cannot draw is refused before anything is added. */
const safeText = (value: string) => value.replace(/[\r\n\t\u0000-\u001f\u007f]/g, " ").trim();

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function decodeSignatureImage(dataUrl: string | undefined): Uint8Array | null {
  if (!dataUrl?.startsWith("data:image/png;base64,")) return null;
  try {
    const bytes = dataUrlToBytes(dataUrl);
    const header = [137, 80, 78, 71, 13, 10, 26, 10];
    return header.every((byte, index) => bytes[index] === byte) ? bytes : null;
  } catch {
    return null;
  }
}

const POSITIONS = new Set<SignaturePosition>(["bottom-right", "bottom-left", "bottom-center", "top-right", "top-left"]);

function validateSigners(signers: SignerInput[], pageCount: number): string | null {
  if (!Array.isArray(signers) || signers.length < 1 || signers.length > MAX_SIGNERS) return `Add between 1 and ${MAX_SIGNERS} signers.`;
  for (let index = 0; index < signers.length; index++) {
    const signer = signers[index];
    if (!signer.name.trim()) return `Add a name for signer ${index + 1}.`;
    if (!Number.isInteger(signer.page) || signer.page < 1 || signer.page > pageCount) return `Choose a page from 1 to ${pageCount} for signer ${index + 1}.`;
    if (!POSITIONS.has(signer.position)) return `Choose a valid position for signer ${index + 1}.`;
    if (signer.style === "drawn" && !decodeSignatureImage(signer.signatureImage)) return `Draw a signature for signer ${index + 1}, or choose typed signature.`;
    if (signer.style === "typed" && !signer.typedSignature?.trim()) return `Type a signature for signer ${index + 1}.`;
    if (signer.style !== "drawn" && signer.style !== "typed") return `Choose a signature style for signer ${index + 1}.`;
  }
  return null;
}

/** Adds visible signature marks and an explicit disclosure page. This is not cryptographic e-signature signing. */
export async function applyVisualSignatures(bytes: Uint8Array, signers: SignerInput[], signedAt: string, ctx: EngineContext): Promise<EngineResult> {
  if (bytes.byteLength > MAX_FILE_BYTES) return { ok: false, error: { code: "invalid_input", message: "This PDF is larger than 100 MB. Choose a smaller file." } };
  try {
    throwIfAborted(ctx.signal);
    const { PDFDocument, PDFName, PDFSignature, StandardFonts, degrees, rgb } = await import("pdf-lib");
    let doc;
    try {
      doc = await PDFDocument.load(bytes, { updateMetadata: false });
    } catch {
      return { ok: false, error: { code: "invalid_input", message: "This PDF could not be opened. If it is password-protected, unlock it first." } };
    }
    if (doc.isEncrypted) return { ok: false, error: { code: "invalid_input", message: "This PDF is password-protected. Unlock it first, then add visible signature marks." } };
    const pages = doc.getPages();
    if (pages.length > MAX_SIGNATURE_PAGES) return { ok: false, error: { code: "invalid_input", message: `This PDF has ${pages.length} pages. Sign files with up to ${MAX_SIGNATURE_PAGES} pages at a time.` } };
    const signerError = validateSigners(signers, pages.length);
    if (signerError) return { ok: false, error: { code: "invalid_input", message: signerError } };

    if (hasExistingSignatureOrCertification(doc, await import("pdf-lib"))) {
      return { ok: false, error: { code: "invalid_input", message: "This PDF already contains signature data. Editing it could invalidate an existing signature, so no changes were made." } };
    }

    const regular = await doc.embedFont(StandardFonts.Helvetica);
    const italic = await doc.embedFont(StandardFonts.HelveticaOblique);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    for (let index = 0; index < signers.length; index++) {
      const typed = signers[index].style === "typed" ? signers[index].typedSignature ?? "" : "";
      const missing = unprintable(regular, safeText(`${signers[index].name} ${typed}`));
      if (missing.length) return { ok: false, error: { code: "invalid_input", message: `The name or typed signature of signer ${index + 1} holds characters the PDF font cannot draw: ${nameCharacters(missing)}. ${PRINTABLE_HINT} Use a drawn signature and a name in Latin letters.` } };
    }
    const sourceFingerprint = await sha256Hex(bytes);
    const signedNames: { name: string; page: number; time: string }[] = [];
    const occupied = new Map<string, number>();

    for (let index = 0; index < signers.length; index++) {
      throwIfAborted(ctx.signal);
      const signer = signers[index];
      const page = pages[signer.page - 1];
      const crop = page.getCropBox();
      const cropBox = { x: crop.x, y: crop.y, width: crop.width, height: crop.height };
      const angle = page.getRotation().angle;
      const stackKey = `${signer.page}:${signer.position}`;
      const slot = occupied.get(stackKey) ?? 0;
      occupied.set(stackKey, slot + 1);
      const name = safeText(signer.name).slice(0, 120);
      const shownSignature = safeText(signer.style === "typed" ? signer.typedSignature ?? "" : signer.name).slice(0, 80);
      const time = signedAt;
      const isDrawn = signer.style === "drawn";
      const markHeight = isDrawn ? DRAWN_MARK_HEIGHT : TYPED_MARK_HEIGHT;
      const blockHeight = markHeight + 28;
      const placement = stampPlacement(cropBox, angle, signer.position, MAX_BLOCK_WIDTH, blockHeight, slot);
      if (!placement) return { ok: false, error: { code: "invalid_input", message: `There is not enough room for signer ${index + 1} at the selected position on page ${signer.page}.` } };

      const stampScale = placement.width / MAX_BLOCK_WIDTH;
      const labelHeight = 28 * stampScale;
      const viewLineY = placement.visualY + 25 * stampScale;
      const visualRotation = textRotationForPage(angle);
      const rotation = degrees(visualRotation);
      const lineStart = toStoredPoint(cropBox, angle, placement.visualX, viewLineY);
      const lineEnd = toStoredPoint(cropBox, angle, placement.visualX + placement.visualWidth, viewLineY);
      const labelPoint = toStoredPoint(cropBox, angle, placement.visualX + 2 * stampScale, placement.visualY + 15 * stampScale);
      const datePoint = toStoredPoint(cropBox, angle, placement.visualX + 2 * stampScale, placement.visualY + 5 * stampScale);
      page.drawLine({ start: lineStart, end: lineEnd, thickness: Math.max(0.4, 0.5 * stampScale), color: rgb(0.3, 0.3, 0.3) });
      page.drawText(name, { x: labelPoint.x, y: labelPoint.y, size: 8 * stampScale, font: bold, rotate: rotation });
      page.drawText(new Date(time).toLocaleDateString(), { x: datePoint.x, y: datePoint.y, size: 7 * stampScale, font: regular, rotate: rotation });

      if (isDrawn) {
        const imageBytes = decodeSignatureImage(signer.signatureImage);
        if (!imageBytes) return { ok: false, error: { code: "invalid_input", message: `The drawing for signer ${index + 1} is not a valid PNG. Draw it again.` } };
        const image = await doc.embedPng(imageBytes);
        const fit = Math.min(MAX_BLOCK_WIDTH / image.width, DRAWN_MARK_HEIGHT / image.height);
        const width = image.width * fit * stampScale;
        const height = image.height * fit * stampScale;
        const visualX = placement.visualX + (placement.visualWidth - width) / 2;
        const visualY = viewLineY + 2 * stampScale;
        const imageBox = stampPlacement(cropBox, angle, signer.position, width / stampScale, height / stampScale, slot);
        if (!imageBox) return { ok: false, error: { code: "invalid_input", message: `There is not enough room for signer ${index + 1} at the selected position on page ${signer.page}.` } };
        const imagePlacement = { ...imageBox, visualX, visualY, visualWidth: width, visualHeight: height };
        const origin = imageOrigin(imagePlacement, angle);
        page.drawImage(image, { x: origin.x, y: origin.y, width, height, rotate: rotation });
      } else {
        const size = 18 * stampScale;
        const text = shownSignature || name;
        const textWidth = italic.widthOfTextAtSize(text, size);
        const fittedSize = textWidth > placement.width - 6 * stampScale ? size * ((placement.width - 6 * stampScale) / textWidth) : size;
        const fittedWidth = italic.widthOfTextAtSize(text, fittedSize);
        const signaturePoint = toStoredPoint(cropBox, angle, placement.visualX + (placement.visualWidth - fittedWidth) / 2, viewLineY + 3 * stampScale);
        page.drawText(text, { x: signaturePoint.x, y: signaturePoint.y, size: fittedSize, font: italic, rotate: rotation });
      }
      signedNames.push({ name, page: signer.page, time });
      ctx.onProgress(10 + Math.round(((index + 1) / signers.length) * 55), `Placing signature ${index + 1} of ${signers.length}`);
    }

    throwIfAborted(ctx.signal);
    const summary = doc.addPage([595, 842]);
    let y = 780;
    summary.drawText("Visual signing record", { x: 50, y, size: 18, font: bold });
    y -= 26;
    summary.drawText("These marks are not cryptographic digital signatures.", { x: 50, y, size: 10, font: bold });
    y -= 18;
    summary.drawText("Signer identity and signature validity have not been verified.", { x: 50, y, size: 9, font: regular });
    y -= 34;
    signedNames.forEach(({ name, page, time }, index) => {
      summary.drawText(`${index + 1}. ${safeText(name).slice(0, 120)}`, { x: 50, y, size: 11, font: bold });
      summary.drawText(`Page ${page} | ${new Date(time).toISOString()}`, { x: 70, y: y - 15, size: 9, font: regular });
      y -= 40;
    });
    y -= 4;
    summary.drawText("Source PDF SHA-256 reference (not proof of identity or signing):", { x: 50, y, size: 9, font: bold });
    summary.drawText(sourceFingerprint, { x: 50, y: y - 15, size: 8, font: regular });

    throwIfAborted(ctx.signal);
    ctx.onProgress(78, "Saving PDF");
    const data = await doc.save({ useObjectStreams: true });
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      files: [{ name: "signed.pdf", data, mime: "application/pdf" }],
      stats: { bytesIn: bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: signers.length, note: `${signers.length} visual ${signers.length === 1 ? "signature mark" : "signature marks"} added | not cryptographically signed` },
    };
  } catch (error) {
    if ((error as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("sign-pdf failed", error);
    return { ok: false, error: { code: "processing_failed", message: "The PDF could not be signed visually. Check the file and try again." } };
  }
}

export async function run(input: FileInput[], options: SignOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const file = input[0];
  if (file.bytes.byteLength > MAX_FILE_BYTES) return { ok: false, error: { code: "invalid_input", message: "This PDF is larger than 100 MB. Choose a smaller file." } };
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(5, `Reading ${file.name}`);
    const { PDFDocument } = await import("pdf-lib");
    let doc;
    try {
      const hasPdfHeader = new TextDecoder("latin1").decode(file.bytes.subarray(0, 1024)).includes("%PDF-");
      if (!hasPdfHeader) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" does not appear to be a PDF file.` } };
      doc = await PDFDocument.load(file.bytes, { updateMetadata: false });
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. If it is password-protected, unlock it first.` } };
    }
    if (doc.isEncrypted) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is password-protected. Unlock it first, then add visible signature marks.` } };
    const pageCount = doc.getPageCount();
    if (pageCount < 1) return { ok: false, error: { code: "invalid_input", message: "This PDF has no pages to sign." } };
    if (pageCount > MAX_SIGNATURE_PAGES) return { ok: false, error: { code: "invalid_input", message: `This PDF has ${pageCount} pages. Sign files with up to ${MAX_SIGNATURE_PAGES} pages at a time.` } };
    const error = validateSigners(options.signers, pageCount);
    if (error) return { ok: false, error: { code: "invalid_input", message: error } };
    const result = await applyVisualSignatures(file.bytes, options.signers, new Date().toISOString(), ctx);
    if (!result.ok) return result;
    const basename = file.name.replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim().slice(0, 80) || "document";
    const outputName = `signed_${basename}.pdf`;
    return {
      ...result,
      files: [{ name: outputName, data: result.data, mime: "application/pdf" }],
    };
  } catch (error) {
    if ((error as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("sign-pdf failed", error);
    return { ok: false, error: { code: "processing_failed", message: "The PDF could not be opened. Please try another file." } };
  }
}