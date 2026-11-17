import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type PasswordMode = "random" | "passphrase" | "bulk";
export interface PasswordOptions {
  mode: PasswordMode;
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  wordCount: number;
  separator: string;
  bulkCount: number;
}

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  mode: "random",
  length: 16,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  wordCount: 4,
  separator: "-",
  bulkCount: 10,
};

const CHARACTER_GROUPS = {
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  numbers: "0123456789",
  symbols: "!@#$%^&*()_+-=[]{}|;:,.<>?",
} as const;

/** Select random indexes without modulo bias, including injectable randomness for tests. */
export function secureRandomIndices(
  count: number,
  upperBound: number,
  source: Pick<Crypto, "getRandomValues"> = globalThis.crypto,
): number[] {
  if (!Number.isSafeInteger(count) || count < 0) throw new Error("Invalid random count.");
  if (!Number.isSafeInteger(upperBound) || upperBound < 1 || upperBound > 0x1_0000_0000) throw new Error("Invalid random range.");

  const results: number[] = [];
  const range = 0x1_0000_0000;
  const limit = Math.floor(range / upperBound) * upperBound;
  while (results.length < count) {
    const remaining = count - results.length;
    const samples = new Uint32Array(Math.min(8192, Math.max(16, remaining * 2)));
    source.getRandomValues(samples);
    for (const sample of samples) {
      if (sample < limit) results.push(sample % upperBound);
      if (results.length === count) break;
    }
  }
  return results;
}

function shuffleCharacters(chars: string[], source: Pick<Crypto, "getRandomValues">): string[] {
  const values = [...chars];
  for (let index = values.length - 1; index > 0; index--) {
    const swap = secureRandomIndices(1, index + 1, source)[0];
    [values[index], values[swap]] = [values[swap], values[index]];
  }
  return values;
}

function generateRandomPassword(options: PasswordOptions, source: Pick<Crypto, "getRandomValues">): string {
  const groups = [
    options.uppercase ? CHARACTER_GROUPS.uppercase : "",
    options.lowercase ? CHARACTER_GROUPS.lowercase : "",
    options.numbers ? CHARACTER_GROUPS.numbers : "",
    options.symbols ? CHARACTER_GROUPS.symbols : "",
  ].filter((group) => group.length > 0);
  if (groups.length === 0) throw new Error("Select at least one character type.");

  const characters = groups.map((group) => group[secureRandomIndices(1, group.length, source)[0]]);
  const pool = groups.join("");
  for (const index of secureRandomIndices(options.length - groups.length, pool.length, source)) characters.push(pool[index]);
  return shuffleCharacters(characters, source).join("");
}

async function generatePassphrase(options: PasswordOptions, source: Pick<Crypto, "getRandomValues">): Promise<string> {
  const { DICEWARE_WORDS } = await import("./words");
  const words = secureRandomIndices(options.wordCount, DICEWARE_WORDS.length, source).map((index) => DICEWARE_WORDS[index]);
  return words.join(options.separator);
}

export function validatePasswordOptions(options: PasswordOptions): string | null {
  if (!options || typeof options !== "object") return "Choose password options before generating.";
  if (!["random", "passphrase", "bulk"].includes(options.mode)) return "Choose a password generation mode.";
  if (options.mode === "random" && (!Number.isInteger(options.length) || options.length < 4 || options.length > 128)) return "Random password length must be from 4 to 128 characters.";
  if (options.mode === "bulk" && (!Number.isInteger(options.length) || options.length < 8 || options.length > 64)) return "Bulk password length must be from 8 to 64 characters.";
  if (options.mode === "passphrase" && (!Number.isInteger(options.wordCount) || options.wordCount < 3 || options.wordCount > 8)) return "Choose from 3 to 8 words.";
  if (options.mode === "passphrase" && (typeof options.separator !== "string" || options.separator.length > 16)) return "The word separator must be 16 characters or fewer.";
  if (options.mode === "bulk" && (!Number.isInteger(options.bulkCount) || options.bulkCount < 5 || options.bulkCount > 50 || options.bulkCount % 5 !== 0)) return "Choose 5 to 50 passwords in steps of 5.";
  if (options.mode === "random" && ![options.uppercase, options.lowercase, options.numbers, options.symbols].some(Boolean)) return "Select at least one character type.";
  if (options.mode === "bulk" && ![options.uppercase, options.lowercase, options.numbers, options.symbols].some(Boolean)) return "Select at least one character type.";
  if (options.mode === "bulk" && options.length < [options.uppercase, options.lowercase, options.numbers, options.symbols].filter(Boolean).length) return "Password length must fit at least one character from every selected set.";
  if (options.mode === "random" && options.length < [options.uppercase, options.lowercase, options.numbers, options.symbols].filter(Boolean).length) return "Password length must fit at least one character from every selected set.";
  return null;
}

export async function run(_input: string, options: PasswordOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  const invalid = validatePasswordOptions(options);
  if (invalid) return { ok: false, error: { code: "invalid_input", message: invalid } };

  try {
    throwIfAborted(ctx.signal);
    const source = globalThis.crypto;
    if (!source || typeof source.getRandomValues !== "function") {
      return { ok: false, error: { code: "processing_failed", message: "Secure random generation is unavailable in this browser." } };
    }

    if (options.mode === "passphrase") {
      ctx.onProgress(50, "Selecting Diceware words");
      const output = await generatePassphrase(options, source);
      throwIfAborted(ctx.signal);
      ctx.onProgress(100, "Passphrase ready");
      return { ok: true, data: output, stats: { bytesIn: 0, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: 0, itemsOut: 1, note: `${options.wordCount} Diceware words` } };
    }

    const count = options.mode === "bulk" ? options.bulkCount : 1;
    const results: string[] = [];
    for (let index = 0; index < count; index++) {
      throwIfAborted(ctx.signal);
      results.push(generateRandomPassword(options, source));
      ctx.onProgress(Math.round(((index + 1) / count) * 95), options.mode === "bulk" ? `Generating ${index + 1} of ${count}` : "Generating password");
    }
    throwIfAborted(ctx.signal);
    const output = results.join("\n");
    ctx.onProgress(100, options.mode === "bulk" ? "Password list ready" : "Password ready");
    return {
      ok: true,
      data: output,
      stats: { bytesIn: 0, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: 0, itemsOut: count, note: options.mode === "bulk" ? `${count} passwords` : `${options.length} characters` },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. No passwords were generated." } };
    ctx.logger.error("password-generator failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Secure passwords could not be generated. Please try again." } };
  }
}