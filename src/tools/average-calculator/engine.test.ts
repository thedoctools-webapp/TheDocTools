// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateAverage, MAX_AVERAGE_VALUES, run } from "./engine";
import { silentLogger } from "../types";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("average-calculator engine", () => {
  it("returns the established summary statistics and modes", () => {
    expect(calculateAverage("10, 20, 20, 40, 50")).toBe(
      "Count: 5\nSum: 140\nMean: 28.0000\nMedian: 20\nMode: 20\nMin: 10\nMax: 50\nRange: 40",
    );
  });

  it("lists tied modes and clearly reports no mode", () => {
    expect(calculateAverage("1, 1, 2, 2")).toContain("Mode: 1, 2");
    expect(calculateAverage("1, 2, 3")).toContain("Mode: No mode");
  });

  it.each(["", "1, nope, 3", "1,,3", "1,"]) ("rejects malformed or empty numbers: %s", async (input) => {
    expect(await run(input, {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("enforces the input count limit", async () => {
    const input = Array(MAX_AVERAGE_VALUES + 1).fill("1").join(",");
    expect(await run(input, {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("rejects statistics that overflow the numeric range", async () => {
    expect(await run("1.7976931348623157e308, -1.7976931348623157e308", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});