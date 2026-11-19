// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateTimeDuration, run } from "./engine";
import { silentLogger } from "../types";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("time-duration-calculator engine", () => {
  it("adds the established hour/minute defaults", () => {
    expect(calculateTimeDuration({ hours: "2", minutes: "30", additionalHours: "1", additionalMinutes: "45" })).toBe(
      "Total: 4h 15m\nIn minutes: 255\nIn seconds: 15300\nIn hours: 4.25",
    );
  });

  it("rolls minutes into hours", () => {
    expect(calculateTimeDuration({ hours: "0", minutes: "59", additionalHours: "0", additionalMinutes: "1" })).toContain("Total: 1h 0m");
  });

  it.each([
    [{ hours: "-1", minutes: "0", additionalHours: "0", additionalMinutes: "0" }],
    [{ hours: "1.5", minutes: "0", additionalHours: "0", additionalMinutes: "0" }],
    [{ hours: "1", minutes: "60", additionalHours: "0", additionalMinutes: "0" }],
    [{ hours: "1", minutes: "0", additionalHours: "0", additionalMinutes: "" }],
    [{ hours: "150119987579016", minutes: "0", additionalHours: "0", additionalMinutes: "0" }],
  ])("rejects invalid duration parts %o", async (options) => {
    expect(await run("", options, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});