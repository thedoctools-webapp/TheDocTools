import type { PDFDict, PDFObject } from "pdf-lib";
import type { EngineContext, EngineResult, FileInput } from "../types";
import { plural, runReport } from "../shared/pdfRead";

export type FontOptions = Record<string, never>;

const STANDARD = new Set([
  "Courier", "Courier-Bold", "Courier-Oblique", "Courier-BoldOblique", "Helvetica", "Helvetica-Bold", "Helvetica-Oblique",
  "Helvetica-BoldOblique", "Times-Roman", "Times-Bold", "Times-Italic", "Times-BoldItalic", "Symbol", "ZapfDingbats",
]);
const TYPES: Record<string, string> = { Type1: "Type 1", MMType1: "Type 1", TrueType: "TrueType", Type3: "Type 3", Type0: "Composite" };

/** Pure: "ABCDEF+Arial-Bold" -> { name: "Arial-Bold", subset: true }. */
export function fontName(base: string) {
  const m = /^[A-Z]{6}\+(.+)$/.exec(base);
  return { name: (m ? m[1] : base) || "(no name)", subset: !!m };
}

/** Pure: lists every font with its type, whether it is built into the file, and the pages that use it. */
export function run(input: FileInput[], _o: FontOptions, ctx: EngineContext): Promise<EngineResult> {
  return runReport(input, ctx, (lib, doc) => {
    const N = (n: string) => lib.PDFName.of(n);
    const fonts = new Map<string, { name: string; type: string; embedded: boolean; subset: boolean; pages: Set<number> }>();
    const isEmbedded = (font: PDFDict): boolean => {
      let target: PDFObject | undefined = font;
      const kids = font.lookup(N("DescendantFonts"));
      if (kids instanceof lib.PDFArray && kids.size()) target = kids.lookup(0);
      if (!(target instanceof lib.PDFDict)) return false;
      if (target.get(N("Subtype")) === N("Type3")) return true; // drawn from shapes inside the file
      const fd = target.lookup(N("FontDescriptor"));
      return fd instanceof lib.PDFDict && ["FontFile", "FontFile2", "FontFile3"].some((k) => fd.has(N(k)));
    };
    const visited = new Set<PDFDict>();
    const scan = (res: PDFObject | undefined, page: number, depth: number) => {
      if (!(res instanceof lib.PDFDict) || depth > 10) return;
      const fontDict = res.lookup(N("Font"));
      if (fontDict instanceof lib.PDFDict) {
        for (const [, v] of fontDict.entries()) {
          const font = v instanceof lib.PDFRef ? doc.context.lookup(v) : v;
          if (!(font instanceof lib.PDFDict)) continue;
          const sub = font.get(N("Subtype"));
          const base = font.get(N("BaseFont"));
          const raw = base instanceof lib.PDFName ? base.decodeText() : sub === N("Type3") ? "Type 3 font" : "";
          const { name, subset } = fontName(raw);
          const type = sub instanceof lib.PDFName ? TYPES[sub.decodeText()] ?? sub.decodeText() : "Unknown";
          const embedded = isEmbedded(font);
          const key = `${name}|${type}|${embedded}`;
          const entry = fonts.get(key) ?? { name, type, embedded, subset, pages: new Set<number>() };
          entry.pages.add(page);
          entry.subset ||= subset;
          fonts.set(key, entry);
        }
      }
      // Forms and patterns placed on the page carry their own fonts.
      const xobjects = res.lookup(N("XObject"));
      if (xobjects instanceof lib.PDFDict) {
        for (const [, v] of xobjects.entries()) {
          const x = v instanceof lib.PDFRef ? doc.context.lookup(v) : v;
          const dict = x instanceof lib.PDFRawStream ? x.dict : undefined;
          if (!dict || dict.get(N("Subtype")) !== N("Form") || visited.has(dict)) continue;
          visited.add(dict);
          scan(dict.lookup(N("Resources")), page, depth + 1);
        }
      }
    };
    doc.getPages().forEach((p, i) => { visited.clear(); scan(p.node.Resources(), i + 1, 0); });

    const ranges = (s: Set<number>) => {
      const a = [...s].sort((x, y) => x - y), out: string[] = [];
      for (let i = 0; i < a.length; i++) {
        let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++;
        out.push(i === j ? `${a[i]}` : `${a[i]}-${a[j]}`); i = j;
      }
      return out.join(", ");
    };
    const list = [...fonts.values()].sort((a, b) => a.name.localeCompare(b.name));
    const rows = list.map((f) => [
      f.name, f.type,
      f.embedded ? (f.subset ? "Yes, only used letters" : "Yes") : STANDARD.has(f.name) ? "No, standard PDF font" : "No",
      ranges(f.pages),
    ]);
    const missing = list.filter((f) => !f.embedded && !STANDARD.has(f.name)).length;
    return {
      report: { title: "Fonts", headers: ["Font", "Type", "Built into file", "Pages"], rows, empty: "No fonts found. The pages may be scans or pictures only." },
      note: rows.length ? `${plural(rows.length, "font")}${missing ? ` | ${missing} not built in, may look different on other devices` : " | all display the same everywhere"}` : "No fonts found",
    };
  }, "The fonts in this PDF could not be read. Please try again.", { locked: "raw" });
}
