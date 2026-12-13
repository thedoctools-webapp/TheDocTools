// Pure reading of where text sits on a PDF page: pieces into lines, lines into paragraphs or table rows.
// Positions are as the viewer shows the page: x from the left edge, y of the baseline from the top, in points.
import { mostlyRtl } from "./textDirection";

export interface Piece { str: string; x: number; y: number; width: number; size: number; /** Text that does not run left to right on the shown page. */ turned?: boolean }
/** A picture drawn on the page, with its place as the viewer shows it (y is its top edge). */
export interface PagePicture { x: number; y: number; width: number; height: number; data: Uint8Array; type: "png" | "jpg" }
export interface PagePieces { number: number; width: number; height: number; pieces: Piece[]; pictures?: PagePicture[]; /** Pictures on the page that could not be read. */ unreadPictures?: number }
export interface Cell { text: string; x0: number; x1: number }
export interface Line { text: string; cells: Cell[]; x0: number; x1: number; y: number; size: number; turned: boolean }
export interface Paragraph { text: string; size: number; /** Baseline of its first line. */ y?: number }

/** A gap wider than this many text heights separates two table cells; narrower gaps are spaces between words. */
export const CELL_GAP = 1.2;
const WORD_GAP = 0.15;

const visible = (p: Piece) => typeof p.str === "string" && p.str.trim() !== "";
const sameBaseline = (a: Piece, b: Piece) => !a.turned && !b.turned && Math.abs(a.y - b.y) <= 0.5 * Math.min(a.size, b.size);

function lineOf(pieces: Piece[]): Line {
  const cells: Cell[] = [], held: Piece[][] = [];
  let prev: Piece | undefined;
  for (const p of pieces) {
    const gap = prev ? p.x - (prev.x + prev.width) : 0;
    if (!prev || gap > CELL_GAP * Math.max(p.size, prev.size)) { cells.push({ text: "", x0: p.x, x1: p.x + p.width }); held.push([p]); }
    else { const last = cells[cells.length - 1]; last.x1 = Math.max(last.x1, p.x + p.width); held[held.length - 1].push(p); }
    prev = p;
  }
  cells.forEach((cell, i) => {
    // Arabic and Hebrew are read from the right end, so the pieces of such a cell are joined right to left.
    const rtl = mostlyRtl(held[i].map((p) => p.str).join(""));
    const inOrder = rtl ? [...held[i]].reverse() : held[i];
    let before: Piece | undefined;
    for (const p of inOrder) {
      const gap = !before ? 0 : rtl ? before.x - (p.x + p.width) : p.x - (before.x + before.width);
      const spaced = /\s$/.test(cell.text) || /^\s/.test(p.str);
      cell.text += (before && gap > WORD_GAP * p.size && !spaced ? " " : "") + p.str;
      before = p;
    }
  });
  for (const c of cells) c.text = c.text.replace(/\s+/g, " ").trim();
  const longest = pieces.reduce((a, b) => (b.str.length > a.str.length ? b : a));
  return {
    text: cells.map((c) => c.text).join("\t"), cells,
    x0: Math.min(...pieces.map((p) => p.x)), x1: Math.max(...pieces.map((p) => p.x + p.width)),
    y: pieces[0].y, size: longest.size, turned: pieces.some((p) => p.turned),
  };
}

/**
 * Pieces into lines. "stored" keeps the order the file holds the text in, which follows columns in most files;
 * "position" reads strictly top to bottom, left to right, which suits tables and files whose stored order is jumbled.
 */
export function groupLines(pieces: Piece[], order: "stored" | "position"): Line[] {
  const shown = pieces.filter(visible);
  const groups: Piece[][] = [];
  if (order === "stored") {
    for (const p of shown) {
      const cur = groups[groups.length - 1];
      const last = cur?.[cur.length - 1];
      if (cur && sameBaseline(cur[0], p) && p.x >= last!.x + last!.width - p.size) cur.push(p);
      else groups.push([p]);
    }
  } else {
    const sorted = shown.map((p, i) => ({ p, i })).sort((a, b) => a.p.y - b.p.y || a.i - b.i);
    for (const { p } of sorted) {
      let home: Piece[] | undefined;
      for (let k = groups.length - 1; k >= Math.max(0, groups.length - 4); k--) if (sameBaseline(groups[k][0], p)) { home = groups[k]; break; }
      if (home) home.push(p); else groups.push([p]);
    }
    for (const g of groups) g.sort((a, b) => a.x - b.x);
    groups.sort((a, b) => a[0].y - b[0].y || a[0].x - b[0].x);
  }
  return groups.map(lineOf).filter((l) => l.text !== "");
}

/** Lines into paragraphs. With join off every line stays a paragraph of its own. */
export function paragraphs(lines: Line[], join: boolean): Paragraph[] {
  const out: Paragraph[] = [];
  const widest = lines.reduce((m, l) => Math.max(m, l.x1), 0);
  // Right edge of the column a line sits in: the furthest any line sharing its horizontal span reaches.
  const edgeOf = (line: Line) => (lines.length > 2000 ? widest : lines.reduce((m, o) => (o.x0 < line.x1 && line.x0 < o.x1 ? Math.max(m, o.x1) : m), line.x1));
  let prev: Line | undefined;
  for (const line of lines) {
    const cur = out[out.length - 1];
    if (join && prev && cur && continues(prev, line, edgeOf(prev))) {
      const glued = /\p{L}-$/u.test(cur.text) && /^\p{Ll}/u.test(line.text);
      cur.text += (glued ? "" : " ") + line.text;
    } else out.push({ text: line.text, size: line.size, y: line.y });
    prev = line;
  }
  return out;
}

/** A bullet or a list number standing alone, as a list item's first cell is read. Symbol-font bullets arrive as private-use codes. */
const MARKER = /^(?:[\u2022\u25E6\u25AA\u25A0\u25CF\u25CB\u2023\u00B7\u2013\u2014*\uE000-\uF8FF-]|\(?\d{1,3}[.)])$/;
const STARTS_ITEM = /^(?:[\u2022\u25E6\u25AA\u25A0\u25CF\u25CB\u2023\uE000-\uF8FF]|\(?\d{1,3}[.)])\s/;

function continues(prev: Line, next: Line, edge: number): boolean {
  if (prev.turned || next.turned || prev.cells.length > 1 || next.cells.length > 1) return false;
  if (STARTS_ITEM.test(next.text)) return false; // a list item starts its own paragraph
  if (Math.abs(prev.size - next.size) > 0.5) return false;
  const down = next.y - prev.y;
  if (down <= 0 || down > 1.7 * next.size) return false;
  if (next.x0 > prev.x0 + next.size) return false; // an indented line starts a paragraph
  const first = next.text.split(" ")[0];
  const firstWidth = (next.x1 - next.x0) * (first.length / Math.max(1, next.text.length));
  // The previous line ended early although the next word would have fitted: it was the end of a paragraph.
  return prev.x1 + 0.3 * prev.size + firstWidth > edge;
}

/** Lines read by position into rows of one table: gutters that (nearly) no row writes across become column borders. */
export function pageTable(lines: Line[]): string[][] {
  const multi = lines.filter((l) => l.cells.length > 1 && !l.turned);
  if (multi.length === 0) return lines.map((l) => [l.cells.map((c) => c.text).join(" ")]);
  const sizes = multi.map((l) => l.size).sort((a, b) => a - b);
  const minGutter = 0.5 * sizes[sizes.length >> 1];
  const allowed = Math.floor(multi.length * 0.1);
  const events = multi.flatMap((l) => l.cells.flatMap((c) => [[c.x0, 1], [c.x1, -1]] as [number, number][])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const borders: number[] = [];
  let count = 0, gapStart: number | undefined;
  for (let i = 0; i < events.length - 1; i++) {
    count += events[i][1];
    const quiet = count <= allowed;
    if (quiet && gapStart === undefined && i > 0) gapStart = events[i][0];
    if (!quiet && gapStart !== undefined) gapStart = undefined;
    const nextQuiet = count + events[i + 1][1] <= allowed;
    if (quiet && gapStart !== undefined && !nextQuiet) {
      const end = events[i + 1][0];
      // A real gutter has text on both sides of it.
      if (end - gapStart >= minGutter && events.slice(0, i + 1).some((e) => e[0] < gapStart!)) borders.push((gapStart + end) / 2);
      gapStart = undefined;
    }
  }
  const columnOf = (x: number) => borders.filter((b) => b <= x).length;
  return lines.map((l) => {
    const row: string[] = Array(borders.length + 1).fill("");
    for (const c of l.cells) { const k = columnOf(c.x0); row[k] = row[k] ? `${row[k]} ${c.text}` : c.text; }
    return row;
  });
}

export type Segment = ({ kind: "para" } & Paragraph) | { kind: "table"; rows: string[][]; y: number; size: number };

/**
 * Lines into paragraphs and tables. Two or more lines in a row that each hold several cells, lined up in at
 * least two columns, are taken for a table. That is a guess from where the text sits: a PDF stores no tables.
 */
export function segments(lines: Line[], join: boolean, tables: boolean): Segment[] {
  const out: Segment[] = [];
  let plain: Line[] = [];
  const flush = () => { for (const p of paragraphs(plain, join)) out.push({ kind: "para", ...p }); plain = []; };
  for (let i = 0; i < lines.length;) {
    let j = i;
    // A marker followed by its text is a list item, not a table row: the two are joined again.
    const item = (l: Line): Line => (l.cells.length > 1 && MARKER.test(l.cells[0].text) ? { ...l, text: `${l.cells[0].text.replace(/[\uE000-\uF8FF]/, "\u2022")} ${l.cells.slice(1).map((c) => c.text).join(" ")}`, cells: [{ text: "", x0: l.x0, x1: l.x1 }] } : l);
    if (tables) while (j < lines.length && lines[j].cells.length > 1 && !lines[j].turned && !MARKER.test(lines[j].cells[0].text)) j++;
    const rows = j - i >= 2 ? pageTable(lines.slice(i, j)) : [];
    if (rows.length && rows[0].length >= 2) { flush(); out.push({ kind: "table", rows, y: lines[i].y, size: lines[i].size }); i = j; }
    else { plain.push(item(lines[i])); i++; }
  }
  flush();
  return out;
}

export interface Edges { header: string[]; footer: string[]; /** For each page, the lines that are its page header or footer. */ drop: Set<Line>[] }

/**
 * Finds page headers and footers: lines in the top or bottom strip of the page whose wording repeats on most
 * pages. A number that counts up with the pages becomes "{page}". Needs at least two pages.
 */
export function repeatedEdges(pages: Array<{ number: number; height: number; lines: Line[] }>): Edges {
  const edges: Edges = { header: [], footer: [], drop: pages.map(() => new Set<Line>()) };
  if (pages.length < 2) return edges;
  const need = Math.max(2, Math.ceil(pages.length * 0.6));
  const words = (l: Line) => l.cells.map((c) => c.text).join("  ");
  for (const zone of ["header", "footer"] as const) {
    const seen = new Map<string, Array<{ page: number; line: Line }>>();
    pages.forEach((p, i) => {
      const taken = new Set<string>();
      for (const line of p.lines) {
        if (line.turned || !(zone === "header" ? line.y < p.height * 0.12 : line.y > p.height * 0.9)) continue;
        const key = words(line).replace(/\d+/g, "#");
        if (taken.has(key)) continue;
        taken.add(key);
        seen.set(key, [...(seen.get(key) ?? []), { page: i, line }]);
      }
    });
    const found: Array<{ y: number; text: string }> = [];
    for (const hits of seen.values()) {
      if (hits.length < need) continue;
      const numbers = hits.map((h) => words(h.line).match(/\d+/g) ?? []);
      // Each number is either the same everywhere or the page's own number; anything else is content, not an edge.
      let group = -1;
      const ok = numbers[0].every((_, g) => {
        if (numbers.every((n) => n[g] === numbers[0][g])) return true;
        if (group < 0 && numbers.every((n, k) => Number(n[g]) === pages[hits[k].page].number)) { group = g; return true; }
        return false;
      });
      if (!ok) continue;
      let g = -1;
      found.push({ y: hits[0].line.y, text: words(hits[0].line).replace(/\d+/g, (m) => (++g === group ? "{page}" : m)) });
      for (const h of hits) edges.drop[h.page].add(h.line);
    }
    edges[zone] = found.sort((a, b) => a.y - b.y).map((f) => f.text);
  }
  return edges;
}

/** Text made safe for an XML part: characters XML 1.0 forbids are left out, and & < > are escaped. */
export function xmlSafe(text: string): string {
  return text.replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
export const xmlAttr = (text: string) => xmlSafe(text).replace(/"/g, "&quot;");
