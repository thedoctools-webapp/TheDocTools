import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { secureRandomIndices } from "../shared/secureRandom";
import { toHex, toHslText, toRgbText } from "../shared/colorMath";

export type RandomColorFormat = "hex" | "rgb" | "hsl";
export interface RandomColorOptions { count: number; format: RandomColorFormat }
export const DEFAULT_RANDOM_COLOR_OPTIONS: RandomColorOptions = { count: 6, format: "hex" };
export const MAX_RANDOM_COLORS = 100;

type Picker = (count: number, upperBound: number) => number[];

/** Every one of the 16,777,216 screen colours has the same chance. */
export function randomColors(options: RandomColorOptions, pick: Picker = secureRandomIndices): string {
  if (!Number.isInteger(options.count) || options.count < 1 || options.count > MAX_RANDOM_COLORS) throw new InvalidTextInput(`How many must be a whole number from 1 to ${MAX_RANDOM_COLORS}.`);
  const write = options.format === "rgb" ? toRgbText : options.format === "hsl" ? toHslText : toHex;
  return pick(options.count, 0x1000000).map((value) => write({ r: value >> 16, g: (value >> 8) & 255, b: value & 255, a: 1 })).join("\n");
}

export function run(_input: string, options: RandomColorOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => randomColors({ ...DEFAULT_RANDOM_COLOR_OPTIONS, ...options }), ctx, { working: "Picking colours", done: "Colours ready", failed: "Colour generation" });
}
