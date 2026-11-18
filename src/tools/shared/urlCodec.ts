import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type UrlCodecMode = "encode" | "decode";

export async function runUrlCodec(
  input: string,
  mode: UrlCodecMode,
  ctx: EngineContext,
): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(25, mode === "encode" ? "Encoding text" : "Decoding text");
    let output: string;
    try {
      output = mode === "encode" ? encodeURIComponent(input) : decodeURIComponent(input);
    } catch {
      return {
        ok: false,
        error: { code: "invalid_input", message: "This text contains invalid URL encoding. Check each percent escape and try again." },
      };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, mode === "encode" ? "Text encoded" : "Text decoded");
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
      return { ok: false, error: { code: "cancelled", message: "URL processing was cancelled." } };
    }
    ctx.logger.error("url codec failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not process this text. Please try again." } };
  }
}