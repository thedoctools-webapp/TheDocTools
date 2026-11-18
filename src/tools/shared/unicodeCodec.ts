import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type UnicodeCodecMode = "escape" | "unescape";

export function escapeUnicode(input: string): string {
  return Array.from(input, (character) => {
    const codePoint = character.codePointAt(0);
    if (codePoint === undefined) return "";
    if (codePoint >= 0x20 && codePoint <= 0x7e) return character;
    if (codePoint <= 0xffff) return `\\u${codePoint.toString(16).padStart(4, "0")}`;
    return `\\u{${codePoint.toString(16)}}`;
  }).join("");
}

export function unescapeUnicode(input: string): string {
  let output = "";
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character !== "\\") {
      output += character ?? "";
      continue;
    }

    const kind = input[index + 1];
    if (kind === undefined) {
      output += "\\";
      continue;
    }
    if (kind === "\\") {
      output += "\\";
      index += 1;
      continue;
    }
    const simpleEscapes: Record<string, string> = { n: "\n", r: "\r", t: "\t" };
    const simple = simpleEscapes[kind];
    if (simple !== undefined) {
      output += simple;
      index += 1;
      continue;
    }

    if (kind !== "u" && kind !== "x") {
      output += `\\${kind}`;
      index += 1;
      continue;
    }

    let digits = "";
    let consumed = 0;
    if (kind === "u" && input[index + 2] === "{") {
      const close = input.indexOf("}", index + 3);
      if (close < 0) throw new Error("A braced Unicode escape is missing its closing brace.");
      digits = input.slice(index + 3, close);
      consumed = close - index;
      if (!/^[\da-fA-F]+$/.test(digits)) throw new Error("A braced Unicode escape must contain hexadecimal digits.");
    } else {
      const length = kind === "u" ? 4 : 2;
      digits = input.slice(index + 2, index + 2 + length);
      consumed = 1 + length;
      if (digits.length !== length || !/^[\da-fA-F]+$/.test(digits)) {
        throw new Error(`The \\${kind} escape must be followed by ${length} hexadecimal digits.`);
      }
    }

    const value = Number.parseInt(digits, 16);
    if (!Number.isInteger(value) || value < 0 || value > 0x10ffff) {
      throw new Error(`The escape \\${kind}${digits} is outside the Unicode code-point range.`);
    }
    output += String.fromCodePoint(value);
    index += consumed;
  }
  return output;
}

export async function runUnicodeCodec(
  input: string,
  mode: UnicodeCodecMode,
  ctx: EngineContext,
): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(25, mode === "escape" ? "Escaping Unicode characters" : "Decoding Unicode escapes");
    let output: string;
    try {
      output = mode === "escape" ? escapeUnicode(input) : unescapeUnicode(input);
    } catch (error) {
      return {
        ok: false,
        error: { code: "invalid_input", message: error instanceof Error ? error.message : "Check the Unicode escape sequences and try again." },
      };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, mode === "escape" ? "Unicode escaped" : "Unicode decoded");
    return {
      ok: true,
      data: output,
      stats: {
        bytesIn: new TextEncoder().encode(input).byteLength,
        bytesOut: new TextEncoder().encode(output).byteLength,
        itemsIn: 1,
        itemsOut: 1,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Unicode processing was cancelled." } };
    }
    ctx.logger.error("unicode codec failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not process this text. Please try again." } };
  }
}