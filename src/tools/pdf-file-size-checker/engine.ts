import type { PDFObject, PDFRef } from "pdf-lib";
import type { EngineContext, EngineResult, FileInput } from "../types";
import { plural, runReport } from "../shared/pdfRead";
import { isLockedFile } from "../shared/pdfStructure";

export type FileSizeOptions = Record<string, never>;

export const PARTS = ["Pictures", "Fonts", "Page content", "Attachments", "Other"] as const;
type Part = (typeof PARTS)[number];

/** Pure: "1.2 MB", "340 KB", "512 bytes". */
export function formatBytes(b: number): string {
  if (b >= 1048576) return `${(b / 1048576).toFixed(1)} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} bytes`;
}

/**
 * Pure: shows what takes up space in a PDF (pictures, fonts, page content, attachments, the rest),
 * so people know which tool will shrink it. Works on locked files: sizes are readable without the password.
 */
export function run(input: FileInput[], _o: FileSizeOptions, ctx: EngineContext): Promise<EngineResult> {
  return runReport(input, ctx, (lib, doc, file) => {
    const N = (n: string) => lib.PDFName.of(n);
    const fontRefs = new Set<string>();
    const contentRefs = new Set<string>();
    const addRef = (set: Set<string>, o: PDFObject | undefined) => { if (o instanceof lib.PDFRef) set.add(o.toString()); };

    // First pass: find which streams are font files and which are page content.
    for (const [, obj] of doc.context.enumerateIndirectObjects()) {
      const dict = obj instanceof lib.PDFDict ? obj : obj instanceof lib.PDFRawStream ? obj.dict : undefined;
      if (!dict) continue;
      if (dict.get(N("Type")) === N("FontDescriptor")) ["FontFile", "FontFile2", "FontFile3"].forEach((k) => addRef(fontRefs, dict.get(N(k))));
    }
    for (const page of doc.getPages()) {
      const c = page.node.get(N("Contents"));
      addRef(contentRefs, c);
      const arr = page.node.lookup(N("Contents"));
      if (arr instanceof lib.PDFArray) for (let i = 0; i < arr.size(); i++) addRef(contentRefs, arr.get(i));
    }

    const sizes: Record<Part, number> = { Pictures: 0, Fonts: 0, "Page content": 0, Attachments: 0, Other: 0 };
    const counts: Record<Part, number> = { Pictures: 0, Fonts: 0, "Page content": 0, Attachments: 0, Other: 0 };
    let streams = 0;
    for (const [ref, obj] of doc.context.enumerateIndirectObjects() as [PDFRef, PDFObject][]) {
      if (!(obj instanceof lib.PDFRawStream)) continue;
      const len = obj.contents.byteLength;
      const key = ref.toString();
      const sub = obj.dict.get(N("Subtype"));
      const part: Part = sub === N("Image") ? "Pictures"
        : fontRefs.has(key) ? "Fonts"
        : obj.dict.get(N("Type")) === N("EmbeddedFile") ? "Attachments"
        : contentRefs.has(key) || sub === N("Form") ? "Page content"
        : "Other";
      sizes[part] += len;
      counts[part]++;
      streams += len;
    }
    // Everything outside streams (page list, details, cross-reference table) counts as Other.
    sizes.Other += Math.max(0, file.bytes.byteLength - streams);
    const total = file.bytes.byteLength || 1;
    const rows = PARTS.filter((p) => sizes[p] > 0).map((p) => [
      p, formatBytes(sizes[p]), `${Math.round((sizes[p] / total) * 100)}%`, p === "Other" ? "" : String(counts[p]),
    ]);
    const biggest = PARTS.filter((p) => p !== "Other").reduce<Part>((a, b) => (sizes[b] > sizes[a] ? b : a), "Pictures");
    const tip = sizes[biggest] / total < 0.4 ? "" : biggest === "Pictures" ? " | Compress PDF will help most" : biggest === "Fonts" ? " | mostly fonts" : "";
    return {
      report: { title: `${formatBytes(file.bytes.byteLength)} | ${plural(doc.getPageCount(), "page")}`, headers: ["Part", "Size", "Share", "Items"], rows },
      note: `${formatBytes(file.bytes.byteLength)}${file.bytes.byteLength >= 1024 ? ` (${file.bytes.byteLength.toLocaleString("en-US")} bytes)` : ""}${doc.isEncrypted || isLockedFile(file.bytes) ? " | locked" : ""}${tip}`,
    };
  }, "The size of this PDF could not be checked. Please try again.", { locked: "raw" });
}
