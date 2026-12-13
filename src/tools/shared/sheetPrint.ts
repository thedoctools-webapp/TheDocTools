// Reads a workbook for printing: every visible sheet as a grid of shown values with the look the file stores for
// each cell (bold, italic, text size and colour, fill, borders, alignment), column widths, merged cells and the
// sheet's page direction. Values and number formats come from the shared workbook reader; the look is read from the
// file's own style parts, which that reader does not expose. Hidden sheets, rows and columns are left out and counted.
import type { FileInput } from "../types";
import { attr, child, childrenNamed, isElement, openOffice, partRelationships, partText, readXml, resolveTarget, rootElement, walk, type OfficeKind, type OfficePackage } from "./officeParts";
import { csvToCells } from "./sheetCells";
import { cellText, isDateCell, openWorkbook, sheetGrid, sniffWorkbook, type OpenBook } from "./workbook";
import { decodeXmlEntities, type XmlElement } from "./xmlText";

type El = XmlElement;
export interface Edges { left?: string; right?: string; top?: string; bottom?: string }
export interface PrintCell { text: string; bold: boolean; italic: boolean; /** Points. */ size: number; color?: string; fill?: string; align: "left" | "center" | "right"; wrap: boolean; edges: Edges; /** Text typed by a person, which may run over empty cells to its right. */ runsOver: boolean; /** A number or date, which is kept on one line. */ whole: boolean }
export interface PrintSheet {
  name: string; landscape: boolean;
  /** Column widths in points. */
  cols: number[];
  rows: Array<Array<PrintCell | undefined>>;
  /** Merged areas by their first row and column in this grid, and how many rows and columns they cover. */
  merges: Array<{ r: number; c: number; rows: number; cols: number }>;
  hiddenRows: number; hiddenCols: number; unsaved: number; drawings: boolean;
}
export interface PrintBook { sheets: PrintSheet[]; hidden: string[]; empty: string[]; /** False when the file type stores no look this reader can use (.xls, .ods, CSV). */ styled: boolean }

const EXCEL: OfficeKind = { label: "Excel workbook", main: "xl/workbook.xml", media: "xl/media/", ending: "xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", old: ".xls" };
const INDEXED = "000000FFFFFFFF000000FF000000FFFFFF00FF00FF00FFFF000000FFFFFFFF000000FF000000FFFFFF00FF00FF00FFFF800000008000000080808000800080008080C0C0C08080809999FF993366FFFFCCCCFFFF660066FF80800066CCCCCCFF000080FF00FFFFFF0000FFFF80008080000000808000000FF00CCFFCCFFFFCCFFCCFFFF9999CCFFFF99CCCC99FFFFCC993366FF33CCCC99CC00FFCC00FF9900FF6600666699969696003366339966003300333300993300993366333399333333";
const THEME_ORDER = ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"];
const num = (v: string | undefined) => (v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
const on = (el: El | undefined) => el !== undefined && attr(el, "val") !== "0" && attr(el, "val") !== "false";
const kids = (el: El | undefined) => (el ? el.children.filter(isElement) : []);

interface Look { bold: boolean; italic: boolean; size: number; color?: string; fill?: string; align?: "left" | "center" | "right"; wrap: boolean; edges: Edges }
const PLAIN: Look = { bold: false, italic: false, size: 11, wrap: false, edges: {} };

/** Pure: the look of each cell style number in the workbook's style part. */
export function readLooks(stylesXml: string | undefined, themeXml: string | undefined): Look[] {
  if (!stylesXml) return [];
  const root = rootElement(readXml(stylesXml, "style list"));
  if (!root) return [];
  const theme: string[] = [];
  if (themeXml) {
    try {
      for (const el of walk(readXml(themeXml, "theme"))) {
        if (el.name !== "a:clrScheme") continue;
        for (const c of kids(el)) { const inner = kids(c)[0]; const at = THEME_ORDER.indexOf(c.name.slice(2)); const hex = inner && (attr(inner, "lastClr") ?? attr(inner, "val")); if (at >= 0 && hex) theme[at] = hex.toUpperCase(); }
      }
    } catch { /* a theme that cannot be read leaves theme colours unset */ }
  }
  const color = (el: El | undefined): string | undefined => {
    if (!el) return undefined;
    let hex: string | undefined;
    const rgb = attr(el, "rgb"), themed = num(attr(el, "theme")), indexed = num(attr(el, "indexed"));
    if (rgb && /^[0-9a-f]{6,8}$/i.test(rgb)) hex = rgb.slice(-6).toUpperCase();
    else if (themed !== undefined) hex = theme[themed];
    else if (indexed !== undefined && indexed < 64) hex = INDEXED.slice(indexed * 6, indexed * 6 + 6);
    if (!hex || hex.length !== 6) return undefined;
    const tint = num(attr(el, "tint")) ?? 0;
    if (tint === 0) return hex;
    return [0, 2, 4].map((i) => { const v = parseInt(hex!.slice(i, i + 2), 16); return Math.round(tint < 0 ? v * (1 + tint) : v + (255 - v) * tint).toString(16).padStart(2, "0"); }).join("").toUpperCase();
  };
  const fonts = kids(child(root, "fonts")).map((f) => ({ bold: on(child(f, "b")), italic: on(child(f, "i")), size: num(attr(child(f, "sz") ?? f, "val")) ?? 11, color: color(child(f, "color")) }));
  const fills = kids(child(root, "fills")).map((f) => { const p = child(f, "patternFill"); return p && attr(p, "patternType") === "solid" ? color(child(p, "fgColor")) : undefined; });
  const borders = kids(child(root, "borders")).map((b) => {
    const edges: Edges = {};
    for (const side of ["left", "right", "top", "bottom"] as const) { const e = child(b, side) ?? (side === "left" ? child(b, "start") : side === "right" ? child(b, "end") : undefined); const style = e && attr(e, "style"); if (style && style !== "none") edges[side] = color(child(e!, "color")) ?? "000000"; }
    return edges;
  });
  return kids(child(root, "cellXfs")).map((xf) => {
    const font = fonts[num(attr(xf, "fontId")) ?? 0], al = child(xf, "alignment"), h = al && attr(al, "horizontal");
    return {
      bold: font?.bold ?? false, italic: font?.italic ?? false, size: Math.min(72, Math.max(4, font?.size ?? 11)), color: font?.color === "000000" ? undefined : font?.color,
      fill: fills[num(attr(xf, "fillId")) ?? 0], edges: borders[num(attr(xf, "borderId")) ?? 0] ?? {},
      align: h === "center" || h === "centerContinuous" ? "center" : h === "right" ? "right" : h === "left" ? "left" : undefined, wrap: al !== undefined && (attr(al, "wrapText") === "1" || attr(al, "wrapText") === "true"),
    };
  });
}

interface SheetFacts { styles: Map<string, number>; landscape: boolean; drawings: boolean }
/** Pure: the style number of each cell, the page direction and whether the sheet carries drawings, from one sheet part. */
export function readSheetFacts(xml: string | undefined): SheetFacts {
  const facts: SheetFacts = { styles: new Map(), landscape: false, drawings: false };
  const root = xml ? rootElement(readXml(xml, "sheet")) : undefined;
  if (!root) return facts;
  const setup = child(root, "pageSetup");
  facts.landscape = setup !== undefined && attr(setup, "orientation") === "landscape";
  facts.drawings = child(root, "drawing") !== undefined;
  for (const row of childrenNamed(child(root, "sheetData") ?? root, "row")) for (const c of childrenNamed(row, "c")) { const s = num(attr(c, "s")), r = attr(c, "r"); if (s && r) facts.styles.set(r, s); }
  return facts;
}

const DEFAULT_COL = 48;

/** The sheets of an opened workbook, ready to print. `pkg` holds the file's own parts when it is an .xlsx file. */
export function printBook(open: OpenBook, pkg?: OfficePackage): PrintBook {
  const { XLSX, book, date1904, hidden } = open;
  const looks = pkg ? readLooks(partText(pkg, "xl/styles.xml"), partText(pkg, "xl/theme/theme1.xml")) : [];
  const parts = new Map<string, string>();
  if (pkg) {
    const rels = new Map(partRelationships(pkg, EXCEL.main).map((r) => [r.id, r] as const));
    for (const el of walk(readXml(partText(pkg, EXCEL.main), "sheet list"))) {
      if (el.name !== "sheet") continue;
      const rel = rels.get(attr(el, "r:id") ?? "");
      if (rel) parts.set(decodeXmlEntities(attr(el, "name") ?? ""), resolveTarget(EXCEL.main, rel.target));
    }
  }
  const out: PrintBook = { sheets: [], hidden: [], empty: [], styled: looks.length > 0 };
  for (const name of book.SheetNames) {
    if (hidden.has(name)) { out.hidden.push(name); continue; }
    const sheet = book.Sheets[name];
    const grid = sheetGrid(XLSX, book, name);
    if (grid.rows === 0 || grid.cols === 0) { out.empty.push(name); continue; }
    const facts = pkg && parts.has(name) ? readSheetFacts(partText(pkg, parts.get(name)!)) : { styles: new Map<string, number>(), landscape: false, drawings: false };
    const colInfo = (sheet["!cols"] ?? []) as Array<{ wpx?: number; width?: number; wch?: number; hidden?: boolean } | undefined>;
    const rowInfo = (sheet["!rows"] ?? []) as Array<{ hidden?: boolean } | undefined>;
    const keepCol = Array.from({ length: grid.cols }, (_, c) => !colInfo[c]?.hidden), keepRow = Array.from({ length: grid.rows }, (_, r) => !rowInfo[r]?.hidden);
    const colAt: number[] = [], rowAt: number[] = [];
    let n = 0; for (let c = 0; c < grid.cols; c++) colAt.push(keepCol[c] ? n++ : -1);
    n = 0; for (let r = 0; r < grid.rows; r++) rowAt.push(keepRow[r] ? n++ : -1);
    const cols = keepCol.flatMap((keep, c) => {
      if (!keep) return [];
      const info = colInfo[c];
      // Widths are stored in characters of the default font; Excel shows one as 7 screen dots plus 5 of padding.
      const px = info?.width !== undefined ? info.width * 7 + 5 : info?.wch !== undefined ? info.wch * 7 + 5 : info?.wpx;
      return [px !== undefined && px > 0 ? Math.min(600, Math.max(8, px * 0.75)) : DEFAULT_COL];
    });
    const rows: PrintSheet["rows"] = [];
    grid.cells.forEach((cells, r) => {
      if (!keepRow[r]) return;
      const row: Array<PrintCell | undefined> = [];
      cells.forEach((cell, c) => {
        if (!keepCol[c]) return;
        const look = looks[facts.styles.get(XLSX.utils.encode_cell({ r, c })) ?? 0] ?? PLAIN;
        const text = cellText(XLSX, cell, date1904, { numbers: "shown", dates: "shown" });
        const plain = !look.fill && !look.edges.left && !look.edges.right && !look.edges.top && !look.edges.bottom;
        if (text === "" && plain) { row.push(undefined); return; }
        const numeric = cell !== undefined && cell.t === "n";
        const natural = numeric || (cell !== undefined && isDateCell(XLSX, cell)) ? "right" : cell?.t === "b" || cell?.t === "e" ? "center" : "left";
        row.push({ text, bold: look.bold, italic: look.italic, size: look.size, color: look.color, fill: look.fill, align: look.align ?? natural, wrap: look.wrap, edges: look.edges, runsOver: cell?.t === "s" && !look.wrap && (look.align ?? "left") === "left", whole: numeric && text.length <= 40 });
      });
      while (row.length < cols.length) row.push(undefined);
      rows.push(row);
    });
    const merges = ((sheet["!merges"] ?? []) as Array<{ s: { r: number; c: number }; e: { r: number; c: number } }>).flatMap((m) => {
      const rs = [], cs = [];
      for (let r = m.s.r; r <= Math.min(m.e.r, grid.rows - 1); r++) if (rowAt[r] >= 0) rs.push(rowAt[r]);
      for (let c = m.s.c; c <= Math.min(m.e.c, grid.cols - 1); c++) if (colAt[c] >= 0) cs.push(colAt[c]);
      return rs.length && cs.length && rowAt[m.s.r] >= 0 && colAt[m.s.c] >= 0 ? [{ r: rs[0], c: cs[0], rows: rs.length, cols: cs.length }] : [];
    });
    out.sheets.push({ name, landscape: facts.landscape, cols, rows, merges, hiddenRows: keepRow.filter((k) => !k).length, hiddenCols: keepCol.filter((k) => !k).length, unsaved: grid.unsaved, drawings: facts.drawings });
  }
  return out;
}

const looksLikeText = (bytes: Uint8Array) => !bytes.subarray(0, 4096).includes(0);

/** Opens a workbook (.xlsx, .xlsm, .xls, .ods) or a CSV file for printing. */
export async function openForPrint(file: FileInput): Promise<PrintBook> {
  if (file.bytes.byteLength > 0 && sniffWorkbook(file.bytes) === "other" && /\.(csv|tsv|txt)$/i.test(file.name) && looksLikeText(file.bytes)) {
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(file.bytes); } catch { text = new TextDecoder("windows-1252").decode(file.bytes); }
    const { rows } = csvToCells(text, /\.tsv$/i.test(file.name) ? "\t" : "auto");
    const width = Math.max(0, ...rows.map((r) => r.length));
    const name = file.name.replace(/\.[^.]+$/, "");
    if (!width) return { sheets: [], hidden: [], empty: [name], styled: false };
    const cells = rows.map((row) => Array.from({ length: width }, (_, c): PrintCell | undefined => { const v = row[c]; return v === undefined || v === "" ? undefined : { text: String(v), bold: false, italic: false, size: 11, align: typeof v === "number" ? "right" : "left", wrap: false, edges: {}, runsOver: typeof v !== "number", whole: typeof v === "number" }; }));
    return { sheets: [{ name, landscape: false, cols: Array(width).fill(DEFAULT_COL), rows: cells, merges: [], hiddenRows: 0, hiddenCols: 0, unsaved: 0, drawings: false }], hidden: [], empty: [], styled: false };
  }
  const open = await openWorkbook(file);
  let pkg: OfficePackage | undefined;
  // Only an .xlsx-style file has the style parts; any other workbook prints as a plain grid.
  if (sniffWorkbook(file.bytes) === "zip") { try { pkg = await openOffice(file, EXCEL); } catch { pkg = undefined; } }
  try { return printBook(open, pkg); } catch { return printBook(open, undefined); }
}
