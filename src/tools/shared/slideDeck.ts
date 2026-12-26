// Reads the slides of a PowerPoint file in the order they are shown (the presentation's own slide list,
// not the numbers in the part names) and builds a copy that holds only chosen slides.
import {
  DamagedOfficeFile, POWERPOINT, attr, child, cut, dropRelationships, dropStaleSummaries, partRelationships, partText,
  pruneUnreachable, readXml, relKind, resolveTarget, rootElement, setPartText, walk, type OfficePackage,
} from "./officeParts";
import { decodeXmlEntities, type XmlElement } from "./xmlText";

export interface Slide { part: string; relId: string; id: string; title: string; /** Left out when the slide show runs. */ hidden: boolean; start: number; end: number }

const MAIN = POWERPOINT.main;

function shapeText(shape: XmlElement): string {
  let text = "";
  for (const el of walk([shape])) {
    if (el.name === "a:t") text += decodeXmlEntities(el.children.map((c) => (c.type === "text" ? c.raw : "")).join(""));
    else if (el.name === "a:br" || el.name === "a:p") text += " ";
  }
  return text.replace(/\s+/g, " ").trim();
}

/** The text of the slide's title box, or nothing when the slide has none. */
export function slideTitle(xml: string | undefined): string {
  if (!xml) return "";
  let nodes;
  try { nodes = readXml(xml, "slide"); } catch { return ""; }
  for (const el of walk(nodes)) {
    if (el.name !== "p:sp") continue;
    const nv = child(el, "p:nvSpPr"), pr = nv && child(nv, "p:nvPr"), ph = pr && child(pr, "p:ph");
    const type = ph ? attr(ph, "type") : undefined;
    if (type === "title" || type === "ctrTitle") return shapeText(el);
  }
  return "";
}

export function slideHidden(xml: string | undefined): boolean {
  if (!xml) return false;
  try { const root = rootElement(readXml(xml, "slide")); return !!root && ["0", "false"].includes(attr(root, "show") ?? "1"); } catch { return false; }
}

/** "1 hidden slide (2)" or "2 hidden slides (2, 5)", from positions counted from 1. */
export const hiddenSlides = (at: number[]) => `${at.length} hidden ${at.length === 1 ? "slide" : "slides"} (${at.join(", ")})`;

export function readSlides(pkg: OfficePackage): Slide[] {
  const xml = partText(pkg, MAIN);
  const rels = new Map(partRelationships(pkg, MAIN).map((r) => [r.id, r] as const));
  const slides: Slide[] = [];
  for (const el of walk(readXml(xml, "slide list"))) {
    if (el.name !== "p:sldId") continue;
    const relId = attr(el, "r:id") ?? "", rel = rels.get(relId);
    if (!rel) throw new DamagedOfficeFile("The presentation lists a slide that is not in the file. The file may be damaged.");
    const part = resolveTarget(MAIN, rel.target);
    if (!pkg.has(part)) throw new DamagedOfficeFile("The presentation lists a slide that is not in the file. The file may be damaged.");
    slides.push({ part, relId, id: attr(el, "id") ?? "", title: slideTitle(partText(pkg, part)), hidden: slideHidden(partText(pkg, part)), start: el.start, end: el.end });
  }
  return slides;
}

const SLIDE_LINKS = new Set(["a:hlinkClick", "a:hlinkHover", "a:hlinkMouseOver"]);

/** A copy of the presentation holding only the slides at these positions (0-based), in their shown order. */
export function presentationWithSlides(pkg: OfficePackage, slides: Slide[], keep: number[]): OfficePackage {
  const out: OfficePackage = new Map(pkg);
  const kept = new Set(keep);
  const gone = slides.filter((_, i) => !kept.has(i));
  const goneIds = new Set(gone.map((s) => s.id)), goneRels = new Set(gone.map((s) => s.relId)), goneParts = new Set(gone.map((s) => s.part));
  const xml = partText(out, MAIN)!;
  const spans: Array<{ start: number; end: number }> = gone.map((s) => ({ start: s.start, end: s.end }));
  // Section lists and custom shows name slides too; an entry for a slide that is gone would point at nothing.
  for (const el of walk(readXml(xml, "slide list"))) {
    if (el.name === "p14:sldId" && goneIds.has(attr(el, "id") ?? "")) spans.push(el);
    else if (el.name === "p:sld" && goneRels.has(attr(el, "r:id") ?? "")) spans.push(el);
  }
  setPartText(out, MAIN, cut(xml, spans));
  dropRelationships(out, MAIN, (r) => goneRels.has(r.id));
  for (const slide of slides.filter((_, i) => kept.has(i))) {
    // A link that jumps to a removed slide is removed; the linked text or shape stays.
    const dead = new Set(dropRelationships(out, slide.part, (r) => relKind(r) === "slide" && goneParts.has(resolveTarget(slide.part, r.target))).map((r) => r.id));
    if (!dead.size) continue;
    const slideXml = partText(out, slide.part)!;
    const links = [...walk(readXml(slideXml, "slide"))].filter((el) => SLIDE_LINKS.has(el.name) && dead.has(attr(el, "r:id") ?? ""));
    setPartText(out, slide.part, cut(slideXml, links));
  }
  dropStaleSummaries(out);
  pruneUnreachable(out);
  return out;
}

/** Reads "1-3, 5" as groups of slide positions; each comma-separated piece becomes one file. */
export function slideGroups(text: string, total: number): number[][] {
  const groups: number[][] = [];
  for (const piece of text.split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean)) {
    const m = /^(\d{1,5})(?:\s*-\s*(\d{1,5}))?$/.exec(piece);
    if (!m) throw new RangeError(`"${piece}" is not a slide number or a range such as 2-5.`);
    const from = Number(m[1]), to = Number(m[2] ?? m[1]);
    if (from < 1 || to < from) throw new RangeError(`"${piece}" is not a valid range: write the lower number first, starting from 1.`);
    if (to > total) throw new RangeError(`"${piece}" goes past the last slide. This presentation has ${total} ${total === 1 ? "slide" : "slides"}.`);
    groups.push(Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i));
  }
  return groups;
}
