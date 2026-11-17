// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PASSWORD_OPTIONS,
  run,
  secureRandomIndices,
  validatePasswordOptions,
  type PasswordOptions,
} from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal, progress: number[] = []) => ({
  signal,
  logger: silentLogger,
  onProgress: (value: number) => progress.push(value),
});

function fixedCrypto(values: number[]) {
  let cursor = 0;
  return {
    getRandomValues<T extends ArrayBufferView>(array: T): T {
      const target = array as unknown as Uint32Array;
      for (let index = 0; index < target.length; index++) target[index] = values[cursor++ % values.length];
      return array;
    },
  };
}

describe("password-generator engine", () => {
  it("uses unbiased rejection sampling when the 32-bit range is not divisible", () => {
    expect(secureRandomIndices(3, 3, fixedCrypto([0xffff_ffff, 5, 4, 3]))).toEqual([2, 1, 0]);
  });

  it("includes the complete, ordered EFF word list locally", () => {
    return import("./words").then(({ DICEWARE_WORDS }) => {
    expect(DICEWARE_WORDS).toHaveLength(7776);
    expect(new Set(DICEWARE_WORDS).size).toBe(7776);
    expect(DICEWARE_WORDS[0]).toBe("abacus");
    expect(DICEWARE_WORDS[7775]).toBe("zoom");
    });
  });

  it("generates random passwords within the supported 4 to 128 character range and includes every selected set", async () => {
    for (const length of [4, 128]) {
      const result = await run("", { ...DEFAULT_PASSWORD_OPTIONS, length }, context());
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toHaveLength(length);
        expect(result.data).toMatch(/[A-Z]/);
        expect(result.data).toMatch(/[a-z]/);
        expect(result.data).toMatch(/[0-9]/);
        expect(result.data).toMatch(/[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/);
      }
    }
  });

  it("allows a single selected character set and rejects no selected set", async () => {
    const onlyNumbers = await run("", { ...DEFAULT_PASSWORD_OPTIONS, length: 4, uppercase: false, lowercase: false, symbols: false }, context());
    expect(onlyNumbers.ok).toBe(true);
    if (onlyNumbers.ok) expect(onlyNumbers.data).toMatch(/^\d{4}$/);

    const noSets = { ...DEFAULT_PASSWORD_OPTIONS, uppercase: false, lowercase: false, numbers: false, symbols: false };
    expect(validatePasswordOptions(noSets)).toBe("Select at least one character type.");
  });

  it("validates the bulk range and outputs the requested number of 8 to 64 character passwords", async () => {
    const invalid = validatePasswordOptions({ ...DEFAULT_PASSWORD_OPTIONS, mode: "bulk", bulkCount: 55, length: 8 });
    expect(invalid).toBe("Choose 5 to 50 passwords in steps of 5.");

    const options: PasswordOptions = { ...DEFAULT_PASSWORD_OPTIONS, mode: "bulk", bulkCount: 50, length: 64 };
    const result = await run("", options, context());
    expect(result.ok).toBe(true);
    if (result.ok) {
      const lines = result.data.split("\n");
      expect(lines).toHaveLength(50);
      expect(lines.every((line) => line.length === 64)).toBe(true);
      expect(result.stats.itemsOut).toBe(50);
    }
  });

  it("generates 3 to 8 word Diceware phrases with a bounded custom separator", async () => {
    const result = await run("", { ...DEFAULT_PASSWORD_OPTIONS, mode: "passphrase", wordCount: 8, separator: "--" }, context());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.split("--")).toHaveLength(8);

    expect(validatePasswordOptions({ ...DEFAULT_PASSWORD_OPTIONS, mode: "passphrase", wordCount: 2 })).toBe("Choose from 3 to 8 words.");
    expect(validatePasswordOptions({ ...DEFAULT_PASSWORD_OPTIONS, mode: "passphrase", separator: "x".repeat(17) })).toBe("The word separator must be 16 characters or fewer.");
  });

  it("returns an explicit cancelled result for an aborted run", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await run("", DEFAULT_PASSWORD_OPTIONS, context(controller.signal));
    expect(result).toEqual({ ok: false, error: { code: "cancelled", message: "Cancelled. No passwords were generated." } });
  });
});