// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateTip, run } from "./engine";
import { silentLogger } from "../types";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("tip-calculator engine", () => {
  it("calculates the standard bill, tip, total, and split", () => {
    expect(calculateTip({ bill: "85", tip: "18", people: "2" })).toBe(
      "Bill: $85.00\nTip (18%): $15.30\nTotal: $100.30\nPer person: $50.15",
    );
  });

  it("allows a zero tip and a single person", () => {
    expect(calculateTip({ bill: "42", tip: "0", people: "1" })).toContain("Per person: $42.00");
  });

  it.each([
    [{ bill: "-1", tip: "18", people: "2" }],
    [{ bill: "85", tip: "-1", people: "2" }],
    [{ bill: "85", tip: "18", people: "0" }],
    [{ bill: "85", tip: "18", people: "2.5" }],
    [{ bill: "85", tip: "18", people: "" }],
  ])("rejects invalid tip input %o", async (options) => {
    expect(await run("", options, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});