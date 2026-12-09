import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { slugifyLine } from "../slugify-text/engine";

export interface TextToSlugOptions { keepUnicode: boolean }
export const DEFAULT_TEXT_TO_SLUG_OPTIONS: TextToSlugOptions = { keepUnicode: false };

/** One slug per line. Underscores count as word breaks; with keepUnicode, letters and digits of every language stay. */
export function slugLine(line: string, options: TextToSlugOptions): string {
  const spaced = line.replace(/_/g, " ");
  const slug = options.keepUnicode
    ? spaced.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "").trim().replace(/\s+/gu, "-").replace(/-+/g, "-")
    : slugifyLine(spaced);
  return slug.replace(/^-+|-+$/g, "");
}

export function textToSlugs(text: string, options: TextToSlugOptions): string {
  if (text.trim() === "") throw new InvalidTextInput("Enter some text first.");
  const lines = text.split(/\r?\n/);
  const slugs = lines.map((line) => slugLine(line, options));
  const lost = slugs.findIndex((slug, index) => slug === "" && lines[index].trim() !== "");
  if (lost !== -1) {
    throw new InvalidTextInput(options.keepUnicode
      ? `Line ${lost + 1} has no letters or digits to build a slug from.`
      : `Line ${lost + 1} has no letters from a to z or digits, so its slug would be empty. Turn on "Keep letters of other languages" or change the text.`);
  }
  return slugs.join("\n");
}

export function run(input: string, options: TextToSlugOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => textToSlugs(text, { ...DEFAULT_TEXT_TO_SLUG_OPTIONS, ...options }), ctx, { working: "Preparing slugs", done: "Slugs ready", failed: "Slug conversion" });
}
