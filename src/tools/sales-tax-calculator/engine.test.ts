// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateSalesTax, run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("sales-tax-calculator engine", () => {
  it("calculates the established default sales tax", () => expect(calculateSalesTax({ amount: "100", rate: "8.25" })).toBe("Subtotal: $100.00\nTax Rate: 8.25%\nTax Amount: $8.25\nTotal: $108.25"));
  it("rejects a negative tax rate", async () => expect(await run("", { amount: "100", rate: "-1" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } }));
});