import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { InvalidOfficeInput, POWERPOINT, baseName, nameFromTitle, officeFailure, openOffice, packOffice } from "../shared/officeParts";
import { hiddenSlides, presentationWithSlides, readSlides, slideGroups } from "../shared/slideDeck";

/** each: one file per slide. groups: one file per comma-separated piece of "groups", such as "1-3, 4-10". */
export interface Options { mode: "each" | "groups"; groups: string }
export const MAX_FILES = 300;

/** Slide titles in shown order, hidden slides marked, for the list beside the options. */
export async function slideTitles(file: FileInput): Promise<string[]> {
  return readSlides(await openOffice(file, POWERPOINT)).map((s) => (s.hidden ? `${s.title || "Slide without a title"} (hidden)` : s.title));
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext): Promise<EngineResult> {
  try {
    if (input.length !== 1) throw new InvalidOfficeInput("Add one file.");
    const file = input[0];
    ctx.onProgress(5, `Opening ${file.name}`);
    const pkg = await openOffice(file, POWERPOINT);
    const slides = readSlides(pkg);
    if (!slides.length) throw new InvalidOfficeInput(`${file.name} has no slides.`);
    let groups: number[][];
    if (options.mode === "groups") {
      try { groups = slideGroups(String(options.groups ?? ""), slides.length); }
      catch (e) { if (e instanceof RangeError) throw new InvalidOfficeInput(e.message); throw e; }
      if (!groups.length) throw new InvalidOfficeInput("Type the slides for each file, such as 1-3, 4-10.");
    } else {
      if (slides.length < 2) throw new InvalidOfficeInput(`${file.name} has only one slide, so there is nothing to split.`);
      groups = slides.map((_, i) => [i]);
    }
    if (groups.length > MAX_FILES) throw new InvalidOfficeInput(`This would make ${groups.length} files; the most is ${MAX_FILES}. Use slide ranges instead.`);
    const digits = String(slides.length).length, base = baseName(file.name), pad = (n: number) => String(n + 1).padStart(digits, "0");
    const files: { name: string; data: Uint8Array; mime: string }[] = [];
    for (let i = 0; i < groups.length; i++) {
      throwIfAborted(ctx.signal);
      ctx.onProgress(10 + Math.round((85 * i) / groups.length), `File ${i + 1} of ${groups.length}`);
      const g = groups[i], data = await packOffice(presentationWithSlides(pkg, slides, g));
      const title = g.length === 1 ? nameFromTitle(slides[g[0]].title) : "";
      const name = g.length === 1 ? `${base}-slide-${pad(g[0])}${title ? `-${title}` : ""}.pptx` : `${base}-slides-${pad(g[0])}-${pad(g[g.length - 1])}.pptx`;
      files.push({ name, data, mime: POWERPOINT.mime });
    }
    ctx.onProgress(100, "Done");
    const bytesOut = files.reduce((n, f) => n + f.data.byteLength, 0);
    const hidden = [...new Set(groups.flat())].filter((i) => slides[i].hidden).map((i) => i + 1).sort((a, b) => a - b);
    const note = (files.length === 1 ? `${groups[0].length} of ${slides.length} slides kept` : `ZIP with ${files.length} PowerPoint files from ${slides.length} slides`)
      + (hidden.length ? `; ${hiddenSlides(hidden)} included and still hidden` : "");
    return { ok: true, data: files[0].data, files, stats: { bytesIn: file.bytes.byteLength, bytesOut, itemsIn: 1, itemsOut: files.length, note } };
  } catch (e) { return officeFailure(e, ctx, "The presentation could not be split. Please try again."); }
}
