// CSV for report tools. Values that a spreadsheet would run as a formula (=, +, -, @, tab, CR)
// get a leading apostrophe, so a hostile PDF cannot plant formulas in the user's spreadsheet.
const FORMULA = /^[=+\-@\t\r]/;

export function csvCell(v: string): string {
  const safe = FORMULA.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** UTF-8 with BOM so Excel shows accented and non-Latin text correctly. */
export function toCsv(headers: string[], rows: string[][]): Uint8Array {
  const text = [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  return new TextEncoder().encode("\uFEFF" + text);
}
