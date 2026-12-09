import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { bytesToBase64, bytesToHex, secureBytes, type RandomBytes } from "../shared/randomBytesText";

export interface SaltOptions { bytes: number }
export const MIN_SALT_BYTES = 8;
export const MAX_SALT_BYTES = 256;

export function generateSalt(options: SaltOptions, random: RandomBytes = secureBytes): string {
  const { bytes } = options;
  if (!Number.isInteger(bytes) || bytes < MIN_SALT_BYTES || bytes > MAX_SALT_BYTES) throw new InvalidTextInput(`Salt length must be a whole number from ${MIN_SALT_BYTES} to ${MAX_SALT_BYTES} bytes.`);
  const salt = random(bytes);
  return `Length: ${bytes} bytes\n\nHex:\n${bytesToHex(salt)}\n\nBase64:\n${bytesToBase64(salt)}`;
}

export function run(_input: string, options: SaltOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => generateSalt(options), ctx, { working: "Generating salt", done: "Salt generated", failed: "Salt generation" });
}
