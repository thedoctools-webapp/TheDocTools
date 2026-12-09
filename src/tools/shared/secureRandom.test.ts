// @vitest-environment node
import { describe, expect, it } from "vitest";
import { silentLogger } from "../types";
import { secureRandomBelow, secureRandomIndices } from "./secureRandom";
import { checksumReport, run as runChecksum } from "../checksum-validator/engine";
import { generateStrings, run as runStrings, type RandomStringOptions } from "../random-string-generator/engine";
import { generateNumbers, run as runNumbers } from "../random-number-generator/engine";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });
/** A fake random source that hands out the given 32-bit values in order. */
const fixed = (values: number[]) => {
  let at = 0;
  return { getRandomValues: <T extends ArrayBufferView | null>(array: T): T => { const view = array as unknown as Uint32Array; for (let i = 0; i < view.length; i++) view[i] = values[at++ % values.length]; return array; } };
};
const strings = (patch: Partial<RandomStringOptions> = {}): RandomStringOptions => ({ length: 32, count: 5, charset: "alphanumeric", custom: "", ...patch });

describe("unbiased random picks", () => {
  it("throws away values that would favour the first characters", () => {
    // 2^32 is not a multiple of 3: 0xffffffff must be rejected, not turned into 0.
    expect(secureRandomIndices(2, 3, fixed([0xffff_ffff, 4, 5]))).toEqual([1, 2]);
  });
  it("draws from ranges wider than 32 bits without leaving the range", () => {
    const span = 2 ** 40 + 7;
    for (let i = 0; i < 200; i++) { const v = secureRandomBelow(span); expect(v >= 0 && v < span && Number.isInteger(v)).toBe(true); }
    expect(secureRandomBelow(2 ** 40, fixed([0xffff_ffff, 1]))).toBe((0xff * 2 ** 32 + 1));
  });
});

describe("Checksum Validator", () => {
  it("prints the published MD5, SHA-1, SHA-256 and SHA-512 values for abc", async () => {
    const report = await checksumReport("abc", { expected: "" });
    expect(report).toContain("MD5: 900150983cd24fb0d6963f7d28e17f72");
    expect(report).toContain("SHA-1: a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(report).toContain("SHA-256: ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(report).toContain("SHA-512: ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f");
    expect(report).not.toContain("Result:");
  });
  it("says MATCH for the right checksum in any letter case or spacing", async () => {
    expect((await checksumReport("abc", { expected: " 900150983CD24FB0 D6963F7D28E17F72 " })).split("\n")[0]).toBe("Result: MATCH (MD5)");
    expect((await checksumReport("abc", { expected: "a9:99:3e:36:47:06:81:6a:ba:3e:25:71:78:50:c2:6c:9c:d0:d8:9d" })).split("\n")[0]).toBe("Result: MATCH (SHA-1)");
  });
  it("says NO MATCH when the text differs by one character", async () => {
    expect((await checksumReport("abc\n", { expected: "900150983cd24fb0d6963f7d28e17f72" })).split("\n")[0]).toBe("Result: NO MATCH (compared as MD5)");
  });
  it("refuses an expected value that is not a checksum", async () => {
    expect(await runChecksum("abc", { expected: "hello" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await runChecksum("abc", { expected: "abcdef" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});

describe("Random String Generator", () => {
  it("makes the asked number of strings of the asked length from the chosen characters", () => {
    const list = generateStrings(strings({ length: 40, count: 7, charset: "hex" })).split("\n");
    expect(list).toHaveLength(7);
    for (const s of list) expect(s).toMatch(/^[0-9a-f]{40}$/);
  });
  it("gives every character the same chance", () => {
    // 62 characters: the old method made the first four slightly more likely. Here a value above the fair limit is skipped.
    const limit = Math.floor(2 ** 32 / 62) * 62;
    expect(generateStrings(strings({ length: 2, count: 1 }), fixed([limit, 0, 61]))).toBe("A9");
  });
  it("counts a repeated custom character once and keeps emoji whole", () => {
    expect(generateStrings(strings({ length: 3, count: 1, charset: "custom", custom: "aaab" }), fixed([0, 1, 1]))).toBe("abb");
    const out = generateStrings(strings({ length: 50, count: 1, charset: "custom", custom: "😀x" }));
    expect(Array.from(out).every((c) => c === "😀" || c === "x")).toBe(true);
    expect(Array.from(out)).toHaveLength(50);
  });
  it("refuses a custom set with fewer than two characters and out-of-range sizes", async () => {
    expect(await runStrings("", strings({ charset: "custom", custom: "aaa" }), ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await runStrings("", strings({ length: 0 }), ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await runStrings("", strings({ count: 101 }), ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});

describe("Random Number Generator", () => {
  it("stays inside the range, both ends included", () => {
    const list = generateNumbers({ min: "1", max: "6", count: 1000, unique: false }).split("\n").map(Number);
    expect(list).toHaveLength(1000);
    expect(Math.min(...list)).toBe(1);
    expect(Math.max(...list)).toBe(6);
  });
  it("uses zero and negative limits exactly as typed", () => {
    expect(generateNumbers({ min: "0", max: "0", count: 3, unique: false })).toBe("0\n0\n0");
    const list = generateNumbers({ min: "-5", max: "0", count: 200, unique: false }).split("\n").map(Number);
    expect(list.every((n) => n >= -5 && n <= 0)).toBe(true);
  });
  it("draws every number once with no repeats", () => {
    const list = generateNumbers({ min: "1", max: "50", count: 50, unique: true }).split("\n").map(Number);
    expect([...list].sort((a, b) => a - b)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    const wide = generateNumbers({ min: "1", max: "1000000", count: 500, unique: true }).split("\n");
    expect(new Set(wide).size).toBe(500);
  });
  it("refuses reversed limits, non-numbers, and more unique numbers than exist", async () => {
    expect(await runNumbers("", { min: "10", max: "1", count: 1, unique: false }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await runNumbers("", { min: "", max: "5", count: 1, unique: false }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await runNumbers("", { min: "1.5", max: "5", count: 1, unique: false }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await runNumbers("", { min: "1", max: "5", count: 6, unique: true }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});

describe("other places that make secrets", () => {
  it("Random Password List and the PDF owner password use the secure, equal-chance picker", async () => {
    const { getAllProductivityConfigs } = await import("@/lib/productivityEngine");
    const { randomOwnerPassword } = await import("../add-pdf-permissions/engine");
    const original = Math.random;
    Math.random = () => { throw new Error("Math.random must not be used for passwords"); };
    try {
      const list = getAllProductivityConfigs().find((c) => c.href === "/random-password-list")!;
      const out = String(list.process({ count: 3, length: 20 })).split("\n");
      expect(out).toHaveLength(3);
      for (const password of out) expect(password).toHaveLength(20);
      expect(randomOwnerPassword()).toMatch(/^[A-HJ-NP-Za-km-z2-9]{24}$/);
    } finally { Math.random = original; }
  });
});
