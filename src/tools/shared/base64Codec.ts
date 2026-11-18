import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

const STANDARD = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const URL_SAFE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export type Base64Variant = "standard" | "url-safe";
export interface Base64EncodeOptions { variant: Base64Variant }

/** Encodes text as UTF-8 bytes, then Base64. URL-safe output uses - and _ and drops padding. */
export function encodeUtf8Base64(input: string, variant: Base64Variant = "standard"): string {
  const alphabet = variant === "url-safe" ? URL_SAFE : STANDARD;
  const bytes = new TextEncoder().encode(input);
  let output = "";
  for (let offset = 0; offset < bytes.length; offset += 3) {
    const first = bytes[offset] ?? 0;
    const second = bytes[offset + 1] ?? 0;
    const third = bytes[offset + 2] ?? 0;
    const triplet = (first << 16) | (second << 8) | third;
    output += alphabet[(triplet >> 18) & 63];
    output += alphabet[(triplet >> 12) & 63];
    if (offset + 1 < bytes.length) output += alphabet[(triplet >> 6) & 63];
    else if (variant === "standard") output += "=";
    if (offset + 2 < bytes.length) output += alphabet[triplet & 63];
    else if (variant === "standard") output += "=";
  }
  return output;
}

export class Base64DecodeError extends Error {}

/** Decodes standard or URL-safe Base64 (whitespace ignored, padding optional) into UTF-8 text. */
export function decodeUtf8Base64(input: string): string {
  const compact = input.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(compact)) throw new Base64DecodeError("Base64 may only contain letters, digits, + / - _ and trailing =.");
  if (/[+/]/.test(compact) && /[-_]/.test(compact)) throw new Base64DecodeError("This mixes standard and URL-safe Base64 characters.");
  const body = compact.replace(/=+$/, "");
  const padding = compact.length - body.length;
  if (body.length % 4 === 1) throw new Base64DecodeError("Base64 length is invalid. Part of the text may be missing.");
  if (padding > 0 && (body.length + padding) % 4 !== 0) throw new Base64DecodeError("Base64 padding is invalid.");
  const bytes = new Uint8Array(Math.floor((body.length * 3) / 4));
  let byteIndex = 0;
  for (let offset = 0; offset < body.length; offset += 4) {
    const chunk = body.slice(offset, offset + 4);
    const values = Array.from(chunk, (character) => {
      const normalized = character === "-" ? "+" : character === "_" ? "/" : character;
      return STANDARD.indexOf(normalized);
    });
    const [a = 0, b = 0, c = 0, d = 0] = values;
    const triplet = (a << 18) | (b << 12) | (c << 6) | d;
    bytes[byteIndex++] = (triplet >> 16) & 255;
    if (chunk.length > 2) bytes[byteIndex++] = (triplet >> 8) & 255;
    if (chunk.length > 3) bytes[byteIndex++] = triplet & 255;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, byteIndex));
  } catch {
    throw new Base64DecodeError("This Base64 decodes to binary data, not UTF-8 text.");
  }
}

export async function runBase64Codec(
  input: string,
  mode: "encode" | "decode",
  variant: Base64Variant,
  ctx: EngineContext,
): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(25, mode === "encode" ? "Encoding text" : "Decoding Base64");
    let output: string;
    try {
      output = mode === "encode" ? encodeUtf8Base64(input, variant) : decodeUtf8Base64(input);
    } catch (error) {
      if (error instanceof Base64DecodeError) return { ok: false, error: { code: "invalid_input", message: error.message } };
      throw error;
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, mode === "encode" ? "Text encoded" : "Base64 decoded");
    const size = (value: string) => new TextEncoder().encode(value).byteLength;
    return {
      ok: true,
      data: output,
      stats: { bytesIn: size(input), bytesOut: size(output), itemsIn: 1, itemsOut: 1, note: "Base64 is an encoding, not encryption. Anyone can decode it." },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Base64 processing was cancelled." } };
    ctx.logger.error("base64 codec failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not process this text. Please try again." } };
  }
}
