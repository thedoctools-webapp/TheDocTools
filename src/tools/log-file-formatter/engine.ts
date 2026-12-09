import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export type LogFilter = "all" | "warn" | "error";
export interface LogOptions { show: LogFilter }
export const DEFAULT_LOG_OPTIONS: LogOptions = { show: "all" };

const TIME = /^\[?(\d{4}[-/]\d{2}[-/]\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?: ?(?:Z|[+-]\d{2}:?\d{2}))?)\]?[ \t]*/;
const NAMES = "TRACE|DEBUG|INFO|NOTICE|WARNING|WARN|ERROR|ERR|FATAL|CRITICAL|CRIT";
/** A level is read only at the start of an entry: any case inside brackets, capitals otherwise. "info" inside a message is left alone. */
const LEVEL = new RegExp(`^(?:[\\[(<][ \\t]*((?i:${NAMES}))[ \\t]*[\\])>]|(${NAMES})(?![\\p{L}\\p{N}_]))[ \\t]*[:|-]?[ \\t]*`, "u");
const SHOWN: Record<string, string> = { WARNING: "WARN", ERR: "ERROR", CRITICAL: "FATAL", CRIT: "FATAL" };
const RANK: Record<string, number> = { TRACE: 0, DEBUG: 1, INFO: 2, NOTICE: 2, LOG: 2, WARN: 3, ERROR: 4, FATAL: 5 };
const MINIMUM: Record<LogFilter, number> = { all: 0, warn: 3, error: 4 };

export interface LogEntry { line: number; time: string; level: string; message: string; more: string[] }

export function parseLog(text: string): LogEntry[] {
  const entries: LogEntry[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    if (raw.trim() === "") return;
    let rest = raw, time = "", level = "";
    const takeTime = () => { const m = TIME.exec(rest); if (m) { time = m[1]; rest = rest.slice(m[0].length); } };
    takeTime();
    const found = LEVEL.exec(rest);
    if (found) { const name = (found[1] ?? found[2]).toUpperCase(); level = SHOWN[name] ?? name; rest = rest.slice(found[0].length); if (!time) takeTime(); }
    // An indented line with no time or level of its own belongs to the entry above (stack traces, wrapped text).
    if (!time && !level && /^[ \t]/.test(raw) && entries.length > 0) { entries[entries.length - 1].more.push(raw); return; }
    entries.push({ line: index + 1, time, level: level || "LOG", message: rest, more: [] });
  });
  return entries;
}

export function formatLog(text: string, options: LogOptions): string {
  if (text.trim() === "") throw new InvalidTextInput("Paste some log lines first.");
  const minimum = MINIMUM[options.show];
  if (minimum === undefined) throw new InvalidTextInput("Choose which levels to show.");
  const entries = parseLog(text);
  const shown = entries.filter((entry) => RANK[entry.level] >= minimum);
  if (shown.length === 0) throw new InvalidTextInput(`None of the ${entries.length} entries is at this level or above. Choose a lower level.`);
  const lineWidth = String(shown[shown.length - 1].line).length;
  const timeWidth = Math.max(...shown.map((entry) => entry.time.length));
  const levelWidth = Math.max(...shown.map((entry) => entry.level.length));
  const body = shown.map((entry) => [
    [String(entry.line).padStart(lineWidth), ...(timeWidth ? [entry.time.padEnd(timeWidth)] : []), entry.level.padEnd(levelWidth), entry.message].join("  ").replace(/[ \t]+$/, ""),
    ...entry.more,
  ].join("\n")).join("\n");
  const tally = new Map<string, number>();
  for (const entry of entries) tally.set(entry.level, (tally.get(entry.level) ?? 0) + 1);
  const counts = [...tally].sort((a, b) => RANK[b[0]] - RANK[a[0]]).map(([level, count]) => `${level} ${count}`).join(", ");
  return `${body}\n\nEntries: ${entries.length} (${counts})${shown.length < entries.length ? `\nShown: ${shown.length}` : ""}`;
}

export function run(input: string, options: LogOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => formatLog(text, { ...DEFAULT_LOG_OPTIONS, ...options }), ctx, { working: "Reading log lines", done: "Log ready", failed: "Log formatting" });
}
