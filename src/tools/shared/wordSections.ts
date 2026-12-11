// Word Splitter and Word Page Extractor: both divide the main text at headings or manual page breaks and
// save real .docx files made of the chosen parts.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { InvalidOfficeInput, WORD, baseName, nameFromTitle, officeFailure, openOffice, packOffice } from "./officeParts";
import { documentWithSections, nothingToSplit, readOutline, type SplitAt } from "./wordDocument";

export const MAX_PARTS = 200;
const one = (input: FileInput[]) => { if (input.length !== 1) throw new InvalidOfficeInput("Add one file."); return input[0]; };
const checkAt = (at: SplitAt) => { if (!["h1", "h2", "h3", "page"].includes(at)) throw new InvalidOfficeInput("Choose where to split."); return at; };

/** The titles of the parts a file divides into, for the list shown before running. */
export async function partTitles(file: FileInput, at: SplitAt): Promise<string[]> {
  return readOutline(await openOffice(file, WORD), checkAt(at)).sections.map((s) => s.title);
}

export async function runWordSplit(input: FileInput[], options: { at: SplitAt }, ctx: EngineContext): Promise<EngineResult> {
  try {
    const file = one(input), at = checkAt(options.at);
    ctx.onProgress(5, `Opening ${file.name}`);
    const pkg = await openOffice(file, WORD);
    const { body, sections } = readOutline(pkg, at);
    if (sections.length < 2) throw new InvalidOfficeInput(nothingToSplit(at));
    if (sections.length > MAX_PARTS) throw new InvalidOfficeInput(`This would make ${sections.length} files; the most is ${MAX_PARTS}. Split at fewer heading levels.`);
    const digits = String(sections.length).length, base = baseName(file.name);
    const files: { name: string; data: Uint8Array; mime: string }[] = [];
    for (let i = 0; i < sections.length; i++) {
      throwIfAborted(ctx.signal);
      ctx.onProgress(10 + Math.round((85 * i) / sections.length), `Part ${i + 1} of ${sections.length}`);
      const data = await packOffice(documentWithSections(pkg, body, [sections[i]], at));
      const title = nameFromTitle(sections[i].title);
      files.push({ name: `${base}-${String(i + 1).padStart(digits, "0")}${title ? `-${title}` : ""}.docx`, data, mime: WORD.mime });
    }
    ctx.onProgress(100, "Done");
    const bytesOut = files.reduce((n, f) => n + f.data.byteLength, 0);
    return { ok: true, data: files[0].data, files, stats: { bytesIn: file.bytes.byteLength, bytesOut, itemsIn: 1, itemsOut: files.length, note: `ZIP with ${files.length} Word files, split at ${at === "page" ? "manual page breaks" : at === "h1" ? "Heading 1" : at === "h2" ? "Heading 1 and 2" : "Heading 1 to 3"}` } };
  } catch (e) { return officeFailure(e, ctx, "The document could not be split. Please try again."); }
}

export async function runWordExtract(input: FileInput[], options: { at: SplitAt; keep: number[] }, ctx: EngineContext): Promise<EngineResult> {
  try {
    const file = one(input), at = checkAt(options.at);
    ctx.onProgress(5, `Opening ${file.name}`);
    const pkg = await openOffice(file, WORD);
    const { body, sections } = readOutline(pkg, at);
    if (sections.length < 2) throw new InvalidOfficeInput(nothingToSplit(at));
    const keep = [...new Set(Array.isArray(options.keep) ? options.keep : [])].sort((a, b) => a - b);
    if (!keep.length) throw new InvalidOfficeInput("Tick at least one part to keep.");
    if (keep.some((n) => !Number.isInteger(n) || n < 1 || n > sections.length)) throw new InvalidOfficeInput(`The parts to keep must be numbers from 1 to ${sections.length}.`);
    if (keep.length === sections.length) throw new InvalidOfficeInput("Every part is ticked, which would give back the whole document. Untick the parts you want to leave out.");
    throwIfAborted(ctx.signal);
    ctx.onProgress(40, "Building the new document");
    const data = await packOffice(documentWithSections(pkg, body, keep.map((n) => sections[n - 1]), at));
    ctx.onProgress(100, "Done");
    return { ok: true, data, files: [{ name: `${baseName(file.name)}-extract.docx`, data, mime: WORD.mime }], stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: 1, note: `${keep.length} of ${sections.length} parts kept` } };
  } catch (e) { return officeFailure(e, ctx, "The parts could not be extracted. Please try again."); }
}
