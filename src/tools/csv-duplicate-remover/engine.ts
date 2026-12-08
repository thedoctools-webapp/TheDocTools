import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { formatDelimited, parseDelimited } from "../shared/csvText";

export interface DuplicateOptions { ignoreCase: boolean }

/** Keeps the header and the first copy of each data row. Rows match when every cell matches after trimming. */
export function removeDuplicateRows(input: string, options: DuplicateOptions): string {
  const [header, ...rows] = parseDelimited(input);
  const seen = new Set<string>();
  const kept = rows.filter((row) => {
    const cells = row.map((cell) => (options.ignoreCase ? cell.trim().toLowerCase() : cell.trim()));
    const key = JSON.stringify(cells);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return formatDelimited([header, ...kept]);
}

export function run(input: string, options: DuplicateOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => removeDuplicateRows(text, { ignoreCase: options?.ignoreCase ?? false }), ctx, { working: "Finding duplicate rows", done: "Duplicates removed", failed: "Duplicate removal" });
}
