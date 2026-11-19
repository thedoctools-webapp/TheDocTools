// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculatePercentages, run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("percentage-calculator engine", () => {
  it("calculates percentage, comparison, increase, and decrease values", () => {
    expect(calculatePercentages({ amount: "200", percentage: "15" })).toBe(
      "15% of 200 = 30.00\n200 is 93.02% of 215\nIncrease 200 by 15% = 230.00\nDecrease 200 by 15% = 170.00",
    );
  });

  it("rejects missing values and a zero comparison total", async () => {
    expect(await run("", { amount: "", percentage: "15" }, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("", { amount: "10", percentage: "-10" }, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("", { amount: "200", percentage: "15" }, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});