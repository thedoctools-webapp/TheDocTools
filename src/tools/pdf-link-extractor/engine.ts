import type { EngineContext, EngineResult, FileInput } from "../types";
import { pdfText, plural, runReport } from "../shared/pdfRead";

export type LinkOptions = Record<string, never>;

/** Pure: lists every web and email link with the page it sits on. Links inside the PDF (jump to page) are skipped. */
export function run(input: FileInput[], _o: LinkOptions, ctx: EngineContext): Promise<EngineResult> {
  return runReport(input, ctx, (lib, doc) => {
    const rows: string[][] = [];
    const unique = new Set<string>();
    doc.getPages().forEach((page, i) => {
      const annots = page.node.lookup(lib.PDFName.of("Annots"));
      if (!(annots instanceof lib.PDFArray)) return;
      for (let k = 0; k < annots.size(); k++) {
        const a = annots.lookup(k);
        if (!(a instanceof lib.PDFDict)) continue;
        if (a.lookup(lib.PDFName.of("Subtype")) !== lib.PDFName.of("Link")) continue;
        const action = a.lookup(lib.PDFName.of("A"));
        if (!(action instanceof lib.PDFDict)) continue;
        const uri = pdfText(lib, action.lookup(lib.PDFName.of("URI"))).trim();
        if (!uri) continue;
        rows.push([String(i + 1), uri]);
        unique.add(uri);
      }
    });
    return {
      report: { title: "Links found", headers: ["Page", "Link"], rows, empty: "This PDF has no clickable web or email links." },
      note: rows.length ? `${plural(rows.length, "link")}, ${unique.size} different` : "No links found",
    };
  }, "The links in this PDF could not be read. Please try again.");
}
