import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export type CronZone = "utc" | "local";
export interface CronOptions { zone: CronZone; runs: number }
export const DEFAULT_CRON_OPTIONS: CronOptions = { zone: "utc", runs: 5 };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
interface Field { label: string; unit: string; min: number; max: number; names?: string[]; offset?: number }
const FIELDS: Field[] = [
  { label: "Minute", unit: "minute", min: 0, max: 59 },
  { label: "Hour", unit: "hour", min: 0, max: 23 },
  { label: "Day of month", unit: "day", min: 1, max: 31 },
  { label: "Month", unit: "month", min: 1, max: 12, names: MONTHS, offset: 1 },
  { label: "Day of week", unit: "day", min: 0, max: 7, names: DAYS, offset: 0 },
];
const SHORTCUTS: Record<string, string> = { "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *", "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *" };

export interface CronField { text: string; values: number[]; any: boolean }
export interface CronSchedule { expression: string; fields: CronField[] }

function parseField(text: string, field: Field, isWeekday: boolean): CronField {
  const bad = (why: string) => new InvalidTextInput(`${field.label} "${text}": ${why}`);
  const number = (raw: string): number => {
    if (/^\d+$/.test(raw)) {
      const value = Number(raw);
      if (value < field.min || value > field.max) throw bad(`${raw} is outside ${field.min} to ${field.max}.`);
      return value;
    }
    const named = field.names?.findIndex((name) => name.slice(0, 3).toLowerCase() === raw.toLowerCase()) ?? -1;
    if (named === -1 || raw.length !== 3) throw bad(`"${raw}" is not a number${field.names ? " or a three-letter name" : ""}.`);
    return named + (field.offset ?? 0);
  };
  const top = isWeekday ? 6 : field.max;
  const values = new Set<number>();
  for (const part of text.split(",")) {
    if (part === "") throw bad("there is an empty item in the list.");
    const pieces = part.split("/");
    if (pieces.length > 2) throw bad("only one step (/) is allowed per item.");
    const [range, stepText] = pieces;
    if (stepText !== undefined && !/^[1-9]\d*$/.test(stepText)) throw bad(`the step "${stepText}" must be a whole number of 1 or more.`);
    const step = stepText === undefined ? 1 : Number(stepText);
    let low: number, high: number;
    if (range === "*") { low = field.min; high = top; }
    else if (range.includes("-")) {
      const ends = range.split("-");
      if (ends.length !== 2) throw bad(`"${range}" is not a range such as 1-5.`);
      low = number(ends[0]); high = number(ends[1]);
      if (low > high) throw bad(`the range ${range} runs backwards.`);
    } else { low = number(range); high = stepText === undefined ? low : top; }
    for (let value = low; value <= high; value += step) values.add(isWeekday && value === 7 ? 0 : value);
  }
  return { text, values: [...values].sort((a, b) => a - b), any: text === "*" };
}

export function parseCron(input: string): CronSchedule {
  const typed = input.trim().replace(/\s+/g, " ");
  if (typed === "") throw new InvalidTextInput("Enter a cron expression first, for example */15 9-17 * * 1-5.");
  if (typed.toLowerCase() === "@reboot") throw new InvalidTextInput("@reboot runs once when the machine starts, so it has no schedule to show.");
  const expression = SHORTCUTS[typed.toLowerCase()] ?? typed;
  if (typed.startsWith("@") && expression === typed) throw new InvalidTextInput(`"${typed}" is not a known shortcut. Use @hourly, @daily, @weekly, @monthly or @yearly.`);
  if (/[LW#?]/.test(expression.replace(/[A-Za-z]{3}/g, ""))) throw new InvalidTextInput("The special letters L, W, # and ? are not part of standard cron and are not supported.");
  const parts = expression.split(" ");
  if (parts.length !== 5) throw new InvalidTextInput(`A cron expression has 5 fields (minute, hour, day of month, month, day of week). This one has ${parts.length}. Seconds and year fields are not supported.`);
  return { expression: typed, fields: parts.map((part, index) => parseField(part, FIELDS[index], index === 4)) };
}

const two = (value: number) => String(value).padStart(2, "0");

function describe(field: CronField, index: number): string {
  const spec = FIELDS[index];
  const every = /^\*\/(\d+)$/.exec(field.text);
  const list = field.values.map((value) => (spec.names ? spec.names[value - (spec.offset ?? 0)] : index < 2 ? two(value) : String(value))).join(", ");
  if (field.any) return `every ${spec.unit}`;
  if (every) return `every ${every[1]} ${spec.unit}s (${list})`;
  return list;
}

/** Next run times after `from`. Standard cron: when both day fields are restricted, a run happens when either matches. */
export function nextRuns(schedule: CronSchedule, from: Date, count: number, zone: CronZone): Date[] {
  const [minutes, hours, days, months, weekdays] = schedule.fields;
  const utc = zone === "utc";
  const start = new Date(Math.floor(from.getTime() / 60000) * 60000 + 60000);
  const runs: Date[] = [];
  const day = utc ? new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate())) : new Date(start.getFullYear(), start.getMonth(), start.getDate());
  for (let checked = 0; checked < 366 * 8 && runs.length < count; checked += 1) {
    const year = utc ? day.getUTCFullYear() : day.getFullYear(), month = utc ? day.getUTCMonth() : day.getMonth(), date = utc ? day.getUTCDate() : day.getDate(), weekday = utc ? day.getUTCDay() : day.getDay();
    const dateFits = days.values.includes(date), weekdayFits = weekdays.values.includes(weekday);
    const dayFits = days.any && weekdays.any ? true : days.any ? weekdayFits : weekdays.any ? dateFits : dateFits || weekdayFits;
    if (months.values.includes(month + 1) && dayFits) {
      for (const hour of hours.values) for (const minute of minutes.values) {
        const run = utc ? new Date(Date.UTC(year, month, date, hour, minute)) : new Date(year, month, date, hour, minute);
        // A local time skipped by a clock change does not exist on that day.
        if (!utc && (run.getHours() !== hour || run.getMinutes() !== minute)) continue;
        if (run.getTime() >= start.getTime() && runs.length < count) runs.push(run);
      }
    }
    if (utc) day.setUTCDate(day.getUTCDate() + 1); else day.setDate(day.getDate() + 1);
  }
  return runs;
}

export function cronReport(input: string, options: CronOptions, now: Date = new Date()): string {
  const { zone, runs } = options;
  if (zone !== "utc" && zone !== "local") throw new InvalidTextInput("Choose UTC or local time.");
  if (!Number.isInteger(runs) || runs < 1 || runs > 20) throw new InvalidTextInput("Runs to list must be a whole number from 1 to 20.");
  const schedule = parseCron(input);
  const utc = zone === "utc";
  const stamp = (d: Date) => utc
    ? `${DAYS[d.getUTCDay()].slice(0, 3)} ${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`
    : `${DAYS[d.getDay()].slice(0, 3)} ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
  const upcoming = nextRuns(schedule, now, runs, zone);
  const lines = [`Expression: ${schedule.expression}`, "", ...schedule.fields.map((field, index) => `${FIELDS[index].label}: ${describe(field, index)}`)];
  if (!schedule.fields[2].any && !schedule.fields[4].any) lines.push("", "Both day fields are set, so it runs when either the day of month or the day of week matches.");
  lines.push("", `Next ${upcoming.length === 1 ? "run" : `${upcoming.length} runs`} (${utc ? "UTC" : "local time of this device"}):`);
  lines.push(...(upcoming.length ? upcoming.map(stamp) : ["None in the next 8 years. The date in this expression never occurs."]));
  return lines.join("\n");
}

export function run(input: string, options: CronOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => cronReport(text, { ...DEFAULT_CRON_OPTIONS, ...options }), ctx, { working: "Reading the schedule", done: "Schedule ready", failed: "Cron parsing" });
}
