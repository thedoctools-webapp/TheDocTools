import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export type RadiusUnit = "px" | "%" | "rem";
export interface BorderRadiusOptions { topLeft: number; topRight: number; bottomRight: number; bottomLeft: number; unit: RadiusUnit }
export const DEFAULT_BORDER_RADIUS_OPTIONS: BorderRadiusOptions = { topLeft: 20, topRight: 20, bottomRight: 20, bottomLeft: 20, unit: "px" };
export const RADIUS_LIMITS: Record<RadiusUnit, number> = { px: 1000, "%": 50, rem: 100 };
export const RADIUS_UNITS: ReadonlyArray<readonly [RadiusUnit, string]> = [["px", "px"], ["%", "%"], ["rem", "rem"]];

function corner(value: number, label: string, unit: RadiusUnit): string {
  const max = RADIUS_LIMITS[unit];
  if (!Number.isFinite(value) || value < 0 || value > max) throw new InvalidTextInput(`${label} must be a number from 0 to ${max}${unit === "%" ? " (50% already makes a full curve)" : ""}.`);
  return value === 0 ? "0" : `${Number(value.toFixed(3))}${unit}`;
}

/** The value in its shortest CSS form: one, two, three or four corners, clockwise from top left. */
export function borderRadiusValue(options: BorderRadiusOptions): string {
  if (!(options.unit in RADIUS_LIMITS)) throw new InvalidTextInput("Choose a unit.");
  const tl = corner(options.topLeft, "Top left", options.unit), tr = corner(options.topRight, "Top right", options.unit);
  const br = corner(options.bottomRight, "Bottom right", options.unit), bl = corner(options.bottomLeft, "Bottom left", options.unit);
  if (tr !== bl) return `${tl} ${tr} ${br} ${bl}`;
  if (tl !== br) return `${tl} ${tr} ${br}`;
  return tl === tr ? tl : `${tl} ${tr}`;
}

export function borderRadiusCss(options: BorderRadiusOptions): string {
  return `.rounded-box {\n  border-radius: ${borderRadiusValue(options)};\n}`;
}

export function run(_input: string, options: BorderRadiusOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => borderRadiusCss({ ...DEFAULT_BORDER_RADIUS_OPTIONS, ...options }), ctx, { working: "Writing the corners", done: "Corners ready", failed: "Border radius" });
}
