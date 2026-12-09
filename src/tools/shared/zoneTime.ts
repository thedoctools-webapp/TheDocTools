/** Wall-clock time in named time zones, with real daylight-saving rules from the browser's zone data. */
export interface WallTime { year: number; month: number; day: number; hour: number; minute: number; second: number }

const pad = (value: number) => String(value).padStart(2, "0");

/** The zone's canonical name, or null when the browser does not know it. */
export function canonicalTimeZone(name: string): string | null {
  try { return new Intl.DateTimeFormat("en-US", { timeZone: name.trim() }).resolvedOptions().timeZone; } catch { return null; }
}

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function wallTimeIn(date: Date, timeZone: string): WallTime {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(date);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { year: part("year"), month: part("month"), day: part("day"), hour: part("hour"), minute: part("minute"), second: part("second") };
}

function asUtc(wall: WallTime): number {
  const date = new Date(Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second));
  date.setUTCFullYear(wall.year);
  return date.getTime();
}

/** Minutes the zone is ahead of UTC at that moment (negative when behind). */
export function zoneOffsetMinutes(date: Date, timeZone: string): number {
  return Math.round((asUtc(wallTimeIn(date, timeZone)) - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

/** "UTC+05:30". Worked out here because browsers word offsets differently. */
export function formatOffset(minutes: number): string {
  return `UTC${minutes < 0 ? "-" : "+"}${pad(Math.floor(Math.abs(minutes) / 60))}:${pad(Math.abs(minutes) % 60)}`;
}

export function formatWall(wall: WallTime, withSeconds = true): string {
  return `${String(wall.year).padStart(4, "0")}-${pad(wall.month)}-${pad(wall.day)} ${pad(wall.hour)}:${pad(wall.minute)}${withSeconds ? `:${pad(wall.second)}` : ""}`;
}

/** True when the calendar date and clock time exist at all (no 30 February, no 25:00). */
export function isRealWallTime(wall: WallTime): boolean {
  const check = new Date(asUtc(wall));
  return wall.month >= 1 && wall.month <= 12 && wall.hour <= 23 && wall.minute <= 59 && wall.second <= 59 && check.getUTCMonth() === wall.month - 1 && check.getUTCDate() === wall.day;
}

/**
 * The moments at which a zone's clocks show this wall time: none when clocks skip it (spring forward),
 * two when it happens twice (clocks go back), otherwise one.
 */
export function instantsForWallTime(wall: WallTime, timeZone: string): Date[] {
  const target = asUtc(wall);
  const found = new Set<number>();
  for (const probe of [target - 86_400_000, target, target + 86_400_000]) {
    const candidate = target - zoneOffsetMinutes(new Date(probe), timeZone) * 60000;
    if (asUtc(wallTimeIn(new Date(candidate), timeZone)) === target) found.add(candidate);
  }
  return [...found].sort((a, b) => a - b).map((ms) => new Date(ms));
}

/** Day number within the year for a calendar date (1 January is 1). Worked out on the calendar, so clock changes cannot shift it. */
export function dayOfYear(year: number, month: number, day: number): number {
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86_400_000) + 1;
}

/** ISO 8601 week number: weeks start on Monday and week 1 holds the year's first Thursday. */
export function isoWeek(year: number, month: number, day: number): number {
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  return Math.ceil(((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
}
