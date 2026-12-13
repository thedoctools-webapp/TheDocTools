// Reads the slides of a PowerPoint file as things with a place: text boxes, pictures, tables and plain shapes,
// in points from the slide's top left corner. What a slide leaves unsaid (where a title sits, how large its text is,
// its bullets and colours) is looked up the way PowerPoint does: slide, then its layout, then the master, then the
// presentation's default text style. Pure: it only reads the parts handed to it.
import {
  POWERPOINT, attr, child, childrenNamed, isElement, partRelationships, partText, readXml, relKind, resolveTarget, rootElement, walk,
  type OfficePackage,
} from "./officeParts";
import { readSlides } from "./slideDeck";
import type { Align, Style } from "./textPdf";
import { decodeXmlEntities, xmlAttributes, type XmlElement } from "./xmlText";

type El = XmlElement;
export interface SlideRun { text: string; style: Style; /** Points. */ size: number; color?: string }
export interface SlidePara { runs: SlideRun[]; align: Align; marker?: string; /** Left edge of the text and how far the marker hangs before it, in points. */ left: number; hang: number; /** Space above in points. */ before: number }
export interface SlideText { paras: SlidePara[]; anchor: "t" | "ctr" | "b"; /** Left, top, right, bottom inner margins. */ insets: [number, number, number, number]; wrap: boolean; /** The file asks for text to shrink until it fits its box. */ shrink: boolean; /** Shrink factor PowerPoint stored. */ scale: number }
export interface Frame { x: number; y: number; w: number; h: number }
export type SlideItem =
  | ({ kind: "box"; fill?: string; line?: string; lineWidth: number; round: boolean; text?: SlideText } & Frame)
  | ({ kind: "stroke"; color: string; width: number; /** Runs from the bottom left to the top right instead of top left to bottom right. */ rising: boolean } & Frame)
  | ({ kind: "picture"; part: string } & Frame)
  | ({ kind: "table"; cols: number[]; rows: Array<{ h: number; cells: Array<{ col: number; span: number; rows: number; fill?: string; text: SlideText }> }>; border: string } & Frame);
export interface SlidePage { number: number; background?: string; items: SlideItem[] }
export interface Deck {
  width: number; height: number; slides: SlidePage[];
  /** Positions (from 1) of slides marked hidden. */
  hidden: number[];
  /** Things on the printed slides that are not drawn, by kind. */
  leftOut: { charts: number; shapes: number; pictures: number; turned: number; gradients: number; styledTables: number };
}

const EMU = 12700;
const num = (v: string | undefined) => (v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
const pts = (v: string | undefined) => { const n = num(v); return n === undefined ? undefined : n / EMU; };
const find = (el: El | undefined, ...path: string[]): El | undefined => { let cur = el; for (const name of path) { if (!cur) return undefined; cur = child(cur, name); } return cur; };
const elements = (el: El | undefined): El[] => (el ? el.children.filter(isElement) : []);

// ---- colours -------------------------------------------------------------------------------------------------
export interface Theme { colors: Map<string, string>; map: Map<string, string> }
const PRESET: Record<string, string> = { black: "000000", white: "FFFFFF", red: "FF0000", green: "008000", blue: "0000FF", yellow: "FFFF00", gray: "808080", grey: "808080", orange: "FFA500", purple: "800080", cyan: "00FFFF", magenta: "FF00FF", silver: "C0C0C0", navy: "000080", maroon: "800000", olive: "808000", teal: "008080", lime: "00FF00" };

const clamp = (v: number) => Math.min(255, Math.max(0, Math.round(v)));
const toHex = (rgb: number[]) => rgb.map((v) => clamp(v).toString(16).padStart(2, "0")).join("").toUpperCase();
const fromHex = (hex: string) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

const toLinear = (ch: number) => { const c = ch / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const toSrgb = (lin: number) => 255 * (lin <= 0.0031308 ? lin * 12.92 : 1.055 * lin ** (1 / 2.4) - 0.055);

/** Lightness scaled and shifted, as PowerPoint's lumMod and lumOff do, working in HSL. */
function luminance(rgb: number[], mod: number, off: number): number[] {
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  const l0 = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l0 - 1));
  if (d !== 0) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const l = Math.min(1, Math.max(0, l0 * mod + off));
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h % 2) - 1)), m = l - c / 2;
  const [r1, g1, b1] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return [(r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255];
}

/** The colour inside a fill, line or text colour element, as six hex digits; nothing when it names none this reader knows. */
export function colorOf(holder: El | undefined, theme: Theme): string | undefined {
  for (const c of elements(holder)) {
    let hex: string | undefined;
    if (c.name === "a:srgbClr") hex = attr(c, "val");
    else if (c.name === "a:sysClr") hex = attr(c, "lastClr") ?? (attr(c, "val") === "windowText" ? "000000" : "FFFFFF");
    else if (c.name === "a:schemeClr") { const v = attr(c, "val") ?? ""; hex = theme.colors.get(theme.map.get(v) ?? v); }
    else if (c.name === "a:prstClr") hex = PRESET[attr(c, "val") ?? ""];
    else continue;
    if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return undefined;
    let rgb = fromHex(hex);
    let mod = 1, off = 0;
    for (const m of elements(c)) {
      const v = (num(attr(m, "val")) ?? 100000) / 100000;
      if (m.name === "a:lumMod") mod = v;
      else if (m.name === "a:lumOff") off = v;
      // Tint and shade mix towards white and black in linear light, which is why 75% tint of black is a mid grey.
      else if (m.name === "a:tint") rgb = rgb.map((ch) => toSrgb(toLinear(ch) * v + (1 - v)));
      else if (m.name === "a:shade") rgb = rgb.map((ch) => toSrgb(toLinear(ch) * v));
    }
    if (mod !== 1 || off !== 0) rgb = luminance(rgb, mod, off);
    return toHex(rgb);
  }
  return undefined;
}
const mix = (hex: string, share: number) => toHex(fromHex(hex).map((ch) => ch * share + 255 * (1 - share)));

// ---- text ----------------------------------------------------------------------------------------------------
const ROMAN: Array<[number, string]> = [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
/** "arabicPeriod" at 3 is "3.", "alphaLcParenR" at 2 is "b)". */
export function autoNumber(type: string, n: number): string {
  const m = /^(arabic|alphaLc|alphaUc|romanLc|romanUc)(Period|ParenR|ParenBoth|Plain)?/.exec(type);
  const kind = m?.[1] ?? "arabic", end = m?.[2] ?? "Period";
  let body = String(n);
  if (kind.startsWith("alpha")) { body = ""; for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) body = String.fromCharCode(97 + ((k - 1) % 26)) + body; }
  if (kind.startsWith("roman")) { body = ""; let k = n; for (const [v, s] of ROMAN) while (k >= v) { body += s; k -= v; } }
  if (kind.endsWith("Uc")) body = body.toUpperCase();
  return end === "Period" ? `${body}.` : end === "ParenR" ? `${body})` : end === "ParenBoth" ? `(${body})` : body;
}

interface TextCtx { theme: Theme; /** List styles to fall back on, nearest first. */ sources: Array<El | undefined>; fontColor?: string; slideNumber: number; bodyPr: Array<El | undefined> }
const SYMBOL_FONT = /wingdings|symbol|webdings/i;

function readText(txBody: El | undefined, ctx: TextCtx): SlideText | undefined {
  if (!txBody) return undefined;
  const sources = [child(txBody, "a:lstStyle"), ...ctx.sources];
  const bodyPrs = [child(txBody, "a:bodyPr"), ...ctx.bodyPr];
  const bodyAttr = (name: string) => { for (const b of bodyPrs) { const v = b && attr(b, name); if (v !== undefined) return v; } return undefined; };
  const counters: number[] = [];
  const paras: SlidePara[] = [];
  for (const p of childrenNamed(txBody, "a:p")) {
    const pPr = child(p, "a:pPr");
    const level = Math.min(8, Math.max(0, num(pPr && attr(pPr, "lvl")) ?? 0));
    const levels = sources.map((s) => s && child(s, `a:lvl${level + 1}pPr`));
    const paraHolders = [pPr, ...levels];
    const paraAttr = (name: string) => { for (const h of paraHolders) { const v = h && attr(h, name); if (v !== undefined) return v; } return undefined; };
    const defaults = levels.map((l) => l && child(l, "a:defRPr"));
    const runs: SlideRun[] = [];
    const add = (text: string, rPr: El | undefined) => {
      const holders = [rPr, ...defaults];
      const runAttr = (name: string) => { for (const h of holders) { const v = h && attr(h, name); if (v !== undefined) return v; } return undefined; };
      // An own colour first, then the shape's style colour, then what the list styles say.
      const color = colorOf(rPr && child(rPr, "a:solidFill"), ctx.theme) ?? colorOf(defaults[0] && child(defaults[0], "a:solidFill"), ctx.theme) ?? ctx.fontColor
        ?? defaults.slice(1).map((d) => colorOf(d && child(d, "a:solidFill"), ctx.theme)).find((c) => c) ?? ctx.theme.colors.get(ctx.theme.map.get("tx1") ?? "dk1");
      const bold = runAttr("b") === "1" || runAttr("b") === "true", italic = runAttr("i") === "1" || runAttr("i") === "true";
      const cap = runAttr("cap") === "all";
      runs.push({ text: cap ? text.toUpperCase() : text, style: bold ? (italic ? "boldItalic" : "bold") : italic ? "italic" : "regular", size: (num(runAttr("sz")) ?? 1800) / 100, color: color === "000000" ? undefined : color });
    };
    const textOf = (el: El) => childrenNamed(el, "a:t").map((t) => decodeXmlEntities(t.children.map((c) => (c.type === "text" ? c.raw : c.type === "cdata" ? c.raw.slice(9, -3) : "")).join(""))).join("");
    for (const r of elements(p)) {
      if (r.name === "a:r") add(textOf(r), child(r, "a:rPr"));
      else if (r.name === "a:fld") add(attr(r, "type") === "slidenum" ? String(ctx.slideNumber) : textOf(r), child(r, "a:rPr"));
      else if (r.name === "a:br") add("\n", child(r, "a:rPr"));
    }
    // An empty paragraph still takes a line, at the size its end mark carries.
    if (runs.length === 0) add("", child(p, "a:endParaRPr"));
    let marker: string | undefined;
    const holder = paraHolders.find((h) => h && (child(h, "a:buNone") || child(h, "a:buChar") || child(h, "a:buAutoNum")));
    const visible = runs.some((r) => r.text.trim() !== "");
    const auto = holder && child(holder, "a:buAutoNum"), char = holder && child(holder, "a:buChar");
    counters.length = Math.min(counters.length, level + 1);
    if (auto && visible) {
      counters[level] = (counters[level] ?? (num(attr(auto, "startAt")) ?? 1) - 1) + 1;
      marker = autoNumber(attr(auto, "type") ?? "arabicPeriod", counters[level]);
    } else {
      if (!auto) counters.length = Math.min(counters.length, level);
      if (char && visible) {
        const font = paraHolders.map((h) => h && child(h, "a:buFont")).find((f) => f);
        const glyph = attr(char, "char") ?? "\u2022";
        // A bullet from a symbol font is a private code for a shape; a round bullet stands in for it.
        marker = (font && SYMBOL_FONT.test(attr(font, "typeface") ?? "")) || /[\uE000-\uF8FF]/.test(glyph) ? "\u2022" : glyph;
      }
    }
    const algn = paraAttr("algn");
    const first = runs[0]?.size ?? 18;
    const spc = paraHolders.map((h) => h && child(h, "a:spcBef")).find((s) => s);
    const spcPts = spc && child(spc, "a:spcPts"), spcPct = spc && child(spc, "a:spcPct");
    const before = spcPts ? (num(attr(spcPts, "val")) ?? 0) / 100 : spcPct ? ((num(attr(spcPct, "val")) ?? 0) / 100000) * first : 0;
    const left = pts(paraAttr("marL")) ?? 0, indent = pts(paraAttr("indent")) ?? 0;
    paras.push({ runs, align: algn === "ctr" ? "center" : algn === "r" || (!algn && paraAttr("rtl") === "1") ? "right" : "left", marker, left, hang: marker ? Math.min(0, indent) : 0, before });
  }
  if (!paras.some((p) => p.runs.some((r) => r.text.trim() !== ""))) return undefined;
  const ownBody = bodyPrs[0];
  const fit = ownBody && child(ownBody, "a:normAutofit");
  const anchor = bodyAttr("anchor");
  return {
    paras, anchor: anchor === "ctr" ? "ctr" : anchor === "b" ? "b" : "t",
    insets: [pts(bodyAttr("lIns")) ?? 7.2, pts(bodyAttr("tIns")) ?? 3.6, pts(bodyAttr("rIns")) ?? 7.2, pts(bodyAttr("bIns")) ?? 3.6],
    wrap: bodyAttr("wrap") !== "none", shrink: Boolean(fit), scale: fit ? (num(attr(fit, "fontScale")) ?? 100000) / 100000 : 1,
  };
}

// ---- shapes --------------------------------------------------------------------------------------------------
interface Ph { type?: string; idx?: string }
const nvOf = (sp: El) => elements(sp).find((c) => c.name.startsWith("p:nv"));
const phOf = (sp: El): Ph | undefined => { const ph = find(nvOf(sp), "p:nvPr", "p:ph"); return ph ? { type: attr(ph, "type"), idx: attr(ph, "idx") } : undefined; };
const tree = (root: El | undefined) => elements(find(root, "p:cSld", "p:spTree"));
const placeholders = (root: El | undefined) => tree(root).filter((s) => phOf(s));
const kindOf = (type: string | undefined) => (type === "title" || type === "ctrTitle" ? "title" : type === "dt" || type === "ftr" || type === "sldNum" ? type : "body");
const DRAWN_AS_BOX = new Set(["rect", "roundRect", "round1Rect", "round2SameRect", "round2DiagRect", "snip1Rect", "snip2SameRect", "snip2DiagRect", "snipRoundRect", "flowChartProcess", "flowChartAlternateProcess"]);
const DRAWN_ROUND = new Set(["ellipse", "flowChartConnector"]);
const DRAWN_LINE = new Set(["line", "straightConnector1"]);
const TABLE_URI = "http://schemas.openxmlformats.org/drawingml/2006/table";
/** PowerPoint's default table look (Medium Style 2); the file only names it, so its colours are rebuilt here. */
const MEDIUM_STYLE_2 = /^\{5C22544A-/i;

type Place = (f: Frame) => Frame;

export function readDeck(pkg: OfficePackage, options: { hidden: boolean } = { hidden: false }): Deck {
  const cache = new Map<string, El | undefined>();
  const rootOf = (part: string | undefined) => {
    if (!part) return undefined;
    if (!cache.has(part)) cache.set(part, rootElement(readXml(partText(pkg, part), "slide")));
    return cache.get(part);
  };
  const linked = (part: string, kind: string) => { const r = partRelationships(pkg, part).find((rel) => relKind(rel) === kind && !rel.external); return r ? resolveTarget(part, r.target) : undefined; };
  const main = rootOf(POWERPOINT.main);
  const size = find(main, "p:sldSz");
  const width = pts(size && attr(size, "cx")) ?? 720, height = pts(size && attr(size, "cy")) ?? 540;
  const defaultText = find(main, "p:defaultTextStyle");
  const themes = new Map<string, Theme>();
  const themeOf = (masterPart: string | undefined): Theme => {
    const key = masterPart ?? "";
    if (!themes.has(key)) {
      const theme: Theme = { colors: new Map(), map: new Map() };
      const themePart = masterPart && linked(masterPart, "theme");
      const themeRoot = themePart && pkg.has(themePart) ? rootOf(themePart) : undefined;
      for (const el of themeRoot ? walk([themeRoot]) : []) {
        if (el.name !== "a:clrScheme") continue;
        for (const c of elements(el)) { const inner = elements(c)[0]; const hex = inner && (attr(inner, "lastClr") ?? attr(inner, "val")); if (hex) theme.colors.set(c.name.slice(2), hex.toUpperCase()); }
      }
      const map = find(rootOf(masterPart), "p:clrMap");
      if (map) for (const [k, v] of xmlAttributes(map.open)) theme.map.set(k, v);
      themes.set(key, theme);
    }
    return themes.get(key)!;
  };
  const leftOut = { charts: 0, shapes: 0, pictures: 0, turned: 0, gradients: 0, styledTables: 0 };
  const listed = readSlides(pkg);
  const hidden: number[] = [];
  const slides: SlidePage[] = [];
  listed.forEach((entry, index) => {
    const root = rootOf(entry.part);
    if (root && attr(root, "show") === "0") { hidden.push(index + 1); if (!options.hidden) return; }
    const layoutPart = linked(entry.part, "slideLayout");
    const masterPart = layoutPart && linked(layoutPart, "slideMaster");
    const layout = layoutPart && pkg.has(layoutPart) ? rootOf(layoutPart) : undefined;
    const master = masterPart && pkg.has(masterPart) ? rootOf(masterPart) : undefined;
    const theme = themeOf(masterPart);
    const styles = find(master, "p:txStyles");
    const items: SlideItem[] = [];

    const fillOf = (spPr: El | undefined, style: El | undefined): string | undefined => {
      if (spPr && child(spPr, "a:noFill")) return undefined;
      const solid = spPr && child(spPr, "a:solidFill");
      if (solid) return colorOf(solid, theme);
      const grad = spPr && child(spPr, "a:gradFill");
      if (grad) { leftOut.gradients++; const stop = [...walk([grad])].find((e) => e.name === "a:gs"); return colorOf(stop, theme); }
      if (spPr && (child(spPr, "a:blipFill") || child(spPr, "a:pattFill"))) return undefined;
      const ref = style && child(style, "a:fillRef");
      return ref && attr(ref, "idx") !== "0" ? colorOf(ref, theme) : undefined;
    };
    const lineOf = (spPr: El | undefined, style: El | undefined): { color?: string; width: number } => {
      const ln = spPr && child(spPr, "a:ln");
      const lineWidth = pts(ln && attr(ln, "w")) ?? 0.75;
      if (ln && child(ln, "a:noFill")) return { width: lineWidth };
      const solid = ln && child(ln, "a:solidFill");
      if (solid) return { color: colorOf(solid, theme), width: lineWidth };
      const ref = style && child(style, "a:lnRef");
      return { color: ref && attr(ref, "idx") !== "0" ? colorOf(ref, theme) : undefined, width: lineWidth };
    };

    /** Draws one shape tree. `own` is false for the layout's and master's trees, whose placeholders are only patterns. */
    const visit = (shapes: El[], part: string, own: boolean, place: Place) => {
      const rels = new Map(partRelationships(pkg, part).map((r) => [r.id, r] as const));
      for (const sp of shapes) {
        const ph = phOf(sp);
        if (!own && ph) continue;
        if (sp.name === "p:grpSp") {
          const x = find(sp, "p:grpSpPr", "a:xfrm");
          const off = x && child(x, "a:off"), ext = x && child(x, "a:ext"), chOff = x && child(x, "a:chOff"), chExt = x && child(x, "a:chExt");
          const g = { x: pts(off && attr(off, "x")) ?? 0, y: pts(off && attr(off, "y")) ?? 0, w: pts(ext && attr(ext, "cx")) ?? 0, h: pts(ext && attr(ext, "cy")) ?? 0 };
          const c = { x: pts(chOff && attr(chOff, "x")) ?? g.x, y: pts(chOff && attr(chOff, "y")) ?? g.y, w: pts(chExt && attr(chExt, "cx")) || g.w || 1, h: pts(chExt && attr(chExt, "cy")) || g.h || 1 };
          const kx = g.w / c.w || 1, ky = g.h / c.h || 1;
          visit(elements(sp), part, own, (f) => place({ x: g.x + (f.x - c.x) * kx, y: g.y + (f.y - c.y) * ky, w: f.w * kx, h: f.h * ky }));
          continue;
        }
        if (sp.name !== "p:sp" && sp.name !== "p:pic" && sp.name !== "p:graphicFrame" && sp.name !== "p:cxnSp") continue;
        // The pattern this placeholder follows: the layout's placeholder with the same number (or kind), then the master's of that kind.
        const patterns = ph ? placeholders(layout) : [];
        const fromLayout = ph
          ? (ph.idx !== undefined ? patterns.find((l) => phOf(l)!.idx === ph.idx) : undefined)
            ?? patterns.find((l) => (phOf(l)!.type ?? "body") === (ph.type ?? "body"))
            ?? patterns.find((l) => kindOf(phOf(l)!.type) === kindOf(ph.type))
          : undefined;
        const kind = ph ? kindOf(ph.type ?? (fromLayout ? phOf(fromLayout)!.type : undefined)) : undefined;
        const fromMaster = kind && placeholders(master).find((m) => kindOf(phOf(m)!.type) === kind);
        const chain = [sp, fromLayout, fromMaster];
        const xfrm = sp.name === "p:graphicFrame" ? child(sp, "p:xfrm") : chain.map((s) => find(s, "p:spPr", "a:xfrm")).find((x) => x);
        const off = xfrm && child(xfrm, "a:off"), ext = xfrm && child(xfrm, "a:ext");
        if (!off || !ext) continue;
        const frame = place({ x: pts(attr(off, "x")) ?? 0, y: pts(attr(off, "y")) ?? 0, w: pts(attr(ext, "cx")) ?? 0, h: pts(attr(ext, "cy")) ?? 0 });
        if (xfrm && (num(attr(xfrm, "rot")) ?? 0) % 21600000 !== 0) leftOut.turned++;
        const spPr = child(sp, "p:spPr"), style = child(sp, "p:style");

        if (sp.name === "p:pic") {
          const blip = find(sp, "p:blipFill", "a:blip");
          const rel = rels.get((blip && attr(blip, "r:embed")) ?? "");
          const target = rel && !rel.external ? resolveTarget(part, rel.target) : undefined;
          if (target && pkg.has(target) && frame.w > 0 && frame.h > 0) items.push({ kind: "picture", part: target, ...frame }); else leftOut.pictures++;
          continue;
        }
        if (sp.name === "p:cxnSp") {
          const line = lineOf(spPr, style);
          if (line.color) items.push({ kind: "stroke", color: line.color, width: line.width, rising: (attr(xfrm!, "flipV") === "1") !== (attr(xfrm!, "flipH") === "1"), ...frame });
          continue;
        }
        if (sp.name === "p:graphicFrame") {
          const data = find(sp, "a:graphic", "a:graphicData");
          const tbl = data && attr(data, "uri") === TABLE_URI ? child(data, "a:tbl") : undefined;
          if (!tbl) { leftOut.charts++; continue; }
          const tblPr = child(tbl, "a:tblPr");
          const styleId = (tblPr && child(tblPr, "a:tableStyleId"))?.children.map((c) => (c.type === "text" ? c.raw : "")).join("").trim() ?? "";
          const looks = MEDIUM_STYLE_2.test(styleId);
          if (styleId && !looks) leftOut.styledTables++;
          const accent = theme.colors.get("accent1") ?? "4F81BD";
          const firstRow = looks && tblPr !== undefined && attr(tblPr, "firstRow") === "1", banded = looks && tblPr !== undefined && attr(tblPr, "bandRow") === "1";
          const cols = childrenNamed(child(tbl, "a:tblGrid") ?? tbl, "a:gridCol").map((c) => pts(attr(c, "w")) ?? 0);
          const rows = childrenNamed(tbl, "a:tr").map((tr, r) => {
            let col = 0;
            const cells: Extract<SlideItem, { kind: "table" }>["rows"][number]["cells"] = [];
            for (const tc of childrenNamed(tr, "a:tc")) {
              const span = Math.max(1, num(attr(tc, "gridSpan")) ?? 1);
              const at = col;
              col += attr(tc, "hMerge") === "1" ? 1 : span;
              if (attr(tc, "hMerge") === "1" || attr(tc, "vMerge") === "1") continue;
              const tcPr = child(tc, "a:tcPr");
              const own = tcPr && child(tcPr, "a:solidFill") ? colorOf(child(tcPr, "a:solidFill"), theme) : undefined;
              const band = r === 0 && firstRow ? accent : looks ? mix(accent, banded && (r - (firstRow ? 1 : 0)) % 2 === 0 ? 0.4 : 0.2) : undefined;
              const head = r === 0 && firstRow;
              const text = readText(child(tc, "a:txBody"), { theme, sources: [defaultText], fontColor: head ? "FFFFFF" : undefined, slideNumber: index + 1, bodyPr: [] });
              if (text && head) for (const p of text.paras) for (const run of p.runs) if (run.style === "regular") run.style = "bold";
              if (text && tcPr) {
                const edge = (name: string, fallback: number) => pts(attr(tcPr, name)) ?? fallback;
                text.insets = [edge("marL", 7.2), edge("marT", 3.6), edge("marR", 7.2), edge("marB", 3.6)];
                const a = attr(tcPr, "anchor"); if (a === "ctr" || a === "b") text.anchor = a;
              }
              cells.push({ col: at, span, rows: Math.max(1, num(attr(tc, "rowSpan")) ?? 1), fill: tcPr && child(tcPr, "a:noFill") ? undefined : own ?? band, text: text ?? { paras: [], anchor: "t", insets: [7.2, 3.6, 7.2, 3.6], wrap: true, shrink: false, scale: 1 } });
            }
            return { h: pts(attr(tr, "h")) ?? 0, cells };
          });
          if (cols.length && rows.length) items.push({ kind: "table", cols, rows, border: looks ? "FFFFFF" : "808080", ...frame });
          continue;
        }
        // p:sp
        const geom = spPr && child(spPr, "a:prstGeom");
        const preset = geom ? attr(geom, "prst") ?? "rect" : spPr && child(spPr, "a:custGeom") ? "custom" : "rect";
        const fontRef = style && child(style, "a:fontRef");
        const sources = ph
          ? [find(fromLayout, "p:txBody", "a:lstStyle"), find(fromMaster, "p:txBody", "a:lstStyle"), styles && child(styles, kind === "title" ? "p:titleStyle" : kind === "body" ? "p:bodyStyle" : "p:otherStyle"), defaultText]
          : [styles && child(styles, "p:otherStyle"), defaultText];
        const text = readText(child(sp, "p:txBody"), { theme, sources, fontColor: colorOf(fontRef, theme), slideNumber: index + 1, bodyPr: [find(fromLayout, "p:txBody", "a:bodyPr"), find(fromMaster, "p:txBody", "a:bodyPr")] });
        if (DRAWN_LINE.has(preset)) {
          const line = lineOf(spPr, style);
          if (line.color) items.push({ kind: "stroke", color: line.color, width: line.width, rising: (attr(xfrm!, "flipV") === "1") !== (attr(xfrm!, "flipH") === "1"), ...frame });
          continue;
        }
        const drawable = DRAWN_AS_BOX.has(preset) || DRAWN_ROUND.has(preset);
        const fill = fillOf(spPr, style), line = lineOf(spPr, style);
        if (!drawable && (fill || line.color)) leftOut.shapes++;
        if (!text && !(drawable && (fill || line.color))) continue;
        items.push({ kind: "box", fill: drawable ? fill : undefined, line: drawable ? line.color : undefined, lineWidth: line.width, round: DRAWN_ROUND.has(preset), text, ...frame });
      }
    };

    const bgOf = (r: El | undefined) => {
      const bg = find(r, "p:cSld", "p:bg");
      if (!bg) return undefined;
      const pr = child(bg, "p:bgPr");
      if (pr) { if (child(pr, "a:gradFill")) leftOut.gradients++; return colorOf(child(pr, "a:solidFill") ?? [...walk([pr])].find((e) => e.name === "a:gs"), theme) ?? "none"; }
      return colorOf(child(bg, "p:bgRef"), theme) ?? "none";
    };
    const background = [root, layout, master].map(bgOf).find((b) => b !== undefined);
    const same = (f: Frame) => f;
    const masterShown = (r: El | undefined) => !r || attr(r, "showMasterSp") !== "0";
    if (master && masterPart && masterShown(layout) && masterShown(root)) visit(tree(master), masterPart, false, same);
    if (layout && layoutPart && masterShown(root)) visit(tree(layout), layoutPart, false, same);
    visit(tree(root), entry.part, true, same);
    slides.push({ number: index + 1, background: background && background !== "none" && background !== "FFFFFF" ? background : undefined, items });
  });
  return { width, height, slides, hidden, leftOut };
}
