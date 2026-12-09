// @vitest-environment node
import { describe, expect, it } from "vitest";
import { silentLogger } from "../types";
import { DEFAULT_PALINDROME_OPTIONS as all, checkPalindrome, palindromeReport, run } from "./engine";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });
const strict = { ignoreCase: false, ignoreSpaces: false, ignorePunctuation: false };

describe("Palindrome Checker", () => {
  it("accepts the classic sentence and rejects ordinary text", () => {
    expect(checkPalindrome("A man, a plan, a canal: Panama", all).isPalindrome).toBe(true);
    expect(checkPalindrome("Hello", all).isPalindrome).toBe(false);
  });
  it("compares letters of every language instead of throwing them away", () => {
    // The old check dropped non-English letters, so "Était" was reduced to "tait"-like leftovers and words such as "Été" passed by accident.
    expect(checkPalindrome("Était", all).isPalindrome).toBe(false);
    expect(checkPalindrome("été", all).isPalindrome).toBe(true);
    expect(checkPalindrome("А роза упала на лапу Азора", all).isPalindrome).toBe(true);
    expect(checkPalindrome("привет", all).isPalindrome).toBe(false);
    expect(checkPalindrome("été", all).compared).toBe("été");
  });
  it("keeps emoji and combined accents whole when reversing", () => {
    expect(checkPalindrome("😀a😀", strict)).toMatchObject({ isPalindrome: true, reversed: "😀a😀" });
    expect(checkPalindrome("e\u0301te\u0301", strict).isPalindrome).toBe(true);
    expect(checkPalindrome("😀ab", strict).reversed).toBe("ba😀");
  });
  it("honours each switch", () => {
    expect(checkPalindrome("Abba", strict).isPalindrome).toBe(false);
    expect(checkPalindrome("Abba", { ...strict, ignoreCase: true }).isPalindrome).toBe(true);
    expect(checkPalindrome("ab a", strict).isPalindrome).toBe(false);
    expect(checkPalindrome("ab a", { ...strict, ignoreSpaces: true }).isPalindrome).toBe(true);
    expect(checkPalindrome("a,ba", { ...strict, ignorePunctuation: true }).isPalindrome).toBe(true);
  });
  it("reports the verdict and refuses input with nothing to compare", async () => {
    expect(palindromeReport("Racecar\n", all)).toBe("Palindrome: yes\nCompared text: racecar\nReversed: racecar");
    expect(await run("?!...", all, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("   ", all, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});
