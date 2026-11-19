// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateDiscount, run } from "./engine";
import { silentLogger } from "../types";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("discount-calculator engine", () => {
  it("keeps the established 99.99 price and 25 percent discount output", () => {
    expect(calculateDiscount({ price: "99.99", discount: "25" })).toBe(
      "Original Price: $99.99\nDiscount: 25% (-$25.00)\nFinal Price: $74.99",
    );
  });

  it("accepts zero and full discounts", () => {
    expect(calculateDiscount({ price: "80", discount: "0" })).toContain("Final Price: $80.00");
    expect(calculateDiscount({ price: "80", discount: "100" })).toContain("Final Price: $0.00");
  });

  it.each([
    [{ price: "-1", discount: "20" }],
    [{ price: "20", discount: "-1" }],
    [{ price: "20", discount: "100.01" }],
    [{ price: "", discount: "20" }],
  ])("rejects invalid discount input %o", async (options) => {
    expect(await run("", options, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});