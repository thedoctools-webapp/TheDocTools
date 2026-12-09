import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

/** Letters that have no accent to strip, written the way they are usually romanised. */
const PLAIN_LETTERS: Record<string, string> = { ß: "ss", ẞ: "SS", æ: "ae", Æ: "AE", œ: "oe", Œ: "OE", ø: "o", Ø: "O", đ: "d", Đ: "D", ł: "l", Ł: "L", þ: "th", Þ: "Th", ð: "d", Ð: "D", ı: "i" };

export function slugifyLine(text: string): string {
  return text
    .replace(/[ßẞæÆœŒøØđĐłŁþÞðÐı]/g, (ch) => PLAIN_LETTERS[ch])
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export async function run(_input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(30, "Preparing slugs");
    const output = _input.split("\n").map(slugifyLine).join("\n");
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, "Slugs ready");
    return {
      ok: true,
      data: output,
      stats: {
        bytesIn: new TextEncoder().encode(_input).byteLength,
        bytesOut: new TextEncoder().encode(output).byteLength,
        itemsIn: _input.split("\n").length,
        itemsOut: output.split("\n").filter(Boolean).length,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Slug conversion was cancelled." } };
    }
    ctx.logger.error("slugify text failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not create slugs from this text. Please try again." } };
  }
}