import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { scanCss } from "../shared/cssScan";

export interface CssAnalyzerOptions { top: number }
export const DEFAULT_CSS_ANALYZER_OPTIONS: CssAnalyzerOptions = { top: 15 };

export interface CssAnalysis {
  bytes: number; rules: number; selectors: number; declarations: number; important: number; comments: number;
  properties: Map<string, number>; customProperties: Set<string>; atRules: Map<string, number>; mediaQueries: string[]; colours: string[];
}

/** At-rules whose block holds more rules rather than declarations. */
const GROUPING = new Set(["media", "supports", "layer", "container", "document", "scope", "starting-style"]);
const COLOUR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_-])|(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/gi;

function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let piece = "";
  for (const char of text) {
    if (char === "(" || char === "[") depth += 1;
    else if (char === ")" || char === "]") depth = Math.max(0, depth - 1);
    if (char === "," && depth === 0) { parts.push(piece); piece = ""; } else piece += char;
  }
  parts.push(piece);
  return parts.map((part) => part.trim()).filter(Boolean);
}

const bump = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);

/** Counts what a stylesheet contains. Comments, quoted text and url() values arrive as whole tokens and are never read as code. */
export function analyzeCss(css: string): CssAnalysis {
  const a: CssAnalysis = { bytes: new TextEncoder().encode(css).byteLength, rules: 0, selectors: 0, declarations: 0, important: 0, comments: 0, properties: new Map(), customProperties: new Set(), atRules: new Map(), mediaQueries: [], colours: [] };
  const colours = new Set<string>();
  const media = new Set<string>();
  // "rules" blocks hold more rules, "keyframes" holds steps, "declarations" holds property: value pairs.
  const stack: Array<{ kind: "rules" | "keyframes" | "declarations"; line: number }> = [];
  let buffer = "";
  const lineAt = (index: number) => css.slice(0, index).split("\n").length;
  const declaration = () => {
    const text = buffer.trim();
    buffer = "";
    const colon = text.indexOf(":");
    if (colon < 1) return;
    const name = text.slice(0, colon).trim();
    if (!/^(?:--[^\s:]+|-?[a-zA-Z][\w-]*)$/.test(name)) return;
    const value = text.slice(colon + 1);
    const property = name.startsWith("--") ? name : name.toLowerCase();
    a.declarations += 1;
    bump(a.properties, property);
    if (property.startsWith("--")) a.customProperties.add(property);
    if (/!\s*important\s*$/i.test(value)) a.important += 1;
    for (const match of value.matchAll(COLOUR)) colours.add(match[0].toLowerCase().replace(/\s+/g, " "));
  };
  for (const token of scanCss(css)) {
    if (token.type === "comment") { a.comments += 1; continue; }
    if (token.type === "space") { buffer += " "; continue; }
    if (token.type === "string") { buffer += '""'; continue; }
    if (token.type === "url") { buffer += "url()"; continue; }
    const char = token.raw;
    const inside = stack.length ? stack[stack.length - 1].kind : "rules";
    if (char === "{") {
      const prelude = buffer.trim();
      buffer = "";
      const at = /^@([\w-]+)\s*(.*)$/s.exec(prelude);
      if (at) {
        const name = at[1].toLowerCase().replace(/^-(?:webkit|moz|ms|o)-/, "");
        bump(a.atRules, `@${name}`);
        if (name === "media" && at[2].trim()) media.add(at[2].trim().replace(/\s+/g, " "));
        stack.push({ kind: GROUPING.has(name) ? "rules" : name === "keyframes" ? "keyframes" : "declarations", line: lineAt(token.start) });
      } else {
        if (inside !== "keyframes") { a.rules += 1; a.selectors += splitTopLevel(prelude).length; }
        stack.push({ kind: "declarations", line: lineAt(token.start) });
      }
    } else if (char === "}") {
      if (!stack.length) throw new InvalidTextInput(`The } on line ${lineAt(token.start)} has no matching {.`);
      if (inside === "declarations") declaration(); else buffer = "";
      stack.pop();
    } else if (char === ";") {
      const statement = /^@([\w-]+)/.exec(buffer.trim());
      if (statement) { bump(a.atRules, `@${statement[1].toLowerCase()}`); buffer = ""; }
      else if (inside === "declarations") declaration();
      else buffer = "";
    } else buffer += char;
  }
  if (stack.length) throw new InvalidTextInput(`The { on line ${stack[stack.length - 1].line} is never closed.`);
  a.colours = [...colours];
  a.mediaQueries = [...media];
  return a;
}

export function cssReport(css: string, options: CssAnalyzerOptions): string {
  if (!Number.isInteger(options.top) || options.top < 1 || options.top > 100) throw new InvalidTextInput("The number of properties to list must be a whole number from 1 to 100.");
  const a = analyzeCss(css);
  if (a.rules === 0 && a.declarations === 0 && a.atRules.size === 0) throw new InvalidTextInput("No CSS rules were found in this text.");
  const lines = [
    `Size: ${a.bytes} bytes`, `Rules: ${a.rules}`, `Selectors: ${a.selectors}`, `Declarations: ${a.declarations}`, `Different properties: ${a.properties.size}`,
    `Custom properties defined: ${a.customProperties.size}`, `!important declarations: ${a.important}`, `Comments: ${a.comments}`,
  ];
  if (a.atRules.size) lines.push("", "At-rules:", ...[...a.atRules].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(([name, count]) => `${name}: ${count}`));
  if (a.mediaQueries.length) lines.push("", `Media queries (${a.mediaQueries.length}):`, ...a.mediaQueries);
  const top = [...a.properties].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, options.top);
  if (top.length) lines.push("", `Most used properties (${top.length} of ${a.properties.size}):`, ...top.map(([name, count]) => `${name}: ${count}`));
  if (a.colours.length) lines.push("", `Colours written as hex codes or colour functions (${a.colours.length}):`, ...a.colours, "Named colours such as red are not listed.");
  return lines.join("\n");
}

export function run(input: string, options: CssAnalyzerOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => cssReport(text, { ...DEFAULT_CSS_ANALYZER_OPTIONS, ...options }), ctx, { working: "Analyzing CSS", done: "Analysis ready", failed: "Analyzing the CSS" });
}
