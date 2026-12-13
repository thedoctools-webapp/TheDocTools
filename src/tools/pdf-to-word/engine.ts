// PDF to Word: the content of each page in a real .docx file: paragraphs with their text sizes, tables rebuilt
// from text that lines up in columns (a guess, since a PDF stores no tables), the pictures drawn on the page, and
// repeated page headers and footers moved into the Word header and footer. Fonts, colours, columns and exact
// places are not carried over, and the screen says so.
import { startsRtl } from "../shared/textDirection";
import type { EngineContext, EngineResult, FileInput } from "../types";
import { WORD, baseName, packOffice, setPartText, type OfficePackage } from "../shared/officeParts";
import { groupLines, repeatedEdges, segments, xmlSafe, type PagePicture, type PagePieces, type Paragraph } from "../shared/pageText";
import { listPages, noTextMessage, readChosenPages, type PieceReader } from "../shared/pageTextRead";
import type { PageChoice } from "../shared/pdfNotes";
import { plural } from "../shared/pdfRead";

export interface Options extends PageChoice {
  /** paragraphs: lines that belong together are joined. lines: every line of the page stays a line. */
  layout: "paragraphs" | "lines";
  /** stored: the order the file holds its text in (follows columns). position: top to bottom, left to right. */
  order: "stored" | "position";
  /** Start each PDF page on a new Word page. */
  pageBreaks: boolean;
  /** Rebuild tables from text that lines up in columns. */
  tables?: boolean;
  /** Carry over the pictures drawn on the pages. */
  pictures?: boolean;
  /** move: lines repeated at the top or bottom of the pages go into the Word header and footer. keep: they stay in the text. */
  edges?: "move" | "keep";
}

export type Item = ({ kind: "para" } & Paragraph) | { kind: "table"; rows: string[][]; size: number } | { kind: "picture"; picture: PagePicture };
export interface WordPage { number: number; items: Item[]; /** Kept for callers that only need the text. */ paragraphs: Paragraph[] }
export interface WordPlan { pages: WordPage[]; header: string[]; footer: string[] }

/** Pure: what each page becomes in the Word file. */
export function planPages(pages: PagePieces[], options: Pick<Options, "layout" | "order" | "tables" | "pictures" | "edges">): WordPlan {
  const read = pages.map((p) => ({ number: p.number, height: p.height, lines: groupLines(p.pieces, options.order) }));
  const edges = options.edges === "keep" ? { header: [], footer: [], drop: read.map(() => new Set()) } : repeatedEdges(read);
  const out = pages.map((p, i): WordPage => {
    const parts = segments(read[i].lines.filter((l) => !edges.drop[i].has(l)), options.layout === "paragraphs", options.tables !== false);
    const items: Array<Item & { y?: number }> = parts.map((s) => (s.kind === "table" ? { kind: "table", rows: s.rows, size: s.size, y: s.y } : s));
    // A picture goes before the first text that starts below its middle.
    for (const picture of options.pictures === false ? [] : [...(p.pictures ?? [])].sort((a, b) => a.y - b.y)) {
      const middle = picture.y + picture.height / 2;
      const at = items.findIndex((item) => item.kind !== "picture" && (item.y ?? 0) > middle);
      items.splice(at < 0 ? items.length : at, 0, { kind: "picture", picture });
    }
    return { number: p.number, items, paragraphs: items.filter((item): item is { kind: "para" } & Paragraph => item.kind === "para") };
  });
  return { pages: out, header: edges.header, footer: edges.footer };
}

/** Pure: the paragraphs of every page (text only, no tables or pictures). */
export function planDocument(pages: PagePieces[], options: Pick<Options, "layout" | "order">): WordPage[] {
  return planPages(pages, { ...options, tables: false, pictures: false, edges: "keep" }).pages;
}

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const DRAW = 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const twips = (points: number) => Math.round(Math.min(1584, Math.max(72, points)) * 20); // Word pages are 1 to 22 inches
const MARGIN = 1134; // twips, 2 cm

const halfPoints = (size: number) => Math.min(3276, Math.max(2, Math.round(size * 2)));
const textRuns = (text: string) => text.split("\t").map((part, i) => `${i ? "<w:tab/>" : ""}<w:t xml:space="preserve">${xmlSafe(part)}</w:t>`).join("");
function paragraphXml(p: Paragraph, breakBefore: boolean): string {
  const half = halfPoints(p.size);
  const rtl = startsRtl(p.text);
  return `<w:p><w:pPr>${breakBefore ? "<w:pageBreakBefore/>" : ""}${rtl ? "<w:bidi/>" : ""}<w:spacing w:after="120"/></w:pPr><w:r><w:rPr><w:sz w:val="${half}"/><w:szCs w:val="${half}"/>${rtl ? "<w:rtl/>" : ""}</w:rPr>${textRuns(p.text)}</w:r></w:p>`;
}
const LINE = '<w:top w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:left w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:right w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="808080"/>';
function tableXml(rows: string[][], size: number, breakBefore: boolean): string {
  const cols = Math.max(...rows.map((r) => r.length)), half = halfPoints(size);
  const cell = (text: string, first: boolean) => `<w:tc><w:tcPr><w:tcW w:w="${Math.floor(5000 / cols)}" w:type="pct"/></w:tcPr><w:p><w:pPr>${first ? "<w:pageBreakBefore/>" : ""}${startsRtl(text) ? "<w:bidi/>" : ""}<w:spacing w:after="0"/></w:pPr><w:r><w:rPr><w:sz w:val="${half}"/><w:szCs w:val="${half}"/>${startsRtl(text) ? "<w:rtl/>" : ""}</w:rPr>${textRuns(text)}</w:r></w:p></w:tc>`;
  const body = rows.map((row, r) => `<w:tr>${Array.from({ length: cols }, (_, c) => cell(row[c] ?? "", breakBefore && r === 0 && c === 0)).join("")}</w:tr>`).join("");
  // Word needs a paragraph after a table; a small empty one keeps the next text apart.
  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${LINE}</w:tblBorders></w:tblPr><w:tblGrid>${"<w:gridCol/>".repeat(cols)}</w:tblGrid>${body}</w:tbl><w:p><w:pPr><w:spacing w:after="0"/></w:pPr></w:p>`;
}
function pictureXml(id: number, relId: string, width: number, height: number, breakBefore: boolean): string {
  const cx = Math.round(width * 12700), cy = Math.round(height * 12700);
  return `<w:p><w:pPr>${breakBefore ? "<w:pageBreakBefore/>" : ""}<w:spacing w:after="120"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Picture ${id}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}
/** A header or footer line; "{page}" becomes Word's own page number field. */
const edgeXml = (lines: string[]) => lines.map((line) => `<w:p><w:pPr><w:spacing w:after="0"/></w:pPr>${line.split("{page}").map((part, i) => `${i ? '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>' : ""}${part ? `<w:r><w:rPr><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr>${textRuns(part)}</w:r>` : ""}`).join("")}</w:p>`).join("");

/** Pure: the parts of the Word file. The paper takes the size of the first page. */
export function buildDocx(input: WordPage[] | WordPlan, paper: { width: number; height: number }, pageBreaks: boolean): OfficePackage {
  const plan: WordPlan = Array.isArray(input) ? { pages: input, header: [], footer: [] } : input;
  const w = twips(paper.width), h = twips(paper.height);
  const textWidth = (w - 2 * MARGIN) / 20, textHeight = (h - 2 * MARGIN) / 20 - 20;
  const pkg: OfficePackage = new Map();
  const body: string[] = [];
  const rels = [`<Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/>`];
  const media = new Map<Uint8Array, string>();
  let started = false, drawings = 0;
  for (const page of plan.pages) {
    // Old callers pass pages with paragraphs only.
    const items: Item[] = page.items ?? page.paragraphs.map((p) => ({ kind: "para", ...p }));
    items.forEach((item, i) => {
      const first = pageBreaks && started && i === 0;
      if (item.kind === "para") body.push(paragraphXml(item, first));
      else if (item.kind === "table") body.push(tableXml(item.rows, item.size, first));
      else {
        const { picture } = item;
        let relId = media.get(picture.data);
        if (!relId) {
          relId = `rId${rels.length + 1}`;
          const name = `image${media.size + 1}.${picture.type === "png" ? "png" : "jpeg"}`;
          pkg.set(`word/media/${name}`, picture.data);
          rels.push(`<Relationship Id="${relId}" Type="${REL}/image" Target="media/${name}"/>`);
          media.set(picture.data, relId);
        }
        // Never wider or taller than the page's text area; the shape is kept.
        const k = Math.min(1, textWidth / picture.width, textHeight / picture.height);
        body.push(pictureXml(++drawings, relId, picture.width * k, picture.height * k, first));
      }
    });
    if (items.length) started = true;
  }
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const types = ['<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>', '<Default Extension="xml" ContentType="application/xml"/>', '<Default Extension="png" ContentType="image/png"/>', '<Default Extension="jpeg" ContentType="image/jpeg"/>', '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>', '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'];
  let refs = "";
  for (const [kind, lines] of [["header", plan.header], ["footer", plan.footer]] as const) {
    if (!lines.length) continue;
    const relId = `rId${rels.length + 1}`, tag = kind === "header" ? "w:hdr" : "w:ftr";
    setPartText(pkg, `word/${kind}1.xml`, `${head}<${tag} ${NS}>${edgeXml(lines)}</${tag}>`);
    rels.push(`<Relationship Id="${relId}" Type="${REL}/${kind}" Target="${kind}1.xml"/>`);
    types.push(`<Override PartName="/word/${kind}1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${kind}+xml"/>`);
    refs += `<w:${kind}Reference w:type="default" r:id="${relId}"/>`;
  }
  const sect = `<w:sectPr>${refs}<w:pgSz w:w="${w}" w:h="${h}"${w > h ? ' w:orient="landscape"' : ""}/><w:pgMar w:top="${MARGIN}" w:right="${MARGIN}" w:bottom="${MARGIN}" w:left="${MARGIN}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>`;
  setPartText(pkg, "[Content_Types].xml", `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${types.join("")}</Types>`);
  setPartText(pkg, "_rels/.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`);
  setPartText(pkg, "word/_rels/document.xml.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`);
  setPartText(pkg, "word/styles.xml", `${head}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`);
  setPartText(pkg, WORD.main, `${head}<w:document ${NS} ${DRAW}><w:body>${body.join("")}${sect}</w:body></w:document>`);
  return pkg;
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext, reader?: PieceReader): Promise<EngineResult> {
  try {
    const read = await readChosenPages(input, options, ctx, reader, { pictures: options.pictures !== false });
    if ("ok" in read) return read;
    const plan = planPages(read.pages, options);
    const count = (kind: Item["kind"]) => plan.pages.reduce((n, p) => n + p.items.filter((item) => item.kind === kind).length, 0);
    const paras = count("para"), tables = count("table"), pictures = count("picture");
    if (paras + tables === 0) return { ok: false, error: { code: "invalid_input", message: noTextMessage(read.file.name) } };
    ctx.onProgress(80, "Writing the Word document");
    const data = await packOffice(buildDocx(plan, read.pages[0], options.pageBreaks));
    const empty = plan.pages.filter((p) => !p.items.some((item) => item.kind !== "picture")).map((p) => p.number);
    const notes = [`${plural(paras, options.layout === "paragraphs" ? "paragraph" : "line")} from ${plural(plan.pages.length, "page")}`];
    if (tables) notes.push(`${plural(tables, "table")} rebuilt from text that lines up in columns (a guess: check them)`);
    if (pictures) notes.push(`${plural(pictures, "picture")} placed in the text`);
    const unread = read.pages.reduce((n, p) => n + (p.unreadPictures ?? 0), 0);
    if (options.pictures !== false && unread) notes.push(`${plural(unread, "picture")} could not be read and ${unread === 1 ? "was" : "were"} left out`);
    if (options.pictures === false) notes.push("pictures left out as chosen");
    if (plan.header.length || plan.footer.length) notes.push(`repeated page ${plan.header.length && plan.footer.length ? "header and footer" : plan.header.length ? "header" : "footer"} moved into the Word ${plan.header.length && plan.footer.length ? "header and footer" : plan.header.length ? "header" : "footer"}`);
    notes.push("fonts, colours, columns and drawn lines are not carried over");
    if (empty.length) notes.push(`no text found on page ${listPages(empty)}`);
    ctx.onProgress(100, "Done");
    return { ok: true, data, files: [{ name: `${baseName(read.file.name)}.docx`, data, mime: WORD.mime }], stats: { bytesIn: read.file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: paras + tables, note: notes.join(", ") } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-to-word failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The content of this PDF could not be turned into a Word document." } };
  }
}
