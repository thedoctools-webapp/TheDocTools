// Reads the text pieces of PDF pages with their positions as the viewer shows them (pdf.js), for the tools
// that rebuild text as a Word document or a spreadsheet. Engines take the reader as a parameter so tests can pass fixed pieces.
import type { EngineContext, EngineFailure, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { loadPdfJs } from "./pdfText";
import { pickPages, type PageChoice } from "./pdfNotes";
import type { PagePicture, PagePieces, Piece } from "./pageText";

export interface PieceDoc { numPages: number; page(n: number): Promise<PagePieces>; close(): Promise<void> | void }
export interface ReadWants { /** Also read the pictures drawn on each page. */ pictures?: boolean }
export type PieceReader = (bytes: Uint8Array, wants?: ReadWants) => Promise<PieceDoc | { needsPassword: true }>;

interface RawItem { str?: string; transform?: number[]; width?: number }

const MAX_PICTURES = 60;
const MAX_SIDE = 3000;

/** A decoded picture from pdf.js as PNG (when it has see-through parts) or JPG bytes, made smaller when it is very large. */
async function pictureBytes(image: { width?: number; height?: number; data?: Uint8Array | Uint8ClampedArray; kind?: number; bitmap?: ImageBitmap }): Promise<{ data: Uint8Array; type: "png" | "jpg" } | undefined> {
  const w = image.width ?? 0, h = image.height ?? 0;
  if (w < 4 || h < 4 || typeof document === "undefined") return undefined;
  const k = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * k)); canvas.height = Math.max(1, Math.round(h * k));
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  let clear = false;
  if (image.bitmap) ctx.drawImage(image.bitmap, 0, 0, canvas.width, canvas.height);
  else if (image.data) {
    const rgba = new Uint8ClampedArray(w * h * 4), src = image.data;
    if (image.kind === 3 && src.length >= w * h * 4) { rgba.set(src.subarray(0, w * h * 4)); for (let i = 3; i < rgba.length; i += 4) if (rgba[i] !== 255) { clear = true; break; } }
    else if (image.kind === 2 && src.length >= w * h * 3) for (let i = 0, j = 0; j < rgba.length; i += 3, j += 4) { rgba[j] = src[i]; rgba[j + 1] = src[i + 1]; rgba[j + 2] = src[i + 2]; rgba[j + 3] = 255; }
    else if (image.kind === 1) { const row = (w + 7) >> 3; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = (src[y * row + (x >> 3)] >> (7 - (x & 7))) & 1 ? 255 : 0, j = (y * w + x) * 4; rgba[j] = rgba[j + 1] = rgba[j + 2] = v; rgba[j + 3] = 255; } }
    else return undefined;
    if (k === 1) ctx.putImageData(new ImageData(rgba, w, h), 0, 0);
    else { const full = document.createElement("canvas"); full.width = w; full.height = h; full.getContext("2d")?.putImageData(new ImageData(rgba, w, h), 0, 0); ctx.drawImage(full, 0, 0, canvas.width, canvas.height); full.width = full.height = 0; }
  } else return undefined;
  const type = clear ? "png" : "jpg";
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, clear ? "image/png" : "image/jpeg", 0.9));
  canvas.width = canvas.height = 0;
  return blob ? { data: new Uint8Array(await blob.arrayBuffer()), type } : undefined;
}

type Matrix = [number, number, number, number, number, number];

/** The pictures a page draws, found by following the page's drawing steps and their placement. */
async function readPictures(pdfjs: Awaited<ReturnType<typeof loadPdfJs>>, page: { getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }>; objs: { get(id: string, cb: (o: unknown) => void): void }; commonObjs: { get(id: string, cb: (o: unknown) => void): void } }, view: { transform: number[] }): Promise<{ pictures: PagePicture[]; unread: number }> {
  const pictures: PagePicture[] = [];
  let unread = 0;
  const list = await page.getOperatorList();
  const OPS = pdfjs.OPS as unknown as Record<string, number>;
  let ctm: Matrix = [1, 0, 0, 1, 0, 0];
  const stack: Matrix[] = [];
  const cache = new Map<string, Awaited<ReturnType<typeof pictureBytes>>>();
  const fetchObject = (id: string) => new Promise<unknown>((resolve) => {
    const timer = setTimeout(() => resolve(undefined), 4000);
    try { (id.startsWith("g_") ? page.commonObjs : page.objs).get(id, (o) => { clearTimeout(timer); resolve(o); }); } catch { clearTimeout(timer); resolve(undefined); }
  });
  for (let i = 0; i < list.fnArray.length; i++) {
    const fn = list.fnArray[i], args = list.argsArray[i] ?? [];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() ?? ctm;
    else if (fn === OPS.transform) ctm = pdfjs.Util.transform(ctm, args as number[]) as Matrix;
    else if (fn === OPS.paintFormXObjectBegin) { stack.push(ctm); if (Array.isArray(args[0])) ctm = pdfjs.Util.transform(ctm, args[0] as number[]) as Matrix; }
    else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() ?? ctm;
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      const m = pdfjs.Util.transform(view.transform, ctm) as number[];
      const xs = [m[4], m[0] + m[4], m[2] + m[4], m[0] + m[2] + m[4]], ys = [m[5], m[1] + m[5], m[3] + m[5], m[1] + m[3] + m[5]];
      const x = Math.min(...xs), y = Math.min(...ys), width = Math.max(...xs) - x, height = Math.max(...ys) - y;
      if (width < 6 || height < 6) continue; // hairlines and dots drawn as pictures
      if (pictures.length >= MAX_PICTURES) { unread++; continue; }
      try {
        const key = typeof args[0] === "string" ? args[0] : "";
        let made = key ? cache.get(key) : undefined;
        if (!made) {
          const object = typeof args[0] === "string" ? await fetchObject(args[0]) : args[0];
          made = object && typeof object === "object" ? await pictureBytes(object as Parameters<typeof pictureBytes>[0]) : undefined;
          if (key && made) cache.set(key, made);
        }
        if (made) pictures.push({ x, y, width, height, ...made }); else unread++;
      } catch { unread++; }
    }
  }
  return { pictures, unread };
}

export const readPieces: PieceReader = async (bytes, wants) => {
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
      let drawn: { pictures: PagePicture[]; unread: number } = { pictures: [], unread: 0 };
      if (wants?.pictures) { try { drawn = await readPictures(pdfjs, page as unknown as Parameters<typeof readPictures>[1], view); } catch { drawn = { pictures: [], unread: 0 }; } }
      page.cleanup();
      return { number: n, width: view.width, height: view.height, pieces, pictures: drawn.pictures, unreadPictures: drawn.unread };
    },
    close: () => pdf.destroy(),
  };
};

const invalid = (message: string): EngineFailure => ({ ok: false, error: { code: "invalid_input", message } });

/** Opens one PDF and reads the chosen pages, with the refusals every text converter shares. Progress runs from 5 to 70. */
export async function readChosenPages(input: FileInput[], choice: PageChoice, ctx: EngineContext, reader: PieceReader = readPieces, wants?: ReadWants): Promise<{ file: FileInput; total: number; pages: PagePieces[] } | EngineFailure> {
  if (input.length !== 1) return invalid("Add one PDF file.");
  const [file] = input;
  ctx.onProgress(5, `Opening ${file.name}`);
  let opened: Awaited<ReturnType<PieceReader>>;
  try { opened = await reader(file.bytes, wants); }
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
