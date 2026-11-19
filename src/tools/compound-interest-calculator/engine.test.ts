// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateCompound, run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("compound-interest-calculator engine", () => {
  it("compounds monthly", () => expect(calculateCompound({ principal: "10000", rate: "5", years: "10", compound: "12" })).toContain("Final Amount: $16470.09\nInterest Earned: $6470.09\nTotal Growth: 64.7%"));
  it("compounds annually", () => expect(calculateCompound({ principal: "1000", rate: "10", years: "2", compound: "1" })).toContain("Final Amount: $1210.00"));
  it("supports zero rate", () => expect(calculateCompound({ principal: "500", rate: "0", years: "3", compound: "4" })).toContain("Interest Earned: $0.00"));
  it("rejects zero principal", async () => expect(await run("", { principal: "0", rate: "5", years: "1", compound: "12" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } }));
  it("rejects unknown frequency", async () => expect(await run("", { principal: "1", rate: "5", years: "1", compound: "7" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } }));
});
