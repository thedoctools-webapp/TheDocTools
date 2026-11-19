// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateAge, run } from "./engine";
import { silentLogger } from "../types";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });
const fixedToday = () => new Date(2025, 2, 1, 12);

describe("age-calculator engine", () => {
  it("preserves the established age report with a fixed current date", () => {
    expect(calculateAge({ dateOfBirth: "2000-02-29" }, fixedToday())).toBe(
      "Age: 25 years, 0 months, 0 days\nTotal days lived: 9,132\nTotal weeks: 1,304\nNext birthday in: 365 days",
    );
  });

  it.each(["", "2001-02-29", "2027-03-02", "03/01/2000"]) ("rejects invalid date of birth %s", async (dateOfBirth) => {
    const result = await run("", { dateOfBirth }, context());
    expect(result).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("accepts a valid date in a year below 0100", () => {
    expect(calculateAge({ dateOfBirth: "0001-01-01" }, fixedToday())).toContain("Age: 2024 years");
  });
});