// Shared rules for tools that add something to chosen pages of a PDF or write typed text into one
// (Annotate PDF, PDF Markup, Fill PDF Forms, Create Fillable PDF).
import type { PDFDocument, PDFFont } from "pdf-lib";
import type { EngineFailure, FileInput } from "../types";
import { parseRanges } from "../split-pdf/engine";
import { hasExistingSignatureOrCertification } from "./pdfSignatureSafety";
import { viewerPointToPdf, visualSize, type Box } from "./pageGeometry";

export type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
export const CORNERS: ReadonlyArray<readonly [Corner, string]> = [["top-left", "Top left"], ["top-right", "Top right"], ["bottom-left", "Bottom left"], ["bottom-right", "Bottom right"]];

export interface PageChoice { pages: "all" | "some"; range?: string }

export const invalid = (message: string): EngineFailure => ({ ok: false, error: { code: "invalid_input", message } });
export const isFailure = (value: unknown): value is EngineFailure => typeof value === "object" && value !== null && (value as EngineFailure).ok === false;

const withXfa = new WeakSet<PDFDocument>();
/** True when the opened file carried an XFA copy of its form (an older format that Adobe readers prefer over the normal fields). */
export const hadXfaCopy = (doc: PDFDocument) => withXfa.has(doc);

/** Opens a PDF that is about to be changed. Locked, damaged, signed and certified files are refused with the reason. */
export async function openForChange(file: FileInput, lib: typeof import("pdf-lib"), change: string): Promise<PDFDocument | EngineFailure> {
  let doc: PDFDocument;
  try {
    doc = await lib.PDFDocument.load(file.bytes);
  } catch (e) {
    const locked = /encrypt/i.test(String((e as Error)?.message));
    return invalid(locked ? `"${file.name}" is locked. Unlock it first with Unlock PDF.` : `"${file.name}" could not be read. It may be damaged.`);
  }
  // pdf-lib drops a form's XFA copy the first time the form is read, so it is noted before anything reads it.
  if (doc.catalog.lookupMaybe(lib.PDFName.of("AcroForm"), lib.PDFDict)?.has(lib.PDFName.of("XFA"))) withXfa.add(doc);
  let signed = false;
  try { signed = hasExistingSignatureOrCertification(doc, lib); } catch { signed = false; }
  if (signed) return invalid(`"${file.name}" is signed or certified. ${change} would break that signature, so the file is left as it is.`);
  return doc;
}

/** Zero-based pages to work on, in page order, or the reason the typed pages cannot be used. */
export function pickPages(choice: PageChoice, total: number): number[] | string {
  if (choice.pages !== "some") return Array.from({ length: total }, (_, i) => i);
  const groups = parseRanges(choice.range ?? "", total);
  if (typeof groups === "string") return groups;
  return [...new Set(groups.flat())].sort((a, b) => a - b);
}

/** Where a box of this size sits in a corner of the page as the viewer shows it (x, y from the visible lower-left). */
export function cornerSpot(box: Box, rotation: number, corner: Corner, width: number, height: number, margin: number) {
  const seen = visualSize(box, rotation);
  return {
    x: corner.endsWith("left") ? margin : seen.width - margin - width,
    y: corner.startsWith("bottom") ? margin : seen.height - margin - height,
  };
}

/** A box given as the viewer sees the page, as [left, bottom, right, top] in the stored page's own space. */
export function viewerRectToPdf(box: Box, rotation: number, x: number, y: number, width: number, height: number): [number, number, number, number] {
  const a = viewerPointToPdf(box, rotation, x, y);
  const b = viewerPointToPdf(box, rotation, x + width, y + height);
  return [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)];
}

/** The characters of a text that a PDF's built-in font cannot draw (each once, line breaks and tabs aside). */
export function unprintable(font: PDFFont, text: string): string[] {
  const known = new Set(font.getCharacterSet());
  const missing = new Set<string>();
  for (const ch of text) {
    if (ch === "\n" || ch === "\r" || ch === "\t") continue;
    if (!known.has(ch.codePointAt(0)!)) missing.add(ch);
  }
  return [...missing];
}

/** Names up to five characters for an error message. */
export function nameCharacters(chars: string[]): string {
  const shown = chars.slice(0, 5).map((ch) => (/\p{C}/u.test(ch) ? `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}` : `"${ch}"`));
  return shown.join(", ") + (chars.length > 5 ? ` and ${chars.length - 5} more` : "");
}

export const PRINTABLE_HINT = "The PDF's built-in font holds Latin letters, numbers and common punctuation only.";

/** "3 pages" / "1 page". */
export const countOf = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
