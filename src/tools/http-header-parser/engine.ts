import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export type HeaderFormat = "list" | "json";
export interface HeaderOptions { format: HeaderFormat }
export const DEFAULT_HEADER_OPTIONS: HeaderOptions = { format: "list" };

/** Header names are HTTP tokens (RFC 9110); a leading colon allows HTTP/2 names such as :status. */
const HEADER_LINE = /^(:?[!#$%&'*+\-.^_`|~0-9A-Za-z]+):[ \t]*(.*)$/;
const START_LINE = /^(?:HTTP\/\d(?:\.\d)?\s+\d{3}\b.*|[A-Z]+\s+\S+\s+HTTP\/\d(?:\.\d)?)$/;

export interface ParsedHeaders { startLine: string; headers: [string, string][]; skipped: { line: number; text: string }[] }

export function parseHeaders(input: string): ParsedHeaders {
  const result: ParsedHeaders = { startLine: "", headers: [], skipped: [] };
  let seenContent = false;
  input.split(/\r?\n/).forEach((raw, index) => {
    if (raw.trim() === "") return;
    // A line starting with a space continues the previous header value (old-style folding).
    if (/^[ \t]/.test(raw) && result.headers.length > 0) {
      const last = result.headers[result.headers.length - 1];
      last[1] = `${last[1]} ${raw.trim()}`.trim();
      return;
    }
    const line = raw.trim();
    if (!seenContent && START_LINE.test(line)) { result.startLine = line; seenContent = true; return; }
    seenContent = true;
    const match = HEADER_LINE.exec(line);
    if (match) result.headers.push([match[1], match[2].trim()]);
    else result.skipped.push({ line: index + 1, text: line });
  });
  return result;
}

export function headerReport(input: string, options: HeaderOptions): string {
  if (input.trim() === "") throw new InvalidTextInput("Paste some HTTP headers first.");
  const parsed = parseHeaders(input);
  if (parsed.headers.length === 0) throw new InvalidTextInput("No headers were found. Each header is a line such as Content-Type: text/html.");
  if (options.format === "json") {
    // Null-prototype object so a header named like a built-in is stored like any other; names are compared without case, as HTTP does.
    const byName: Record<string, { name: string; values: string[] }> = Object.create(null);
    for (const [name, value] of parsed.headers) (byName[name.toLowerCase()] ??= { name, values: [] }).values.push(value);
    const headers: Record<string, string | string[]> = Object.create(null);
    for (const { name, values } of Object.values(byName)) headers[name] = values.length === 1 ? values[0] : values;
    return JSON.stringify({ ...(parsed.startLine ? { startLine: parsed.startLine } : {}), headers, ...(parsed.skipped.length ? { linesNotUnderstood: parsed.skipped } : {}) }, null, 2);
  }
  const lines: string[] = [];
  if (parsed.startLine) lines.push(`Start line: ${parsed.startLine}`, "");
  lines.push(`Headers (${parsed.headers.length}):`, ...parsed.headers.map(([name, value]) => `${name}: ${value}`));
  if (parsed.skipped.length) lines.push("", `Lines not understood (${parsed.skipped.length}):`, ...parsed.skipped.map((s) => `Line ${s.line}: ${s.text}`));
  return lines.join("\n");
}

export function run(input: string, options: HeaderOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => headerReport(text, { ...DEFAULT_HEADER_OPTIONS, ...options }), ctx, { working: "Reading headers", done: "Headers ready", failed: "Header parsing" });
}
