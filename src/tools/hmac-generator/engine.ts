import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export type HmacHash = "SHA-256" | "SHA-384" | "SHA-512" | "SHA-1";
export interface HmacOptions { key: string; hash: HmacHash }
export const HMAC_HASHES: readonly HmacHash[] = ["SHA-256", "SHA-384", "SHA-512", "SHA-1"];

/** HMAC of the UTF-8 message with the UTF-8 key, as lower-case hex. Uses the browser's Web Crypto. */
export async function hmacHex(message: string, options: HmacOptions): Promise<string> {
  if (!options.key) throw new InvalidTextInput("Enter the secret key. An HMAC cannot be made without one.");
  if (!HMAC_HASHES.includes(options.hash)) throw new InvalidTextInput("Choose a supported hash.");
  const encoder = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey("raw", encoder.encode(options.key), { name: "HMAC", hash: options.hash }, false, ["sign"]);
  const signature = await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function run(input: string, options: HmacOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => hmacHex(text, { key: options?.key ?? "", hash: options?.hash ?? "SHA-256" }), ctx, { working: "Computing HMAC", done: "HMAC ready", failed: "HMAC generation" });
}
