import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface RoiOptions { investment: string; returns: string }

function number(value: string, label: string): number {
  if (!value.trim() || !Number.isFinite(Number(value))) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return Number(value);
}

export function calculateRoi(options: RoiOptions): string {
  const investment = number(options.investment, "initial investment");
  const finalValue = number(options.returns, "final value");
  if (investment <= 0) throw new InvalidTextInput("Initial investment must be greater than zero.");
  if (finalValue < 0) throw new InvalidTextInput("Final value cannot be negative.");
  const profit = finalValue - investment;
  const roi = profit / investment * 100;
  if (!Number.isFinite(roi)) throw new InvalidTextInput("These values are outside the supported calculation range.");
  return `Investment: $${investment.toLocaleString()}\nFinal Value: $${finalValue.toLocaleString()}\n\nProfit/Loss: $${profit.toLocaleString()}\nROI: ${roi.toFixed(2)}%`;
}

export function run(_input: string, options: RoiOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateRoi(options), ctx, { working: "Calculating return on investment", done: "ROI estimate ready", failed: "ROI calculation" });
}