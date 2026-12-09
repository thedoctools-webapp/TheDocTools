import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { bytesToBase64Url, bytesToHex, secureBytes, type RandomBytes } from "../shared/randomBytesText";

export type TokenFormat = "hex" | "base64url";
export interface TokenOptions { bytes: number; format: TokenFormat; count: number }
/** 16 bytes (128 bits) is the smallest size that still counts as a secure token. */
export const MIN_TOKEN_BYTES = 16;
export const MAX_TOKEN_BYTES = 512;
export const MAX_TOKEN_COUNT = 50;

export function generateTokens(options: TokenOptions, random: RandomBytes = secureBytes): string {
  const { bytes, count, format } = options;
  if (!Number.isInteger(bytes) || bytes < MIN_TOKEN_BYTES || bytes > MAX_TOKEN_BYTES) throw new InvalidTextInput(`Token size must be a whole number from ${MIN_TOKEN_BYTES} to ${MAX_TOKEN_BYTES} bytes.`);
  if (!Number.isInteger(count) || count < 1 || count > MAX_TOKEN_COUNT) throw new InvalidTextInput(`Choose between 1 and ${MAX_TOKEN_COUNT} tokens.`);
  if (format !== "hex" && format !== "base64url") throw new InvalidTextInput("Choose a token format.");
  const write = format === "hex" ? bytesToHex : bytesToBase64Url;
  return Array.from({ length: count }, () => write(random(bytes))).join("\n");
}

export function run(_input: string, options: TokenOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => generateTokens(options), ctx, { working: "Generating tokens", done: "Tokens generated", failed: "Token generation" });
}
