// Excel to PDF, made on the device: every visible sheet as a grid on PDF pages, with shown values (dates, money
// and other number formats as Excel displays them), column widths, merged cells, bold, italic, colours, fills,
// borders and the sheet's page direction. Charts and pictures are not drawn, and formulas are not recalculated.
import type { EngineContext, EngineResult, FileInput } from "../types";
import type { FontLoader } from "../shared/pdfFonts";
import { plural } from "../shared/pdfRead";
import { writePlacedPdf, type Op, type PlacedPage } from "../shared/placedPdf";
import { openForPrint, type PrintBook, type PrintCell, type PrintSheet } from "../shared/sheetPrint";
import { MARGINS, PAPER, replacedNote, wrapRuns, type Measure, type Part, type Style } from "../shared/textPdf";
import { baseName, runWorkbookTool } from "../shared/workbook";

export interface Options {
  paper: keyof typeof PAPER;
  /** sheet: the direction each sheet stores. */
  direction: "sheet" | "portrait" | "landscape";
  margin: keyof typeof MARGINS;
  /** fit: a sheet wider than the page is made smaller until its columns fit (not below 40%). actual: sizes stay and further columns continue on more pages. */
  wide: "fit" | "actual";
  /** Print each sheet's name above it. */
  names: boolean;
  /** Draw a light line around every cell. */
  grid: boolean;
  missing: "refuse" | "mark";
}
export const DEFAULT_OPTIONS: Options = { paper: "a4", direction: "sheet", margin: "normal", wide: "fit", names: false, grid: false, missing: "refuse" };
export const MAX_CELLS = 150000;
export const MAX_PAGES = 2000;
export const MIN_SCALE = 0.4;
const PAD = 3;

const styleOf = (c: PrintCell): Style => (c.bold ? (c.italic ? "boldItalic" : "bold") : c.italic ? "italic" : "regular");
export interface SheetPlan { pages: PlacedPage[]; scale: number; bands: number }

/** Pure: one sheet laid out on pages. Columns that do not fit side by side continue on further pages, after all rows of the first columns. */
export function planSheet(sheet: PrintSheet, options: Pick<Options, "paper" | "direction" | "margin" | "wide" | "names" | "grid">, measure: Measure): SheetPlan {
  const landscape = options.direction === "landscape" || (options.direction === "sheet" && sheet.landscape);
  const [short, long] = PAPER[options.paper];
  const width = landscape ? long : short, height = landscape ? short : long, margin = MARGINS[options.margin];
  const availW = width - 2 * margin, top = margin, bottom = height - margin;
  // Cells swallowed by a merged area, and the area each first cell covers.
  const covered = new Set<string>(), areas = new Map<string, { rows: number; cols: number }>();
  for (const m of sheet.merges) {
    areas.set(`${m.r},${m.c}`, m);
    for (let r = m.r; r < m.r + m.rows; r++) for (let c = m.c; c < m.c + m.cols; c++) if (r !== m.r || c !== m.c) covered.add(`${r},${c}`);
  }
  // A number or date is never broken over lines: its column is made wide enough for it (Excel would show ####).
  const natural = sheet.cols.map((w, c) => sheet.rows.reduce((need, row, r) => {
    const cell = row[c];
    return cell?.whole && cell.text && !areas.has(`${r},${c}`) && !covered.has(`${r},${c}`) ? Math.max(need, measure(cell.text, styleOf(cell), cell.size) + 2 * PAD + 1) : need;
  }, w));
  const total = natural.reduce((a, b) => a + b, 0);
  const scale = options.wide === "fit" ? Math.max(MIN_SCALE, Math.min(1, availW / total)) : 1;
  // A single column wider than the page is narrowed to the page; its text wraps.
  const cols = natural.map((w) => Math.min(availW, w * scale));
  const bands: Array<{ from: number; to: number }> = [];
  for (let c = 0, start = 0, used = 0; c < cols.length; c++) {
    if (used + cols[c] > availW + 0.01 && c > start) { bands.push({ from: start, to: c }); start = c; used = 0; }
    used += cols[c];
    if (c === cols.length - 1) bands.push({ from: start, to: c + 1 });
  }
  const pages: PlacedPage[] = [];
  for (const band of bands) {
    const xs: number[] = [margin];
    for (let c = band.from; c < band.to; c++) xs.push(xs[xs.length - 1] + cols[c]);
    const x = (c: number) => xs[Math.min(band.to, Math.max(band.from, c)) - band.from];
    // What each row holds in this band: its cells with their width and wrapped lines.
    const set = sheet.rows.map((row, r) => {
      const cells: Array<{ c: number; x0: number; x1: number; cell: PrintCell; lines: Part[][]; rows: number; textX0: number; textX1: number }> = [];
      for (let c = band.from; c < band.to; c++) {
        const cell = row[c];
        if (!cell || covered.has(`${r},${c}`)) continue;
        const area = areas.get(`${r},${c}`);
        const x0 = x(c), x1 = x(c + (area?.cols ?? 1));
        let textX1 = x1;
        // Typed text runs over the empty cells to its right, as it does on the sheet.
        if (!area && cell.runsOver && cell.text) {
          const needed = measure(cell.text, styleOf(cell), cell.size * scale) + 2 * PAD;
          for (let k = c + 1; k < band.to && textX1 - x0 < needed && !row[k] && !covered.has(`${r},${k}`); k++) textX1 = x(k + 1);
        }
        const lines = cell.text ? wrapRuns([{ text: cell.text, style: styleOf(cell), color: cell.color }], cell.size * scale, Math.max(cell.size * scale, textX1 - x0 - 2 * PAD), measure) : [];
        cells.push({ c, x0, x1, cell, lines, rows: area?.rows ?? 1, textX0: x0, textX1 });
      }
      const step = (cell: PrintCell) => cell.size * scale * 1.25;
      const height = Math.max(15 * scale, ...cells.filter((k) => k.rows === 1).map((k) => k.lines.length * step(k.cell) + 2 * PAD));
      return { cells, height };
    });
    let page: PlacedPage = { width, height, ops: [] }, y = top;
    const fresh = () => { page = { width, height, ops: [] }; pages.push(page); y = top; };
    fresh();
    if (options.names) { page.ops.push({ kind: "text", x: margin, y: y + 12, text: bands.length > 1 ? `${sheet.name} (columns ${band.from + 1} to ${band.to})` : sheet.name, style: "bold", size: 12 }); y += 22; }
    set.forEach((row, r) => {
      const pageRoom = bottom - top;
      // A row taller than a page is cut into slices of whole text lines.
      let offset = 0;
      const rowHeight = row.height;
      while (offset < rowHeight - 0.01 || offset === 0) {
        if (y + Math.min(rowHeight - offset, pageRoom) > bottom + 0.01 && y > top) fresh();
        const slice = Math.min(rowHeight - offset, bottom - y);
        for (const k of row.cells) {
          const { cell } = k;
          // A merged area reaching into later rows takes their height when they are on this page.
          let h = slice;
          if (k.rows > 1 && offset === 0) { h = 0; for (let n = r; n < Math.min(set.length, r + k.rows); n++) h += set[n].height; h = Math.min(h, bottom - y); }
          const w = k.x1 - k.x0;
          if (offset === 0 || k.rows === 1) {
            if (cell.fill) page.ops.push({ kind: "rect", x: k.x0, y, w, h, fill: cell.fill });
            if (options.grid) page.ops.push({ kind: "rect", x: k.x0, y, w, h, stroke: "C8C8C8", strokeWidth: 0.4 });
            const e = cell.edges;
            if (e.top && offset === 0) page.ops.push({ kind: "line", x0: k.x0, y0: y, x1: k.x1, y1: y, color: e.top, width: 0.6 });
            if (e.bottom && offset + slice >= rowHeight - 0.01) page.ops.push({ kind: "line", x0: k.x0, y0: y + h, x1: k.x1, y1: y + h, color: e.bottom, width: 0.6 });
            if (e.left) page.ops.push({ kind: "line", x0: k.x0, y0: y, x1: k.x0, y1: y + h, color: e.left, width: 0.6 });
            if (e.right) page.ops.push({ kind: "line", x0: k.x1, y0: y, x1: k.x1, y1: y + h, color: e.right, width: 0.6 });
          }
          const size = cell.size * scale, step = size * 1.25;
          k.lines.forEach((parts, i) => {
            const lineTop = PAD + i * step;
            if (lineTop < offset - 0.01 || lineTop + step > offset + Math.max(slice, k.rows > 1 ? h : slice) + 0.01) return;
            const used = parts.reduce((m, p) => Math.max(m, p.x + measure(p.text, p.style, p.size)), 0);
            const room = k.textX1 - k.textX0 - 2 * PAD;
            const shift = cell.align === "center" ? (room - used) / 2 : cell.align === "right" ? room - used : 0;
            for (const p of parts) if (p.text.trim()) page.ops.push({ kind: "text", x: k.textX0 + PAD + Math.max(0, shift) + p.x, y: y + lineTop - offset + size * 0.95, text: p.text, style: p.style, size: p.size, color: p.color });
          });
        }
        y += slice;
        offset += slice;
        if (offset < rowHeight - 0.01) fresh();
        if (rowHeight === 0) break;
      }
    });
  }
  return { pages, scale, bands: bands.length };
}

function* textsOf(book: PrintBook, names: boolean): Generator<[string, Style]> {
  for (const sheet of book.sheets) {
    if (names) yield [sheet.name, "bold"];
    for (const row of sheet.rows) for (const cell of row) if (cell?.text) yield [cell.text, styleOf(cell)];
  }
}

const quoted = (names: string[]) => names.map((n) => `"${n}"`).join(", ");

export async function run(input: FileInput[], options: Options, ctx: EngineContext, loadFont?: FontLoader): Promise<EngineResult> {
  return runWorkbookTool(ctx, "excel-to-pdf", async () => {
    const invalid = (message: string): EngineResult => ({ ok: false, error: { code: "invalid_input", message } });
    if (input.length !== 1) return invalid("Add one workbook.");
    const [file] = input;
    if (!(options.paper in PAPER) || !(options.margin in MARGINS)) return invalid("Choose a paper size and a margin.");
    ctx.onProgress(10, `Opening ${file.name}`);
    const book = await openForPrint(file);
    if (book.sheets.length === 0) return invalid(book.hidden.length ? `Every sheet of ${file.name} that holds something is hidden (${quoted(book.hidden)}). Unhide a sheet in Excel first.` : `${file.name} holds no cells with content.`);
    const cells = book.sheets.reduce((n, s) => n + s.rows.length * s.cols.length, 0);
    if (cells > MAX_CELLS) return invalid(`${file.name} has ${cells.toLocaleString("en-US")} cells on its visible sheets. Up to ${MAX_CELLS.toLocaleString("en-US")} are printed at a time, so split the workbook first (Excel Sheet Splitter) and convert the parts.`);
    ctx.onProgress(45, "Laying out the sheets");
    const plans: SheetPlan[] = [];
    const pdf = await writePlacedPdf({
      texts: [...textsOf(book, options.names)], pictures: new Map(), missing: options.missing === "mark" ? "mark" : "refuse", title: baseName(file.name), maxPages: MAX_PAGES, loadFont,
      plan: (measure) => book.sheets.flatMap((sheet) => { const plan = planSheet(sheet, options, measure); plans.push(plan); return plan.pages; }),
    });
    if ("ok" in pdf) return pdf;
    const notes = [`${plural(pdf.pages, "page")} from ${plural(book.sheets.length, "sheet")}`, "values as the workbook shows them, not recalculated"];
    if (!book.styled) notes.push("this file type carries no cell colours or borders that can be read here, so the grid is plain");
    if (book.hidden.length) notes.push(`hidden ${book.hidden.length === 1 ? "sheet" : "sheets"} ${quoted(book.hidden)} left out`);
    if (book.empty.length) notes.push(`empty ${book.empty.length === 1 ? "sheet" : "sheets"} ${quoted(book.empty)} left out`);
    const shrunk = book.sheets.filter((_, i) => plans[i].scale < 0.995);
    if (shrunk.length) notes.push(`${shrunk.map((s) => `"${s.name}" shrunk to ${Math.round(plans[book.sheets.indexOf(s)].scale * 100)}%`).join(", ")} to fit the page width`);
    const split = book.sheets.filter((_, i) => plans[i].bands > 1);
    if (split.length) notes.push(`${quoted(split.map((s) => s.name))} too wide for one page: further columns follow on later pages`);
    const hiddenRows = book.sheets.reduce((n, s) => n + s.hiddenRows, 0), hiddenCols = book.sheets.reduce((n, s) => n + s.hiddenCols, 0);
    if (hiddenRows || hiddenCols) notes.push(`${[hiddenRows ? plural(hiddenRows, "hidden row") : "", hiddenCols ? plural(hiddenCols, "hidden column") : ""].filter(Boolean).join(" and ")} left out`);
    const unsaved = book.sheets.reduce((n, s) => n + s.unsaved, 0);
    if (unsaved) notes.push(`${plural(unsaved, "formula")} with no saved result printed empty (open and save the workbook in Excel first)`);
    const drawn = book.sheets.filter((s) => s.drawings);
    if (drawn.length) notes.push(`charts and pictures on ${quoted(drawn.map((s) => s.name))} not drawn`);
    if (pdf.replaced) notes.push(replacedNote(pdf.replaced));
    ctx.onProgress(100, "Done");
    return { ok: true, data: pdf.data, files: [{ name: `${baseName(file.name)}.pdf`, data: pdf.data, mime: "application/pdf" }], stats: { bytesIn: file.bytes.byteLength, bytesOut: pdf.data.byteLength, itemsIn: 1, itemsOut: pdf.pages, note: notes.join(", ") } };
  });
}
