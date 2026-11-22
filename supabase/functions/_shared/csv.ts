const FORMULA = /^(?:[\t\r\n]|[\s\uFEFF]*[=+\-@])/;

export function csvCell(value: unknown): string {
  const raw = value == null
    ? ""
    : typeof value === "string"
    ? value
    : JSON.stringify(value) ?? "";
  const safe = FORMULA.test(raw) ? `'${raw}` : raw;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}