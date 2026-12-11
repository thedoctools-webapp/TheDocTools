// Reads and rewrites the parts of a Word or PowerPoint file (a ZIP of XML parts joined by relationship lists).
// Everything a tool does not mean to change is copied byte for byte; parts nothing points to any more are dropped,
// together with their entry in the content type list, so a cut-down file opens without a repair prompt.
import type { EngineContext, EngineFailure, FileInput } from "../types";
import { parseXml, xmlAttributes, type XmlElement, type XmlNode } from "./xmlText";
import { sniffWorkbook } from "./workbook";

export interface OfficeKind { label: string; main: string; media: string; ending: string; mime: string; old: string }
export const WORD: OfficeKind = { label: "Word document", main: "word/document.xml", media: "word/media/", ending: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", old: ".doc" };
export const POWERPOINT: OfficeKind = { label: "PowerPoint presentation", main: "ppt/presentation.xml", media: "ppt/media/", ending: "pptx", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", old: ".ppt" };
const OTHERS: [string, string][] = [["word/document.xml", "a Word document"], ["ppt/presentation.xml", "a PowerPoint presentation"], ["xl/workbook.xml", "an Excel workbook"]];

/** Something the user can fix: a wrong kind of file or a setting that does not fit it. */
export class InvalidOfficeInput extends Error { constructor(message: string) { super(message); this.name = "InvalidOfficeInput"; } }
/** The file is the right kind but cannot be read. */
export class DamagedOfficeFile extends Error { constructor(message: string) { super(message); this.name = "DamagedOfficeFile"; } }

/** Path of every part mapped to its bytes. */
export type OfficePackage = Map<string, Uint8Array>;

/** Unpacked size above which a file is refused: a small ZIP can unpack to far more than the device can hold. */
export const MAX_UNPACKED = 600 * 1024 * 1024;

export const baseName = (name: string) => name.replace(/\.[^./\\]+$/, "") || "file";
const decoder = new TextDecoder("utf-8");
const encoder = new TextEncoder();
export const partText = (pkg: OfficePackage, path: string): string | undefined => { const b = pkg.get(path); return b ? decoder.decode(b).replace(/^\uFEFF/, "") : undefined; };
export const setPartText = (pkg: OfficePackage, path: string, text: string) => { pkg.set(path, encoder.encode(text)); };

/** Opens the file after judging it by its content, not its name. */
export async function openOffice(file: FileInput, kind: OfficeKind, maxUnpacked = MAX_UNPACKED): Promise<OfficePackage> {
  const container = sniffWorkbook(file.bytes);
  if (container === "compound") throw new InvalidOfficeInput(`${file.name} is in the old ${kind.old} format or is protected with a password. Save it as .${kind.ending} without a password first.`);
  if (container !== "zip") throw new InvalidOfficeInput(`${file.name} is not a ${kind.label}, whatever its name says.`);
  const { default: JSZip } = await import("jszip");
  let zip: InstanceType<typeof JSZip>;
  try { zip = await JSZip.loadAsync(file.bytes); }
  catch { throw new DamagedOfficeFile(`${file.name} could not be opened. It may be damaged.`); }
  if (!zip.file(kind.main)) {
    const other = OTHERS.find(([path]) => zip.file(path));
    throw new InvalidOfficeInput(`${file.name} is ${other ? other[1] : "another kind of file"}, not a ${kind.label}.`);
  }
  const pkg: OfficePackage = new Map();
  let total = 0;
  for (const name of Object.keys(zip.files)) {
    const entry = zip.files[name];
    if (entry.dir) continue;
    let bytes: Uint8Array;
    try { bytes = await entry.async("uint8array"); }
    catch { throw new DamagedOfficeFile(`${file.name} could not be opened. It may be damaged.`); }
    total += bytes.byteLength;
    if (total > maxUnpacked) throw new InvalidOfficeInput(`${file.name} unpacks to more than ${Math.round(maxUnpacked / 1048576)} MB, which is too large to work on here.`);
    pkg.set(name, bytes);
  }
  return pkg;
}

/** Packs the parts again. The content type list goes first, as Office writes it. */
export async function packOffice(pkg: OfficePackage): Promise<Uint8Array> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const names = [...pkg.keys()].sort((a, b) => Number(b === "[Content_Types].xml") - Number(a === "[Content_Types].xml"));
  for (const name of names) zip.file(name, pkg.get(name)!, { createFolders: false });
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

/** Reads XML into a tree; a part that is not well formed means a damaged file. */
export function readXml(xml: string | undefined, what: string): XmlNode[] {
  if (xml === undefined) throw new DamagedOfficeFile(`The file has no ${what}. It may be damaged.`);
  try { return parseXml(xml); }
  catch { throw new DamagedOfficeFile(`The ${what} inside the file cannot be read. The file may be damaged.`); }
}

export const isElement = (n: XmlNode): n is XmlElement => n.type === "element";
export const attr = (el: XmlElement, name: string): string | undefined => xmlAttributes(el.open).find(([k]) => k === name)?.[1];
export const child = (el: XmlElement, name: string): XmlElement | undefined => el.children.find((c): c is XmlElement => isElement(c) && c.name === name);
export const childrenNamed = (el: XmlElement, name: string): XmlElement[] => el.children.filter((c): c is XmlElement => isElement(c) && c.name === name);
export const rootElement = (nodes: XmlNode[]): XmlElement | undefined => nodes.find(isElement);
/** Every element below a node, in document order. */
export function* walk(nodes: XmlNode[]): Generator<XmlElement> {
  for (const n of nodes) if (isElement(n)) { yield n; yield* walk(n.children); }
}

/** Removes the given spans from a text. Spans may be given in any order and may not overlap. */
export function cut(text: string, spans: Array<{ start: number; end: number }>): string {
  let out = "", at = 0;
  for (const s of [...spans].sort((a, b) => a.start - b.start)) {
    if (s.start < at) continue;
    out += text.slice(at, s.start); at = s.end;
  }
  return out + text.slice(at);
}

export interface Relationship { id: string; type: string; target: string; external: boolean; start: number; end: number }
/** The last word of a relationship type, such as "image" or "slide". */
export const relKind = (r: Relationship) => r.type.slice(r.type.lastIndexOf("/") + 1);

export function readRelationships(xml: string | undefined): Relationship[] {
  if (!xml) return [];
  const root = rootElement(readXml(xml, "list of links between its parts"));
  if (!root) return [];
  return childrenNamed(root, root.name.includes(":") ? `${root.name.split(":")[0]}:Relationship` : "Relationship").map((el) => ({
    id: attr(el, "Id") ?? "", type: attr(el, "Type") ?? "", target: attr(el, "Target") ?? "", external: attr(el, "TargetMode") === "External", start: el.start, end: el.end,
  }));
}

/** Where a part keeps its list of links: word/document.xml -> word/_rels/document.xml.rels. */
export function relsPath(part: string): string {
  const slash = part.lastIndexOf("/");
  return `${part.slice(0, slash + 1)}_rels/${part.slice(slash + 1)}.rels`;
}

/** The part a link points to, as a path inside the file. */
export function resolveTarget(part: string, target: string): string {
  let path = target.split("#")[0];
  try { path = decodeURIComponent(path); } catch { /* keep as written */ }
  const from = path.startsWith("/") ? [] : part.split("/").slice(0, -1);
  for (const piece of path.split("/")) {
    if (piece === "" || piece === ".") continue;
    if (piece === "..") from.pop(); else from.push(piece);
  }
  return from.join("/");
}

export const partRelationships = (pkg: OfficePackage, part: string) => readRelationships(partText(pkg, relsPath(part)));

/** Removes links from a part's list. Returns how many were removed. */
export function dropRelationships(pkg: OfficePackage, part: string, drop: (r: Relationship) => boolean): Relationship[] {
  const path = relsPath(part), xml = partText(pkg, path);
  if (!xml) return [];
  const gone = readRelationships(xml).filter(drop);
  if (gone.length) setPartText(pkg, path, cut(xml, gone));
  return gone;
}

/** Drops every part that can no longer be reached from the top of the file, and its content type entry. */
export function pruneUnreachable(pkg: OfficePackage): string[] {
  const keep = new Set<string>(["[Content_Types].xml"]);
  const queue: string[] = [""];
  while (queue.length) {
    const part = queue.pop()!;
    const rels = part === "" ? "_rels/.rels" : relsPath(part);
    if (!pkg.has(rels)) continue;
    keep.add(rels);
    for (const r of readRelationships(partText(pkg, rels))) {
      if (r.external) continue;
      const target = resolveTarget(part, r.target);
      if (!pkg.has(target) || keep.has(target)) continue;
      keep.add(target); queue.push(target);
    }
  }
  const gone = [...pkg.keys()].filter((name) => !keep.has(name));
  if (!gone.length) return gone;
  for (const name of gone) pkg.delete(name);
  const types = partText(pkg, "[Content_Types].xml");
  if (types) {
    const root = rootElement(readXml(types, "content type list"));
    const dead = new Set(gone.map((g) => `/${g}`));
    const spans = root ? root.children.filter((c): c is XmlElement => isElement(c) && /(^|:)Override$/.test(c.name) && dead.has(attr(c, "PartName") ?? "")) : [];
    if (spans.length) setPartText(pkg, "[Content_Types].xml", cut(types, spans));
  }
  return gone;
}

/** One reply for every way an Office tool can fail. */
export function officeFailure(e: unknown, ctx: EngineContext, fallback: string): EngineFailure {
  if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
  if (e instanceof InvalidOfficeInput) return { ok: false, error: { code: "invalid_input", message: e.message } };
  if (e instanceof DamagedOfficeFile) return { ok: false, error: { code: "processing_failed", message: e.message } };
  ctx.logger.error("office tool failed", e);
  return { ok: false, error: { code: "processing_failed", message: fallback } };
}

/** A file name piece made from a title: letters and digits of any language, at most 40 characters. */
export function nameFromTitle(title: string): string {
  const words = title.normalize("NFC").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  let out = "";
  for (const w of words) {
    const next = out ? `${out}-${w}` : w;
    if ([...next].length > 40) { if (!out) out = [...w].slice(0, 40).join(""); break; }
    out = next;
  }
  return out;
}

const STALE_COUNTS = new Set(["HeadingPairs", "TitlesOfParts", "Slides", "Notes", "HiddenSlides", "MMClips", "Pages", "Words", "Characters", "CharactersWithSpaces", "Lines", "Paragraphs"]);

/**
 * A file cut down from a larger one must not carry the larger one inside it: the preview picture shows the
 * original first page or slide, and the property list names every slide title and the old counts.
 */
export function dropStaleSummaries(pkg: OfficePackage): void {
  const rootRels = partText(pkg, "_rels/.rels");
  if (rootRels) {
    const thumbs = readRelationships(rootRels).filter((r) => relKind(r) === "thumbnail");
    if (thumbs.length) setPartText(pkg, "_rels/.rels", cut(rootRels, thumbs));
  }
  const app = partText(pkg, "docProps/app.xml");
  if (app) {
    let root: XmlElement | undefined;
    try { root = rootElement(parseXml(app)); } catch { root = undefined; }
    const spans = root ? root.children.filter((c): c is XmlElement => isElement(c) && STALE_COUNTS.has(c.name.slice(c.name.indexOf(":") + 1))) : [];
    if (spans.length) setPartText(pkg, "docProps/app.xml", cut(app, spans));
  }
}
