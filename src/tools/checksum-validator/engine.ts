import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { md5 } from "../md5-generator/engine";

export interface ChecksumOptions { expected: string }

const BY_LENGTH: Record<number, string> = { 32: "MD5", 40: "SHA-1", 64: "SHA-256", 128: "SHA-512" };

async function sha(name: "SHA-1" | "SHA-256" | "SHA-512", bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(name, bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Reads a pasted checksum: spaces, colons and letter case are ignored. */
export function readExpectedChecksum(expected: string): { algorithm: string; hex: string } | null {
  const hex = expected.replace(/[\s:]/g, "").toLowerCase();
  if (!hex) return null;
  if (!/^[0-9a-f]+$/.test(hex)) throw new InvalidTextInput("The expected checksum may only contain the digits 0-9 and the letters a-f.");
  const algorithm = BY_LENGTH[hex.length];
  if (!algorithm) throw new InvalidTextInput(`The expected checksum has ${hex.length} characters. MD5 has 32, SHA-1 has 40, SHA-256 has 64 and SHA-512 has 128.`);
  return { algorithm, hex };
}

export async function checksumReport(input: string, options: ChecksumOptions): Promise<string> {
  const expected = readExpectedChecksum(options.expected ?? "");
  const bytes = new Uint8Array(new TextEncoder().encode(input));
  const sums: Record<string, string> = {
    MD5: md5(input),
    "SHA-1": await sha("SHA-1", bytes),
    "SHA-256": await sha("SHA-256", bytes),
    "SHA-512": await sha("SHA-512", bytes),
  };
  const lines = Object.entries(sums).map(([name, hex]) => `${name}: ${hex}`);
  lines.push("", `Text size: ${bytes.byteLength} bytes (UTF-8)`);
  if (!expected) return lines.join("\n");
  const verdict = sums[expected.algorithm] === expected.hex
    ? `Result: MATCH (${expected.algorithm})`
    : `Result: NO MATCH (compared as ${expected.algorithm})`;
  return [verdict, "", ...lines].join("\n");
}

export function run(input: string, options: ChecksumOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => checksumReport(text, options), ctx, { working: "Computing checksums", done: "Checksums ready", failed: "Checksum" });
}
