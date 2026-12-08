import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { parseDelimited } from "../shared/csvText";

const escapeXml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Turns a header into a valid XML element name; unusable or repeated headers get a numbered fallback. */
function elementNames(headers: string[]): string[] {
  const used = new Set<string>();
  return headers.map((header, index) => {
    let name = header.trim().replace(/[^\p{L}\p{N}_.-]+/gu, "_").replace(/^_+|_+$/g, "");
    if (!name) name = `column_${index + 1}`;
    if (!/^[\p{L}_]/u.test(name) || /^xml/i.test(name)) name = `_${name}`;
    let unique = name;
    for (let n = 2; used.has(unique); n += 1) unique = `${name}_${n}`;
    used.add(unique);
    return unique;
  });
}

export function csvToXml(input: string): string {
  const rows = parseDelimited(input);
  if (rows.length < 2) throw new InvalidTextInput("Add a header row and at least one data row.");
  const names = elementNames(rows[0]);
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', "<records>"];
  for (const row of rows.slice(1)) {
    lines.push("  <record>");
    names.forEach((name, index) => lines.push(`    <${name}>${escapeXml(row[index] ?? "")}</${name}>`));
    lines.push("  </record>");
  }
  lines.push("</records>");
  return lines.join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, csvToXml, ctx, { working: "Converting CSV", done: "Converted to XML", failed: "Conversion" });
}
