// PDF to Word: the text of each page as paragraphs in a real .docx file. Text and its sizes only: pictures,
// drawn tables, fonts and colours are not carried over, and the screen says so.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { WORD, baseName, packOffice, setPartText, type OfficePackage } from "../shared/officeParts";
import { groupLines, paragraphs, xmlSafe, type PagePieces, type Paragraph } from "../shared/pageText";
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
}

export interface WordPage { number: number; paragraphs: Paragraph[] }

/** Pure: the paragraphs of every page. */
export function planDocument(pages: PagePieces[], options: Pick<Options, "layout" | "order">): WordPage[] {
  return pages.map((p) => ({ number: p.number, paragraphs: paragraphs(groupLines(p.pieces, options.order), options.layout === "paragraphs") }));
}

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const twips = (points: number) => Math.round(Math.min(1584, Math.max(72, points)) * 20); // Word pages are 1 to 22 inches

function paragraphXml(p: Paragraph, breakBefore: boolean): string {
  const half = Math.min(3276, Math.max(2, Math.round(p.size * 2)));
  const runs = p.text.split("\t").map((part, i) => `${i ? "<w:tab/>" : ""}<w:t xml:space="preserve">${xmlSafe(part)}</w:t>`).join("");
  return `<w:p><w:pPr>${breakBefore ? "<w:pageBreakBefore/>" : ""}<w:spacing w:after="120"/></w:pPr><w:r><w:rPr><w:sz w:val="${half}"/><w:szCs w:val="${half}"/></w:rPr>${runs}</w:r></w:p>`;
}

/** Pure: the parts of the Word file. The paper takes the size of the first page. */
export function buildDocx(pages: WordPage[], paper: { width: number; height: number }, pageBreaks: boolean): OfficePackage {
  const body: string[] = [];
  let started = false;
  for (const page of pages) {
    page.paragraphs.forEach((p, i) => { body.push(paragraphXml(p, pageBreaks && started && i === 0)); });
    if (page.paragraphs.length) started = true;
  }
  const w = twips(paper.width), h = twips(paper.height);
  const sect = `<w:sectPr><w:pgSz w:w="${w}" w:h="${h}"${w > h ? ' w:orient="landscape"' : ""}/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>`;
  const pkg: OfficePackage = new Map();
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  setPartText(pkg, "[Content_Types].xml", `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`);
  setPartText(pkg, "_rels/.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  setPartText(pkg, "word/_rels/document.xml.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  setPartText(pkg, "word/styles.xml", `${head}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`);
  setPartText(pkg, WORD.main, `${head}<w:document ${W}><w:body>${body.join("")}${sect}</w:body></w:document>`);
  return pkg;
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext, reader?: PieceReader): Promise<EngineResult> {
  try {
    const read = await readChosenPages(input, options, ctx, reader);
    if ("ok" in read) return read;
    const plan = planDocument(read.pages, options);
    const count = plan.reduce((n, p) => n + p.paragraphs.length, 0);
    if (count === 0) return { ok: false, error: { code: "invalid_input", message: noTextMessage(read.file.name) } };
    ctx.onProgress(80, "Writing the Word document");
    const data = await packOffice(buildDocx(plan, read.pages[0], options.pageBreaks));
    const empty = plan.filter((p) => p.paragraphs.length === 0).map((p) => p.number);
    const notes = [`${plural(count, options.layout === "paragraphs" ? "paragraph" : "line")} from ${plural(plan.length, "page")}`, "text only, without pictures or drawn tables"];
    if (empty.length) notes.push(`no text found on page ${listPages(empty)}`);
    ctx.onProgress(100, "Done");
    return { ok: true, data, files: [{ name: `${baseName(read.file.name)}.docx`, data, mime: WORD.mime }], stats: { bytesIn: read.file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: count, note: notes.join(", ") } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-to-word failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The text of this PDF could not be turned into a Word document." } };
  }
}
