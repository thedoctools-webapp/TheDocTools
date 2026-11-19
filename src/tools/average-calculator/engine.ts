import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export const MAX_AVERAGE_VALUES = 10_000;

export function calculateAverage(input: string): string {
  const parts = input.split(",").map((part) => part.trim());
  if (!input.trim() || parts.some((part) => part.length === 0)) {
    throw new InvalidTextInput("Enter comma-separated numbers without empty values.");
  }
  if (parts.length > MAX_AVERAGE_VALUES) {
    throw new InvalidTextInput(`Enter no more than ${MAX_AVERAGE_VALUES.toLocaleString()} numbers.`);
  }

  const numbers = parts.map(Number);
  if (numbers.some((number) => !Number.isFinite(number))) {
    throw new InvalidTextInput("Every value must be a valid finite number.");
  }

  const sum = numbers.reduce((total, number) => total + number, 0);
  if (!Number.isFinite(sum)) throw new InvalidTextInput("The total is outside the supported numeric range.");
  const sorted = [...numbers].sort((a, b) => a - b);
  const midpoint = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[midpoint] : (sorted[midpoint - 1] + sorted[midpoint]) / 2;
  const range = sorted[sorted.length - 1] - sorted[0];
  if (!Number.isFinite(median) || !Number.isFinite(range)) {
    throw new InvalidTextInput("The statistics are outside the supported numeric range.");
  }

  const frequencies = new Map<number, number>();
  for (const number of numbers) frequencies.set(number, (frequencies.get(number) ?? 0) + 1);
  const maxFrequency = Math.max(...frequencies.values());
  const modes = maxFrequency === 1
    ? []
    : [...frequencies].filter(([, frequency]) => frequency === maxFrequency).map(([number]) => number);

  return [
    `Count: ${numbers.length}`,
    `Sum: ${sum}`,
    `Mean: ${(sum / numbers.length).toFixed(4)}`,
    `Median: ${median}`,
    `Mode: ${modes.length ? modes.join(", ") : "No mode"}`,
    `Min: ${sorted[0]}`,
    `Max: ${sorted[sorted.length - 1]}`,
    `Range: ${range}`,
  ].join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, calculateAverage, ctx, {
    working: "Analyzing numbers",
    done: "Statistics ready",
    failed: "Average calculation",
  });
}