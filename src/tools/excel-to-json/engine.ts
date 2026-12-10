import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { baseName, cellJson, cellText, openWorkbook, plural, runWorkbookTool, sheetGrid, type JsonValue } from "../shared/workbook";

export interface Options { sheets: "all" | "first"; shape: "objects" | "arrays"; dates: "iso" | "number" }

/** Column letters for a zero-based column: 0 is A, 26 is AA. */
export function columnLetters(index: number): string {
  let n = index + 1, out = "";
  while (n > 0) { const r = (n - 1) % 26; out = String.fromCharCode(65 + r) + out; n = Math.floor((n - 1) / 26); }
  return out;
}

/** Header names that never collide: a blank one is named after its column, a repeat gets (2), (3). */
export function headerNames(raw: string[]): { names: string[]; renamed: number } {
  const taken = new Set<string>(); let renamed = 0;
  const names = raw.map((text, i) => {
    const base = text.trim() === "" ? `Column ${columnLetters(i)}` : text;
    let name = base, n = 2;
    while (taken.has(name)) name = `${base} (${n++})`;
    if (name !== text) renamed++;
    taken.add(name);
    return name;
  });
  return { names, renamed };
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext): Promise<EngineResult> => runWorkbookTool(ctx, "excel-to-json", async () => {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one workbook." } };
  const file = input[0];
  ctx.onProgress(10, `Reading ${file.name}`);
  const { XLSX, book, date1904, hidden } = await openWorkbook(file);
  const names = options.sheets === "first" ? book.SheetNames.slice(0, 1) : book.SheetNames;
  const result: Record<string, unknown[]> = {};
  let rows = 0, renamed = 0, blank = 0, unsaved = 0, hiddenUsed = 0;
  names.forEach((name, i) => {
    throwIfAborted(ctx.signal);
    ctx.onProgress(20 + Math.round((70 * i) / names.length), `Reading sheet ${name}`);
    const grid = sheetGrid(XLSX, book, name);
    unsaved += grid.unsaved;
    if (hidden.has(name)) hiddenUsed++;
    const values = grid.cells.map((row) => row.map((cell) => cellJson(XLSX, cell, date1904, options.dates)));
    if (options.shape === "arrays") { result[name] = values; rows += values.length; return; }
    if (!grid.rows) { result[name] = []; return; }
    const head = headerNames(grid.cells[0].map((cell) => cellText(XLSX, cell, date1904, { numbers: "shown", dates: "shown" })));
    renamed += head.renamed;
    const list: Record<string, JsonValue>[] = [];
    for (const row of values.slice(1)) {
      if (row.every((v) => v === null)) { blank++; continue; }
      const item: Record<string, JsonValue> = {};
      head.names.forEach((key, c) => { item[key] = row[c] ?? null; });
      list.push(item);
    }
    result[name] = list; rows += list.length;
  });
  const data = new TextEncoder().encode(JSON.stringify(options.sheets === "first" ? result[names[0]] : result, null, 2) + "\n");
  const notes = [`${plural(rows, "row")} from ${plural(names.length, "sheet")}`];
  if (options.sheets === "first" && book.SheetNames.length > 1) notes.push(`${plural(book.SheetNames.length - 1, "other sheet")} left out`);
  if (hiddenUsed) notes.push(`${plural(hiddenUsed, "hidden sheet")} included`);
  if (renamed) notes.push(`${plural(renamed, "blank or repeated column name")} given a name of its own`);
  if (blank) notes.push(`${plural(blank, "empty row")} skipped`);
  if (unsaved) notes.push(`${plural(unsaved, "formula")} had no saved result and came out as null`);
  ctx.onProgress(100, "Done");
  return { ok: true, data, files: [{ name: `${baseName(file.name)}.json`, data, mime: "application/json" }], stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: rows, note: notes.join(", ") } };
});
