// Neutralize formula prefixes, including whitespace/BOM before the formula, before CSV quoting.
const FORMULA = /^(?:[\t\r\n]|[\s\uFEFF]*[=+\-@])/;

export function csvCell(v: string): string {
  const safe = FORMULA.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** UTF-8 with BOM so Excel shows accented and non-Latin text correctly. */
export function toCsv(headers: string[], rows: string[][]): Uint8Array {
  const text = [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  return new TextEncoder().encode("\uFEFF" + text);
}
