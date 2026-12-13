// Pure: the small part of CSS the HTML-to-PDF reader applies. Style sheets are read as text; only plain
// selectors (tag, .class, #id, joined by spaces or >) and a handful of properties count: hiding, text and
// background colour, bold, italic, alignment, text size and whether an element has a border. Everything else is ignored.
import { parseColor, toHex } from "./colorMath";
import { scanCss } from "./cssScan";

export interface Css { hide?: boolean; color?: string; background?: string; bold?: boolean; italic?: boolean; align?: "left" | "center" | "right"; /** `direction: rtl` or `ltr`. */ rtl?: boolean; /** Text size as a multiple of the body size, or of the parent when `relative`. */ size?: number; relative?: boolean; border?: boolean }
interface Compound { tag?: string; id?: string; classes: string[]; /** This element must be the direct parent of the next one. */ parent: boolean }
export interface Rule { chain: Compound[]; weight: number; css: Css }
export interface Node { name: string; id: string; classes: string[] }

/** A colour as six hex digits, or nothing when the text is not a colour or is see-through. */
export function hexColor(text: string | undefined): string | undefined {
  if (!text) return undefined;
  try { const c = parseColor(text.trim()); return c.a < 0.5 ? undefined : toHex({ ...c, a: 1 }).slice(1).toUpperCase(); } catch { return undefined; }
}

/** The declarations of one rule body or style attribute. Later declarations win. */
export function readDeclarations(text: string): Css {
  const css: Css = {};
  for (const piece of text.split(";")) {
    const at = piece.indexOf(":");
    if (at < 0) continue;
    const prop = piece.slice(0, at).trim().toLowerCase();
    const value = piece.slice(at + 1).replace(/!important/i, "").trim().toLowerCase();
    if (!value) continue;
    if (prop === "display") css.hide = value === "none";
    else if (prop === "visibility") css.hide = value === "hidden" || value === "collapse";
    else if (prop === "color") { const c = hexColor(value); if (c) css.color = c; }
    else if (prop === "background-color" || prop === "background") {
      if (value === "none" || value === "transparent") { css.background = undefined; continue; }
      // In the shorthand the colour is one of the space-separated parts; pictures and blends are not drawn.
      const found = (prop === "background" ? value.match(/(?:[a-z]+\([^)]*\)|[^\s]+)/g) ?? [] : [value]).filter((p) => !/^(url|linear-gradient|radial-gradient|conic-gradient|repeating-)/.test(p)).map(hexColor).find((c) => c);
      if (found) css.background = found;
    }
    else if (prop === "font-weight") css.bold = value === "bold" || value === "bolder" || Number(value) >= 600;
    else if (prop === "font-style") css.italic = value === "italic" || value.startsWith("oblique");
    else if (prop === "text-align") css.align = value === "center" ? "center" : value === "right" || value === "end" ? "right" : "left";
    else if (prop === "direction") { if (value === "rtl" || value === "ltr") css.rtl = value === "rtl"; }
    else if (prop === "font-size") {
      const m = /^(\d*\.?\d+)(px|pt|em|rem|%)$/.exec(value);
      if (m) { const n = Number(m[1]); css.size = m[2] === "px" ? n / 16 : m[2] === "pt" ? n / 12 : m[2] === "%" ? n / 100 : n; css.relative = m[2] === "em" || m[2] === "%"; }
    }
    else if (prop === "border" || /^border-(top|right|bottom|left|style|width)$/.test(prop)) css.border = !/^(none|hidden|0(px|pt|em)?)(\s|$)/.test(value);
  }
  return css;
}

function readSelector(text: string): Compound[] | undefined {
  const chain: Compound[] = [];
  for (const token of text.trim().replace(/\s*>\s*/g, " > ").split(/\s+/)) {
    if (token === ">") { if (!chain.length) return undefined; chain[chain.length - 1].parent = true; continue; }
    const m = /^([a-z][a-z0-9]*)?((?:[.#][\w-]+)*)$/i.exec(token);
    if (!m || token === "") return undefined;
    const marks = m[2].match(/[.#][\w-]+/g) ?? [];
    chain.push({ tag: m[1]?.toLowerCase(), id: marks.find((k) => k[0] === "#")?.slice(1), classes: marks.filter((k) => k[0] === ".").map((k) => k.slice(1)), parent: false });
  }
  return chain.length ? chain : undefined;
}

/** The rules of a style sheet this reader can apply, in source order. Rules inside @media and other at-rules are skipped, except @media print and all. */
export function readRules(source: string, startOrder = 0): Rule[] {
  let css: string;
  try { css = scanCss(source.replace(/<!--|-->/g, "")).filter((t) => t.type !== "comment").map((t) => t.raw).join(""); } catch { return []; }
  const rules: Rule[] = [];
  let order = startOrder;
  const block = (text: string) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf("{", i);
      if (open < 0) break;
      let depth = 1, j = open + 1;
      while (j < text.length && depth > 0) { if (text[j] === "{") depth++; else if (text[j] === "}") depth--; j++; }
      const head = text.slice(i, open).trim(), body = text.slice(open + 1, j - 1);
      i = j;
      if (head.startsWith("@")) { if (/^@media\s+(all|print|screen)\b[^()]*$/i.test(head)) block(body); continue; }
      const decl = readDeclarations(body);
      if (!Object.keys(decl).length) continue;
      for (const selector of head.split(",")) {
        const chain = readSelector(selector);
        if (!chain) continue;
        const weight = chain.reduce((w, c) => w + (c.id ? 10000 : 0) + c.classes.length * 100 + (c.tag ? 1 : 0), 0);
        rules.push({ chain, weight: weight * 100000 + order++, css: decl });
      }
    }
  };
  block(css);
  return rules.sort((a, b) => a.weight - b.weight);
}

const fits = (c: Compound, n: Node) => (!c.tag || c.tag === n.name) && (!c.id || c.id === n.id) && c.classes.every((k) => n.classes.includes(k));

/** What the rules say about the last node of `path` (its ancestors come first). Weightier and later rules win. */
export function styleFor(rules: Rule[], path: Node[]): Css {
  const out: Css = {};
  for (const rule of rules) {
    const chain = rule.chain;
    if (!fits(chain[chain.length - 1], path[path.length - 1])) continue;
    let at = path.length - 2, ok = true;
    for (let k = chain.length - 2; k >= 0 && ok; k--) {
      if (chain[k].parent) { ok = at >= 0 && fits(chain[k], path[at]); at--; }
      else { while (at >= 0 && !fits(chain[k], path[at])) at--; ok = at >= 0; at--; }
    }
    if (ok) Object.assign(out, rule.css);
  }
  return out;
}
