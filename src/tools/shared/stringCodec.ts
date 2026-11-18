import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type StringCodecMode = "escape" | "unescape";

export function escapeString(input: string): string {
  return input
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t")
    .replace(/\f/g, "\\f")
    .replace(/[\x00-\x1f]/g, (character) => `\\x${character.charCodeAt(0).toString(16).padStart(2, "0")}`);
}

export function unescapeString(input: string): string {
  let output = "";
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character !== "\\") {
      output += character ?? "";
      continue;
    }

    const escaped = input[index + 1];
    if (escaped === undefined) throw new Error("The text ends with an incomplete escape.");
    const simpleEscapes: Record<string, string> = {
      "\\": "\\",
      '"': '"',
      n: "\n",
      r: "\r",
      t: "\t",
      f: "\f",
      b: "\b",
    };
    const simple = simpleEscapes[escaped];
    if (simple !== undefined) {
      output += simple;
      index += 1;
      continue;
    }

    if (escaped === "x" || escaped === "u") {
      const digits = escaped === "x" ? 2 : 4;
      const code = input.slice(index + 2, index + 2 + digits);
      if (code.length !== digits || !/^[\da-fA-F]+$/.test(code)) {
        throw new Error(`The \\${escaped} escape must be followed by ${digits} hexadecimal digits.`);
      }
      output += String.fromCharCode(Number.parseInt(code, 16));
      index += 1 + digits;
      continue;
    }

    throw new Error(`The escape \\${escaped} is not supported.`);
  }
  return output;
}

export async function runStringCodec(
  input: string,
  mode: StringCodecMode,
  ctx: EngineContext,
): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(25, mode === "escape" ? "Escaping special characters" : "Decoding escape sequences");
    let output: string;
    try {
      output = mode === "escape" ? escapeString(input) : unescapeString(input);
    } catch (error) {
      return {
        ok: false,
        error: {
          code: "invalid_input",
          message: error instanceof Error ? error.message : "Check the escape sequences and try again.",
        },
      };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, mode === "escape" ? "Text escaped" : "Text unescaped");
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
      return { ok: false, error: { code: "cancelled", message: "Text processing was cancelled." } };
    }
    ctx.logger.error("string codec failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not process this text. Please try again." } };
  }
}