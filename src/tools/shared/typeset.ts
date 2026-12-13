// Draws text of any supported writing system into a PDF: picks a font for every character, joins and places letters
// (HarfBuzz), puts right-to-left text in reading order (Unicode bidi) and stores only the glyphs a document uses.
// The built-in PDF fonts are used while they can draw everything. Pure helpers are exported for tests.
import type { Color, PDFDocument, PDFFont, PDFName, PDFOperator, PDFPage } from "pdf-lib";
import bidiFactory from "bidi-js";
import type { EngineFailure } from "../types";
import { FontUnavailable, SCRIPT_FONT_FILES, SHAPER_FILE, SUBSETTER_FILE, WIDE_FONT_FILES, browserFontLoader, type FontLoader, type ScriptFont } from "./pdfFonts";
import { hasRtl, startsRtl } from "./textDirection";
import { loadShaper, subsetFont, type ShapeFont, type Shaper } from "./hbShape";

export type Style = "regular" | "bold" | "italic" | "boldItalic" | "mono";
export type Writing = "arabic" | "hebrew" | "devanagari" | "han" | "kana" | "hangul" | "symbol" | "emoji";
const STYLES: Style[] = ["regular", "bold", "italic", "boldItalic", "mono"];
const STANDARD = { regular: "Helvetica", bold: "HelveticaBold", italic: "HelveticaOblique", boldItalic: "HelveticaBoldOblique", mono: "Courier" } as const;
const isBold = (style: Style) => style === "bold" || style === "boldItalic";

const RANGES: Array<[number, number, Writing]> = [
  [0x0590, 0x05ff, "hebrew"], [0xfb1d, 0xfb4f, "hebrew"],
  [0x0600, 0x06ff, "arabic"], [0x0750, 0x077f, "arabic"], [0x08a0, 0x08ff, "arabic"], [0xfb50, 0xfdff, "arabic"], [0xfe70, 0xfefc, "arabic"],
  [0x0900, 0x097f, "devanagari"], [0xa8e0, 0xa8ff, "devanagari"], [0x1cd0, 0x1cff, "devanagari"],
  [0x1100, 0x11ff, "hangul"], [0x3130, 0x318f, "hangul"], [0xa960, 0xa97f, "hangul"], [0xac00, 0xd7af, "hangul"],
  [0x3040, 0x30ff, "kana"], [0x31f0, 0x31ff, "kana"], [0xff66, 0xff9f, "kana"],
  [0x2e80, 0x2fdf, "han"], [0x3000, 0x303f, "han"], [0x3200, 0x33ff, "han"], [0x3400, 0x4dbf, "han"], [0x4e00, 0x9fff, "han"], [0xf900, 0xfaff, "han"], [0xfe30, 0xfe4f, "han"], [0xff00, 0xff65, "han"], [0xffa0, 0xffef, "han"], [0x20000, 0x3134f, "han"],
  [0x2190, 0x23ff, "symbol"], [0x2460, 0x27bf, "symbol"], [0x2900, 0x2bff, "symbol"], [0x1f000, 0x1faff, "emoji"], [0xe0020, 0xe007f, "emoji"],
];
/** The writing system a character belongs to, for the ones that need a font of their own. */
export function writingOf(cp: number): Writing | null {
  if (cp < 0x0590) return null;
  for (const [from, to, name] of RANGES) if (cp >= from && cp <= to) return name;
  return null;
}

export { hasRtl, startsRtl };

let bidi: ReturnType<typeof bidiFactory> | undefined;
/** Pure: the UTF-16 indices of `text` in the order they are drawn from left to right, with each index's direction level. */
export function visualOrder(text: string, base: "ltr" | "rtl"): { order: number[]; levels: Uint8Array } {
  const order = Array.from({ length: text.length }, (_, i) => i);
  if (base === "ltr" && !hasRtl(text)) return { order, levels: new Uint8Array(text.length) };
  bidi ??= bidiFactory();
  const found = bidi.getEmbeddingLevels(text, base);
  for (const [from, to] of bidi.getReorderSegments(text, found)) {
    for (let a = from, b = to; a < b; a++, b--) { const t = order[a]; order[a] = order[b]; order[b] = t; }
  }
  return { order, levels: found.levels };
}
const mirrored = (text: string) => { bidi ??= bidiFactory(); return Array.from(text).reverse().map((ch) => bidi!.getMirroredCharacter(ch) ?? ch).join(""); };

interface Chunk { x: number; y: number; hex: string; /** Starts a group of joined glyphs; the text they stand for is stored beside them so copy and search find it. */ open?: string; /** Ends such a group. */ close?: boolean }
interface Shaped { /** Width for a text size of 1. */ width: number; /** Built-in font: the text as drawn. */ plain?: string; chunks?: Chunk[] }
interface FontData { pdf: PDFFont; kit: any | null; hb: ShapeFont | null; unitsPerEm: number; scale: number; known: Map<number, number> | null; added: Map<number, { id: number; advanceWidth: number; codePoints: number[] }>; cache: Map<string, Shaped>; has: Map<number, boolean> }
interface Face { data: FontData; outline: boolean }

export interface Piece { text: string; style: Style; size: number; color: Color }
export interface Typesetter {
  /** True when a bundled font was stored in the file. */
  wide: boolean;
  /** The characters of `text` no font can draw, each once. */
  missing(text: string, style: Style): string[];
  width(text: string, style: Style, size: number): number;
  /** Draws pieces that follow each other on one line, starting at `x` on baseline `y` (PDF coordinates). */
  draw(page: PDFPage, pieces: Piece[], x: number, y: number, base: "ltr" | "rtl"): void;
  /** Call once after the last draw and before saving. */
  finish(): void;
}

const CJK: Writing[] = ["han", "kana", "hangul"];
const FONT_WRITINGS: Record<ScriptFont, Writing[]> = { arabic: ["arabic"], hebrew: ["hebrew"], devanagari: ["devanagari"], chinese: CJK, japanese: CJK, korean: CJK, symbols: ["symbol"], math: ["symbol"], emoji: ["emoji", "symbol"] };
const hex4 = (id: number) => id.toString(16).padStart(4, "0");
const codePoints = (text: string) => Array.from(text, (ch) => ch.codePointAt(0)!);
const JOINERS = new Set([0x200c, 0x200d]);
const NEUTRAL = /[\s\d!-\/:-@\[-`{-~\u00A0\u060C\u061B\u061F\u066A-\u066C]/;

function has(data: FontData, cp: number): boolean {
  let known = data.has.get(cp);
  if (known === undefined) { known = data.kit ? data.kit.hasGlyphForCodePoint(cp) : false; data.has.set(cp, known); }
  return known;
}

function shapeToken(face: Face, token: string, rtl: boolean): Shaped {
  const data = face.data, key = (rtl ? "<" : ">") + token;
  const hit = data.cache.get(key);
  if (hit) return hit;
  let out: Shaped;
  if (!data.kit) {
    const plain = rtl ? mirrored(token) : token;
    out = { width: data.pdf.widthOfTextAtSize(plain, 1), plain };
  } else {
    const natural = (id: number) => data.kit.getGlyph(id).advanceWidth as number;
    let glyphs: Array<{ id: number; advance: number; dx: number; dy: number; text: number[] | null; /** Index of the group of joined characters, when the shaper made one. */ group: number }>;
    if (data.hb) {
      const raw = data.hb.shape(token, rtl);
      const starts = [...new Set(raw.map((g) => g.cluster))].sort((a, b) => a - b);
      const seen = new Set<number>();
      glyphs = raw.map((g) => {
        const first = !seen.has(g.cluster);
        seen.add(g.cluster);
        const end = starts[starts.indexOf(g.cluster) + 1] ?? token.length;
        return { id: g.id, advance: g.advance, dx: g.dx, dy: g.dy, text: first ? codePoints(token.slice(g.cluster, end)) : [0x200b], group: g.cluster };
      });
    } else {
      const drawn = rtl ? mirrored(token) : token;
      glyphs = (data.kit.layout(drawn).glyphs as any[]).map((g) => ({ id: g.id, advance: g.advanceWidth, dx: 0, dy: 0, text: g.codePoints?.length ? g.codePoints : null, group: -1 }));
    }
    const chunks: Chunk[] = [];
    let pen = 0, expected = NaN, chunk: Chunk | undefined;
    for (let i = 0; i < glyphs.length; ) {
      let j = i + 1;
      while (glyphs[i].group >= 0 && j < glyphs.length && glyphs[j].group === glyphs[i].group) j++;
      // A glyph that always stands for the same text can be copied through the font's own table; a group of glyphs, or a glyph shared by several letters, gets its text stored beside it.
      const first = glyphs[i];
      const same = (a: number[] | undefined, b: number[]) => !!a && a.length === b.length && a.every((cp, n) => cp === b[n]);
      const stored = data.known!.has(first.id) ? [data.known!.get(first.id)!] : data.added.get(first.id)?.codePoints;
      const joined = first.group >= 0 && (j - i > 1 || (stored !== undefined && !same(stored, first.text!)));
      if (joined) chunk = undefined;
      const from = chunks.length;
      for (let n = i; n < j; n++) {
        const g = glyphs[n], x = pen + g.dx;
        if (!chunk || g.dy !== chunk.y || Math.abs(x - expected) > 0.5) { chunk = { x, y: g.dy, hex: "" }; chunks.push(chunk); }
        chunk.hex += hex4(g.id);
        expected = x + natural(g.id);
        pen += g.advance;
        if (!data.known!.has(g.id) && !data.added.has(g.id) && g.text) data.added.set(g.id, { id: g.id, advanceWidth: natural(g.id), codePoints: g.text });
      }
      if (joined) { chunks[from].open = String.fromCodePoint(...first.text!); chunks[chunks.length - 1].close = true; chunk = undefined; }
      i = j;
    }
    const k = data.scale / data.unitsPerEm;
    out = { width: pen * k, chunks: chunks.map((c) => ({ ...c, x: c.x * k, y: c.y * k })) };
  }
  data.cache.set(key, out);
  return out;
}

/** Which font draws each UTF-16 unit of `text`: an index into `chain`, -1 for a character no font holds, -2 for one that is left out. */
function facesFor(chain: Face[], text: string): Int16Array {
  const out = new Int16Array(text.length);
  let previous = 0;
  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i)!, n = cp > 0xffff ? 2 : 1, ch = text.slice(i, i + n);
    let pick = -1;
    if (ch === "\n" || ch === "\r" || ch === "\t") pick = -2;
    else if ((NEUTRAL.test(ch) || JOINERS.has(cp) || /\p{M}/u.test(ch)) && has(chain[previous].data, cp)) pick = previous;
    else {
      for (let f = 0; f < chain.length; f++) if (has(chain[f].data, cp)) { pick = f; break; }
      if (pick < 0 && JOINERS.has(cp)) pick = -2;
    }
    if (pick >= 0) previous = pick;
    for (let k = 0; k < n; k++) out[i + k] = pick;
    i += n;
  }
  return out;
}

const tokens = (text: string) => text.split(/( +)/).filter((t) => t !== "");

export async function makeTypesetter(doc: PDFDocument, lib: typeof import("pdf-lib"), all: Array<[string, Style]>, loadFont?: FontLoader): Promise<Typesetter | EngineFailure> {
  const load = loadFont ?? browserFontLoader;
  const fresh = (pdf: PDFFont): FontData => ({ pdf, kit: null, hb: null, unitsPerEm: 1000, scale: 1, known: null, added: new Map(), cache: new Map(), has: new Map() });
  const base = {} as Record<Style, FontData>;
  for (const style of STYLES) {
    const data = fresh(await doc.embedFont(lib.StandardFonts[STANDARD[style]]));
    for (const cp of data.pdf.getCharacterSet()) data.has.set(cp, true);
    base[style] = data;
  }
  // Every character the document draws, per style.
  const used = {} as Record<Style, Set<number>>;
  for (const style of STYLES) used[style] = new Set();
  for (const [text, style] of all) for (const ch of text) { const cp = ch.codePointAt(0)!; if (cp > 0x20 && !JOINERS.has(cp)) used[style].add(cp); }
  // "?" stands in for a character no font holds, so every style in use can draw it.
  used.regular.add(0x3f);
  for (const style of STYLES) if (used[style].size) used[style].add(0x3f);
  const everything = new Set<number>();
  for (const style of STYLES) for (const cp of used[style]) everything.add(cp);
  const needs = (test: (cp: number, style: Style) => boolean) => STYLES.some((style) => [...used[style]].some((cp) => test(cp, style)));
  const outside = (cp: number, style: Style) => !base[style].has.get(cp);
  const writings = new Set<Writing>();
  for (const style of STYLES) for (const cp of used[style]) { const w = writingOf(cp); if (w && outside(cp, style)) writings.add(w); }
  let wide = needs((cp, style) => outside(cp, style) && writingOf(cp) === null);
  const chains = {} as Record<Style, Face[]>;
  const stored: FontData[] = [];
  try {
    let fontkit: any, shaper: Shaper | undefined, subsetter: Uint8Array | undefined;
    const tools = async (shaped: boolean) => {
      if (!fontkit) { fontkit = (await import("@pdf-lib/fontkit")).default; doc.registerFontkit(fontkit); }
      subsetter ??= await load(SUBSETTER_FILE);
      if (shaped) shaper ??= await loadShaper(await load(SHAPER_FILE));
    };
    /** Stores a font cut down to the characters it will draw. Returns null when it holds none of them. */
    const embed = async (file: string, wanted: Iterable<number>, shaped: boolean, scale = 1): Promise<FontData | null> => {
      await tools(shaped);
      const source = await load(file);
      const whole = fontkit.create(source);
      const keep = [...wanted].filter((cp) => whole.hasGlyphForCodePoint(cp));
      if (keep.length === 0) return null;
      // Space, the joiners and the dotted circle are kept so words can be spaced and joined as written.
      const bytes = await subsetFont(subsetter!, source, [...keep, 0x20, 0xa0, 0x200c, 0x200d, 0x25cc]);
      const data = fresh(await doc.embedFont(bytes));
      data.kit = (data.pdf as any).embedder.font;
      data.unitsPerEm = data.kit.unitsPerEm;
      data.scale = scale;
      data.known = new Map<number, number>();
      for (const cp of data.kit.characterSet as number[]) { const id = data.kit.glyphForCodePoint(cp).id; if (!data.known.has(id)) data.known.set(id, cp); }
      if (shaped) data.hb = shaper!.font(bytes);
      stored.push(data);
      return data;
    };
    const loadWide = async () => {
      const made = {} as Record<Style, FontData>;
      const styles = STYLES.filter((style) => style === "regular" || used[style].size > 0);
      for (const style of styles) made[style] = (await embed(WIDE_FONT_FILES[style], style === "regular" ? everything : used[style], false)) ?? base[style];
      for (const style of STYLES) base[style] = made[style] ?? made.regular;
    };
    if (wide) await loadWide();
    // Chinese characters take the Japanese font in a document that holds kana, and the Chinese font otherwise.
    const files: ScriptFont[] = [];
    if (writings.has("arabic")) files.push("arabic");
    if (writings.has("hebrew")) files.push("hebrew");
    if (writings.has("devanagari")) files.push("devanagari");
    if (writings.has("kana")) files.push("japanese");
    if (writings.has("han")) files.push("chinese");
    if (writings.has("hangul")) files.push("korean");
    if (writings.has("han") || writings.has("kana") || writings.has("hangul")) for (const f of ["chinese", "japanese", "korean"] as ScriptFont[]) if (!files.includes(f)) files.push(f);
    if (writings.has("symbol")) files.push("symbols", "math");
    if (writings.has("emoji") || writings.has("symbol")) files.push("emoji");
    const extra: Array<{ regular: FontData; bold: FontData | null }> = [];
    const covered = new Set<number>();
    for (const name of files) {
      const spec = SCRIPT_FONT_FILES[name];
      const wanted = [...everything].filter((cp) => !covered.has(cp) && (FONT_WRITINGS[name].includes(writingOf(cp)!) || (name === "chinese" && writingOf(cp) === "symbol" && writings.has("han"))));
      if (wanted.length === 0) continue;
      const regular = await embed(spec.regular, wanted, spec.shaped, spec.scale);
      if (!regular) continue;
      const boldWanted = [...new Set([...used.bold, ...used.boldItalic])].filter((cp) => has(regular, cp));
      const bold = spec.bold && boldWanted.length ? await embed(spec.bold, boldWanted, spec.shaped, spec.scale) : null;
      for (const cp of wanted) if (has(regular, cp)) covered.add(cp);
      extra.push({ regular, bold });
    }
    const build = () => {
      for (const style of STYLES) {
        chains[style] = [{ data: base[style], outline: false }, ...extra.map((e) => (isBold(style) ? (e.bold ? { data: e.bold, outline: false } : { data: e.regular, outline: true }) : { data: e.regular, outline: false }))];
      }
    };
    build();
    // A symbol outside every script font may still be in the wide font.
    if (!wide && needs((cp, style) => !chains[style].some((f) => has(f.data, cp)))) { await loadWide(); wide = true; build(); }
  } catch {
    // Whatever stopped a font or the shaper from loading, the document cannot be drawn as written.
    return { ok: false, error: { code: "processing_failed", message: new FontUnavailable().message } };
  }

  const fontKeys = new WeakMap<PDFPage, Map<PDFFont, PDFName>>();
  const keyFor = (page: PDFPage, font: PDFFont) => {
    let keys = fontKeys.get(page);
    if (!keys) { keys = new Map(); fontKeys.set(page, keys); }
    let key = keys.get(font);
    if (!key) { key = page.node.newFontDictionary(font.name, font.ref); keys.set(font, key); }
    return key;
  };
  const widths = new Map<string, number>();

  return {
    wide: stored.length > 0,
    missing(text, style) {
      const chain = chains[style], faces = facesFor(chain, text), out = new Set<string>();
      for (let i = 0; i < text.length; ) { const n = text.codePointAt(i)! > 0xffff ? 2 : 1; if (faces[i] === -1) out.add(text.slice(i, i + n)); i += n; }
      return [...out];
    },
    width(text, style, size) {
      const key = style + "\u0000" + text;
      let w = widths.get(key);
      if (w === undefined) {
        const chain = chains[style], faces = facesFor(chain, text);
        w = 0;
        for (let i = 0; i < text.length; ) {
          let j = i + 1;
          while (j < text.length && faces[j] === faces[i]) j++;
          const f = faces[i];
          if (f === -1) w += shapeToken(chain[0], "?", false).width * Array.from(text.slice(i, j)).length;
          else if (f >= 0) for (const t of tokens(text.slice(i, j))) w += shapeToken(chain[f], t, hasRtl(t)).width;
          i = j;
        }
        if (widths.size > 50000) widths.clear();
        widths.set(key, w);
      }
      return w * size;
    },
    draw(page, pieces, x, y, base) {
      const text = pieces.map((p) => p.text).join("");
      if (!text) return;
      const pieceAt = new Int32Array(text.length), faceAt = new Int16Array(text.length);
      let at = 0;
      pieces.forEach((p, index) => { const faces = facesFor(chains[p.style], p.text); for (let i = 0; i < p.text.length; i++) { pieceAt[at + i] = index; faceAt[at + i] = faces[i]; } at += p.text.length; });
      const { order, levels } = visualOrder(text, base);
      const ops: PDFOperator[] = [lib.pushGraphicsState(), lib.beginText()];
      let pen = x, color: Color | undefined, outlined = false;
      const emit = (lo: number, hi: number) => {
        const piece = pieces[pieceAt[lo]], face = chains[piece.style][faceAt[lo]], rtl = (levels[lo] & 1) === 1;
        const data = face.data;
        if (piece.color !== color) { color = piece.color; ops.push(lib.setFillingColor(color), lib.setStrokingColor(color)); }
        if (face.outline !== outlined) { outlined = face.outline; ops.push(lib.setTextRenderingMode(outlined ? lib.TextRenderingMode.FillAndOutline : lib.TextRenderingMode.Fill)); }
        if (outlined) ops.push(lib.setLineWidth(piece.size * 0.035));
        ops.push(lib.setFontAndSize(keyFor(page, data.pdf), piece.size * data.scale));
        const list = tokens(text.slice(lo, hi + 1));
        if (rtl) list.reverse();
        for (const token of list) {
          const shaped = shapeToken(face, token, rtl);
          if (token.trim()) {
            if (shaped.plain !== undefined) ops.push(lib.setTextMatrix(1, 0, 0, 1, pen, y), lib.showText(data.pdf.encodeText(shaped.plain)));
            else for (const c of shaped.chunks!) {
              if (c.open !== undefined) ops.push(lib.PDFOperator.of("BDC" as any, [lib.PDFName.of("Span"), doc.context.obj({ ActualText: lib.PDFHexString.fromText(c.open) }) as any]));
              ops.push(lib.setTextMatrix(1, 0, 0, 1, pen + c.x * piece.size, y + c.y * piece.size), lib.showText(lib.PDFHexString.of(c.hex)));
              if (c.close) ops.push(lib.PDFOperator.of("EMC" as any));
            }
          }
          pen += shaped.width * piece.size;
        }
      };
      let lo = -1, hi = -1, last = -1;
      for (const i of order) {
        if (faceAt[i] < 0) continue;
        const joins = last >= 0 && Math.abs(i - last) === 1 && pieceAt[i] === pieceAt[last] && faceAt[i] === faceAt[last] && levels[i] === levels[last];
        if (!joins) { if (lo >= 0) emit(lo, hi); lo = hi = i; } else { lo = Math.min(lo, i); hi = Math.max(hi, i); }
        last = i;
      }
      if (lo >= 0) emit(lo, hi);
      ops.push(lib.endText(), lib.popGraphicsState());
      page.pushOperators(...ops);
    },
    finish() {
      for (const data of stored) {
        if (data.added.size === 0) continue;
        // pdf-lib lists widths and copy-text only for glyphs a single character maps to; joined forms are added here.
        const embedder = (data.pdf as any).embedder;
        const byId = new Map<number, any>();
        for (const g of embedder.glyphCache.access()) byId.set(g.id, g);
        for (const [id, g] of data.added) if (!byId.has(id)) byId.set(id, g);
        const merged = [...byId.values()].sort((a, b) => a.id - b.id);
        embedder.glyphCache = { access: () => merged, invalidate() {} };
      }
    },
  };
}
