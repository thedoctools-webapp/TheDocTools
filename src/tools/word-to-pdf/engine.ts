// Word to PDF, made on the device: the document's text with headings, numbered and bulleted lists, bold, italic
// and colours, tables as grids, PNG and JPG pictures, the header and footer, and the document's own paper size.
// It is a re-setting of the content, not Word's layout: fonts, exact spacing and where pages end differ.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { WORD, baseName, officeFailure, openOffice, type OfficePackage } from "../shared/officeParts";
import { plural } from "../shared/pdfRead";
import { sniffPicture } from "../shared/pictureSniff";
import { INDENT, replacedNote, writeTextPdf, type Block, type Run, type SheetOptions, type Style } from "../shared/textPdf";
import type { FontLoader } from "../shared/pdfFonts";
import { wordPrintText, type PrintRun, type PrintText } from "../shared/wordPrint";

export interface Options extends SheetOptions { /** Print the document's header and footer on every page. */ edges: boolean }

const HEADING = [1, 1.8, 1.5, 1.3, 1.15, 1, 1, 1, 1, 1];
const TITLE = 2.1;

const styleOf = (r: PrintRun, strong: boolean): Style => (strong || r.bold ? (r.italic ? "boldItalic" : "bold") : r.italic ? "italic" : "regular");
const toRun = (r: PrintRun, strong = false): Run => (r.color ? { text: r.text, style: styleOf(r, strong), color: r.color } : { text: r.text, style: styleOf(r, strong) });

export interface Planned { blocks: Block[]; placed: number; leftOut: number; tables: number }

/** Pure: what the Word file holds, as blocks for the PDF writer. Pictures that are not PNG or JPG are left out and counted. */
export function wordBlocks(text: PrintText, pkg: OfficePackage = new Map()): Planned {
  const blocks: Block[] = [];
  let placed = 0, tables = 0;
  for (const b of text.blocks) {
    if (b.kind === "table") {
      tables++;
      blocks.push({ kind: "table", widths: b.widths, rows: b.rows.map((row) => row.map((cell) => ({ runs: cell.runs.map((r) => toRun(r)), span: cell.span, shade: cell.shade }))) });
      continue;
    }
    if (b.kind === "picture") {
      const data = pkg.get(b.part);
      const type = data ? sniffPicture(data).type : undefined;
      if (data && (type === "png" || type === "jpeg")) { blocks.push({ kind: "picture", data, type: type === "png" ? "png" : "jpg", width: b.width, height: b.height }); placed++; }
      continue;
    }
    if (b.startsPage) blocks.push({ kind: "pageBreak" });
    const heading = b.level > 0 || b.title;
    const runs: Run[] = b.runs.map((r, i) => toRun({ ...r, text: (i === 0 && b.startsPage ? r.text.replace(/^\n+/, "") : r.text).replace(b.endsPage && i === b.runs.length - 1 ? /\n+$/ : /$^/, "") }, heading));
    blocks.push({ kind: "text", runs, scale: b.title ? TITLE : HEADING[b.level] ?? 1, gap: heading ? 1.2 : b.list >= 0 ? 0.25 : 0.6, indent: b.list >= 0 ? INDENT * (b.list + 1) : 0, marker: b.list >= 0 ? b.marker || undefined : undefined, align: b.align });
    if (b.endsPage) blocks.push({ kind: "pageBreak" });
  }
  if (text.notes.length) {
    blocks.push({ kind: "rule" });
    text.notes.forEach((note, i) => blocks.push({ kind: "text", runs: [{ text: `[${i + 1}] ${note}`, style: "regular" }], scale: 0.9, gap: 0.3 }));
  }
  return { blocks, placed, leftOut: text.pictures - placed, tables };
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext, loadFont?: FontLoader): Promise<EngineResult> {
  try {
    if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one Word file." } };
    const [file] = input;
    ctx.onProgress(15, `Opening ${file.name}`);
    const pkg = await openOffice(file, WORD);
    const text = wordPrintText(pkg);
    const plan = wordBlocks(text, pkg);
    if (!plan.blocks.some((b) => b.kind === "picture" || b.kind === "table" || (b.kind === "text" && b.runs.some((r) => r.text.trim() !== "")))) return { ok: false, error: { code: "invalid_input", message: `${file.name} holds no text, table or PNG or JPG picture to put on a page.` } };
    ctx.onProgress(50, "Writing the pages");
    const edges = options.edges !== false;
    // A document that stores no page size is set on A4 with the chosen margins, and the result says so.
    const noPage = options.paper === "document" && !text.page;
    const pdf = await writeTextPdf(plan.blocks, noPage ? { ...options, paper: "a4" } : options, { title: baseName(file.name), page: text.page, header: edges ? text.header : undefined, footer: edges ? text.footer : undefined, loadFont });
    if ("ok" in pdf) return pdf;
    const notes = [plural(pdf.pages, "page"), "set again from the document's content, so fonts, spacing and page ends differ from Word"];
    if (noPage) notes.push("A4 used because the document stores no page size");
    if (plan.tables) notes.push(plural(plan.tables, "table"));
    if (plan.placed) notes.push(`${plural(plan.placed, "picture")} placed`);
    if (plan.leftOut > 0) notes.push(`${plural(plan.leftOut, "picture")} left out (only PNG and JPG pictures outside tables are placed)`);
    if (edges && (text.header || text.footer)) notes.push(`${text.header && text.footer ? "header and footer" : text.header ? "header" : "footer"} printed`);
    if (text.sections > 1) notes.push(`page settings of the first of ${text.sections} sections used throughout`);
    if (text.notes.length) notes.push(`${plural(text.notes.length, "note")} listed at the end`);
    if (pdf.replaced) notes.push(replacedNote(pdf.replaced));
    ctx.onProgress(100, "Done");
    return { ok: true, data: pdf.data, files: [{ name: `${baseName(file.name)}.pdf`, data: pdf.data, mime: "application/pdf" }], stats: { bytesIn: file.bytes.byteLength, bytesOut: pdf.data.byteLength, itemsIn: 1, itemsOut: pdf.pages, note: notes.join(", ") } };
  } catch (e) {
    return officeFailure(e, ctx, "This Word file could not be turned into a PDF.");
  }
}
