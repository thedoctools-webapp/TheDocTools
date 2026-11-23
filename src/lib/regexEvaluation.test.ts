// @vitest-environment node
import { describe, expect, it } from "vitest";
import { evaluateRegex, REGEX_LIMITS } from "./regexEvaluation";

describe("bounded regex evaluation", () => {
  it("returns matches, capture groups, highlights, and replacement output", () => {
    expect(evaluateRegex({
      pattern: "(cat)",
      flags: "gi",
      text: "Cat dog cat",
      replacement: "$1s",
    })).toMatchObject({
      count: 2,
      matches: [
        { match: "Cat", index: 0, groups: ["Cat"] },
        { match: "cat", index: 8, groups: ["cat"] },
      ],
      highlighted: "«Cat» dog «cat»",
      replaceResult: "Cats dog cats",
      error: "",
    });
  });

  it("returns a useful error for malformed expressions", () => {
    expect(evaluateRegex({ pattern: "[", flags: "g", text: "abc" }).error).not.toBe("");
  });

  it("bounds patterns, flags, and input text", () => {
    expect(evaluateRegex({ pattern: "a".repeat(REGEX_LIMITS.pattern + 1), flags: "", text: "" }).error).toContain("Pattern is too long");
    expect(evaluateRegex({ pattern: "a", flags: "g".repeat(REGEX_LIMITS.flags + 1), text: "" }).error).toContain("Flags are too long");
    expect(evaluateRegex({ pattern: "a", flags: "g", text: "a".repeat(REGEX_LIMITS.text + 1) }).error).toContain("Text is too long");
  });

  it("stops before replacing or returning more than the match limit", () => {
    const result = evaluateRegex({
      pattern: ".",
      flags: "g",
      text: "a".repeat(REGEX_LIMITS.matches + 1),
      replacement: "x",
    });
    expect(result.error).toContain("More than");
    expect(result.truncated).toBe(true);
    expect(result.replaceResult).toBe("a".repeat(REGEX_LIMITS.matches + 1));
  });

  it("advances after zero-width global matches", () => {
    expect(evaluateRegex({ pattern: "(?=a)", flags: "g", text: "aaa" }).count).toBe(3);
  });
});