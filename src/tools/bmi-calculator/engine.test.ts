// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculateBmi, run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("bmi-calculator engine", () => {
  it("calculates the BMI and category for the established sample", () => {
    expect(calculateBmi({ weightKg: "70", heightCm: "175" })).toBe(
      "BMI: 22.9\nCategory: Normal weight\n\nHealthy range: 18.5 - 24.9\nYour weight: 70 kg\nYour height: 175 cm",
    );
  });

  it.each([
    ["50", "180", "Underweight"],
    ["80", "175", "Overweight"],
    ["100", "175", "Obese"],
  ])("classifies %s kg at %s cm", (weightKg, heightCm, category) => {
    expect(calculateBmi({ weightKg, heightCm })).toContain(`Category: ${category}`);
  });

  it("rejects zero, missing, and non-finite measurements", async () => {
    expect(await run("", { weightKg: "0", heightCm: "175" }, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("", { weightKg: "70", heightCm: "" }, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("", { weightKg: "Infinity", heightCm: "175" }, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});