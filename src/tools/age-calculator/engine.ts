import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface AgeOptions {
  dateOfBirth: string;
}

interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

function utcDate(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

function parseDate(value: string, label: string): CalendarDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new InvalidTextInput(`Enter a valid ${label} in YYYY-MM-DD format.`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = utcDate(year, month, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new InvalidTextInput(`Enter a valid ${label} in YYYY-MM-DD format.`);
  }
  return { year, month, day };
}

function toDayNumber(date: CalendarDate): number {
  return Math.floor(utcDate(date.year, date.month, date.day).getTime() / 86_400_000);
}

export function calculateAge(options: AgeOptions, today = new Date()): string {
  if (!options.dateOfBirth.trim()) throw new InvalidTextInput("Enter your date of birth.");
  const birth = parseDate(options.dateOfBirth, "date of birth");
  const current = { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() };
  const birthDayNumber = toDayNumber(birth);
  const currentDayNumber = toDayNumber(current);
  if (birthDayNumber > currentDayNumber) throw new InvalidTextInput("Date of birth cannot be in the future.");

  let years = current.year - birth.year;
  let months = current.month - birth.month;
  let days = current.day - birth.day;
  if (days < 0) {
    months -= 1;
    const previousMonth = new Date(Date.UTC(current.year, current.month - 1, 0));
    days += previousMonth.getUTCDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const nextBirthdayYear = current.month > birth.month || (current.month === birth.month && current.day >= birth.day)
    ? current.year + 1
    : current.year;
  const nextBirthdayDayNumber = toDayNumber({ year: nextBirthdayYear, month: birth.month, day: birth.day });
  const totalDays = currentDayNumber - birthDayNumber;

  return [
    `Age: ${years} years, ${months} months, ${days} days`,
    `Total days lived: ${totalDays.toLocaleString()}`,
    `Total weeks: ${Math.floor(totalDays / 7).toLocaleString()}`,
    `Next birthday in: ${nextBirthdayDayNumber - currentDayNumber} days`,
  ].join("\n");
}

export function run(_input: string, options: AgeOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateAge(options), ctx, {
    working: "Calculating age",
    done: "Age ready",
    failed: "Age calculation",
  });
}