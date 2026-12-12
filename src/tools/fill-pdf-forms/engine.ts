// Fill PDF Forms: writes typed answers into a PDF's own form fields, then keeps the form fillable or flattens it.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { flattenForm } from "../shared/flattenForm";
import { readFields, sameValue, type FieldValue, type FormFieldInfo } from "../shared/pdfForm";
import { PRINTABLE_HINT, countOf, hadXfaCopy, invalid, isFailure, nameCharacters, openForChange, unprintable } from "../shared/pdfNotes";

export type { FormFieldInfo, FieldValue } from "../shared/pdfForm";

export interface FillEntry { name: string; value: FieldValue }
export interface FillOptions {
  /** Answers by field name; fields left out keep what they hold. */
  values: FillEntry[];
  /** keep: the form can still be edited. flatten: answers become part of the page. */
  finish: "keep" | "flatten";
}

/** For the screen: the form's fields, or why they cannot be read. */
export async function inspect(file: FileInput): Promise<{ fields: FormFieldInfo[] } | { error: string }> {
  const lib = await import("pdf-lib");
  const doc = await openForChange(file, lib, "Filling it in");
  if (isFailure(doc)) return { error: doc.error.message };
  try { return { fields: readFields(doc, lib) }; } catch { return { error: `The form in "${file.name}" could not be read. It may be damaged.` }; }
}

const NO_FIELDS = "has no fillable form fields. If it only looks like a form (lines and boxes printed on the page), write on it with Edit PDF instead.";

export async function run(input: FileInput[], o: FillOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return invalid("Add one PDF file.");
  const [file] = input;
  if (o.finish !== "keep" && o.finish !== "flatten") return invalid("Choose whether the form stays fillable.");
  try {
    const lib = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    const doc = await openForChange(file, lib, "Filling it in");
    if (isFailure(doc)) return doc;
    const hadXfa = hadXfaCopy(doc);
    const fields = readFields(doc, lib);
    const fillable = fields.filter((f) => !f.skip && !f.readOnly);
    if (fields.length === 0 || (fillable.length === 0 && o.finish === "keep")) return invalid(`"${file.name}" ${NO_FIELDS}`);
    const byName = new Map(fields.map((f) => [f.name, f]));
    const font = await doc.embedFont(lib.StandardFonts.Helvetica);

    // Every answer is checked before any field is changed.
    const changes: { field: FormFieldInfo; value: FieldValue }[] = [];
    const seen = new Set<string>();
    for (const entry of o.values) {
      const field = byName.get(entry.name);
      if (!field) return invalid(`This form has no field named "${entry.name}". Remove the file and add it again.`);
      if (seen.has(entry.name)) return invalid(`"${field.label}" was given two answers.`);
      seen.add(entry.name);
      if (sameValue(entry.value, field.value)) continue;
      if (field.skip) return invalid(`"${field.label}" cannot be filled in here (${field.skip.toLowerCase()}).`);
      if (field.readOnly) return invalid(`"${field.label}" is locked by the form's author and cannot be changed.`);
      const problem = check(field, entry.value, (text) => unprintable(font, text));
      if (problem) return invalid(problem);
      changes.push({ field, value: typeof entry.value === "string" ? entry.value.replace(/\r\n?/g, "\n") : entry.value });
    }
    if (changes.length === 0 && o.finish === "keep") return invalid("Nothing was changed. Fill in at least one field, or choose to flatten the form as it is.");

    const form = doc.getForm();
    changes.forEach(({ field, value }, n) => {
      throwIfAborted(ctx.signal);
      apply(form, field, value);
      if (n % 50 === 0) ctx.onProgress(20 + Math.round((n / changes.length) * 50), `Filling ${field.label}`);
    });
    // The XFA copy of a form overrides these fields in Adobe readers, so it must not survive a change.
    if (form.hasXFA()) form.deleteXFA();
    try {
      if (o.finish === "flatten") {
        // A field that has never been drawn needs its look built before it can become part of the page.
        for (const f of form.getFields()) if (f.acroField.getWidgets().some((w) => !w.dict.has(lib.PDFName.of("AP")))) form.markFieldAsDirty(f.ref);
      }
      form.updateFieldAppearances(font);
      if (o.finish === "flatten") await flattenForm(doc);
    } catch (e) {
      ctx.logger.warn("fill-pdf-forms: appearance failed", e);
      return invalid(o.finish === "flatten"
        ? "A field in this form holds text that cannot be drawn onto the page. Keep the form fillable instead of flattening it."
        : "A field in this form could not be redrawn with the new answer. Try a shorter or simpler answer.");
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    const name = `filled_${file.name}`;
    const end = o.finish === "flatten" ? "The form was flattened: the answers are part of the page and can no longer be edited." : "The form stays fillable.";
    return {
      ok: true, data, files: [{ name, data }],
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: changes.length, note: `${countOf(changes.length, "field")} of ${fields.length} changed. ${end}${hadXfa ? " An older second copy of the form (XFA) was removed so readers show these answers." : ""}` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("fill-pdf-forms failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The form could not be filled in. Please try again." } };
  }
}

/** Pure: why this answer does not fit the field, or nothing when it does. */
export function check(field: FormFieldInfo, value: FieldValue, missingIn: (text: string) => string[]): string | undefined {
  const label = `"${field.label}"`;
  switch (field.kind) {
    case "text":
    case "multiline": {
      if (typeof value !== "string") return `${label} takes text.`;
      if (field.kind === "text" && /[\r\n]/.test(value)) return `${label} takes one line only. Remove the line break.`;
      const length = [...value].length;
      if (field.maxLength !== undefined && length > field.maxLength) return `${label} takes at most ${countOf(field.maxLength, "character")}; the answer has ${length}.`;
      const missing = missingIn(value);
      if (missing.length) return `${label} uses characters that cannot be drawn: ${nameCharacters(missing)}. ${PRINTABLE_HINT}`;
      return undefined;
    }
    case "checkbox":
      return typeof value === "boolean" ? undefined : `${label} is a tick box.`;
    case "radio":
      if (typeof value !== "string") return `${label} takes one choice.`;
      return value === "" || field.options?.includes(value) ? undefined : `${label} has no choice "${value}".`;
    case "dropdown": {
      if (typeof value !== "string") return `${label} takes one choice.`;
      if (value === "" || field.options?.includes(value)) return undefined;
      if (!field.editable) return `${label} has no choice "${value}".`;
      const missing = missingIn(value);
      return missing.length ? `${label} uses characters that cannot be drawn: ${nameCharacters(missing)}. ${PRINTABLE_HINT}` : undefined;
    }
    case "list": {
      if (!Array.isArray(value)) return `${label} takes a list of choices.`;
      const unknown = value.find((v) => !field.options?.includes(v));
      if (unknown !== undefined) return `${label} has no choice "${unknown}".`;
      return value.length > 1 && !field.several ? `${label} takes one choice only.` : undefined;
    }
    default:
      return `${label} cannot be filled in here.`;
  }
}

function apply(form: import("pdf-lib").PDFForm, field: FormFieldInfo, value: FieldValue) {
  switch (field.kind) {
    case "text":
    case "multiline": form.getTextField(field.name).setText(value === "" ? undefined : (value as string)); break;
    case "checkbox": { const box = form.getCheckBox(field.name); if (value) box.check(); else box.uncheck(); break; }
    case "radio": { const group = form.getRadioGroup(field.name); if (value === "") group.clear(); else group.select(value as string); break; }
    case "dropdown": { const list = form.getDropdown(field.name); if (value === "") list.clear(); else list.select(value as string); break; }
    case "list": { const list = form.getOptionList(field.name); if ((value as string[]).length === 0) list.clear(); else list.select(value as string[]); break; }
  }
}
