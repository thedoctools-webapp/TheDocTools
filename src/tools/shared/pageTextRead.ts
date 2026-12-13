// Reads the text pieces of PDF pages with their positions as the viewer shows them (pdf.js), for the tools
// that rebuild text as a Word document or a spreadsheet. Engines take the reader as a parameter so tests can pass fixed pieces.
import type { EngineContext, EngineFailure, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { loadPdfJs } from "./pdfText";
import { pickPages, type PageChoice } from "./pdfNotes";
import type { PagePieces, Piece } from "./pageText";

export interface PieceDoc { numPages: number; page(n: number): Promise<PagePieces>; close(): Promise<void> | void }
export type PieceReader = (bytes: Uint8Array) => Promise<PieceDoc | { needsPassword: true }>;

interface RawItem { str?: string; transform?: number[]; width?: number }

export const readPieces: PieceReader = async (bytes) => {
  const pdfjs = await loadPdfJs();
  let pdf: Awaited<ReturnType<typeof pdfjs.getDocument>["promise"]>;
  try {
    // pdf.js may take over the buffer, so give it a copy.
    pdf = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, useSystemFonts: false, verbosity: 0 } as Parameters<typeof pdfjs.getDocument>[0]).promise;
  } catch (e) {
    if ((e as Error)?.name === "PasswordException") return { needsPassword: true };
    throw e;
  }
  return {
    numPages: pdf.numPages,
    async page(n) {
      const page = await pdf.getPage(n);
      const view = page.getViewport({ scale: 1 }); // includes the page's turn and crop box
      const content = await page.getTextContent();
      const pieces: Piece[] = [];
      for (const item of content.items as RawItem[]) {
        if (typeof item.str !== "string" || !item.transform) continue;
        const m = pdfjs.Util.transform(view.transform, item.transform) as number[];
        const size = Math.hypot(m[2], m[3]) || 1;
        const angle = Math.atan2(m[1], m[0]);
        pieces.push({ str: item.str, x: m[4], y: m[5], width: item.width ?? 0, size, turned: Math.abs(angle) > 0.09 || undefined });
      }
      page.cleanup();
      return { number: n, width: view.width, height: view.height, pieces };
    },
    close: () => pdf.destroy(),
  };
};

const invalid = (message: string): EngineFailure => ({ ok: false, error: { code: "invalid_input", message } });

/** Opens one PDF and reads the chosen pages, with the refusals every text converter shares. Progress runs from 5 to 70. */
export async function readChosenPages(input: FileInput[], choice: PageChoice, ctx: EngineContext, reader: PieceReader = readPieces): Promise<{ file: FileInput; total: number; pages: PagePieces[] } | EngineFailure> {
  if (input.length !== 1) return invalid("Add one PDF file.");
  const [file] = input;
  ctx.onProgress(5, `Opening ${file.name}`);
  let opened: Awaited<ReturnType<PieceReader>>;
  try { opened = await reader(file.bytes); }
  catch { return invalid(`"${file.name}" could not be read. It may be damaged or not a PDF. Try Repair PDF first.`); }
  if ("needsPassword" in opened) return invalid(`"${file.name}" needs a password to open. Remove it with Unlock PDF first, then try again.`);
  try {
    const picked = pickPages(choice, opened.numPages);
    if (typeof picked === "string") return invalid(picked);
    const pages: PagePieces[] = [];
    for (let i = 0; i < picked.length; i++) {
      throwIfAborted(ctx.signal);
      ctx.onProgress(5 + Math.round((i / picked.length) * 65), `Reading page ${picked[i] + 1} of ${opened.numPages}`);
      pages.push(await opened.page(picked[i] + 1));
    }
    return { file, total: opened.numPages, pages };
  } finally {
    try { await opened.close(); } catch { /* already closed */ }
  }
}

/** The message for a PDF whose chosen pages hold no selectable text. */
export const noTextMessage = (name: string) => `"${name}" has no text that can be selected on these pages. It is probably a scan or a set of pictures. Run OCR PDF on it first, then convert the result.`;

/** "1, 2, 3 and 4 more" */
export function listPages(numbers: number[]): string {
  return numbers.length <= 5 ? numbers.join(", ") : `${numbers.slice(0, 5).join(", ")} and ${numbers.length - 5} more`;
}
