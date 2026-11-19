// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateFuelCost, run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("fuel-cost-calculator engine", () => {
  it("calculates the established default trip estimate", () => expect(calculateFuelCost({ distance: "300", mpg: "25", price: "3.5" })).toBe("Distance: 300 miles\nEfficiency: 25 MPG\nFuel Price: $3.5/gal\n\nFuel Needed: 12.0 gallons\nTotal Cost: $42.00\nCost per Mile: $0.140"));
  it.each([{ distance: "0", mpg: "25", price: "3.5" }, { distance: "300", mpg: "0", price: "3.5" }])("rejects invalid trip input %o", async (options) => expect(await run("", options, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } }));
});