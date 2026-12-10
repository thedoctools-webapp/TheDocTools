import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export type DiffMode = "lines" | "words";
/** Both texts live in the options so the page can show them side by side. */
export interface DiffOptions { first: string; other: string; mode: DiffMode; context: number; ignoreCase: boolean; ignoreSpace: boolean }
export const DEFAULT_OPTIONS: DiffOptions = { first: "", other: "", mode: "lines", context: 3, ignoreCase: false, ignoreSpace: false };

export const MAX_TEXT_BYTES = 1048576;
export const MAX_CONTEXT = 100;
/** Past this the comparison is stopped and the tool says so, rather than freezing the page. */
const TIME_LIMIT_MS = 4000;
const TOO_DIFFERENT = "These texts are too long and too different to compare in reasonable time. Compare smaller parts.";

export interface LineComparison { patch: string; added: number; removed: number; lineEndingsDiffer: boolean }
export interface WordPart { kind: "same" | "added" | "removed"; text: string }

const usesCrLf = (text: string) => /\r\n/.test(text);
const usesBareLf = (text: string) => /(^|[^\r])\n/.test(text);

function checkTexts(a: string, b: string, context: number): void {
  if (a === "" && b === "") throw new InvalidTextInput("Enter the two texts to compare.");
  const encoder = new TextEncoder();
  if (encoder.encode(a).byteLength > MAX_TEXT_BYTES || encoder.encode(b).byteLength > MAX_TEXT_BYTES) throw new InvalidTextInput("Each text must be no larger than 1 MB.");
  if (!Number.isInteger(context) || context < 0 || context > MAX_CONTEXT) throw new InvalidTextInput(`Lines of context must be a whole number from 0 to ${MAX_CONTEXT}.`);
}

/**
 * A unified diff (the format `diff -u` and `git diff` write). Windows and Unix line endings count as the same; the
 * result says when the two texts use different ones. An empty `patch` means no difference under the chosen settings.
 */
export async function compareLines(a: string, b: string, options: Pick<DiffOptions, "context" | "ignoreCase" | "ignoreSpace">, limits: { timeout?: number; maxEditLength?: number } = { timeout: TIME_LIMIT_MS }): Promise<LineComparison> {
  checkTexts(a, b, options.context);
  const { structuredPatch, formatPatch, FILE_HEADERS_ONLY } = await import("diff");
  const settings = { context: options.context, ignoreCase: options.ignoreCase, ignoreWhitespace: options.ignoreSpace, stripTrailingCr: true, ...limits };
  const patch = structuredPatch("original", "changed", a, b, undefined, undefined, settings as Parameters<typeof structuredPatch>[6]);
  if (!patch) throw new InvalidTextInput(TOO_DIFFERENT);
  let added = 0, removed = 0;
  for (const hunk of patch.hunks) for (const line of hunk.lines) { if (line[0] === "+") added += 1; else if (line[0] === "-") removed += 1; }
  const lineEndingsDiffer = a !== "" && b !== "" && ((usesCrLf(a) && !usesBareLf(a) && usesBareLf(b) && !usesCrLf(b)) || (usesCrLf(b) && !usesBareLf(b) && usesBareLf(a) && !usesCrLf(a)));
  return { patch: patch.hunks.length === 0 ? "" : formatPatch(patch, FILE_HEADERS_ONLY), added, removed, lineEndingsDiffer };
}

/** Word-by-word comparison. Words of every language are found (the browser's own word finder is used for scripts written without spaces). */
export async function compareWords(a: string, b: string, options: Pick<DiffOptions, "ignoreCase" | "ignoreSpace">, limits: { timeout?: number; maxEditLength?: number } = { timeout: TIME_LIMIT_MS }): Promise<WordPart[]> {
  checkTexts(a, b, 0);
  const { diffWords, diffWordsWithSpace } = await import("diff");
  const unify = (text: string) => text.replace(/\r\n?/g, "\n");
  const Segmenter = (Intl as unknown as { Segmenter?: new (locale?: string, options?: { granularity: "word" }) => unknown }).Segmenter;
  const intlSegmenter = Segmenter ? new Segmenter(undefined, { granularity: "word" }) : undefined;
  const settings = { ignoreCase: options.ignoreCase, intlSegmenter, ...limits };
  const changes = options.ignoreSpace ? diffWords(unify(a), unify(b), settings) : diffWordsWithSpace(unify(a), unify(b), settings);
  if (!changes) throw new InvalidTextInput(TOO_DIFFERENT);
  return changes.map((change) => ({ kind: change.added ? "added" : change.removed ? "removed" : "same", text: change.value }));
}

/** The word comparison as text, in the marks `git diff --word-diff` uses: [-removed-] and {+added+}. */
export function wordMarks(parts: WordPart[]): string {
  return parts.map((part) => (part.kind === "added" ? `{+${part.text}+}` : part.kind === "removed" ? `[-${part.text}-]` : part.text)).join("");
}

const count = (n: number, noun: string) => `${n.toLocaleString("en-US")} ${noun}${n === 1 ? "" : "s"}`;

function sameMessage(options: DiffOptions, lineEndingsDiffer: boolean): string {
  const ignored = [options.ignoreCase ? "letter case" : "", options.ignoreSpace ? (options.mode === "lines" ? "spaces at the start and end of lines" : "spacing") : "", lineEndingsDiffer ? "Windows or Unix line endings" : ""].filter(Boolean);
  return ignored.length === 0 ? "No differences found. The two texts are the same." : `No differences found when ${ignored.join(" and ")} ${ignored.length === 1 && ignored[0] !== "Windows or Unix line endings" ? "is" : "are"} ignored.`;
}

export async function diffReport(options: DiffOptions): Promise<string> {
  if (options.mode === "words") {
    const parts = await compareWords(options.first, options.other, options);
    return parts.every((part) => part.kind === "same") ? sameMessage(options, false) : wordMarks(parts);
  }
  const result = await compareLines(options.first, options.other, options);
  return result.patch === "" ? sameMessage(options, result.lineEndingsDiffer) : result.patch;
}

/** "3 lines added, 1 line removed" for a unified diff, or the same for words. */
export function changeSummary(added: number, removed: number, unit: "line" | "word part"): string {
  return `${count(added, unit)} added, ${count(removed, unit)} removed`;
}

export function run(_input: string, options: DiffOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  const merged = { ...DEFAULT_OPTIONS, ...options };
  return runTextTransform(`${merged.first}${merged.other}`, () => diffReport(merged), ctx, { working: "Comparing the texts", done: "Comparison ready", failed: "Comparison" });
}
