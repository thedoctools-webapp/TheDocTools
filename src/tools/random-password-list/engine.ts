import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { DEFAULT_PASSWORD_OPTIONS, generateRandomPassword } from "../password-generator/engine";

export interface PasswordListOptions { count: number; length: number }
export const MAX_LIST_COUNT = 100;
export const MIN_LIST_LENGTH = 8;
export const MAX_LIST_LENGTH = 128;

/** Every password holds at least one upper-case letter, lower-case letter, digit and symbol. */
export function generatePasswordList(options: PasswordListOptions, source: Pick<Crypto, "getRandomValues"> = globalThis.crypto): string {
  const { count, length } = options;
  if (!Number.isInteger(count) || count < 1 || count > MAX_LIST_COUNT) throw new InvalidTextInput(`Choose between 1 and ${MAX_LIST_COUNT} passwords.`);
  if (!Number.isInteger(length) || length < MIN_LIST_LENGTH || length > MAX_LIST_LENGTH) throw new InvalidTextInput(`Password length must be a whole number from ${MIN_LIST_LENGTH} to ${MAX_LIST_LENGTH}.`);
  const settings = { ...DEFAULT_PASSWORD_OPTIONS, mode: "bulk" as const, length, uppercase: true, lowercase: true, numbers: true, symbols: true };
  return Array.from({ length: count }, () => generateRandomPassword(settings, source)).join("\n");
}

export function run(_input: string, options: PasswordListOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => generatePasswordList(options), ctx, { working: "Generating passwords", done: "Password list ready", failed: "Password generation" });
}
