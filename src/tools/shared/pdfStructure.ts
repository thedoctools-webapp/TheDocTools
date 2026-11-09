// Pure pdf-lib readers for document structure, shared by Structure Viewer and Accessibility Checker.
import type { PDFDict, PDFDocument, PDFObject } from "pdf-lib";

type PdfLib = typeof import("pdf-lib");

export function structureReader(lib: PdfLib, doc: PDFDocument) {
  const N = (n: string) => lib.PDFName.of(n);
  const deref = (o: PDFObject | undefined) => (o instanceof lib.PDFRef ? doc.context.lookup(o) : o);
  const dict = (o: PDFObject | undefined) => { const d = deref(o); return d instanceof lib.PDFDict ? d : undefined; };
  const catalog = doc.catalog;

  /** Counts entries in a name tree (attachments, scripts). */
  const nameTreeCount = (root: PDFDict | undefined, depth = 0): number => {
    if (!root || depth > 20) return 0;
    let n = 0;
    const names = deref(root.get(N("Names")));
    if (names instanceof lib.PDFArray) n += Math.floor(names.size() / 2);
    const kids = deref(root.get(N("Kids")));
    if (kids instanceof lib.PDFArray) for (let i = 0; i < kids.size(); i++) n += nameTreeCount(dict(kids.get(i)), depth + 1);
    return n;
  };

  const outlineCount = () => {
    const root = dict(catalog.get(N("Outlines")));
    let n = 0;
    const seen = new Set<PDFDict>();
    const walk = (item: PDFDict | undefined, depth: number) => {
      while (item && !seen.has(item) && depth < 50 && n < 100000) {
        seen.add(item); n++;
        walk(dict(item.get(N("First"))), depth + 1);
        item = dict(item.get(N("Next")));
      }
    };
    walk(dict(root?.get(N("First"))), 0);
    return n;
  };

  const names = dict(catalog.get(N("Names")));
  const markInfo = dict(catalog.get(N("MarkInfo")));
  const structRoot = dict(catalog.get(N("StructTreeRoot")));
  const lang = deref(catalog.get(N("Lang")));
  const viewer = dict(catalog.get(N("ViewerPreferences")));
  const openAction = dict(catalog.get(N("OpenAction")));

  /** Walks the tag tree and reports picture tags and how many have a text description. */
  const figures = () => {
    let total = 0, described = 0, count = 0;
    const seen = new Set<PDFDict>();
    const walk = (o: PDFObject | undefined, depth: number) => {
      if (depth > 200 || count > 200000) return;
      const v = deref(o);
      if (v instanceof lib.PDFArray) { for (let i = 0; i < v.size(); i++) walk(v.get(i), depth + 1); return; }
      if (!(v instanceof lib.PDFDict) || seen.has(v)) return;
      seen.add(v); count++;
      const s = v.get(N("S"));
      if (s instanceof lib.PDFName && s.decodeText() === "Figure") {
        total++;
        const alt = deref(v.get(N("Alt"))) ?? deref(v.get(N("ActualText")));
        if ((alt instanceof lib.PDFString || alt instanceof lib.PDFHexString) && alt.decodeText().trim()) described++;
      }
      walk(v.get(N("K")), depth + 1);
    };
    walk(structRoot?.get(N("K")), 0);
    return { total, described };
  };

  const pageAnnots = (page: PDFDict) => {
    const a = deref(page.get(N("Annots")));
    const out: PDFDict[] = [];
    if (a instanceof lib.PDFArray) for (let i = 0; i < a.size(); i++) { const d = dict(a.get(i)); if (d) out.push(d); }
    return out;
  };

  /** True when the page (or a form drawn on it) uses at least one font, i.e. carries real text. */
  const pageHasFonts = (res: PDFObject | undefined, depth = 0, seen = new Set<PDFDict>()): boolean => {
    const r = dict(res);
    if (!r || depth > 10) return false;
    const fonts = dict(r.get(N("Font")));
    if (fonts && fonts.keys().length) return true;
    const xo = dict(r.get(N("XObject")));
    if (!xo) return false;
    for (const [, v] of xo.entries()) {
      const x = deref(v);
      const d = x instanceof lib.PDFRawStream ? x.dict : undefined;
      if (!d || seen.has(d) || d.get(N("Subtype")) !== N("Form")) continue;
      seen.add(d);
      if (pageHasFonts(d.get(N("Resources")), depth + 1, seen)) return true;
    }
    return false;
  };

  let fieldCount = 0;
  const fieldsWithoutTip: string[] = [];
  try {
    for (const f of doc.getForm().getFields()) {
      fieldCount++;
      const tu = deref(f.acroField.dict.get(N("TU")));
      if (!((tu instanceof lib.PDFString || tu instanceof lib.PDFHexString) && tu.decodeText().trim())) fieldsWithoutTip.push(f.getName());
    }
  } catch { /* no usable form */ }

  const hasScripts = nameTreeCount(dict(names?.get(N("JavaScript")))) > 0
    || (openAction?.get(N("S")) instanceof lib.PDFName && (openAction.get(N("S")) as InstanceType<PdfLib["PDFName"]>).decodeText() === "JavaScript");

  return {
    N, deref, dict, pageAnnots, pageHasFonts, figures,
    tagged: markInfo?.get(N("Marked")) === lib.PDFBool.True && !!structRoot,
    hasStructTree: !!structRoot,
    lang: lang instanceof lib.PDFString || lang instanceof lib.PDFHexString ? lang.decodeText().trim() : "",
    displayTitle: viewer?.get(N("DisplayDocTitle")) === lib.PDFBool.True,
    outlineCount: outlineCount(),
    attachments: nameTreeCount(dict(names?.get(N("EmbeddedFiles")))),
    hasScripts,
    pageLabels: catalog.has(N("PageLabels")),
    layers: catalog.has(N("OCProperties")),
    fieldCount,
    fieldsWithoutTip,
  };
}

/** Pure: "1.7" from the file header, "" when missing. */
export function pdfVersion(bytes: Uint8Array): string {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  return /%PDF-(\d\.\d)/.exec(head)?.[1] ?? "";
}

/** Pure: true when the file is password-locked or has limits (looks for /Encrypt in the trailer areas). */
export function isLockedFile(bytes: Uint8Array): boolean {
  const span = 65536;
  const d = new TextDecoder("latin1");
  const tail = d.decode(bytes.subarray(Math.max(0, bytes.byteLength - span)));
  const head = d.decode(bytes.subarray(0, Math.min(span, bytes.byteLength)));
  return /\/Encrypt\s/.test(tail) || /\/Encrypt\s/.test(head);
}
