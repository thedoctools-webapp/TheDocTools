import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type CaseMode = "uppercase" | "lowercase" | "title" | "sentence" | "alternating" | "inverse";

export function convertCase(input: string, mode: CaseMode): string {
  switch (mode) {
    case "uppercase": return input.toUpperCase();
    case "lowercase": return input.toLowerCase();
    case "title": return input.replace(/[\p{L}\p{N}_]\S*/gu, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
    case "sentence": return input.toLowerCase().replace(/(^\s*|[.!?]\s+)([\p{L}\p{N}_])/gu, (_match, prefix: string, character: string) => prefix + character.toUpperCase());
    case "alternating": return Array.from(input, (character, index) => index % 2 === 0 ? character.toLowerCase() : character.toUpperCase()).join("");
    case "inverse": return Array.from(input, (character) => character === character.toUpperCase() ? character.toLowerCase() : character.toUpperCase()).join("");
  }
}

export async function run(input: string, options: { mode: CaseMode }, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const data = convertCase(input, options.mode);
    ctx.onProgress(100, "Conversion ready");
    return { ok: true, data, stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(data).byteLength, itemsIn: 1, itemsOut: 1 } };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "Conversion was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not convert this text." } };
  }
}