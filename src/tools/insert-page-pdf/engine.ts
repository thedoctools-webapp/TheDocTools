import type { EngineContext, EngineResult, FileInput } from "../types";
import { runSplice, plural } from "../shared/splicePages";

/** after: 0 puts the new pages before page 1; N puts them after page N. */
export interface InsertOptions { after: number }

export function planInsert(after: number, total: number): { at: number; remove: number } | string {
  if (!Number.isInteger(after) || after < 0) return "Type a whole page number, or 0 to add at the start.";
  if (after > total) return `Your PDF has only ${total} pages. Type a number from 0 to ${total}.`;
  return { at: after, remove: 0 };
}

export function run(input: FileInput[], o: InsertOptions, ctx: EngineContext): Promise<EngineResult> {
  return runSplice(input, (total) => planInsert(o.after, total), {
    slug: "insert-page-pdf",
    done: (added) => `${plural(added, "page")} added ${o.after === 0 ? "at the start" : `after page ${o.after}`}`,
  }, ctx);
}
