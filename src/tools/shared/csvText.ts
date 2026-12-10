import { InvalidTextInput } from "./textTransform";

export type Delimiter = "," | "\t" | ";" | "|";
/** Parses delimited text per RFC 4180: quoted cells may hold the delimiter, quotes ("") and line breaks. */
export function parseDelimited(text: string, delimiter: Delimiter = ","): string[][] {
  const input = text.replace(/^\uFEFF/, "");
  if (!input.trim()) throw new InvalidTextInput("Enter some data first.");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let wasQuoted = false;
  const endRow = () => {
    row.push(cell);
    if (row.length > 1 || row[0] !== "" || wasQuoted) rows.push(row);
    row = [];
    cell = "";
    wasQuoted = false;
  };
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"') {
        if (input[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") { quoted = true; wasQuoted = true; }
    else if (ch === delimiter) { row.push(cell); cell = ""; wasQuoted = false; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      endRow();
    } else cell += ch;
  }
  if (quoted) throw new InvalidTextInput("A quoted cell is never closed. Check for a missing double quote.");
  endRow();
  if (rows.length === 0) throw new InvalidTextInput("Enter some data first.");
  return rows;
}

/** Writes rows back, quoting only cells that need it. Cell values are not altered. */
export function formatDelimited(rows: string[][], delimiter: "," | "\t" = ","): string {
  const needsQuote = delimiter === "," ? /[",\r\n]/ : /["\t\r\n]/;
  return rows.map((row) => row.map((cell) => (needsQuote.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(delimiter)).join("\n");
}

/** Resolves "2", "1-3" or a header name (case-insensitive) to zero-based column indexes, in the order given. */
export function resolveColumns(spec: string, headers: string[]): number[] {
  const parts = spec.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) throw new InvalidTextInput("Enter at least one column, for example 1,3 or a column name.");
  const names = headers.map((header) => header.trim().toLowerCase());
  const indexes: number[] = [];
  const add = (index: number, label: string) => {
    if (index < 0 || index >= headers.length) throw new InvalidTextInput(`Column ${label} does not exist. This data has ${headers.length} columns.`);
    if (!indexes.includes(index)) indexes.push(index);
  };
  for (const part of parts) {
    const byName = names.indexOf(part.toLowerCase());
    const range = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (byName !== -1) add(byName, part);
    else if (/^\d+$/.test(part)) add(Number(part) - 1, part);
    else if (range && Number(range[1]) <= Number(range[2])) for (let n = Number(range[1]); n <= Number(range[2]); n += 1) add(n - 1, String(n));
    else throw new InvalidTextInput(`No column is named "${part}". Use a column number or an exact column name.`);
  }
  return indexes;
}
