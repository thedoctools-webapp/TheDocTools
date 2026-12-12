import { useEffect, useRef, useState } from "react";
import { FileInput as FileInputIcon } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { FieldValue, FillOptions, FormFieldInfo } from "./engine";

type Read = { status: "reading" } | { status: "error"; message: string } | { status: "ready"; fields: FormFieldInfo[] };

const FINISH = [["keep", "Keep the form fillable"], ["flatten", "Flatten (final copy)"]] as const;
const KIND_NAME: Record<FormFieldInfo["kind"], string> = { text: "Text", multiline: "Text, several lines", checkbox: "Tick box", radio: "Pick one", dropdown: "Dropdown list", list: "Selection list", other: "Not fillable" };
const NONE = "\u0000none";
// The file the typed answers belong to. It outlives the panel, which is rebuilt when a refused run returns to the settings.
const answered: { file?: File } = {};

function FieldsPanel({ file, o, set }: { file: File | undefined; o: FillOptions; set: (o: FillOptions) => void }) {
  const [read, setRead] = useState<Read>({ status: "reading" });
  // The newest settings, for the file reader below, which finishes later than the render that started it.
  const latest = useRef({ o, set });
  latest.current = { o, set };

  useEffect(() => {
    if (!file) return;
    let alive = true;
    setRead({ status: "reading" });
    // Answers belong to one file; a new file starts empty.
    if (answered.file !== file && latest.current.o.values.length) latest.current.set({ ...latest.current.o, values: [] });
    answered.file = file;
    (async () => {
      try {
        const [{ inspect }, bytes] = await Promise.all([import("./engine"), file.arrayBuffer()]);
        const found = await inspect({ name: file.name, bytes: new Uint8Array(bytes) });
        if (!alive) return;
        setRead("error" in found ? { status: "error", message: found.error } : { status: "ready", fields: found.fields });
      } catch {
        if (alive) setRead({ status: "error", message: `"${file.name}" could not be read.` });
      }
    })();
    return () => { alive = false; };
  }, [file]);

  if (!file) return null;
  if (read.status === "reading") return <p className="text-sm text-muted-foreground" role="status">Reading the form...</p>;
  if (read.status === "error") return <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-foreground">{read.message}</p>;
  const fields = read.fields;
  if (fields.length === 0) return <p role="alert" className="rounded-md border border-border bg-muted p-3 text-sm text-foreground">This PDF has no fillable form fields. If it only looks like a form (lines and boxes printed on the page), write on it with Edit PDF instead.</p>;

  const answers = new Map(o.values.map((entry) => [entry.name, entry.value]));
  const valueOf = (field: FormFieldInfo): FieldValue => (answers.has(field.name) ? answers.get(field.name)! : field.value);
  const answer = (field: FormFieldInfo, value: FieldValue) => set({ ...o, values: [...o.values.filter((entry) => entry.name !== field.name), { name: field.name, value }] });
  const open = fields.filter((f) => !f.skip && !f.readOnly).length;

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground" aria-live="polite">{fields.length} {fields.length === 1 ? "field" : "fields"} found, {open} can be filled in. Fields you leave alone keep what they hold.</p>
      <ol className="space-y-4">
        {fields.map((field, index) => {
          const id = `fill-field-${index}`;
          const value = valueOf(field);
          const locked = Boolean(field.skip) || field.readOnly;
          const about = [KIND_NAME[field.kind], field.page ? `page ${field.page}` : "", field.required ? "must be filled in" : "", field.maxLength !== undefined ? `at most ${field.maxLength} characters` : "", field.skip ?? (field.readOnly ? "locked by the form's author" : "")].filter(Boolean).join(" | ");
          return (
            <li key={field.name} className="space-y-1 rounded-md border border-border bg-card p-3">
              {field.kind === "checkbox" ? (
                <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-foreground [overflow-wrap:anywhere]">
                  <Checkbox checked={value === true} disabled={locked} onCheckedChange={(next) => answer(field, next === true)} />
                  {field.label}
                </label>
              ) : field.kind === "radio" ? (
                <fieldset className="space-y-1" disabled={locked}>
                  <legend className="text-sm font-medium text-foreground [overflow-wrap:anywhere]">{field.label}</legend>
                  {[...(field.options ?? []), NONE].map((option) => (
                    <label key={option} className="flex min-h-11 items-center gap-3 text-sm text-foreground [overflow-wrap:anywhere]">
                      <input type="radio" name={id} className="h-4 w-4" checked={option === NONE ? value === "" : value === option} onChange={() => answer(field, option === NONE ? "" : option)} />
                      {option === NONE ? "No choice" : option}
                    </label>
                  ))}
                </fieldset>
              ) : field.kind === "list" ? (
                <fieldset className="space-y-1" disabled={locked}>
                  <legend className="text-sm font-medium text-foreground [overflow-wrap:anywhere]">{field.label}{field.several ? " (choose any)" : " (choose one)"}</legend>
                  {(field.options ?? []).map((option) => {
                    const chosen = Array.isArray(value) && value.includes(option);
                    return (
                      <label key={option} className="flex min-h-11 items-center gap-3 text-sm text-foreground [overflow-wrap:anywhere]">
                        <Checkbox checked={chosen} disabled={locked} onCheckedChange={(next) => {
                          const now = Array.isArray(value) ? value : [];
                          answer(field, next === true ? (field.several ? [...now, option] : [option]) : now.filter((v) => v !== option));
                        }} />
                        {option}
                      </label>
                    );
                  })}
                </fieldset>
              ) : (
                <>
                  <Label htmlFor={id} className="[overflow-wrap:anywhere]">{field.label}</Label>
                  {field.kind === "multiline" ? (
                    <textarea id={id} rows={3} disabled={locked} className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground disabled:opacity-60" value={value as string} onChange={(e) => answer(field, e.target.value)} />
                  ) : field.kind === "dropdown" && !field.editable ? (
                    <select id={id} disabled={locked} className="block h-11 w-full max-w-md rounded-md border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60" value={value as string} onChange={(e) => answer(field, e.target.value)}>
                      <option value="">No choice</option>
                      {(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  ) : field.kind === "other" ? (
                    <Input id={id} disabled className="min-h-11" value="" readOnly />
                  ) : (
                    <>
                      <Input id={id} disabled={locked} className="min-h-11" autoComplete="off" list={field.kind === "dropdown" ? `${id}-choices` : undefined} value={value as string} onChange={(e) => answer(field, e.target.value)} />
                      {field.kind === "dropdown" && <datalist id={`${id}-choices`}>{(field.options ?? []).map((option) => <option key={option} value={option} />)}</datalist>}
                    </>
                  )}
                </>
              )}
              <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{about}{field.label !== field.name ? ` | field name: ${field.name}` : ""}</p>
            </li>
          );
        })}
      </ol>
      <ChoiceRow label="When the form is filled in" value={o.finish} choices={FINISH} onChange={(finish) => set({ ...o, finish })} />
      <p className="text-sm text-muted-foreground">{o.finish === "keep" ? "The answers can still be changed later in any PDF reader." : "The answers become part of the page and the fields are removed. This cannot be undone, so keep your original file."} Text is drawn with the PDF's built-in font, which holds Latin letters, numbers and common punctuation.</p>
    </div>
  );
}

const FillPdfFormsTool = () => (
  <ToolShell<FillOptions>
    config={config}
    icon={FileInputIcon}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ values: [], finish: "keep" }}
    reorderable={false}
    actionLabel={(_count, o) => (o.finish === "flatten" ? "Fill in and flatten" : "Fill in form")}
    renderOptions={(o, set, files) => <FieldsPanel file={files[0]} o={o} set={set} />}
  />
);

export default FillPdfFormsTool;
