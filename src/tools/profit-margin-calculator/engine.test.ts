// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateMargin, run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("profit-margin-calculator engine", () => {
  it("calculates default margin and markup", () => expect(calculateMargin({ cost: "50", revenue: "100" })).toBe("Cost: $50\nRevenue: $100\nProfit: $50.00\n\nProfit Margin: 50.00%\nMarkup: 100.00%"));
  it("reports zero-cost markup as n/a", () => expect(calculateMargin({ cost: "0", revenue: "10" })).toContain("Markup: n/a"));
  it("reports losses", () => expect(calculateMargin({ cost: "120", revenue: "100" })).toContain("Profit Margin: -20.00%"));
  it("rejects zero revenue", async () => expect(await run("", { cost: "1", revenue: "0" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } }));
});
