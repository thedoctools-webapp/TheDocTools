// Reads a Word file for printing: paragraphs with heading level, list numbers, alignment, bold, italic and colour,
// tables as cells with their column widths and shading, pictures with their stored size, the page size and margins,
// and the header and footer text. Footnotes and endnotes are numbered in the order they are met.
import { DamagedOfficeFile, attr, child, childrenNamed, isElement, partRelationships, partText, readXml, resolveTarget, rootElement, walk, type OfficePackage } from "./officeParts";
import { SKIP, blockLines, collectInto, isOn, listPlace, paragraphLines, readStyles, tableLines, val, walkRows, type Collected, type StyleFacts, type TextHooks } from "./wordDocument";
import { listMarkers, readNumbering } from "./wordLists";
import { decodeXmlEntities, type XmlElement, type XmlNode } from "./xmlText";

export { formatCounter, listMarkers, readNumbering } from "./wordLists";

const DOCUMENT = "word/document.xml";

export interface PrintRun { text: string; bold: boolean; italic: boolean; /** Six hex digits. */ color?: string }
export interface PrintCell { runs: PrintRun[]; span: number; shade?: string }
export type PrintBlock =
  | { kind: "p"; level: number; title: boolean; /** List depth from 0, or -1 outside a list. */ list: number; /** "•", "1.", "a)" and so on. */ marker?: string; align: "left" | "center" | "right"; runs: PrintRun[]; startsPage: boolean; endsPage: boolean }
  | { kind: "table"; rows: PrintCell[][]; widths: number[] }
  | { kind: "picture"; /** Path of the picture inside the file. */ part: string; /** Size in points. */ width: number; height: number };
export interface PrintPage { width: number; height: number; margins: { top: number; right: number; bottom: number; left: number } }
export interface PrintText {
  blocks: PrintBlock[];
  notes: string[];
  /** Every picture met, placed or not. */
  pictures: number;
  /** Page settings of the first section, when the file stores usable ones. */
  page?: PrintPage;
  /** Header and footer of the first section; "{page}" and "{pages}" stand for page-number fields. */
  header?: string;
  footer?: string;
  sections: number;
}

const hex = (value: string | undefined) => (value && /^[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : undefined);

const textOf = (el: XmlElement) => decodeXmlEntities(el.children.map((c) => (c.type === "text" ? c.raw : c.type === "cdata" ? c.raw.slice(9, -3) : "")).join(""));

/** One line per paragraph of a header or footer. A page-number field becomes "{page}" and a page-count field "{pages}", because the stored result is only the number of the page Word last showed. */
export function edgeText(xml: string | undefined): string {
  if (!xml) return "";
  const root = rootElement(readXml(xml, "header or footer"));
  if (!root) return "";
  const token = (instr: string) => (/^\s*PAGE\b/i.test(instr) ? "{page}" : /^\s*NUMPAGES\b/i.test(instr) ? "{pages}" : undefined);
  const lines: string[] = [];
  for (const p of walk(root.children)) {
    if (p.name !== "w:p") continue;
    let line = "", instr = "", hiding = false, skipUntil = -1;
    for (const el of walk(p.children)) {
      if (el.start < skipUntil) continue;
      if (el.name === "w:p" || el.name === "mc:Fallback" || el.name === "w:del" || el.name === "w:moveFrom") { skipUntil = el.end; continue; }
      if (el.name === "w:fldSimple") { const t = token(attr(el, "w:instr") ?? ""); if (t) { line += t; skipUntil = el.end; } continue; }
      if (el.name === "w:fldChar") {
        const type = attr(el, "w:fldCharType");
        if (type === "begin") { instr = ""; hiding = false; }
        else if (type === "separate") { const t = token(instr); if (t) { line += t; hiding = true; } }
        else if (type === "end") { if (!hiding) { const t = token(instr); if (t && !line.endsWith(t)) line += t; } hiding = false; instr = ""; }
        continue;
      }
      if (el.name === "w:instrText") { instr += textOf(el); continue; }
      if (hiding) continue;
      if (el.name === "w:t") line += textOf(el);
      else if (el.name === "w:tab" || el.name === "w:ptab") line += "    ";
      else if (el.name === "w:br" || el.name === "w:cr") line += " ";
    }
    if (line.trim()) lines.push(line.replace(/\s+$/, ""));
  }
  return lines.join("\n");
}

const twips = (el: XmlElement | undefined, name: string) => { const n = Number(el ? attr(el, name) : undefined); return Number.isFinite(n) ? n / 20 : undefined; };

/** Page size and margins of a section, when they describe a page text can be put on. */
export function sectionPage(sect: XmlElement | undefined): PrintPage | undefined {
  const size = sect && child(sect, "w:pgSz"), mar = sect && child(sect, "w:pgMar");
  const width = twips(size, "w:w"), height = twips(size, "w:h");
  if (!width || !height || width < 144 || height < 144 || width > 14400 || height > 14400) return undefined;
  const side = (name: string) => Math.max(0, twips(mar, name) ?? 72);
  const margins = { top: side("w:top"), right: side("w:right"), bottom: side("w:bottom"), left: side("w:left") };
  if (width - margins.left - margins.right < 72 || height - margins.top - margins.bottom < 72) return undefined;
  return { width, height, margins };
}

export function wordPrintText(pkg: OfficePackage): PrintText {
  const root = rootElement(readXml(partText(pkg, DOCUMENT), "main text"));
  const body = root && child(root, "w:body");
  if (!body) throw new DamagedOfficeFile("The main text of this Word file cannot be found. The file may be damaged.");
  const styles = readStyles(partText(pkg, "word/styles.xml"));
  const marker = listMarkers(readNumbering(partText(pkg, "word/numbering.xml")));
  const rels = new Map(partRelationships(pkg, DOCUMENT).map((r) => [r.id, r] as const));
  const order: Array<{ kind: "footnote" | "endnote"; id: string }> = [];
  const hooks: TextHooks = { note: (kind, id) => { order.push({ kind, id }); return `[${order.length}]`; } };
  const blocks: PrintBlock[] = [];
  let pictures = 0;
  type Picture = Extract<PrintBlock, { kind: "picture" }>;

  const pictureOf = (drawing: XmlElement): Picture | undefined => {
    let extent: XmlElement | undefined, blip: XmlElement | undefined;
    for (const el of walk(drawing.children)) { if (!extent && el.name === "wp:extent") extent = el; if (!blip && el.name === "a:blip") blip = el; }
    const rel = blip && rels.get(attr(blip, "r:embed") ?? "");
    const width = Number(extent ? attr(extent, "cx") : undefined) / 12700, height = Number(extent ? attr(extent, "cy") : undefined) / 12700;
    if (!rel || rel.external || !(width > 0 && height > 0)) return undefined;
    return { kind: "picture", part: resolveTarget(DOCUMENT, rel.target), width, height };
  };
  const runsOf = (nodes: XmlNode[], out: PrintRun[], nested: string[], found: Array<Picture | undefined>) => {
    for (const n of nodes) {
      if (!isElement(n) || SKIP.has(n.name)) continue;
      if (n.name === "w:r") {
        const c: Collected = { text: "", nested: [], breaks: [], picture: false };
        collectInto(n.children, c, hooks);
        if (c.picture) {
          const drawings = [...walk(n.children)].filter((el) => el.name === "w:drawing");
          if (drawings.length) for (const d of drawings) found.push(pictureOf(d)); else found.push(undefined);
        }
        const rPr = child(n, "w:rPr");
        if (c.text) out.push({ text: c.text, bold: isOn(rPr && child(rPr, "w:b")), italic: isOn(rPr && child(rPr, "w:i")), color: hex(val(rPr && child(rPr, "w:color"))) });
        nested.push(...c.nested);
      } else if (n.name === "w:p") nested.push(...paragraphLines(n, hooks));
      else if (n.name === "w:tbl") nested.push(...tableLines(n, hooks));
      else runsOf(n.children, out, nested, found);
    }
  };
  /** List membership of a paragraph: its own setting first, then its style's. A heading keeps no marker. */
  const listOf = (pPr: XmlElement | undefined, style: StyleFacts | undefined): { depth: number; marker: string } | undefined => {
    const place = listPlace(pPr, style);
    return place && { depth: place.depth, marker: marker(place.numId, place.depth) };
  };
  const paragraph = (n: XmlElement, found: Array<Picture | undefined>): { block: Extract<PrintBlock, { kind: "p" }>; nested: string[] } => {
    const pPr = child(n, "w:pPr");
    const style = styles.get((pPr && val(child(pPr, "w:pStyle"))) ?? "");
    const outline = pPr ? val(child(pPr, "w:outlineLvl")) : undefined;
    const level = outline !== undefined && /^[0-8]$/.test(outline) ? Number(outline) + 1 : outline === "9" ? 0 : style?.level ?? 0;
    const list = listOf(pPr, style);
    const runs: PrintRun[] = [], nested: string[] = [];
    runsOf(n.children, runs, nested, found);
    const whole = runs.map((r) => r.text).join("");
    const pageBreak = [...walk(n.children)].some((b) => b.name === "w:br" && attr(b, "w:type") === "page");
    const jc = pPr ? val(child(pPr, "w:jc")) : undefined;
    return {
      nested,
      block: {
        kind: "p", level, title: level === 0 && !!style?.title, list: list ? list.depth : -1, marker: list?.marker,
        // In a right-to-left paragraph Word's "left" means the starting side, which is the right.
        align: jc === "center" ? "center" : (jc === "right" || jc === "end") !== isOn(pPr && child(pPr, "w:bidi")) ? "right" : "left", runs,
        startsPage: isOn(pPr && child(pPr, "w:pageBreakBefore")) || (pageBreak && whole.startsWith("\n") && whole.trim() !== ""),
        endsPage: pageBreak && (whole.endsWith("\n") || whole.trim() === ""),
      },
    };
  };
  const plain = (text: string): PrintRun => ({ text, bold: false, italic: false });
  const table = (tbl: XmlElement): Extract<PrintBlock, { kind: "table" }> => {
    const grid = child(tbl, "w:tblGrid");
    const widths = grid ? childrenNamed(grid, "w:gridCol").map((c) => Number(attr(c, "w:w")) || 0) : [];
    const rows: PrintCell[][] = [];
    for (const row of walkRows(tbl)) {
      const cells: PrintCell[] = [];
      for (const cell of childrenNamed(row, "w:tc")) {
        const tcPr = child(cell, "w:tcPr");
        const span = Number(val(tcPr && child(tcPr, "w:gridSpan")) ?? 1);
        const shd = tcPr && child(tcPr, "w:shd");
        const runs: PrintRun[] = [];
        const newLine = () => { if (runs.length) runs.push(plain("\n")); };
        const inside = (nodes: XmlNode[]) => {
          for (const n of nodes) {
            if (!isElement(n) || SKIP.has(n.name)) continue;
            if (n.name === "w:p") {
              // A picture inside a table cell is counted, not placed.
              const { block, nested } = paragraph(n, []);
              if (block.runs.some((r) => r.text.trim() !== "")) { newLine(); if (block.marker) runs.push(plain(`${block.marker} `)); runs.push(...block.runs.map((r) => ({ ...r, text: r.text.replace(/^\n+|\n+$/g, "") }))); }
              for (const line of nested) if (line.trim()) { newLine(); runs.push(plain(line)); }
            } else if (n.name === "w:tbl") { for (const line of tableLines(n, hooks, { styles, marker })) if (line.trim()) { newLine(); runs.push(plain(line.replace(/\t/g, " | "))); } }
            else inside(n.children);
          }
        };
        const before = pictures;
        inside(cell.children);
        pictures = before + [...walk(cell.children)].filter((el) => el.name === "w:drawing" || el.name === "w:pict").length;
        cells.push({ runs, span: Number.isFinite(span) && span >= 1 ? Math.min(span, 63) : 1, shade: shd ? hex(attr(shd, "w:fill")) : undefined });
      }
      if (cells.length) rows.push(cells);
    }
    return { kind: "table", rows, widths };
  };
  const visit = (nodes: XmlNode[]) => {
    for (const n of nodes) {
      if (!isElement(n) || SKIP.has(n.name)) continue;
      if (n.name === "w:p") {
        const found: Array<Picture | undefined> = [];
        const { block, nested } = paragraph(n, found);
        pictures += found.length;
        blocks.push(block);
        for (const picture of found) if (picture) blocks.push(picture);
        for (const line of nested) if (line.trim()) blocks.push({ kind: "p", level: 0, title: false, list: -1, align: "left", runs: [plain(line)], startsPage: false, endsPage: false });
      } else if (n.name === "w:tbl") {
        const t = table(n);
        if (t.rows.length) blocks.push(t);
      } else visit(n.children);
    }
  };
  visit(body.children);

  const read = (part: string, item: string) => {
    const map = new Map<string, string>();
    const noteXml = partText(pkg, part);
    const noteRoot = noteXml ? rootElement(readXml(noteXml, "notes")) : undefined;
    for (const n of noteRoot ? childrenNamed(noteRoot, item) : []) map.set(attr(n, "w:id") ?? "", blockLines(n.children, {}, undefined).join(" ").replace(/\s+/g, " ").trim());
    return map;
  };
  const foot = order.length ? read("word/footnotes.xml", "w:footnote") : new Map<string, string>();
  const end = order.length ? read("word/endnotes.xml", "w:endnote") : new Map<string, string>();

  // The first section's page, header and footer are used for the whole PDF; later sections are counted so the result can say so.
  const sections = [...walk(body.children)].filter((el) => el.name === "w:sectPr");
  const first = sections[0];
  const edge = (tag: string) => {
    const refs = first ? childrenNamed(first, tag) : [];
    const ref = refs.find((r) => (attr(r, "w:type") ?? "default") === "default");
    const rel = ref && rels.get(attr(ref, "r:id") ?? "");
    return rel && !rel.external ? edgeText(partText(pkg, resolveTarget(DOCUMENT, rel.target))) || undefined : undefined;
  };
  return { blocks, notes: order.map((o) => (o.kind === "footnote" ? foot : end).get(o.id) ?? ""), pictures, page: sectionPage(first), header: edge("w:headerReference"), footer: edge("w:footerReference"), sections: Math.max(1, sections.length) };
}
