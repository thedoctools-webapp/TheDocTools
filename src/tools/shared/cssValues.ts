import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "./textTransform";

/** One CSS declaration as [property, value]; engines hand these to both the printed code and the preview. */
export type CssDecl = readonly [string, string];

/** A typed number checked against its range and decimal places; nothing is rounded or clamped silently. */
export function numberBetween(value: number, label: string, min: number, max: number, decimals = 0): number {
  const scaled = value * 10 ** decimals;
  if (!Number.isFinite(value) || value < min || value > max) throw new InvalidTextInput(`${label} must be a number from ${min} to ${max}.`);
  if (Math.abs(scaled - Math.round(scaled)) > 1e-6) throw new InvalidTextInput(decimals === 0 ? `${label} must be a whole number.` : `${label} can have at most ${decimals} decimal place${decimals === 1 ? "" : "s"}.`);
  return Math.round(scaled) / 10 ** decimals;
}

/** A number as CSS writes it: no trailing zeros, no "-0". */
export function cssNumber(value: number): string {
  const rounded = Number(value.toFixed(4));
  return String(rounded === 0 ? 0 : rounded);
}

export const withUnit = (value: number, unit: string) => (value === 0 && unit !== "%" && unit !== "s" ? "0" : `${cssNumber(value)}${unit}`);
export const px = (value: number) => withUnit(value, "px");

const IDENT = /^-?[A-Za-z_][A-Za-z0-9_-]*$/;
const RESERVED = new Set(["none", "initial", "inherit", "unset", "revert", "revert-layer", "default", "auto", "infinite", "normal", "reverse", "alternate", "alternate-reverse", "forwards", "backwards", "both", "running", "paused", "ease", "linear", "ease-in", "ease-out", "ease-in-out", "span"]);

/** A name safe to write into CSS as it stands (animation or grid area name). */
export function cssIdent(text: string, label: string): string {
  const name = text.trim();
  if (name === "") throw new InvalidTextInput(`${label} is empty. Use letters, digits, hyphens or underscores, starting with a letter.`);
  if (name.length > 64 || !IDENT.test(name) || name.startsWith("--")) throw new InvalidTextInput(`${label} "${name.slice(0, 40)}" cannot be used in CSS. Use letters, digits, hyphens or underscores, starting with a letter.`);
  if (RESERVED.has(name.toLowerCase())) throw new InvalidTextInput(`${label} "${name}" is a word CSS reserves. Choose another name.`);
  return name;
}

export const EASINGS = ["ease", "linear", "ease-in", "ease-out", "ease-in-out"] as const;
export type Easing = (typeof EASINGS)[number];
export const EASING_CHOICES: ReadonlyArray<readonly [Easing, string]> = EASINGS.map((name) => [name, name] as const);
export function easing(value: string): Easing {
  if (!(EASINGS as readonly string[]).includes(value)) throw new InvalidTextInput("Choose an easing.");
  return value as Easing;
}

/** "infinite" or a positive count, as typed. */
export function iterationCount(text: string): string {
  const typed = text.trim().toLowerCase();
  if (typed === "infinite") return "infinite";
  if (!/^(\d+|\d*\.\d+)$/.test(typed) || Number(typed) <= 0 || Number(typed) > 1000) throw new InvalidTextInput('Repeats must be a number above 0 (up to 1000) or the word "infinite".');
  return cssNumber(Number(typed));
}

const LENGTH = /^(?:0|(?:\d+|\d*\.\d+)(?:px|rem|em|%|vw|vh|ch))$/;
const FLEX = /^(?:\d+|\d*\.\d+)fr$/;
const TRACK_WORDS = new Set(["auto", "min-content", "max-content"]);

/** A length or percentage such as 240px, 50% or 1.5rem. */
export function cssLength(text: string, label: string, allowAuto = false): string {
  const typed = text.trim().toLowerCase();
  if (allowAuto && typed === "auto") return typed;
  if (!LENGTH.test(typed)) throw new InvalidTextInput(`${label} "${text.trim().slice(0, 30)}" is not a size. Write a number with px, rem, em, %, vw, vh or ch${allowAuto ? ", or auto" : ""}.`);
  return typed;
}

/** One grid track: a length, a share (1fr), auto, min-content, max-content, minmax(a, b) or fit-content(a). */
export function trackSize(text: string, label: string): string {
  const typed = text.trim().toLowerCase().replace(/\s+/g, " ");
  const simple = (part: string) => LENGTH.test(part) || TRACK_WORDS.has(part);
  if (simple(typed) || FLEX.test(typed)) return typed;
  const minmax = /^minmax\( ?([^,() ]+) ?, ?([^,() ]+) ?\)$/.exec(typed);
  if (minmax && simple(minmax[1]) && (simple(minmax[2]) || FLEX.test(minmax[2]))) return `minmax(${minmax[1]}, ${minmax[2]})`;
  const fit = /^fit-content\( ?([^,() ]+) ?\)$/.exec(typed);
  if (fit && LENGTH.test(fit[1])) return `fit-content(${fit[1]})`;
  throw new InvalidTextInput(`${label} "${text.trim().slice(0, 30)}" is not a track size. Use a size such as 200px or 20%, a share such as 1fr, auto, min-content, max-content, minmax(100px, 1fr) or fit-content(300px).`);
}

export function printRule(selector: string, declarations: ReadonlyArray<CssDecl>, indent = ""): string {
  return `${indent}${selector} {\n${declarations.map(([property, value]) => `${indent}  ${property}: ${value};`).join("\n")}\n${indent}}`;
}

export function pick<T extends string>(value: string, choices: ReadonlyArray<T>, label: string): T {
  if (!(choices as readonly string[]).includes(value)) throw new InvalidTextInput(`Choose a value for ${label}.`);
  return value as T;
}

export const REDUCED_MOTION = "@media (prefers-reduced-motion: reduce)";

/** The shared run for generators that take only settings. */
export function runGenerator<O>(make: (options: O) => string, defaults: O, options: Partial<O>, ctx: EngineContext, what: string): Promise<EngineResult<string>> {
  return runTextTransform("", () => make({ ...defaults, ...options }), ctx, { working: `Writing the ${what}`, done: "CSS ready", failed: "The CSS" });
}

export { InvalidTextInput };
