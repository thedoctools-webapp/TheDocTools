import type { EngineContext } from "../types";
import { InvalidTextInput, numberBetween, pick, runGenerator } from "../shared/cssValues";

export const NTH_KINDS = ["nth-child", "nth-last-child", "nth-of-type", "nth-last-of-type"] as const;
export const NTH_KIND_CHOICES: ReadonlyArray<readonly [string, string]> = NTH_KINDS.map((kind) => [kind, `:${kind}`] as const);
export interface NthOptions { formula: string; count: number; kind: string }
export const DEFAULT_NTH_OPTIONS: NthOptions = { formula: "2n+1", count: 20, kind: "nth-child" };
export const NTH_EXAMPLES = ["odd", "even", "3n", "3n+1", "-n+3", "n+4", "5"];
export interface Nth { a: number; b: number; text: string }

/** Reads the An+B notation the way CSS does: spaces are only allowed around the sign between the two parts. */
export function parseNth(formula: string): Nth {
  const typed = formula.trim().toLowerCase();
  if (typed === "") throw new InvalidTextInput("Type a formula such as 2n+1, odd, even or 5.");
  if (typed === "odd") return { a: 2, b: 1, text: "odd" };
  if (typed === "even") return { a: 2, b: 0, text: "even" };
  let a: number, b: number;
  if (/^[+-]?\d{1,6}$/.test(typed)) { a = 0; b = Number(typed); }
  else {
    const match = /^([+-]?)(\d{0,6})n(?:\s*([+-])\s*(\d{1,6}))?$/.exec(typed);
    if (!match) throw new InvalidTextInput(`"${formula.trim().slice(0, 30)}" is not an :nth formula. Write it like 2n+1, 3n, -n+3, odd, even or a single position such as 5.`);
    a = (match[1] === "-" ? -1 : 1) * (match[2] === "" ? 1 : Number(match[2]));
    b = match[3] ? (match[3] === "-" ? -1 : 1) * Number(match[4]) : 0;
  }
  const text = a === 0 ? String(b) : `${a === 1 ? "" : a === -1 ? "-" : a}n${b > 0 ? `+${b}` : b < 0 ? b : ""}`;
  return { a, b, text };
}

/** True when a position (counted from 1) equals a*n+b for some n = 0, 1, 2 and so on. */
export function nthMatches({ a, b }: Nth, position: number): boolean {
  if (a === 0) return position === b;
  const n = (position - b) / a;
  return n >= 0 && Number.isInteger(n);
}

export function ordinal(value: number): string {
  const tens = value % 100, ones = value % 10;
  return `${value}${tens >= 11 && tens <= 13 ? "th" : ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th"}`;
}

/** A plain description, counting from the start (or from the end for the "last" selectors). */
export function describeNth({ a, b }: Nth, fromEnd = false): string {
  const end = fromEnd ? " counted from the end" : "";
  if (a === 0) return b < 1 ? "Matches nothing: positions start at 1." : `Matches only the ${ordinal(b)} item${end}.`;
  if (a > 0) {
    const first = b >= 1 ? b : b + a * Math.ceil((1 - b) / a);
    if (a === 1) return first === 1 ? "Matches every item." : `Matches the ${ordinal(first)} item${end} and every item after it.`;
    return `Matches the ${ordinal(first)} item${end} and every ${ordinal(a)} item after it.`;
  }
  if (b < 1) return "Matches nothing: the formula never reaches position 1 or above.";
  if (a === -1) return `Matches the first ${b} item${b === 1 ? "" : "s"}${end}.`;
  return `Matches the ${ordinal(b)} item${end} and every ${ordinal(-a)} item before it.`;
}

/** Positions from the start (1-based) that match among `count` items. */
export function nthPositions(options: NthOptions): number[] {
  const nth = parseNth(options.formula), count = numberBetween(options.count, "Number of items", 1, 200);
  const fromEnd = pick(options.kind, NTH_KINDS, "selector").includes("last");
  const out: number[] = [];
  for (let position = 1; position <= count; position++) if (nthMatches(nth, fromEnd ? count - position + 1 : position)) out.push(position);
  return out;
}

export function nthCss(options: NthOptions): string {
  const nth = parseNth(options.formula), kind = pick(options.kind, NTH_KINDS, "selector"), positions = nthPositions(options);
  const list = positions.length ? `: ${positions.join(", ")}` : "";
  const type = kind.includes("of-type") ? "\n * Only items with the same tag name are counted." : "";
  return `/*\n * ${describeNth(nth, kind.includes("last"))}\n * Of ${options.count} item${options.count === 1 ? "" : "s"} it matches ${positions.length}${list}${type}\n */\nli:${kind}(${nth.text}) {\n  /* your styles */\n}`;
}

export const run = (_input: string, options: NthOptions, ctx: EngineContext) => runGenerator(nthCss, DEFAULT_NTH_OPTIONS, options, ctx, "selector");
