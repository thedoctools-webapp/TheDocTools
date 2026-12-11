import type { EngineContext, EngineResult, FileInput } from "../types";
import { InvalidOfficeInput, WORD, baseName, officeFailure, openOffice } from "../shared/officeParts";
import { wordPlainText } from "../shared/wordDocument";

export interface Options { blankLines: boolean; notes: boolean }

export async function run(input: FileInput[], options: Options, ctx: EngineContext): Promise<EngineResult> {
  try {
    if (input.length !== 1) throw new InvalidOfficeInput("Add one file.");
    const file = input[0];
    ctx.onProgress(10, `Opening ${file.name}`);
    const pkg = await openOffice(file, WORD);
    ctx.onProgress(60, "Reading the text");
    const { text, paragraphs, notes } = wordPlainText(pkg, { blankLines: options.blankLines === true, notes: options.notes === true });
    if (!text.trim()) throw new InvalidOfficeInput(`${file.name} has no text in its main text. Text inside pictures cannot be read here.`);
    const data = new TextEncoder().encode(text);
    ctx.onProgress(100, "Done");
    const note = `${paragraphs} ${paragraphs === 1 ? "line" : "lines"} of text${notes ? `, ${notes} ${notes === 1 ? "note" : "notes"} listed at the end` : ""}`;
    return { ok: true, data, files: [{ name: `${baseName(file.name)}.txt`, data, mime: "text/plain;charset=utf-8" }], stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: 1, note } };
  } catch (e) { return officeFailure(e, ctx, "The text could not be read. Please try again."); }
}
