// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isWithinTextLimit } from "./textInputLimit";

describe("text input size limit", () => {
  it("accepts exactly 1 MiB of UTF-8 text", () => {
    expect(isWithinTextLimit("a".repeat(1_048_576), 1_048_576)).toBe(true);
  });

  it("rejects text one byte over the 1 MiB limit", () => {
    expect(isWithinTextLimit("a".repeat(1_048_577), 1_048_576)).toBe(false);
  });

  it("counts multibyte Unicode using its UTF-8 size", () => {
    expect(isWithinTextLimit("雪", 2)).toBe(false);
    expect(isWithinTextLimit("雪", 3)).toBe(true);
  });
});