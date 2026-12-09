import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type HtmlEncodeScope = "essential" | "non-ascii";
export interface HtmlEncodeOptions { scope: HtmlEncodeScope }

const ESSENTIAL: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const NAMED: Record<string, string> = Object.create(null);
// Latin-1 names in code point order from U+00A0, so accented letters such as &eacute; decode.
"nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml"
  .split(" ").forEach((name, index) => { NAMED[name] = String.fromCodePoint(0xa0 + index); });
// Greek capitals from U+0391 and small letters from U+03B1; "-" marks a code point with no name.
"Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho - Sigma Tau Upsilon Phi Chi Psi Omega"
  .split(" ").forEach((name, index) => { if (name !== "-") NAMED[name] = String.fromCodePoint(0x391 + index); });
"alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigmaf sigma tau upsilon phi chi psi omega"
  .split(" ").forEach((name, index) => { NAMED[name] = String.fromCodePoint(0x3b1 + index); });
Object.assign(NAMED, {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", trade: "™", hellip: "…", mdash: "\u2014", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
  sbquo: "‚", bdquo: "„", bull: "•", euro: "€", larr: "←", rarr: "→", uarr: "↑", darr: "↓", harr: "↔", hearts: "♥", spades: "♠", clubs: "♣", diams: "♦",
  OElig: "Œ", oelig: "œ", Scaron: "Š", scaron: "š", Yuml: "Ÿ", fnof: "ƒ", circ: "ˆ", tilde: "˜", ensp: "\u2002", emsp: "\u2003", thinsp: "\u2009",
  zwnj: "\u200c", zwj: "\u200d", lrm: "\u200e", rlm: "\u200f", dagger: "†", Dagger: "‡", permil: "‰", lsaquo: "‹", rsaquo: "›", prime: "′", Prime: "″",
  minus: "−", ne: "≠", le: "≤", ge: "≥", asymp: "≈", infin: "∞", sum: "∑", prod: "∏", radic: "√",
});

/** Escapes HTML-special characters; optionally also turns every non-ASCII code point into a numeric entity. */
export function encodeHtmlEntities(input: string, scope: HtmlEncodeScope = "essential"): string {
  let output = "";
  for (const character of input) {
    const essential = ESSENTIAL[character];
    if (essential) output += essential;
    else if (scope === "non-ascii" && (character.codePointAt(0) ?? 0) > 126) output += `&#${character.codePointAt(0)};`;
    else output += character;
  }
  return output;
}

/** Decodes named, decimal and hex entities without parsing markup. Unknown or invalid entities stay as typed. */
export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#[xX][0-9a-fA-F]{1,6}|#[0-9]{1,7}|[A-Za-z][A-Za-z0-9]{1,31});/g, (match, body: string) => {
    if (body.startsWith("#")) {
      const codePoint = body[1] === "x" || body[1] === "X" ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
      if (codePoint === 0 || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) return "\ufffd";
      return String.fromCodePoint(codePoint);
    }
    return NAMED[body] ?? match;
  });
}

export async function runHtmlEntityCodec(
  input: string,
  mode: "encode" | "decode",
  scope: HtmlEncodeScope,
  ctx: EngineContext,
): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(25, mode === "encode" ? "Encoding HTML" : "Decoding entities");
    const output = mode === "encode" ? encodeHtmlEntities(input, scope) : decodeHtmlEntities(input);
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, mode === "encode" ? "HTML encoded" : "Entities decoded");
    const size = (value: string) => new TextEncoder().encode(value).byteLength;
    return { ok: true, data: output, stats: { bytesIn: size(input), bytesOut: size(output), itemsIn: 1, itemsOut: 1 } };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "HTML entity processing was cancelled." } };
    ctx.logger.error("html entity codec failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not process this text. Please try again." } };
  }
}
