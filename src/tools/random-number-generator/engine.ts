import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { secureRandomBelow } from "../shared/secureRandom";

/** Lowest and highest are kept as typed so 0 and negative numbers are never replaced by a default. */
export interface RandomNumberOptions { min: string; max: string; count: number; unique: boolean }

export const MAX_NUMBER_COUNT = 1000;

function wholeNumber(text: string, label: string): number {
  const trimmed = (text ?? "").trim();
  if (!/^[+-]?\d+$/.test(trimmed)) throw new InvalidTextInput(`${label} must be a whole number.`);
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value)) throw new InvalidTextInput(`${label} is too large. Use a number between -9007199254740991 and 9007199254740991.`);
  return value;
}

export function generateNumbers(options: RandomNumberOptions, source: Pick<Crypto, "getRandomValues"> = globalThis.crypto): string {
  const min = wholeNumber(options.min, "Lowest number");
  const max = wholeNumber(options.max, "Highest number");
  const { count } = options;
  if (min > max) throw new InvalidTextInput("The lowest number must not be greater than the highest number.");
  if (!Number.isInteger(count) || count < 1 || count > MAX_NUMBER_COUNT) throw new InvalidTextInput(`Choose between 1 and ${MAX_NUMBER_COUNT} numbers.`);
  const span = max - min + 1;
  if (span > 2 ** 53) throw new InvalidTextInput("The range is too wide. Bring the lowest and highest numbers closer together.");
  if (options.unique && count > span) throw new InvalidTextInput(`Only ${span} different numbers exist from ${min} to ${max}. Ask for fewer numbers or allow repeats.`);

  const picks: number[] = [];
  if (!options.unique) {
    for (let index = 0; index < count; index++) picks.push(min + secureRandomBelow(span, source));
  } else if (span <= count * 2) {
    // Small range: shuffle every value and take the first ones.
    const all = Array.from({ length: span }, (_, index) => min + index);
    for (let index = 0; index < count; index++) {
      const swap = index + secureRandomBelow(span - index, source);
      [all[index], all[swap]] = [all[swap], all[index]];
      picks.push(all[index]);
    }
  } else {
    const seen = new Set<number>();
    while (picks.length < count) {
      const value = min + secureRandomBelow(span, source);
      if (!seen.has(value)) { seen.add(value); picks.push(value); }
    }
  }
  return picks.join("\n");
}

export function run(_input: string, options: RandomNumberOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => generateNumbers(options), ctx, { working: "Generating numbers", done: "Numbers generated", failed: "Number generation" });
}
