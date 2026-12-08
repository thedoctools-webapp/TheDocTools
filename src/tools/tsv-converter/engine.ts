import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { formatDelimited, parseDelimited } from "../shared/csvText";

export type TsvDirection = "auto" | "csv-to-tsv" | "tsv-to-csv";
export interface TsvOptions { direction: TsvDirection }

/** Auto treats text containing a tab as TSV. Cells are re-quoted for the target format, never rewritten. */
export function convertDelimited(input: string, direction: TsvDirection): string {
  const fromTsv = direction === "tsv-to-csv" || (direction === "auto" && input.includes("\t"));
  return fromTsv ? formatDelimited(parseDelimited(input, "\t"), ",") : formatDelimited(parseDelimited(input, ","), "\t");
}

export function run(input: string, options: TsvOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => convertDelimited(text, options?.direction ?? "auto"), ctx, { working: "Converting", done: "Converted", failed: "Conversion" });
}
