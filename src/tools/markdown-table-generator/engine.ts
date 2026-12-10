import type { EngineContext, EngineResult } from "../types";
import { parseDelimited, type Delimiter } from "../shared/csvText";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export type TableSeparator = "comma" | "tab" | "semicolon" | "pipe";
export type TableAlign = "none" | "left" | "center" | "right";
export interface MarkdownTableOptions { separator: TableSeparator; align: TableAlign; pad: boolean }
export const DEFAULT_OPTIONS: MarkdownTableOptions = { separator: "comma", align: "none", pad: true };

const DELIMITERS: Record<TableSeparator, Delimiter> = { comma: ",", tab: "\t", semicolon: ";", pipe: "|" };
export const MAX_COLUMNS = 200;

/** A cell as Markdown table text: "|" and "\" are escaped so they cannot end the cell, and a line break becomes <br>. */
export function tableCell(value: string): string {
  return value.trim().replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r\n|\r|\n/g, "<br>");
}

const width = (text: string) => Array.from(text).length;

export function markdownTable(text: string, options: MarkdownTableOptions = DEFAULT_OPTIONS): string {
  const delimiter = DELIMITERS[options.separator];
  if (!delimiter) throw new InvalidTextInput("Choose how the columns are separated.");
  const rows = parseDelimited(text, delimiter).filter((row) => row.some((value) => value.trim() !== "")).map((row) => row.map(tableCell));
  if (rows.length === 0) throw new InvalidTextInput("Enter some data first.");
  const columns = Math.max(...rows.map((row) => row.length));
  if (columns > MAX_COLUMNS) throw new InvalidTextInput(`This data has ${columns} columns. A Markdown table of more than ${MAX_COLUMNS} columns is not readable; check the separator setting.`);
  for (const row of rows) while (row.length < columns) row.push("");
  const rule = (size: number) => {
    const dashes = "-".repeat(Math.max(3, size) - (options.align === "center" ? 2 : options.align === "none" ? 0 : 1));
    return options.align === "left" ? `:${dashes}` : options.align === "right" ? `${dashes}:` : options.align === "center" ? `:${dashes}:` : dashes;
  };
  const sizes = Array.from({ length: columns }, (_, c) => (options.pad ? Math.max(3, ...rows.map((row) => width(row[c]))) : 3));
  const fit = (value: string, c: number) => {
    if (!options.pad) return value;
    const gap = sizes[c] - width(value);
    if (options.align === "right") return " ".repeat(gap) + value;
    if (options.align === "center") return " ".repeat(Math.floor(gap / 2)) + value + " ".repeat(gap - Math.floor(gap / 2));
    return value + " ".repeat(gap);
  };
  const line = (row: string[]) => `| ${row.map(fit).join(" | ")} |`;
  return [line(rows[0]), `| ${sizes.map(rule).join(" | ")} |`, ...rows.slice(1).map(line)].join("\n");
}

export function run(input: string, options: MarkdownTableOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => markdownTable(text, { ...DEFAULT_OPTIONS, ...options }), ctx, { working: "Building the table", done: "Table ready", failed: "Markdown table" });
}
