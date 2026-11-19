// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateMortgage, run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("mortgage-calculator engine", () => {
  it("calculates the established default mortgage estimate", () => expect(calculateMortgage({ price: "350000", down: "20", rate: "6.5", years: "30" })).toBe("Home Price: $350,000\nDown Payment: $70,000 (20%)\nLoan Amount: $280,000\n\nMonthly Payment: $1769.79\nTotal Paid: $637124.57\nTotal Interest: $357124.57"));
  it("handles a fully paid home", () => expect(calculateMortgage({ price: "100000", down: "100", rate: "5", years: "30" })).toContain("Monthly Payment: $0.00"));
  it.each([{ price: "350000", down: "101", rate: "6.5", years: "30" }, { price: "350000", down: "20", rate: "6.5", years: "0" }])("rejects invalid input %o", async (options) => expect(await run("", options, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } }));
});