import type { EngineContext } from "../types";
import { InvalidTextInput, runGenerator, type CssDecl } from "../shared/cssValues";

interface ResetRule { selector: string; declarations: CssDecl[]; media?: string }
interface ResetSection { key: string; label: string; rules: ResetRule[] }

export const RESET_SECTIONS: ReadonlyArray<ResetSection> = [
  { key: "boxModel", label: "Box model", rules: [{ selector: "*, *::before, *::after", declarations: [["box-sizing", "border-box"]] }, { selector: "*", declarations: [["margin", "0"], ["padding", "0"]] }] },
  { key: "typography", label: "Typography", rules: [{ selector: "html", declarations: [["-webkit-text-size-adjust", "100%"], ["text-size-adjust", "100%"]] }, { selector: "body", declarations: [["line-height", "1.5"], ["-webkit-font-smoothing", "antialiased"]] }, { selector: "h1, h2, h3, h4, h5, h6", declarations: [["font-size", "inherit"], ["font-weight", "inherit"], ["overflow-wrap", "break-word"]] }, { selector: "p", declarations: [["overflow-wrap", "break-word"]] }] },
  { key: "lists", label: "Lists", rules: [{ selector: "ul, ol", declarations: [["list-style", "none"]] }] },
  { key: "links", label: "Links", rules: [{ selector: "a", declarations: [["color", "inherit"], ["text-decoration", "none"]] }] },
  { key: "forms", label: "Forms", rules: [{ selector: "input, button, textarea, select", declarations: [["font", "inherit"], ["color", "inherit"]] }, { selector: "button", declarations: [["background", "none"], ["border", "none"], ["cursor", "pointer"]] }] },
  { key: "media", label: "Pictures and video", rules: [{ selector: "img, picture, video, canvas, svg", declarations: [["display", "block"], ["max-width", "100%"]] }] },
  { key: "tables", label: "Tables", rules: [{ selector: "table", declarations: [["border-collapse", "collapse"], ["border-spacing", "0"]] }] },
  { key: "focus", label: "Visible keyboard focus", rules: [{ selector: ":focus-visible", declarations: [["outline", "2px solid currentColor"], ["outline-offset", "2px"]] }] },
  { key: "motion", label: "Respect reduced motion", rules: [{ selector: "html", declarations: [["scroll-behavior", "smooth"]], media: "(prefers-reduced-motion: no-preference)" }, { selector: "*, *::before, *::after", declarations: [["animation-duration", "0.01ms !important"], ["animation-iteration-count", "1 !important"], ["transition-duration", "0.01ms !important"], ["scroll-behavior", "auto !important"]], media: "(prefers-reduced-motion: reduce)" }] },
  { key: "modern", label: "Modern layout", rules: [{ selector: "body", declarations: [["min-height", "100dvh"]] }, { selector: "h1, h2, h3", declarations: [["text-wrap", "balance"]] }, { selector: "p", declarations: [["text-wrap", "pretty"]] }] },
];

export interface ResetOptions { sections: Record<string, boolean>; minify: boolean }
export const DEFAULT_RESET_OPTIONS: ResetOptions = { sections: Object.fromEntries(RESET_SECTIONS.map((section) => [section.key, true])), minify: false };

// The rules are this file's own data, so the short form is printed from the parts rather than by stripping spaces from text.
function printed(rule: ResetRule, minify: boolean): string {
  if (minify) {
    const body = `${rule.selector.replace(/, /g, ",")}{${rule.declarations.map(([property, value]) => `${property}:${value.replace(" !important", "!important")}`).join(";")}}`;
    return rule.media ? `@media ${rule.media.replace(": ", ":")}{${body}}` : body;
  }
  const indent = rule.media ? "  " : "";
  const body = `${indent}${rule.selector} {\n${rule.declarations.map(([property, value]) => `${indent}  ${property}: ${value};`).join("\n")}\n${indent}}`;
  return rule.media ? `@media ${rule.media} {\n${body}\n}` : body;
}

export function resetCss(options: ResetOptions): string {
  const chosen = RESET_SECTIONS.filter((section) => options.sections?.[section.key] !== false);
  if (chosen.length === 0) throw new InvalidTextInput("Choose at least one section.");
  if (options.minify) return chosen.flatMap((section) => section.rules.map((rule) => printed(rule, true))).join("");
  return chosen.map((section) => `/* ${section.label} */\n${section.rules.map((rule) => printed(rule, false)).join("\n")}`).join("\n\n");
}

export const run = (_input: string, options: ResetOptions, ctx: EngineContext) => runGenerator(resetCss, DEFAULT_RESET_OPTIONS, options, ctx, "reset");
