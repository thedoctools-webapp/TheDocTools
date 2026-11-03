import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

/** level 0 = top, 1 = inside the bookmark above, 2 = one deeper. page is 1-based. */
export interface Bookmark { title: string; page: number; level: number }
export interface BookmarkOptions { bookmarks: Bookmark[]; openPanel?: boolean; sourceKey?: string }
export const MAX_LEVEL = 2;

/** Plain-language problem with the list, or null when it can be saved. */
export function checkBookmarks(list: Bookmark[], pageCount: number): string | null {
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    const n = i + 1;
    if (!b.title.trim()) return `Bookmark ${n} needs a name.`;
    if (!Number.isInteger(b.page) || b.page < 1 || b.page > pageCount) return `Bookmark ${n} ("${b.title.trim()}") points to page ${b.page}, but this PDF has ${pageCount} page${pageCount === 1 ? "" : "s"}.`;
    const prev = i === 0 ? -1 : list[i - 1].level;
    if (b.level < 0 || b.level > MAX_LEVEL || b.level > prev + 1) return `Bookmark ${n} ("${b.title.trim()}") is indented too far. Move it left.`;
  }
  return null;
}

interface Node { b: Bookmark; kids: Node[] }
function toTree(list: Bookmark[]): Node[] {
  const root: Node[] = [];
  const stack: Node[] = [];
  for (const b of list) {
    const node = { b, kids: [] };
    while (stack.length > b.level) stack.pop();
    (stack.length ? stack[stack.length - 1].kids : root).push(node);
    stack.push(node);
  }
  return root;
}
const countAll = (ns: Node[]): number => ns.reduce((s, n) => s + 1 + countAll(n.kids), 0);

type PdfLib = typeof import("pdf-lib");
type Doc = InstanceType<PdfLib["PDFDocument"]>;

/** Reads the current bookmarks as a flat list. Named targets are resolved; ones that cannot be are skipped. */
export async function readOutline(bytes: Uint8Array): Promise<{ pageCount: number; bookmarks: Bookmark[]; skipped: number; flattened: number }> {
  const lib = await import("pdf-lib");
  const doc = await lib.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  return readFromDoc(lib, doc);
}

function readFromDoc(lib: PdfLib, doc: Doc) {
  const { PDFDict, PDFArray, PDFName, PDFRef, PDFString, PDFHexString } = lib;
  const pages = doc.getPages();
  const pageIndex = new Map(pages.map((p, i) => [p.ref.toString(), i]));
  const out: Bookmark[] = [];
  let skipped = 0, flattened = 0;

  const textOf = (o: unknown) => (o instanceof PDFString || o instanceof PDFHexString ? o.decodeText() : "");
  const lookupName = (key: string): unknown => {
    const dests = doc.catalog.lookup(PDFName.of("Dests"));
    if (dests instanceof PDFDict) { const d = dests.lookup(PDFName.of(key)); if (d) return d; }
    const names = doc.catalog.lookup(PDFName.of("Names"));
    const tree = names instanceof PDFDict ? names.lookup(PDFName.of("Dests")) : undefined;
    const seen = new Set<unknown>();
    const walk = (n: unknown): unknown => {
      if (!(n instanceof PDFDict) || seen.has(n)) return undefined;
      seen.add(n);
      const arr = n.lookup(PDFName.of("Names"));
      if (arr instanceof PDFArray) for (let i = 0; i + 1 < arr.size(); i += 2) if (textOf(arr.lookup(i)) === key) return arr.lookup(i + 1);
      const kids = n.lookup(PDFName.of("Kids"));
      if (kids instanceof PDFArray) for (let i = 0; i < kids.size(); i++) { const r = walk(kids.lookup(i)); if (r) return r; }
      return undefined;
    };
    return walk(tree);
  };
  const pageOf = (dest: unknown): number | null => {
    let d = dest;
    if (d instanceof PDFName) d = lookupName(d.decodeText());
    else if (d instanceof PDFString || d instanceof PDFHexString) d = lookupName(d.decodeText());
    if (d instanceof PDFDict) d = d.lookup(PDFName.of("D"));
    if (!(d instanceof PDFArray) || d.size() === 0) return null;
    const first = d.get(0);
    if (first instanceof PDFRef) { const i = pageIndex.get(first.toString()); return i === undefined ? null : i + 1; }
    return null;
  };

  const outlines = doc.catalog.lookup(PDFName.of("Outlines"));
  const visited = new Set<unknown>();
  const walk = (item: unknown, level: number) => {
    let cur = item;
    while (cur instanceof PDFDict && !visited.has(cur) && visited.size < 5000) {
      visited.add(cur);
      let target = cur.lookup(PDFName.of("Dest"));
      if (!target) {
        const a = cur.lookup(PDFName.of("A"));
        if (a instanceof PDFDict && a.lookup(PDFName.of("S")) === PDFName.of("GoTo")) target = a.lookup(PDFName.of("D"));
      }
      const page = pageOf(target);
      const title = textOf(cur.lookup(PDFName.of("Title"))).trim();
      if (page && title) {
        const lv = Math.min(level, MAX_LEVEL);
        if (lv < level) flattened++;
        out.push({ title, page, level: lv });
      } else skipped++;
      walk(cur.lookup(PDFName.of("First")), level + 1);
      cur = cur.lookup(PDFName.of("Next"));
    }
  };
  if (outlines instanceof PDFDict) walk(outlines.lookup(PDFName.of("First")), 0);
  return { pageCount: pages.length, bookmarks: out, skipped, flattened };
}

/** Pure: replaces the PDF's bookmarks with the given list. An empty list removes them all. */
export async function run(input: FileInput[], o: BookmarkOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const lib = await import("pdf-lib");
    const { PDFDocument, PDFName, PDFHexString, PDFNumber } = lib;
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    let doc: Doc;
    try {
      doc = await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const list = (o.bookmarks ?? []).map((b) => ({ ...b, title: b.title.trim() }));
    const pages = doc.getPages();
    const problem = checkBookmarks(list, pages.length);
    if (problem) return { ok: false, error: { code: "invalid_input", message: problem } };

    throwIfAborted(ctx.signal);
    ctx.onProgress(50, list.length ? `Writing ${list.length} bookmarks` : "Removing bookmarks");
    const c = doc.context;
    if (list.length === 0) {
      doc.catalog.delete(PDFName.of("Outlines"));
      if (doc.catalog.get(PDFName.of("PageMode")) === PDFName.of("UseOutlines")) doc.catalog.delete(PDFName.of("PageMode"));
    } else {
      const rootRef = c.nextRef();
      const build = (nodes: Node[], parent: typeof rootRef) => {
        const refs = nodes.map(() => c.nextRef());
        nodes.forEach((n, i) => {
          const d = c.obj({}) as InstanceType<typeof lib.PDFDict>;
          d.set(PDFName.of("Title"), PDFHexString.fromText(n.b.title));
          d.set(PDFName.of("Parent"), parent);
          d.set(PDFName.of("Dest"), c.obj([pages[n.b.page - 1].ref, PDFName.of("Fit")]));
          if (i > 0) d.set(PDFName.of("Prev"), refs[i - 1]);
          if (i < nodes.length - 1) d.set(PDFName.of("Next"), refs[i + 1]);
          if (n.kids.length) {
            const k = build(n.kids, refs[i]);
            d.set(PDFName.of("First"), k.first);
            d.set(PDFName.of("Last"), k.last);
            d.set(PDFName.of("Count"), PDFNumber.of(countAll(n.kids)));
          }
          c.assign(refs[i], d);
        });
        return { first: refs[0], last: refs[refs.length - 1] };
      };
      const tree = toTree(list);
      const top = build(tree, rootRef);
      c.assign(rootRef, c.obj({ Type: "Outlines", First: top.first, Last: top.last, Count: countAll(tree) }));
      doc.catalog.set(PDFName.of("Outlines"), rootRef);
      if (o.openPanel ?? true) doc.catalog.set(PDFName.of("PageMode"), PDFName.of("UseOutlines"));
    }

    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: {
        bytesIn: file.bytes.byteLength,
        bytesOut: data.byteLength,
        itemsIn: 1,
        itemsOut: pages.length,
        note: list.length ? `${list.length} bookmark${list.length === 1 ? "" : "s"} saved` : "All bookmarks removed",
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-bookmark-editor failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The bookmarks could not be saved. Please try again." } };
  }
}

/** For tests: read bookmarks back from saved bytes. */
export const readBack = readOutline;
