// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateBreakEven, run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("break-even-calculator engine", () => {
  it("rounds up the established default break-even units", () => expect(calculateBreakEven({ fixed: "10000", price: "50", variable: "20" })).toBe("Fixed Costs: $10,000\nPrice/Unit: $50\nVariable Cost/Unit: $20\nContribution Margin: $30\n\nBreak-even Units: 334\nBreak-even Revenue: $16,700"));
  it("rejects a price that does not exceed variable cost", async () => expect(await run("", { fixed: "100", price: "20", variable: "20" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } }));
});