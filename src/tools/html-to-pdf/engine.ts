// HTML to PDF: the content of HTML source on PDF pages: headings, paragraphs, lists, tables as grids, text and
// background colours, alignment, and PNG or JPG pictures stored inside the HTML. The page is not rendered by a
// browser: layout rules (columns, positions, floats), web fonts and pictures on the web are not carried over.
import type { EngineContext, EngineResult, FileInput } from "../types";
import type { FontLoader } from "../shared/pdfFonts";
import { baseName } from "../shared/officeParts";
import { htmlToBlocks } from "../shared/htmlBlocks";
import { plural } from "../shared/pdfRead";
import { replacedNote, writeTextPdf, type SheetOptions } from "../shared/textPdf";

export interface Options extends SheetOptions { /** Print a link's address after its words. */ links: boolean }

/** File bytes as text: UTF-8 (with or without a mark), UTF-16 when marked, otherwise the charset the page names or Windows-1252. */
export function decodeHtml(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, ""); }
  catch {
    const head = new TextDecoder("windows-1252").decode(bytes.subarray(0, 2048));
    const named = /<meta[^>]+charset\s*=\s*["']?\s*([\w-]+)/i.exec(head)?.[1];
    try { return new TextDecoder(named ?? "windows-1252").decode(bytes); } catch { return new TextDecoder("windows-1252").decode(bytes); }
  }
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext, loadFont?: FontLoader): Promise<EngineResult> {
  try {
    if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one HTML file or paste HTML." } };
    const [file] = input;
    if (file.bytes[0] === 0x25 && file.bytes[1] === 0x50 && file.bytes[2] === 0x44 && file.bytes[3] === 0x46) return { ok: false, error: { code: "invalid_input", message: `${file.name} is already a PDF.` } };
    if (file.bytes.subarray(0, 4096).includes(0) && !(file.bytes[0] === 0xff && file.bytes[1] === 0xfe) && !(file.bytes[0] === 0xfe && file.bytes[1] === 0xff)) return { ok: false, error: { code: "invalid_input", message: `${file.name} is not a text file, so it cannot be read as HTML.` } };
    ctx.onProgress(20, "Reading the HTML");
    const read = htmlToBlocks(decodeHtml(file.bytes), options);
    if (read.blocks.length === 0) return { ok: false, error: { code: "invalid_input", message: "This HTML holds no text to put on a page." } };
    ctx.onProgress(50, "Writing the pages");
    const pdf = await writeTextPdf(read.blocks, options, { title: read.title || baseName(file.name), loadFont });
    if ("ok" in pdf) return pdf;
    const notes = [plural(pdf.pages, "page"), "content set in one column: the page's layout rules, fonts and spacing are not applied"];
    if (read.tables) notes.push(`${plural(read.tables, "table")} drawn as ${read.tables === 1 ? "a grid" : "grids"}`);
    if (read.placed) notes.push(`${plural(read.placed, "picture")} placed`);
    if (read.pictures) notes.push(`${plural(read.pictures, "picture")} left out (pictures on the web are never fetched; only PNG and JPG pictures stored in the HTML are placed)`);
    if (read.hiddenParts) notes.push(`${plural(read.hiddenParts, "part")} the page hides left out`);
    if (pdf.replaced) notes.push(replacedNote(pdf.replaced));
    ctx.onProgress(100, "Done");
    return { ok: true, data: pdf.data, files: [{ name: `${baseName(file.name)}.pdf`, data: pdf.data, mime: "application/pdf" }], stats: { bytesIn: file.bytes.byteLength, bytesOut: pdf.data.byteLength, itemsIn: 1, itemsOut: pdf.pages, note: notes.join(", ") } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("html-to-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "This HTML could not be turned into a PDF." } };
  }
}
