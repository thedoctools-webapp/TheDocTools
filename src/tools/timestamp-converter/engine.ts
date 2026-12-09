import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export type TimestampDirection = "toDate" | "toTimestamp";
export type TimestampUnit = "seconds" | "milliseconds";
/** The value lives in the options so the page can offer a "current time" button; `input` is used when it is empty. */
export interface TimestampOptions { direction: TimestampDirection; unit: TimestampUnit; value: string }
export const DEFAULT_TIMESTAMP_OPTIONS: TimestampOptions = { direction: "toDate", unit: "seconds", value: "" };

const MAX_MS = 8.64e15; // the largest time a browser date can hold
const DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?[ ]?(Z|[+-]\d{2}:?\d{2})?)?$/i;

const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** "2023-11-15 03:13:20 UTC+05:00 (Asia/Karachi)". The offset is worked out here because browsers word it differently. */
function inZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const wall = new Date(Date.UTC(Number(part("year")), Number(part("month")) - 1, Number(part("day")), Number(part("hour")), Number(part("minute")), Number(part("second"))));
  wall.setUTCFullYear(Number(part("year")));
  const offset = Math.round((wall.getTime() - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  const pad = (value: number) => String(value).padStart(2, "0");
  const zone = `UTC${offset < 0 ? "-" : "+"}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}:${part("second")} ${zone} (${timeZone})`;
}

function describeDate(date: Date, timeZone: string): string[] {
  return [`ISO 8601 (UTC): ${date.toISOString()}`, `UTC: ${date.toUTCString()}`, `Local time: ${inZone(date, timeZone)}`];
}

export function timestampToDate(text: string, unit: TimestampUnit, timeZone: string = deviceZone(), now: Date = new Date()): string {
  const typed = text.trim();
  if (typed === "") throw new InvalidTextInput("Enter a timestamp first, for example 1700000000.");
  if (!/^-?\d+(\.\d+)?$/.test(typed)) throw new InvalidTextInput("A timestamp is a number such as 1700000000. To convert a date, switch the direction.");
  const ms = unit === "seconds" ? Number(typed) * 1000 : Number(typed);
  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_MS) throw new InvalidTextInput(`This number is too large to be a date in ${unit}.`);
  const date = new Date(ms);
  const lines = [...describeDate(date, timeZone), "", `Seconds: ${Math.floor(ms / 1000)}`, `Milliseconds: ${Math.trunc(ms)}`];
  // The unit is the user's choice; only point out a result centuries away from today, the usual sign of the other unit.
  const yearsAway = Math.abs(date.getTime() - now.getTime()) / 31_556_952_000;
  if (yearsAway > 200) lines.push("", `Note: this date is more than 200 years from today. If the number is in ${unit === "seconds" ? "milliseconds" : "seconds"}, change the unit.`);
  return lines.join("\n");
}

export function dateToTimestamp(text: string, timeZone: string = deviceZone()): string {
  const typed = text.trim();
  if (typed === "") throw new InvalidTextInput("Enter a date first, for example 2026-12-09 14:30.");
  const match = DATE.exec(typed);
  if (!match) throw new InvalidTextInput("Write the date as 2026-12-09, 2026-12-09 14:30 or 2026-12-09T14:30:00Z. To convert a timestamp, switch the direction.");
  const [year, month, day, hour, minute, second] = [1, 2, 3, 4, 5, 6].map((index) => Number(match[index] ?? 0));
  const millisecond = Number((match[7] ?? "0").padEnd(3, "0"));
  const calendar = new Date(Date.UTC(year, month - 1, day, hour, minute, second, millisecond));
  calendar.setUTCFullYear(year);
  if (hour > 23 || minute > 59 || second > 59 || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day) throw new InvalidTextInput("This date or time does not exist. Check the month, day and time.");
  const zone = match[8];
  let ms: number, readAs: string;
  if (zone === undefined) {
    const local = new Date(year, month - 1, day, hour, minute, second, millisecond);
    local.setFullYear(year);
    ms = local.getTime();
    readAs = `no time zone was given, so it was read as local time (${timeZone})`;
  } else if (zone.toUpperCase() === "Z") { ms = calendar.getTime(); readAs = "UTC"; }
  else {
    const sign = zone[0] === "-" ? -1 : 1, digits = zone.slice(1).replace(":", "");
    const offsetHours = Number(digits.slice(0, 2)), offsetMinutes = Number(digits.slice(2));
    if (offsetHours > 14 || offsetMinutes > 59) throw new InvalidTextInput("The time zone offset is not valid. Use a form such as +02:00.");
    ms = calendar.getTime() - sign * (offsetHours * 60 + offsetMinutes) * 60000;
    readAs = `UTC${zone[0]}${digits.slice(0, 2)}:${digits.slice(2)}`;
  }
  return [`Seconds: ${Math.floor(ms / 1000)}`, `Milliseconds: ${ms}`, "", ...describeDate(new Date(ms), timeZone), "", `Read as: ${readAs}`].join("\n");
}

export function run(input: string, options: TimestampOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  const o = { ...DEFAULT_TIMESTAMP_OPTIONS, ...options };
  return runTextTransform(o.value || input, (text) => (o.direction === "toTimestamp" ? dateToTimestamp(text) : timestampToDate(text, o.unit)), ctx, { working: "Converting", done: "Conversion ready", failed: "Timestamp conversion" });
}
