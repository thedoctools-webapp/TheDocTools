// Reads the fillable fields of a PDF form in one shape for every tool that shows or fills them.
import type { PDFDocument, PDFField } from "pdf-lib";

export type FieldKind = "text" | "multiline" | "checkbox" | "radio" | "dropdown" | "list" | "other";
export type FieldValue = string | boolean | string[];

export interface FormFieldInfo {
  /** The field's full name inside the file; unique. */
  name: string;
  /** The description stored for screen readers when there is one, otherwise the name. */
  label: string;
  kind: FieldKind;
  /** Text, chosen option ("" for none), ticked or not, or the chosen list entries. */
  value: FieldValue;
  options?: string[];
  maxLength?: number;
  /** A dropdown that also takes typed text. */
  editable?: boolean;
  /** A list that takes several entries. */
  several?: boolean;
  readOnly: boolean;
  required: boolean;
  /** One-based page of the field's first box, when it sits on a page. */
  page?: number;
  /** Why this tool leaves the field alone (button, signature, password, formatted text). */
  skip?: string;
}

/** Every field of the form, in the file's own order. */
export function readFields(doc: PDFDocument, lib: typeof import("pdf-lib")): FormFieldInfo[] {
  const { PDFName, PDFRef, PDFArray, PDFString, PDFHexString } = lib;
  const pageOf = new Map<string, number>();
  doc.getPages().forEach((page, index) => {
    const raw = page.node.get(PDFName.of("Annots"));
    const list = raw instanceof PDFRef ? doc.context.lookup(raw) : raw;
    if (!(list instanceof PDFArray)) return;
    for (const item of list.asArray()) if (item instanceof PDFRef && !pageOf.has(item.toString())) pageOf.set(item.toString(), index + 1);
  });
  const out: FormFieldInfo[] = [];
  for (const field of doc.getForm().getFields()) {
    const name = field.getName();
    const tip = field.acroField.dict.lookup(PDFName.of("TU"));
    const label = (tip instanceof PDFString || tip instanceof PDFHexString ? tip.decodeText().trim() : "") || name;
    let page: number | undefined;
    for (const widget of field.acroField.getWidgets()) {
      const ref = doc.context.getObjectRef(widget.dict);
      page = ref ? pageOf.get(ref.toString()) : undefined;
      if (page) break;
    }
    const base = { name, label, readOnly: safe(() => field.isReadOnly(), false), required: safe(() => field.isRequired(), false), page };
    out.push({ ...base, ...describe(field, lib) });
  }
  return out;
}

function safe<T>(read: () => T, fallback: T): T {
  try { return read(); } catch { return fallback; }
}

function describe(field: PDFField, lib: typeof import("pdf-lib")): Pick<FormFieldInfo, "kind" | "value" | "options" | "maxLength" | "editable" | "several" | "skip"> {
  if (field instanceof lib.PDFTextField) {
    if (safe(() => field.isPassword(), false)) return { kind: "other", value: "", skip: "Password box" };
    if (safe(() => field.isFileSelector(), false)) return { kind: "other", value: "", skip: "File picker" };
    let value: string;
    try { value = field.getText() ?? ""; } catch { return { kind: "other", value: "", skip: "Formatted text box" }; }
    return { kind: safe(() => field.isMultiline(), false) ? "multiline" : "text", value, maxLength: safe(() => field.getMaxLength(), undefined) };
  }
  if (field instanceof lib.PDFCheckBox) return { kind: "checkbox", value: safe(() => field.isChecked(), false) };
  if (field instanceof lib.PDFRadioGroup) return { kind: "radio", value: safe(() => field.getSelected(), undefined) ?? "", options: safe(() => field.getOptions(), []) };
  if (field instanceof lib.PDFDropdown) return { kind: "dropdown", value: safe(() => field.getSelected(), [])[0] ?? "", options: safe(() => field.getOptions(), []), editable: safe(() => field.isEditable(), false) };
  if (field instanceof lib.PDFOptionList) return { kind: "list", value: safe(() => field.getSelected(), []), options: safe(() => field.getOptions(), []), several: safe(() => field.isMultiselect(), false) };
  if (field instanceof lib.PDFSignature) return { kind: "other", value: "", skip: "Signature box" };
  return { kind: "other", value: "", skip: "Button" };
}

/** True when two field values are the same answer. */
export function sameValue(a: FieldValue, b: FieldValue): boolean {
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && [...a].sort().join("\u0000") === [...b].sort().join("\u0000");
  return a === b;
}
