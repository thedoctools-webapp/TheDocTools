// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateEmi, run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("emi-calculator engine", () => {
  it("calculates the established default EMI", () => expect(calculateEmi({ amount: "100000", rate: "8", tenure: "60" })).toBe("Monthly EMI: $2027.64\nTotal Payment: $121658.37\nTotal Interest: $21658.37"));
  it("supports zero interest", () => expect(calculateEmi({ amount: "1200", rate: "0", tenure: "12" })).toBe("EMI: $100.00\nTotal: $1200.00"));
  it.each([{ amount: "0", rate: "8", tenure: "60" }, { amount: "1000", rate: "-1", tenure: "60" }, { amount: "1000", rate: "8", tenure: "1.5" }])("rejects invalid input %o", async (options) => expect(await run("", options, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } }));
});