import type { PDFField } from "pdf-lib";
import type { EngineContext, EngineResult, FileInput } from "../types";
import { plural, runReport } from "../shared/pdfRead";

export type FormDataOptions = Record<string, never>;

/** Pure: lists every form field with its type and current answer. */
export function run(input: FileInput[], _o: FormDataOptions, ctx: EngineContext): Promise<EngineResult> {
  return runReport(input, ctx, (lib, doc) => {
    const describe = (f: PDFField): [string, string] => {
      try {
        if (f instanceof lib.PDFTextField) return ["Text", f.getText() ?? ""];
        if (f instanceof lib.PDFCheckBox) return ["Checkbox", f.isChecked() ? "Checked" : "Not checked"];
        if (f instanceof lib.PDFRadioGroup) return ["Choice buttons", f.getSelected() ?? ""];
        if (f instanceof lib.PDFDropdown) return ["Dropdown", f.getSelected().join("; ")];
        if (f instanceof lib.PDFOptionList) return ["List", f.getSelected().join("; ")];
        if (f instanceof lib.PDFSignature) return ["Signature", ""];
        if (f instanceof lib.PDFButton) return ["Button", ""];
      } catch { /* odd field: report it without a value */ }
      return ["Other", ""];
    };
    let fields: PDFField[] = [];
    try { fields = doc.getForm().getFields(); } catch { fields = []; }
    const rows = fields
      .map((f) => [f.getName(), ...describe(f)])
      .filter((r) => r[1] !== "Button");
    const filled = rows.filter((r) => r[2] && r[2] !== "Not checked").length;
    return {
      report: { title: "Form answers", headers: ["Field", "Type", "Answer"], rows, empty: "This PDF has no fillable form fields." },
      note: rows.length ? `${plural(rows.length, "field")}, ${filled} filled in` : "No form fields found",
    };
  }, "The form in this PDF could not be read. Please try again.");
}
