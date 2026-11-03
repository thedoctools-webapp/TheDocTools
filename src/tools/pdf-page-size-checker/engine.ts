import type { EngineContext, EngineResult, FileInput } from "../types";
import { plural, runReport } from "../shared/pdfRead";
import { MM, visualSize } from "../shared/pageGeometry";

export type PageSizeOptions = Record<string, never>;

// Standard sizes in mm (portrait). Matching allows 2 mm either way for rounding in PDF makers.
const PAPER: [string, number, number][] = [
  ["A3", 297, 420], ["A4", 210, 297], ["A5", 148, 210], ["A6", 105, 148],
  ["B4", 250, 353], ["B5", 176, 250],
  ["Letter", 215.9, 279.4], ["Legal", 215.9, 355.6], ["Tabloid", 279.4, 431.8], ["Executive", 184.2, 266.7],
];

/** Pure: names the paper size for a width and height in mm, or "Custom". */
export function paperName(wMm: number, hMm: number): string {
  const [s, l] = wMm <= hMm ? [wMm, hMm] : [hMm, wMm];
  return PAPER.find(([, pw, ph]) => Math.abs(s - pw) <= 2 && Math.abs(l - ph) <= 2)?.[0] ?? "Custom";
}

/** Pure: lists each page's size as the viewer shows it (visible area, turned pages counted). */
export function run(input: FileInput[], _o: PageSizeOptions, ctx: EngineContext): Promise<EngineResult> {
  return runReport(input, ctx, (_lib, doc) => {
    const rows = doc.getPages().map((p, i) => {
      const { width, height } = visualSize(p.getCropBox(), p.getRotation().angle);
      const w = width / MM, h = height / MM;
      const shape = Math.abs(w - h) < 1 ? "Square" : w > h ? "Landscape" : "Portrait";
      return [String(i + 1), paperName(w, h), shape, `${w.toFixed(0)} x ${h.toFixed(0)} mm`, `${(width / 72).toFixed(2)} x ${(height / 72).toFixed(2)} in`];
    });
    const kinds = new Set(rows.map((r) => `${r[1]} ${r[2]}${r[1] === "Custom" ? r[3] : ""}`));
    return {
      report: { title: "Page sizes", headers: ["Page", "Paper", "Shape", "Millimetres", "Inches"], rows },
      note: kinds.size <= 1 ? `${plural(rows.length, "page")}, all ${rows[0]?.[1] ?? ""} ${rows[0]?.[2].toLowerCase() ?? ""}`.trim() : `${plural(rows.length, "page")}, ${kinds.size} different sizes`,
    };
  }, "The page sizes in this PDF could not be read. Please try again.");
}
