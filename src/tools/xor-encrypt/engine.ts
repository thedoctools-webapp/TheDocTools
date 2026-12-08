import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface XorOptions { direction: "encrypt" | "decrypt"; key: string }

function hexBytes(input: string): Uint8Array {
  const digits = input.replace(/\s+/g, "");
  if (!digits) throw new InvalidTextInput("Paste the hex result to decrypt.");
  const bad = digits.match(/[^0-9a-f]/i);
  if (bad) throw new InvalidTextInput(`"${bad[0]}" is not a hex digit. To decrypt, paste the hex produced by Encrypt.`);
  if (digits.length % 2 !== 0) throw new InvalidTextInput(`Hex needs two digits per byte, but there are ${digits.length} digits. Check for a missing digit.`);
  return Uint8Array.from({ length: digits.length / 2 }, (_, i) => parseInt(digits.slice(i * 2, i * 2 + 2), 16));
}

/** XORs UTF-8 text with a repeating UTF-8 key. Encrypt writes hex; decrypt reads that hex back to the exact text. */
export function xorCipher(input: string, options: XorOptions): string {
  const key = new TextEncoder().encode(options.key ?? "");
  if (!key.length) throw new InvalidTextInput("Enter a key. The same key is needed to decrypt.");
  if (options.direction === "decrypt") {
    const bytes = hexBytes(input).map((byte, i) => byte ^ key[i % key.length]);
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new InvalidTextInput("This does not decrypt to readable text with that key. Check the key and that the hex was copied in full.");
    }
  }
  return Array.from(new TextEncoder().encode(input), (byte, i) => (byte ^ key[i % key.length]).toString(16).padStart(2, "0")).join(" ");
}

export function run(input: string, options: XorOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => xorCipher(text, { direction: options?.direction === "decrypt" ? "decrypt" : "encrypt", key: options?.key ?? "" }), ctx, { working: "Applying XOR", done: "XOR applied", failed: "XOR cipher" });
}
