// Create Fillable PDF: lays out a new form (title, labels and real form fields) from a typed list of questions.
// The layout is planned first as plain numbers, so it can be tested without drawing anything.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { wrapText } from "@/lib/wrapText";
import { PRINTABLE_HINT, countOf, invalid, nameCharacters, unprintable } from "../shared/pdfNotes";

export type QuestionKind = "text" | "multiline" | "checkbox" | "dropdown" | "choice";
export const QUESTION_KINDS: ReadonlyArray<readonly [QuestionKind, string]> = [["text", "One line of text"], ["multiline", "Several lines of text"], ["checkbox", "Tick box"], ["dropdown", "Dropdown list"], ["choice", "Pick one (round buttons)"]];

export interface Question {
  label: string;
  kind: QuestionKind;
  /** For dropdown and choice: one option per line. */
  options?: string;
  required?: boolean;
}

export interface CreateFormOptions {
  title: string;
  /** Optional text under the title. */
  intro: string;
  paper: "a4" | "letter";
  questions: Question[];
}

export const PAPER = { a4: { width: 595.28, height: 841.89, name: "A4" }, letter: { width: 612, height: 792, name: "US Letter" } } as const;
export const MAX_QUESTIONS = 80;
export const MAX_OPTIONS = 30;
export const MAX_LABEL = 200;
export const MAX_OPTION = 100;
export const MAX_TITLE = 150;
export const MAX_INTRO = 1500;
const MARGIN = 54;
const LABEL = 10.5, LABEL_LINE = 14, TITLE = 18, TITLE_LINE = 23, GAP = 14;

export class InvalidForm extends Error { constructor(message: string) { super(message); this.name = "InvalidForm"; } }

/** Pure: the options of a dropdown or choice question, one per line, blank lines aside. */
export function optionLines(text: string | undefined): string[] {
  return (text ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

/** Pure: a field name made from the label (letters and digits of any alphabet), unique within the form and free of dots. */
export function fieldName(label: string, used: Set<string>): string {
  const base = label.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "field";
  let name = base;
  for (let n = 2; used.has(name); n++) name = `${base}_${n}`;
  used.add(name);
  return name;
}

/** Pure: checks the typed form and returns it trimmed, or throws InvalidForm naming the row. */
export function readForm(o: CreateFormOptions): { title: string; intro: string; paper: "a4" | "letter"; questions: { label: string; kind: QuestionKind; options: string[]; required: boolean }[] } {
  if (o.paper !== "a4" && o.paper !== "letter") throw new InvalidForm("Choose a paper size.");
  const title = o.title.trim();
  if ([...title].length > MAX_TITLE) throw new InvalidForm(`The title is longer than ${MAX_TITLE} characters.`);
  const intro = o.intro.replace(/\r\n?/g, "\n").trim();
  if ([...intro].length > MAX_INTRO) throw new InvalidForm(`The text under the title is longer than ${MAX_INTRO.toLocaleString("en-US")} characters.`);
  if (o.questions.length === 0) throw new InvalidForm("Add at least one question.");
  if (o.questions.length > MAX_QUESTIONS) throw new InvalidForm(`The form has ${o.questions.length} questions. The limit is ${MAX_QUESTIONS}.`);
  const questions = o.questions.map((q, i) => {
    const row = `Question ${i + 1}`;
    const label = q.label.trim().replace(/\s+/g, " ");
    if (!label) throw new InvalidForm(`${row} has no label. Type one or remove the question.`);
    if ([...label].length > MAX_LABEL) throw new InvalidForm(`${row}: the label is longer than ${MAX_LABEL} characters.`);
    if (!QUESTION_KINDS.some(([kind]) => kind === q.kind)) throw new InvalidForm(`${row}: choose a type.`);
    const options = q.kind === "dropdown" || q.kind === "choice" ? optionLines(q.options) : [];
    if (q.kind === "dropdown" || q.kind === "choice") {
      if (options.length < 2) throw new InvalidForm(`${row} ("${label}") needs at least 2 options, one per line.`);
      if (options.length > MAX_OPTIONS) throw new InvalidForm(`${row} ("${label}") has ${options.length} options. The limit is ${MAX_OPTIONS}.`);
      const long = options.find((option) => [...option].length > MAX_OPTION);
      if (long) throw new InvalidForm(`${row}: the option "${long.slice(0, 30)}..." is longer than ${MAX_OPTION} characters.`);
      const twice = options.find((option, k) => options.indexOf(option) !== k);
      if (twice) throw new InvalidForm(`${row} ("${label}") lists "${twice}" twice.`);
    }
    return { label, kind: q.kind, options, required: q.required === true };
  });
  return { title, intro, paper: o.paper, questions };
}

export type Piece =
  | { type: "text"; x: number; y: number; size: number; bold: boolean; text: string }
  | { type: "field"; question: number; x: number; y: number; width: number; height: number }
  | { type: "option"; question: number; option: number; x: number; y: number; width: number; height: number };

export interface Measure { regular: (text: string, size: number) => number; bold: (text: string, size: number) => number }

/** Pure: where every label and field goes, page by page. y values are baselines for text and lower edges for boxes. */
export function planForm(form: ReturnType<typeof readForm>, measure: Measure): Piece[][] {
  const paper = PAPER[form.paper];
  const width = paper.width - 2 * MARGIN;
  const floor = MARGIN;
  const pages: Piece[][] = [[]];
  let top = paper.height - MARGIN;
  const page = () => pages[pages.length - 1];
  const need = (height: number) => { if (top - height < floor && page().length > 0) { pages.push([]); top = paper.height - MARGIN; } };
  const lines = (text: string, size: number, bold: boolean, lineHeight: number, x = MARGIN, room = width) => {
    for (const line of wrapText(text, room, (s) => (bold ? measure.bold : measure.regular)(s, size))) {
      need(lineHeight);
      if (line) page().push({ type: "text", x, y: top - size * 0.8, size, bold, text: line });
      top -= lineHeight;
    }
  };
  if (form.title) { lines(form.title, TITLE, true, TITLE_LINE); top -= 6; }
  if (form.intro) { lines(form.intro, LABEL, false, LABEL_LINE); top -= 4; }
  if (form.questions.some((q) => q.required)) { lines("* must be filled in", 9, false, 12); }
  if (form.title || form.intro || form.questions.some((q) => q.required)) top -= GAP;

  form.questions.forEach((q, index) => {
    const label = q.required ? `${q.label} *` : q.label;
    if (q.kind === "checkbox") {
      const room = width - 22;
      const count = wrapText(label, room, (s) => measure.regular(s, LABEL)).length;
      need(Math.max(16, count * LABEL_LINE));
      page().push({ type: "field", question: index, x: MARGIN, y: top - 14, width: 14, height: 14 });
      const before = pages.length;
      lines(label, LABEL, false, LABEL_LINE, MARGIN + 22, room);
      if (pages.length === before && count === 1) top -= 2;
      top -= GAP;
      return;
    }
    const first = q.kind === "multiline" ? 72 : q.kind === "choice" ? 16 : 22;
    const labelHeight = wrapText(label, width, (s) => measure.bold(s, LABEL)).length * LABEL_LINE;
    // A label is never left alone at the foot of a page.
    need(labelHeight + 3 + first);
    lines(label, LABEL, true, LABEL_LINE);
    top -= 3;
    if (q.kind === "choice") {
      q.options.forEach((option, k) => {
        const room = width - 20;
        const count = wrapText(option, room, (s) => measure.regular(s, LABEL)).length;
        need(Math.max(16, count * LABEL_LINE + 2));
        page().push({ type: "option", question: index, option: k, x: MARGIN, y: top - 13, width: 12, height: 12 });
        const before = pages.length;
        top -= 1;
        lines(option, LABEL, false, LABEL_LINE, MARGIN + 20, room);
        if (pages.length === before) top -= 2;
      });
    } else {
      need(first);
      page().push({ type: "field", question: index, x: MARGIN, y: top - first, width: q.kind === "dropdown" ? Math.min(width, 280) : width, height: first });
      top -= first;
    }
    top -= GAP;
  });
  return pages;
}

export async function run(_input: FileInput[], o: CreateFormOptions, ctx: EngineContext): Promise<EngineResult> {
  try {
    const form = readForm(o);
    const { PDFDocument, PDFHexString, PDFName, StandardFonts, rgb } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, "Laying out the form");
    const doc = await PDFDocument.create();
    const regular = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const everything = [form.title, form.intro, ...form.questions.flatMap((q) => [q.label, ...q.options])].join("\n");
    const missing = unprintable(regular, everything);
    if (missing.length) {
      const where = form.questions.findIndex((q) => unprintable(regular, [q.label, ...q.options].join("\n")).length > 0);
      throw new InvalidForm(`${where >= 0 ? `Question ${where + 1}` : "The title or the text under it"} uses characters that cannot be printed: ${nameCharacters(missing)}. ${PRINTABLE_HINT}`);
    }
    const plan = planForm(form, { regular: (s, size) => regular.widthOfTextAtSize(s, size), bold: (s, size) => bold.widthOfTextAtSize(s, size) });
    const paper = PAPER[form.paper];
    const pdfForm = doc.getForm();
    const used = new Set<string>();
    const names = form.questions.map((q) => fieldName(q.label, used));
    const ink = rgb(0.1, 0.1, 0.1), line = rgb(0.4, 0.4, 0.4), white = rgb(1, 1, 0.999);
    const describe = (field: { acroField: { dict: { set(key: unknown, value: unknown): void } } }, text: string) => field.acroField.dict.set(PDFName.of("TU"), PDFHexString.fromText(text));
    const groups = new Map<number, ReturnType<typeof pdfForm.createRadioGroup>>();
    plan.forEach((pieces, p) => {
      throwIfAborted(ctx.signal);
      const page = doc.addPage([paper.width, paper.height]);
      for (const piece of pieces) {
        if (piece.type === "text") { page.drawText(piece.text, { x: piece.x, y: piece.y, size: piece.size, font: piece.bold ? bold : regular, color: ink }); continue; }
        const q = form.questions[piece.question];
        const box = { x: piece.x, y: piece.y, width: piece.width, height: piece.height, borderWidth: 0.75, borderColor: line, backgroundColor: white, textColor: ink };
        if (piece.type === "option") {
          let group = groups.get(piece.question);
          if (!group) { group = pdfForm.createRadioGroup(names[piece.question]); describe(group, q.label); if (q.required) group.enableRequired(); groups.set(piece.question, group); }
          group.addOptionToPage(q.options[piece.option], page, box);
        } else if (q.kind === "checkbox") {
          const field = pdfForm.createCheckBox(names[piece.question]);
          describe(field, q.label); if (q.required) field.enableRequired();
          field.addToPage(page, box);
        } else if (q.kind === "dropdown") {
          const field = pdfForm.createDropdown(names[piece.question]);
          describe(field, q.label); if (q.required) field.enableRequired();
          field.addOptions(q.options);
          field.addToPage(page, { ...box, font: regular });
          field.setFontSize(11);
        } else {
          const field = pdfForm.createTextField(names[piece.question]);
          describe(field, q.label); if (q.required) field.enableRequired();
          if (q.kind === "multiline") field.enableMultiline();
          field.addToPage(page, { ...box, font: regular });
          field.setFontSize(11);
        }
      }
      ctx.onProgress(15 + Math.round(((p + 1) / plan.length) * 65), `Page ${p + 1}`);
    });
    pdfForm.updateFieldAppearances(regular);
    if (form.title) doc.setTitle(form.title, { showInWindowTitleBar: true });
    doc.setCreator("DocTools");
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true, data, files: [{ name: "fillable-form.pdf", data }],
      stats: { bytesIn: 0, bytesOut: data.byteLength, itemsIn: form.questions.length, itemsOut: plan.length, note: `${countOf(form.questions.length, "fillable field")} on ${countOf(plan.length, "page")}, ${paper.name}.` },
    };
  } catch (e) {
    if (e instanceof InvalidForm) return invalid(e.message);
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("create-fillable-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The form could not be created. Please try again." } };
  }
}
