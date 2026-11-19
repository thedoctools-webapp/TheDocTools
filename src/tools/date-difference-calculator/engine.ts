import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface DateDifferenceOptions {
  startDate: string;
  endDate: string;
}

function utcDate(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

function parseDate(value: string, label: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new InvalidTextInput(`Enter a valid ${label} in YYYY-MM-DD format.`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = utcDate(year, month, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new InvalidTextInput(`Enter a valid ${label} in YYYY-MM-DD format.`);
  }
  return Math.floor(date.getTime() / 86_400_000);
}

export function calculateDateDifference(options: DateDifferenceOptions): string {
  const start = parseDate(options.startDate, "start date");
  const end = parseDate(options.endDate, "end date");
  const days = Math.abs(end - start);
  return `Difference: ${days} days\nWeeks: ${(days / 7).toFixed(1)}\nMonths: ${(days / 30.44).toFixed(1)}\nYears: ${(days / 365.25).toFixed(2)}`;
}

export function run(_input: string, options: DateDifferenceOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateDateDifference(options), ctx, {
    working: "Calculating date difference",
    done: "Date difference ready",
    failed: "Date difference calculation",
  });
}