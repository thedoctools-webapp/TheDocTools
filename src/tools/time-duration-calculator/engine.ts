import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface TimeDurationOptions {
  hours: string;
  minutes: string;
  additionalHours: string;
  additionalMinutes: string;
}

function parsePart(value: string, label: string, max?: number): number {
  if (!value.trim()) throw new InvalidTextInput(`Enter ${label}.`);
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || (max !== undefined && parsed > max)) {
    const range = max === undefined ? "a non-negative whole number" : `a whole number from 0 to ${max}`;
    throw new InvalidTextInput(`Enter ${range} for ${label}.`);
  }
  return parsed;
}

export function calculateTimeDuration(options: TimeDurationOptions): string {
  const hours = parsePart(options.hours, "hours");
  const minutes = parsePart(options.minutes, "minutes", 59);
  const additionalHours = parsePart(options.additionalHours, "additional hours");
  const additionalMinutes = parsePart(options.additionalMinutes, "additional minutes", 59);
  const totalMinutes = hours * 60 + minutes + additionalHours * 60 + additionalMinutes;
  if (!Number.isSafeInteger(totalMinutes) || !Number.isSafeInteger(totalMinutes * 60)) {
    throw new InvalidTextInput("The combined duration is too large to calculate safely.");
  }
  const totalHours = Math.floor(totalMinutes / 60);
  const remainderMinutes = totalMinutes % 60;

  return [
    `Total: ${totalHours}h ${remainderMinutes}m`,
    `In minutes: ${totalMinutes}`,
    `In seconds: ${totalMinutes * 60}`,
    `In hours: ${(totalMinutes / 60).toFixed(2)}`,
  ].join("\n");
}

export function run(_input: string, options: TimeDurationOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateTimeDuration(options), ctx, {
    working: "Adding time durations",
    done: "Duration ready",
    failed: "Time duration calculation",
  });
}