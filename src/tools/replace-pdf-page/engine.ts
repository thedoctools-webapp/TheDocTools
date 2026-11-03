import type { EngineContext, EngineResult, FileInput } from "../types";
import { runSplice, plural } from "../shared/splicePages";

/** pages: one page ("3") or one run of pages ("3-5") to swap out. */
export interface ReplaceOptions { pages: string }

export function planReplace(text: string, total: number): { at: number; remove: number } | string {
  const m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(text);
  if (!m) return "Type one page like 3, or a run of pages like 3-5.";
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  if (a < 1) return "Pages start at 1.";
  if (a > b) return `"${text.trim()}": the first page must not be after the last.`;
  if (b > total) return `Your PDF has only ${total} pages.`;
  return { at: a - 1, remove: b - a + 1 };
}

export function run(input: FileInput[], o: ReplaceOptions, ctx: EngineContext): Promise<EngineResult> {
  return runSplice(input, (total) => planReplace(o.pages, total), {
    slug: "replace-pdf-page",
    done: (added, removed) => `${plural(removed, "page")} replaced with ${plural(added, "new page")}`,
  }, ctx);
}
