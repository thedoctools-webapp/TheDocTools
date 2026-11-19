import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface PercentageOptions {
  amount: string;
  percentage: string;
}

function readNumber(value: string, label: string): number {
  if (!value.trim()) throw new InvalidTextInput(`Enter a ${label}.`);
  const number = Number(value);
  if (!Number.isFinite(number)) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return number;
}

export function calculatePercentages(options: PercentageOptions): string {
  const amount = readNumber(options.amount, "number");
  const percentage = readNumber(options.percentage, "percentage");
  const comparisonTotal = amount + percentage;
  if (comparisonTotal === 0) {
    throw new InvalidTextInput("The comparison total cannot be zero.");
  }

  return [
    `${percentage}% of ${amount} = ${(amount * percentage / 100).toFixed(2)}`,
    `${amount} is ${((amount / comparisonTotal) * 100).toFixed(2)}% of ${comparisonTotal}`,
    `Increase ${amount} by ${percentage}% = ${(amount * (1 + percentage / 100)).toFixed(2)}`,
    `Decrease ${amount} by ${percentage}% = ${(amount * (1 - percentage / 100)).toFixed(2)}`,
  ].join("\n");
}

export function run(_input: string, options: PercentageOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculatePercentages(options), ctx, {
    working: "Calculating percentages",
    done: "Calculation ready",
    failed: "Percentage calculation",
  });
}