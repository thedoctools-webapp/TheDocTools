import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { canonicalTimeZone, formatOffset, formatWall, instantsForWallTime, isRealWallTime, wallTimeIn, zoneOffsetMinutes, type WallTime } from "../shared/zoneTime";

export interface ZoneOptions { value: string; from: string; to: string }
export const DEFAULT_ZONE_OPTIONS: ZoneOptions = { value: "", from: "UTC", to: "UTC" };

const WHEN = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?$/;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const weekday = (wall: WallTime) => WEEKDAYS[new Date(Date.UTC(wall.year, wall.month - 1, wall.day)).getUTCDay()];

function hoursApart(minutes: number): string {
  const hours = Math.floor(Math.abs(minutes) / 60), rest = Math.abs(minutes) % 60;
  return [hours ? `${hours} ${hours === 1 ? "hour" : "hours"}` : "", rest ? `${rest} minutes` : ""].filter(Boolean).join(" ");
}

export function convertTimeZone(options: ZoneOptions): string {
  const match = WHEN.exec(options.value.trim());
  if (!match) throw new InvalidTextInput("Write the date and time as 2026-12-09 14:30.");
  // Zones are shown under the name the user typed; browsers disagree on canonical names (Asia/Kolkata or Asia/Calcutta).
  const from = options.from.trim(), to = options.to.trim();
  if (from === "" || !canonicalTimeZone(from)) throw new InvalidTextInput(`"${options.from.trim()}" is not a time zone this browser knows. Use a name such as Europe/London, America/New_York or UTC.`);
  if (to === "" || !canonicalTimeZone(to)) throw new InvalidTextInput(`"${options.to.trim()}" is not a time zone this browser knows. Use a name such as Asia/Karachi, Asia/Tokyo or UTC.`);
  const wall: WallTime = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]), hour: Number(match[4]), minute: Number(match[5]), second: Number(match[6] ?? 0) };
  if (!isRealWallTime(wall)) throw new InvalidTextInput("This date or time does not exist. Check the month, day and time.");
  const moments = instantsForWallTime(wall, from);
  if (moments.length === 0) throw new InvalidTextInput(`${formatWall(wall, false)} does not exist in ${from}: clocks move forward on that day and skip this time.`);
  const blocks = moments.map((moment) => {
    const fromOffset = zoneOffsetMinutes(moment, from), toOffset = zoneOffsetMinutes(moment, to);
    const result = wallTimeIn(moment, to);
    const gap = toOffset - fromOffset;
    return [
      `${formatWall(wall, false)} ${weekday(wall)} in ${from} (${formatOffset(fromOffset)})`,
      `= ${formatWall(result, false)} ${weekday(result)} in ${to} (${formatOffset(toOffset)})`,
      gap === 0 ? `${to} and ${from} show the same time on this date.` : `${to} is ${hoursApart(gap)} ${gap > 0 ? "ahead of" : "behind"} ${from} on this date.`,
      `UTC: ${moment.toISOString().replace(".000Z", "Z")}`,
    ].join("\n");
  });
  if (blocks.length === 1) return blocks[0];
  return `This time happens twice in ${from} because clocks go back on that day.\n\nFirst time:\n${blocks[0]}\n\nSecond time:\n${blocks[1]}`;
}

export function run(_input: string, options: ZoneOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => convertTimeZone({ ...DEFAULT_ZONE_OPTIONS, ...options }), ctx, { working: "Converting", done: "Conversion ready", failed: "Time zone conversion" });
}
