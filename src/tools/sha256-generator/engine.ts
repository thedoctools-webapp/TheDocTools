import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type Sha256Options = Record<string, never>;

export async function run(input: string, _options: Sha256Options, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, "Preparing text");
    const bytes = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    throwIfAborted(ctx.signal);
    const output = Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
    ctx.onProgress(100, "Digest ready");

    return {
      ok: true,
      data: output,
      stats: { bytesIn: bytes.byteLength, bytesOut: output.length, itemsIn: 1, itemsOut: 1, note: "SHA-256 digest" },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Cancelled. No digest was produced." } };
    }
    ctx.logger.error("sha256-generator failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not generate the digest. Please try again." } };
  }
}