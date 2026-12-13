// Word to PDF: the text of a .docx on PDF pages, with headings, lists, bold and italic, table rows as lines,
// manual page breaks and footnotes. Fonts, colours, pictures and page layout are not carried over, and the screen says so.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { WORD, baseName, officeFailure, openOffice } from "../shared/officeParts";
import { plural } from "../shared/pdfRead";
import { INDENT, replacedNote, writeTextPdf, type Block, type Run, type SheetOptions } from "../shared/textPdf";
import { wordPrintText, type PrintText } from "../shared/wordDocument";

export type Options = SheetOptions;

const HEADING = [1, 1.8, 1.5, 1.3, 1.15, 1, 1, 1, 1, 1];

/** Pure: the Word text as blocks for the PDF writer. */
export function wordBlocks(text: PrintText): Block[] {
  const blocks: Block[] = [];
  for (const b of text.blocks) {
    if (b.kind === "row") { blocks.push({ kind: "text", runs: [{ text: b.cells.join(" | "), style: "regular" }], gap: 0.2 }); continue; }
    if (b.startsPage) blocks.push({ kind: "pageBreak" });
    const heading = b.level > 0;
    const runs: Run[] = b.runs.map((r, i) => ({
      text: (i === 0 && b.startsPage ? r.text.replace(/^\n+/, "") : r.text).replace(b.endsPage && i === b.runs.length - 1 ? /\n+$/ : /$^/, ""),
      style: heading || r.bold ? (r.italic ? "boldItalic" : "bold") : r.italic ? "italic" : "regular",
    }));
    blocks.push({ kind: "text", runs, scale: HEADING[b.level] ?? 1, gap: heading ? 1.2 : b.list >= 0 ? 0.25 : 0.6, indent: b.list >= 0 ? INDENT * (b.list + 1) : 0, marker: b.list >= 0 ? "\u2022" : undefined });
    if (b.endsPage) blocks.push({ kind: "pageBreak" });
  }
  if (text.notes.length) {
    blocks.push({ kind: "rule" });
    text.notes.forEach((note, i) => blocks.push({ kind: "text", runs: [{ text: `[${i + 1}] ${note}`, style: "regular" }], scale: 0.9, gap: 0.3 }));
  }
  return blocks;
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext): Promise<EngineResult> {
  try {
    if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one Word file." } };
    const [file] = input;
    ctx.onProgress(15, `Opening ${file.name}`);
    const text = wordPrintText(await openOffice(file, WORD));
    const blocks = wordBlocks(text);
    if (!blocks.some((b) => b.kind === "text" && b.runs.some((r) => r.text.trim() !== ""))) return { ok: false, error: { code: "invalid_input", message: `${file.name} holds no text to put on a page.${text.pictures ? " Its pictures are not carried over." : ""}` } };
    ctx.onProgress(50, "Writing the pages");
    const pdf = await writeTextPdf(blocks, options, { title: baseName(file.name) });
    if ("ok" in pdf) return pdf;
    const notes = [plural(pdf.pages, "page"), "text, headings and lists only, without fonts, colours or page layout"];
    if (text.pictures) notes.push(`${plural(text.pictures, "picture")} left out`);
    if (text.notes.length) notes.push(`${plural(text.notes.length, "note")} listed at the end`);
    if (pdf.replaced) notes.push(replacedNote(pdf.replaced));
    ctx.onProgress(100, "Done");
    return { ok: true, data: pdf.data, files: [{ name: `${baseName(file.name)}.pdf`, data: pdf.data, mime: "application/pdf" }], stats: { bytesIn: file.bytes.byteLength, bytesOut: pdf.data.byteLength, itemsIn: 1, itemsOut: pdf.pages, note: notes.join(", ") } };
  } catch (e) {
    return officeFailure(e, ctx, "This Word file could not be turned into a PDF.");
  }
}
