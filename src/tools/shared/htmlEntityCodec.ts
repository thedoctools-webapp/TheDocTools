import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type HtmlEncodeScope = "essential" | "non-ascii";
export interface HtmlEncodeOptions { scope: HtmlEncodeScope }

const ESSENTIAL: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", copy: "©", reg: "®", trade: "™",
  hellip: "…", mdash: "\u2014", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•",
  middot: "·", euro: "€", pound: "£", yen: "¥", cent: "¢", sect: "§", deg: "°", plusmn: "±", times: "×",
  divide: "÷", laquo: "«", raquo: "»", para: "¶", iexcl: "¡", iquest: "¿", shy: "\u00ad", micro: "µ",
  frac12: "½", frac14: "¼", frac34: "¾", larr: "←", rarr: "→", uarr: "↑", darr: "↓", hearts: "♥",
};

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
