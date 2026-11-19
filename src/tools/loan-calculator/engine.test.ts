// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateLoan, MAX_LOAN_TERM_YEARS, run } from "./engine";
import { silentLogger } from "../types";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("loan-calculator engine", () => {
  it("calculates monthly payment, total, interest, and ratio for the established example", () => {
    expect(calculateLoan({ principal: "250000", annualRate: "6.5", years: "30" })).toBe(
      "Monthly Payment: $1580.17\nTotal Payment: $568861.22\nTotal Interest: $318861.22\nInterest/Principal Ratio: 127.5%",
    );
  });

  it("handles zero interest with the original zero-rate report format", () => {
    expect(calculateLoan({ principal: "12000", annualRate: "0", years: "1" })).toBe(
      "Monthly Payment: $1000.00\nTotal: $12000.00",
    );
  });

  it("accepts the documented maximum term", () => {
    expect(calculateLoan({ principal: "1200", annualRate: "0", years: String(MAX_LOAN_TERM_YEARS) })).toContain("Monthly Payment: $1.00");
  });

  it.each([
    [{ principal: "0", annualRate: "6.5", years: "30" }],
    [{ principal: "250000", annualRate: "-0.1", years: "30" }],
    [{ principal: "250000", annualRate: "6.5", years: "0" }],
    [{ principal: "250000", annualRate: "6.5", years: "100.1" }],
    [{ principal: "250000", annualRate: "6.5", years: "30.1" }],
  ])("rejects invalid loan input %o", async (options) => {
    expect(await run("", options, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});