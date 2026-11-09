import type { EngineContext, EngineResult, FileInput } from "../types";
import { runReport } from "../shared/pdfRead";
import { structureReader } from "../shared/pdfStructure";
import { pageRanges } from "../pdf-word-counter/engine";

export type AccessibilityOptions = Record<string, never>;

export type CheckResult = "Pass" | "Needs work" | "Fail" | "Not checked";

/**
 * Pure: runs the basic accessibility checks a reviewer starts with (title, language, tags, picture
 * descriptions, bookmarks, form field and link descriptions, tab order, real text). It is not a full
 * PDF/UA validation and says so in the result.
 */
export function run(input: FileInput[], _o: AccessibilityOptions, ctx: EngineContext): Promise<EngineResult> {
  return runReport(input, ctx, (lib, doc) => {
    const s = structureReader(lib, doc);
    const rows: [string, CheckResult, string][] = [];
    const add = (check: string, result: CheckResult, detail: string) => rows.push([check, result, detail]);
    const pages = doc.getPages();

    const title = (doc.getTitle() ?? "").trim();
    add("Document title", title ? "Pass" : "Fail", title ? title : "No title. Add one with PDF Metadata Editor.");
    add("Title shown instead of file name", s.displayTitle ? "Pass" : "Needs work",
      s.displayTitle ? "Readers show the title in the window bar" : "Readers show the file name. Set the title to display in your PDF editor.");
    add("Language", s.lang ? "Pass" : "Fail", s.lang ? s.lang : "No language set, so screen readers may use the wrong voice");
    add("Tagged for screen readers", s.tagged ? "Pass" : "Fail",
      s.tagged ? "Headings, lists and reading order are marked" : s.hasStructTree ? "Tags exist but the file is not marked as tagged" : "No tags. Screen readers cannot tell headings, lists or reading order. Export from your editor with tags turned on.");

    if (!s.hasStructTree) add("Picture descriptions", "Not checked", "Needs tags first");
    else {
      const f = s.figures();
      add("Picture descriptions", f.total === f.described ? "Pass" : "Fail",
        f.total === 0 ? "No tagged pictures" : f.total === f.described ? `All ${f.total} pictures are described` : `${f.total - f.described} of ${f.total} pictures have no description`);
    }

    if (pages.length > 20) add("Bookmarks for long files", s.outlineCount ? "Pass" : "Needs work",
      s.outlineCount ? `${s.outlineCount} bookmarks` : `${pages.length} pages and no bookmarks. Add them with PDF Bookmark Editor.`);
    else add("Bookmarks for long files", "Pass", s.outlineCount ? `${s.outlineCount} bookmarks` : "Not needed for 20 pages or fewer");

    if (s.fieldCount === 0) add("Form field descriptions", "Pass", "No form fields");
    else add("Form field descriptions", s.fieldsWithoutTip.length ? "Fail" : "Pass",
      s.fieldsWithoutTip.length ? `${s.fieldsWithoutTip.length} of ${s.fieldCount} fields have no description: ${s.fieldsWithoutTip.slice(0, 5).join(", ")}${s.fieldsWithoutTip.length > 5 ? ", ..." : ""}` : `All ${s.fieldCount} fields are described`);

    let links = 0, linksBare = 0;
    const badTabs: number[] = [];
    const scans: number[] = [];
    pages.forEach((p, i) => {
      const annots = s.pageAnnots(p.node);
      for (const a of annots) {
        if (a.get(s.N("Subtype")) !== s.N("Link")) continue;
        links++;
        const c = s.deref(a.get(s.N("Contents")));
        if (!((c instanceof lib.PDFString || c instanceof lib.PDFHexString) && c.decodeText().trim())) linksBare++;
      }
      const tabs = p.node.get(s.N("Tabs"));
      if (annots.length && !(tabs instanceof lib.PDFName && tabs.decodeText() === "S")) badTabs.push(i + 1);
      if (!s.pageHasFonts(p.node.Resources())) scans.push(i + 1);
    });
    add("Link descriptions", linksBare ? "Needs work" : "Pass",
      links === 0 ? "No links" : linksBare ? `${linksBare} of ${links} links have no description` : `All ${links} links are described`);
    add("Tab order follows reading order", badTabs.length ? "Needs work" : "Pass",
      badTabs.length ? `Not set on ${badTabs.length === 1 ? "page" : "pages"} ${pageRanges(badTabs)}` : "Set on every page with links or fields");
    add("Real text, not pictures of text", scans.length ? "Fail" : "Pass",
      scans.length === pages.length ? "No text found. The pages look like scans. Run OCR PDF first." : scans.length ? `No text on ${scans.length === 1 ? "page" : "pages"} ${pageRanges(scans)}. Those may be scans.` : "Every page has text");

    const checked = rows.filter((r) => r[1] !== "Not checked");
    const passed = checked.filter((r) => r[1] === "Pass").length;
    return {
      report: { title: `${passed} of ${checked.length} checks passed`, headers: ["Check", "Result", "Details"], rows },
      note: `${passed} of ${checked.length} checks passed | basic checks only, not a full PDF/UA test`,
    };
  }, "This PDF could not be checked. Please try again.");
}
