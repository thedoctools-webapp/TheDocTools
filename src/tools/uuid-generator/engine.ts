import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface UuidOptions { count: number; uppercase: boolean }
export const MAX_UUIDS = 100;

/** RFC 9562 version 4 UUID from 16 secure random bytes. */
export function uuidFromBytes(bytes: Uint8Array): string {
  const b = Uint8Array.from(bytes.subarray(0, 16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function generateUuids(options: UuidOptions, randomBytes: (n: number) => Uint8Array): string {
  const { count } = options;
  if (!Number.isInteger(count) || count < 1 || count > MAX_UUIDS) throw new InvalidTextInput(`Choose between 1 and ${MAX_UUIDS} UUIDs.`);
  const list = Array.from({ length: count }, () => uuidFromBytes(randomBytes(16)));
  return (options.uppercase ? list.map((u) => u.toUpperCase()) : list).join("\n");
}

const secureBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export function run(_input: string, options: UuidOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => generateUuids(options, secureBytes), ctx, { working: "Generating UUIDs", done: "UUIDs generated", failed: "UUID generation" });
}
