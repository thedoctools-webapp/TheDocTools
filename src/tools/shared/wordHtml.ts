// Word to HTML, JPG and PNG share one conversion: mammoth reads the document into HTML, which is then cleaned
// (a Word file can carry script links) before it is saved or drawn.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { InvalidOfficeInput, WORD, baseName, officeFailure, openOffice } from "./officeParts";
import { encodeHtmlEntities } from "./htmlEntityCodec";

export interface HtmlDeps {
  /** Document bytes to raw HTML. */
  toHtml(bytes: Uint8Array): Promise<string>;
  /** Removes anything that could run; with pictures false, embedded pictures are removed too. */
  clean(html: string, pictures: boolean): string;
}

export async function mammothHtml(bytes: Uint8Array): Promise<string> {
  const mod = await import("mammoth");
  const mammoth = (mod as unknown as { default?: typeof mod }).default ?? mod;
  // The browser build reads arrayBuffer, the Node build reads buffer.
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const source = { arrayBuffer, buffer: bytes } as unknown as Parameters<typeof mammoth.convertToHtml>[0];
  return (await mammoth.convertToHtml(source)).value;
}

const defaultDeps = async (): Promise<HtmlDeps> => {
  const { sanitizeDocumentHtml } = await import("@/lib/safeHtml");
  return { toHtml: mammothHtml, clean: (html, pictures) => sanitizeDocumentHtml(html, { pictures }) };
};

/** Opens the file, converts it and returns cleaned HTML; refuses a document that turns out empty. */
export async function cleanedHtml(file: FileInput, pictures: boolean, ctx: EngineContext, deps?: HtmlDeps): Promise<string> {
  ctx.onProgress(10, `Opening ${file.name}`);
  await openOffice(file, WORD);
  const d = deps ?? (await defaultDeps());
  throwIfAborted(ctx.signal);
  ctx.onProgress(35, "Reading the document");
  const html = d.clean(await d.toHtml(file.bytes), pictures);
  if (!html.trim()) throw new InvalidOfficeInput(`${file.name} has nothing in its main text to convert.`);
  throwIfAborted(ctx.signal);
  return html;
}

export const PAGE_STYLE = "body{font-family:system-ui,sans-serif;max-width:800px;margin:2rem auto;padding:0 1rem;line-height:1.6}img{max-width:100%;height:auto}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px;vertical-align:top}";

export function htmlPage(title: string, body: string): string {
  return `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${encodeHtmlEntities(title)}</title>\n<style>${PAGE_STYLE}</style>\n</head>\n<body>\n${body}\n</body>\n</html>\n`;
}

export interface HtmlOptions { page: boolean; pictures: boolean }

export async function runWordToHtml(input: FileInput[], options: HtmlOptions, ctx: EngineContext, deps?: HtmlDeps): Promise<EngineResult> {
  try {
    if (input.length !== 1) throw new InvalidOfficeInput("Add one file.");
    const file = input[0];
    const body = await cleanedHtml(file, options.pictures !== false, ctx, deps);
    const html = options.page !== false ? htmlPage(baseName(file.name), body) : `${body}\n`;
    const data = new TextEncoder().encode(html);
    ctx.onProgress(100, "Done");
    const note = `${options.page !== false ? "a complete page" : "the content only, without a page around it"}${options.pictures !== false ? "" : ", pictures left out"}`;
    return { ok: true, data, files: [{ name: `${baseName(file.name)}.html`, data, mime: "text/html;charset=utf-8" }], stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: 1, note } };
  } catch (e) { return officeFailure(e, ctx, "The document could not be converted. Please try again."); }
}

export interface PictureOptions { width: number; quality?: number }
export interface PictureDeps extends HtmlDeps {
  /** Draws the HTML as one picture of the given width; throws an Error named "DocumentTooLong" when it cannot fit. */
  draw(html: string, width: number, mime: "image/png" | "image/jpeg", quality: number): Promise<{ bytes: Uint8Array; width: number; height: number }>;
}

export async function runWordToPicture(input: FileInput[], options: PictureOptions, ctx: EngineContext, kind: "png" | "jpg", deps?: PictureDeps): Promise<EngineResult> {
  try {
    if (input.length !== 1) throw new InvalidOfficeInput("Add one file.");
    const file = input[0];
    const width = Number(options.width), quality = kind === "jpg" ? Number(options.quality ?? 90) : 100;
    if (!Number.isInteger(width) || width < 320 || width > 2000) throw new InvalidOfficeInput("The picture width must be a whole number from 320 to 2000 pixels.");
    if (!Number.isInteger(quality) || quality < 1 || quality > 100) throw new InvalidOfficeInput("The JPG quality must be a whole number from 1 to 100.");
    const d = deps ?? { ...(await defaultDeps()), draw: (await import("./wordPictureBrowser")).drawDocument };
    const html = await cleanedHtml(file, true, ctx, d);
    ctx.onProgress(60, "Drawing the picture");
    let drawn: Awaited<ReturnType<PictureDeps["draw"]>>;
    try { drawn = await d.draw(html, width, kind === "png" ? "image/png" : "image/jpeg", quality / 100); }
    catch (e) { if ((e as Error)?.name === "DocumentTooLong") throw new InvalidOfficeInput((e as Error).message); throw e; }
    ctx.onProgress(100, "Done");
    return { ok: true, data: drawn.bytes, files: [{ name: `${baseName(file.name)}.${kind}`, data: drawn.bytes, mime: kind === "png" ? "image/png" : "image/jpeg" }], stats: { bytesIn: file.bytes.byteLength, bytesOut: drawn.bytes.byteLength, itemsIn: 1, itemsOut: 1, note: `one picture of ${drawn.width} x ${drawn.height} pixels` } };
  } catch (e) { return officeFailure(e, ctx, "The document could not be drawn as a picture. Please try again."); }
}
