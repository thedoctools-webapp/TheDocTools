// PDF to PowerPoint: a real .pptx with one slide per page, each slide holding a picture of the page.
// The slides look like the pages; their text is part of the picture and cannot be edited, and the screen says so.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { POWERPOINT, baseName, packOffice, setPartText, type OfficePackage } from "../shared/officeParts";
import { xmlAttr } from "../shared/pageText";
import { listPages } from "../shared/pageTextRead";
import { pickPages, type PageChoice } from "../shared/pdfNotes";
import { plural } from "../shared/pdfRead";
import { planScale, type RenderDoc, type Renderer } from "../shared/renderPages";

export interface Options extends PageChoice { dpi: number; picture: "jpg" | "png"; quality: number }

export const MAX_SLIDES = 500;
const EMU = 12700; // per point
/** PowerPoint accepts slides from 1 to 56 inches a side. */
const MIN_SIDE = 72, MAX_SIDE = 4032;

export interface Box { x: number; y: number; cx: number; cy: number }
export interface Deck { cx: number; cy: number; boxes: Box[]; mixed: boolean }

/**
 * Pure: slide size and the place of every page picture, in EMU. The slide takes the shape of the first page
 * (brought within PowerPoint's limits); every page is fitted whole inside it and centred, never stretched.
 */
export function planDeck(pages: { width: number; height: number }[]): Deck {
  const first = pages[0];
  const k = Math.min(1, MAX_SIDE / Math.max(first.width, first.height));
  const w = Math.min(MAX_SIDE, Math.max(MIN_SIDE, first.width * k)), h = Math.min(MAX_SIDE, Math.max(MIN_SIDE, first.height * k));
  const cx = Math.round(w * EMU), cy = Math.round(h * EMU);
  const boxes = pages.map((p) => {
    const fit = Math.min(w / p.width, h / p.height);
    const bw = Math.round(p.width * fit * EMU), bh = Math.round(p.height * fit * EMU);
    return { x: Math.round((cx - bw) / 2), y: Math.round((cy - bh) / 2), cx: bw, cy: bh };
  });
  const mixed = pages.some((p) => Math.abs(p.width - first.width) > 1 || Math.abs(p.height - first.height) > 1);
  return { cx, cy, boxes, mixed };
}

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const rels = (items: [string, string, string][]) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(([id, type, target]) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`).join("")}</Relationships>`;
const EMPTY_TREE = '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const FILL = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
const LINE = `<a:ln w="9525" cap="flat" cmpd="sng" algn="ctr">${FILL}<a:prstDash val="solid"/></a:ln>`;
const THEME = `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office Theme"><a:themeElements><a:clrScheme name="Office"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2><a:accent1><a:srgbClr val="4472C4"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2><a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4><a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="Office"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst>${FILL.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${LINE.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${"<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${FILL.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;

export interface SlidePicture { page: number; data: Uint8Array; type: "jpg" | "png" }

/** Pure: the parts of the presentation. */
export function buildPptx(deck: Deck, pictures: SlidePicture[], title: string): OfficePackage {
  const pkg: OfficePackage = new Map();
  const n = pictures.length;
  const types = new Set(pictures.map((p) => p.type));
  setPartText(pkg, "[Content_Types].xml", `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${types.has("jpg") ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : ""}${types.has("png") ? '<Default Extension="png" ContentType="image/png"/>' : ""}<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${pictures.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join("")}</Types>`);
  setPartText(pkg, "_rels/.rels", rels([["rId1", "officeDocument", "ppt/presentation.xml"]]));
  setPartText(pkg, POWERPOINT.main, `${HEAD}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${pictures.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${deck.cx}" cy="${deck.cy}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`);
  setPartText(pkg, "ppt/_rels/presentation.xml.rels", rels([["rId1", "slideMaster", "slideMasters/slideMaster1.xml"], ...pictures.map((_, i) => [`rId${i + 2}`, "slide", `slides/slide${i + 1}.xml`] as [string, string, string]), [`rId${n + 2}`, "theme", "theme/theme1.xml"]]));
  setPartText(pkg, "ppt/theme/theme1.xml", THEME);
  setPartText(pkg, "ppt/slideMasters/slideMaster1.xml", `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>${EMPTY_TREE}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`);
  setPartText(pkg, "ppt/slideMasters/_rels/slideMaster1.xml.rels", rels([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ["rId2", "theme", "../theme/theme1.xml"]]));
  setPartText(pkg, "ppt/slideLayouts/slideLayout1.xml", `${HEAD}<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Blank">${EMPTY_TREE}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`);
  setPartText(pkg, "ppt/slideLayouts/_rels/slideLayout1.xml.rels", rels([["rId1", "slideMaster", "../slideMasters/slideMaster1.xml"]]));
  pictures.forEach((pic, i) => {
    const b = deck.boxes[i];
    const label = xmlAttr(`Page ${pic.page} of ${title}`);
    setPartText(pkg, `ppt/slides/slide${i + 1}.xml`, `${HEAD}<p:sld ${NS}><p:cSld>${EMPTY_TREE}<p:pic><p:nvPicPr><p:cNvPr id="2" name="Page ${pic.page}" descr="${label}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${b.x}" y="${b.y}"/><a:ext cx="${b.cx}" cy="${b.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`);
    setPartText(pkg, `ppt/slides/_rels/slide${i + 1}.xml.rels`, rels([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ["rId2", "image", `../media/image${i + 1}.${pic.type}`]]));
    pkg.set(`${POWERPOINT.media}image${i + 1}.${pic.type}`, pic.data);
  });
  return pkg;
}

const invalid = (message: string): EngineResult => ({ ok: false, error: { code: "invalid_input", message } });

export async function run(input: FileInput[], options: Options, ctx: EngineContext, renderer?: Renderer): Promise<EngineResult> {
  if (input.length !== 1) return invalid("Add one PDF file.");
  const [file] = input;
  if (!(options.dpi >= 36 && options.dpi <= 600)) return invalid("Choose a sharpness between 36 and 600 dpi.");
  let doc: RenderDoc | undefined;
  try {
    const r = renderer ?? (await import("../shared/renderPagesBrowser")).browserRenderer;
    ctx.onProgress(5, `Opening ${file.name}`);
    let opened: Awaited<ReturnType<Renderer["open"]>>;
    try { opened = await r.open(file.bytes); }
    catch { return invalid(`"${file.name}" could not be read. It may be damaged or not a PDF. Try Repair PDF first.`); }
    if ("needsPassword" in opened) return invalid(`"${file.name}" needs a password to open. Remove it with Unlock PDF first, then try again.`);
    doc = opened;
    const picked = pickPages(options, doc.numPages);
    if (typeof picked === "string") return invalid(picked);
    if (picked.length > MAX_SLIDES) return invalid(`That is ${picked.length} pages. A presentation made here holds up to ${MAX_SLIDES} slides, so choose Some pages and convert in parts.`);
    const quality = Math.min(1, Math.max(0.5, options.quality || 0.9));
    const sizes: { width: number; height: number }[] = [];
    const pictures: SlidePicture[] = [];
    const reduced: number[] = [];
    for (let i = 0; i < picked.length; i++) {
      throwIfAborted(ctx.signal);
      const n = picked[i] + 1;
      ctx.onProgress(5 + Math.round((i / picked.length) * 85), `Drawing page ${n} of ${doc.numPages}`);
      const page = await doc.page(n);
      const plan = planScale(page.widthPt, page.heightPt, { dpi: options.dpi });
      if (plan.reduced) reduced.push(n);
      sizes.push({ width: page.widthPt, height: page.heightPt });
      pictures.push({ page: n, type: options.picture, data: await page.draw(plan.scale, options.picture, quality) });
    }
    ctx.onProgress(92, "Writing the presentation");
    const deck = planDeck(sizes);
    const data = await packOffice(buildPptx(deck, pictures, file.name));
    const notes = [`${plural(pictures.length, "slide")}, each a picture of its page`];
    if (deck.mixed) notes.push("pages of another size than the first are fitted inside the slide");
    if (reduced.length) notes.push(`page ${listPages(reduced)} drawn less sharp to fit browser limits`);
    ctx.onProgress(100, "Done");
    return { ok: true, data, files: [{ name: `${baseName(file.name)}.pptx`, data, mime: POWERPOINT.mime }], stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: pictures.length, note: notes.join(", ") } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-to-ppt failed", e);
    return { ok: false, error: { code: "processing_failed", message: "Something went wrong while drawing the pages. Try fewer pages or a lower sharpness." } };
  } finally {
    try { await doc?.close(); } catch { /* already closed */ }
  }
}
