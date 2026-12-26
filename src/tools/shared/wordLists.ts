// Works out the bullets and numbers of Word lists. Word stores only the rules (numbering.xml), never the numbers it shows.
import { attr, child, childrenNamed, readXml, rootElement } from "./officeParts";
import type { XmlElement } from "./xmlText";

export interface ListLevel { format: string; text: string; start: number }
export const BULLET = "\u2022";

const val = (el: XmlElement | undefined) => (el ? attr(el, "w:val") : undefined);

/** Every list definition: number id to its levels. */
export function readNumbering(xml: string | undefined): Map<string, ListLevel[]> {
  const out = new Map<string, ListLevel[]>();
  if (!xml) return out;
  const root = rootElement(readXml(xml, "list definitions"));
  if (!root) return out;
  const abstract = new Map<string, ListLevel[]>();
  const levelsOf = (parent: XmlElement, into: ListLevel[]) => {
    for (const lvl of childrenNamed(parent, "w:lvl")) {
      const i = Number(attr(lvl, "w:ilvl") ?? 0);
      if (!(i >= 0 && i <= 8)) continue;
      const start = Number(val(child(lvl, "w:start")) ?? 1);
      into[i] = { format: val(child(lvl, "w:numFmt")) ?? "decimal", text: val(child(lvl, "w:lvlText")) ?? `%${i + 1}.`, start: Number.isFinite(start) ? start : 1 };
    }
    return into;
  };
  for (const a of childrenNamed(root, "w:abstractNum")) abstract.set(attr(a, "w:abstractNumId") ?? "", levelsOf(a, []));
  for (const num of childrenNamed(root, "w:num")) {
    const levels = [...(abstract.get(val(child(num, "w:abstractNumId")) ?? "") ?? [])];
    for (const over of childrenNamed(num, "w:lvlOverride")) {
      levelsOf(over, levels);
      const i = Number(attr(over, "w:ilvl") ?? 0), start = Number(val(child(over, "w:startOverride")));
      if (levels[i] && Number.isFinite(start) && child(over, "w:startOverride")) levels[i] = { ...levels[i], start };
    }
    out.set(attr(num, "w:numId") ?? "", levels);
  }
  return out;
}

const ROMAN: Array<[number, string]> = [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
/** Pure: a counter written the way Word's number format says. */
export function formatCounter(n: number, format: string): string {
  const letters = (k: number) => { const i = (k - 1) % 26, times = Math.floor((k - 1) / 26) + 1; return String.fromCharCode(97 + i).repeat(times); };
  const roman = (k: number) => { let out = "", left = k; for (const [value, sign] of ROMAN) while (left >= value) { out += sign; left -= value; } return out; };
  switch (format) {
    case "lowerLetter": return n >= 1 ? letters(n) : String(n);
    case "upperLetter": return n >= 1 ? letters(n).toUpperCase() : String(n);
    case "lowerRoman": return n >= 1 && n < 4000 ? roman(n) : String(n);
    case "upperRoman": return n >= 1 && n < 4000 ? roman(n).toUpperCase() : String(n);
    case "decimalZero": return n >= 0 && n < 10 ? `0${n}` : String(n);
    default: return String(n);
  }
}

/** What stands before a list paragraph; n is its count, absent for a bullet. */
export interface ListMark { text: string; n?: number }

/** Gives each list paragraph its bullet or number, counting as Word does: a deeper level starts again under each parent item. */
export function listCounter(numbering: Map<string, ListLevel[]>) {
  const counters = new Map<string, number[]>();
  return (numId: string, depth: number): ListMark => {
    const levels = numbering.get(numId);
    const level = levels?.[depth];
    if (!level || level.format === "bullet") return { text: BULLET };
    if (level.format === "none") return { text: "" };
    const count = counters.get(numId) ?? [];
    counters.set(numId, count);
    count[depth] = (count[depth] ?? level.start - 1) + 1;
    count.length = depth + 1;
    const text = level.text.replace(/%([1-9])/g, (_, d: string) => {
      const i = Number(d) - 1, at = levels[i];
      return formatCounter(count[i] ?? at?.start ?? 1, at?.format ?? "decimal");
    });
    return { text, n: count[depth] };
  };
}

/** The same, as text only. */
export function listMarkers(numbering: Map<string, ListLevel[]>) {
  const next = listCounter(numbering);
  return (numId: string, depth: number): string => next(numId, depth).text;
}
