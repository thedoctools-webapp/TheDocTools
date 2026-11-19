// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateDateDifference, run } from "./engine";
import { silentLogger } from "../types";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("date-difference-calculator engine", () => {
  it("calculates day, week, month, and year differences for established dates", () => {
    expect(calculateDateDifference({ startDate: "2024-01-01", endDate: "2025-12-31" })).toBe(
      "Difference: 730 days\nWeeks: 104.3\nMonths: 24.0\nYears: 2.00",
    );
  });

  it("returns the same positive difference when dates are reversed", () => {
    expect(calculateDateDifference({ startDate: "2025-12-31", endDate: "2024-01-01" })).toContain("Difference: 730 days");
  });

  it("handles valid years below 0100 without JavaScript date remapping", () => {
    expect(calculateDateDifference({ startDate: "0001-01-01", endDate: "0001-01-02" })).toContain("Difference: 1 days");
  });

  it.each([
    [{ startDate: "2024-02-30", endDate: "2025-01-01" }],
    [{ startDate: "2024-01-01", endDate: "" }],
  ])("rejects invalid calendar dates %o", async (options) => {
    expect(await run("", options, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});