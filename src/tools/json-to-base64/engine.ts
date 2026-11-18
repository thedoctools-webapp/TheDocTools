import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";
import { parseJsonText } from "../shared/jsonText";

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function encodeUtf8Base64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let output = "";

  for (let offset = 0; offset < bytes.length; offset += 3) {
    const first = bytes[offset];
    if (first === undefined) break;
    const second = bytes[offset + 1] ?? 0;
    const third = bytes[offset + 2] ?? 0;
    const triplet = (first << 16) | (second << 8) | third;

    output += BASE64[(triplet >> 18) & 63] ?? "";
    output += BASE64[(triplet >> 12) & 63] ?? "";
    output += offset + 1 < bytes.length ? BASE64[(triplet >> 6) & 63] ?? "" : "=";
    output += offset + 2 < bytes.length ? BASE64[triplet & 63] ?? "" : "=";
  }

  return output;
}

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(20, "Validating JSON");
    const parsed = parseJsonText(input);
    if (!parsed.ok) {
      return { ok: false, error: { code: "invalid_input", message: "Invalid JSON. Check the syntax and try again." } };
    }

    throwIfAborted(ctx.signal);
    const output = encodeUtf8Base64(input);
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, "JSON encoded as Base64");
    return {
      ok: true,
      data: output,
      stats: {
        bytesIn: new TextEncoder().encode(input).byteLength,
        bytesOut: output.length,
        itemsIn: 1,
        itemsOut: 1,
        note: "Encoded as UTF-8 Base64. Base64 is not encryption.",
      },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Base64 encoding was cancelled." } };
    }
    ctx.logger.error("json-to-base64 failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not encode this JSON. Please try again." } };
  }
}