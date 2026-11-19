// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateRoi, run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("roi-calculator engine", () => {
  it("calculates the established default ROI", () => expect(calculateRoi({ investment: "10000", returns: "15000" })).toBe("Investment: $10,000\nFinal Value: $15,000\n\nProfit/Loss: $5,000\nROI: 50.00%"));
  it("reports losses", () => expect(calculateRoi({ investment: "1000", returns: "750" })).toContain("ROI: -25.00%"));
  it("rejects zero investment", async () => expect(await run("", { investment: "0", returns: "1" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } }));
});