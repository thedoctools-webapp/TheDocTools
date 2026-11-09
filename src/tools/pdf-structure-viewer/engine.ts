import type { EngineContext, EngineResult, FileInput } from "../types";
import { plural, runReport } from "../shared/pdfRead";
import { isLockedFile, pdfVersion, structureReader } from "../shared/pdfStructure";
import { MM, normRotation, visualSize } from "../shared/pageGeometry";

export type StructureOptions = Record<string, never>;

const yesNo = (b: boolean) => (b ? "Yes" : "No");

/** Pure: lists what a PDF is made of: version, details, tags, bookmarks, forms, attachments, scripts and every page. */
export function run(input: FileInput[], _o: StructureOptions, ctx: EngineContext): Promise<EngineResult> {
  return runReport(input, ctx, (_lib, doc, file) => {
    const s = structureReader(_lib, doc);
    const date = (d: Date | undefined) => (d && !isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : "");
    const pages = doc.getPages();
    const rows: string[][] = [
      ["File", "PDF version", pdfVersion(file.bytes) || "Unknown"],
      ["File", "Pages", String(pages.length)],
      ["File", "Objects", String(doc.context.enumerateIndirectObjects().length)],
      ["File", "Locked or limited", yesNo(isLockedFile(file.bytes))],
      ["Details", "Title", doc.getTitle() ?? ""],
      ["Details", "Author", doc.getAuthor() ?? ""],
      ["Details", "Made with", doc.getCreator() ?? ""],
      ["Details", "Saved by", doc.getProducer() ?? ""],
      ["Details", "Created", date(doc.getCreationDate())],
      ["Details", "Changed", date(doc.getModificationDate())],
      ["Contents", "Tagged for screen readers", yesNo(s.tagged)],
      ["Contents", "Language", s.lang],
      ["Contents", "Bookmarks", String(s.outlineCount)],
      ["Contents", "Form fields", String(s.fieldCount)],
      ["Contents", "Attachments", String(s.attachments)],
      ["Contents", "Scripts", yesNo(s.hasScripts)],
      ["Contents", "Custom page numbers", yesNo(s.pageLabels)],
      ["Contents", "Layers", yesNo(s.layers)],
    ];
    pages.forEach((p, i) => {
      const rot = normRotation(p.getRotation().angle);
      const v = visualSize(p.getCropBox(), rot);
      const w = Math.round(v.width / MM), h = Math.round(v.height / MM);
      const annots = s.pageAnnots(p.node).length;
      const parts = [`${w} x ${h} mm`, w > h ? "landscape" : w < h ? "portrait" : "square"];
      if (rot) parts.push(`turned ${rot}°`);
      if (annots) parts.push(plural(annots, "link or comment", "links or comments"));
      if (!s.pageHasFonts(p.node.get(s.N("Resources")) ?? p.node.Resources())) parts.push("no text, may be a scan");
      rows.push(["Pages", `Page ${i + 1}`, parts.join(" | ")]);
    });
    const extras = [s.tagged && "tagged", s.outlineCount && plural(s.outlineCount, "bookmark"), s.fieldCount && plural(s.fieldCount, "form field"), s.attachments && plural(s.attachments, "attachment")].filter(Boolean);
    return {
      report: { title: `PDF ${pdfVersion(file.bytes) || ""} | ${plural(pages.length, "page")}`.replace("PDF  |", "PDF |"), headers: ["Section", "Item", "Value"], rows },
      note: [plural(pages.length, "page"), ...extras].join(" | "),
    };
  }, "The structure of this PDF could not be read. Please try again.");
}
