import type { EngineContext } from "../types";
import { cssIdent, InvalidTextInput, numberBetween, pick, printRule, px, runGenerator, trackSize, type CssDecl } from "../shared/cssValues";

export const GRID_PLACE = ["stretch", "start", "center", "end"] as const;
export const MAX_GRID_TRACKS = 12;
export interface GridOptions { columns: string[]; rows: string[]; columnGap: number; rowGap: number; justifyItems: string; alignItems: string; areas: string }
export const DEFAULT_GRID_OPTIONS: GridOptions = { columns: ["1fr", "1fr", "1fr"], rows: ["100px", "100px"], columnGap: 12, rowGap: 12, justifyItems: "stretch", alignItems: "stretch", areas: "" };
export const GRID_PRESETS: ReadonlyArray<readonly [string, Pick<GridOptions, "columns" | "rows" | "areas">]> = [
  ["Holy grail", { columns: ["1fr", "3fr", "1fr"], rows: ["80px", "1fr", "60px"], areas: "header header header\nnav main aside\nfooter footer footer" }],
  ["Dashboard", { columns: ["240px", "1fr"], rows: ["64px", "1fr"], areas: "nav header\nnav main" }],
  ["Cards 3 by 3", { columns: ["1fr", "1fr", "1fr"], rows: ["1fr", "1fr", "1fr"], areas: "" }],
];

function tracks(list: string[], label: string): string[] {
  if (list.length < 1 || list.length > MAX_GRID_TRACKS) throw new InvalidTextInput(`Use 1 to ${MAX_GRID_TRACKS} ${label.toLowerCase()}s.`);
  return list.map((text, index) => trackSize(text, `${label} ${index + 1}`));
}

/**
 * The area names row by row, or null when the box is empty. CSS drops the whole declaration when the
 * map does not fit the grid or an area is not one rectangle, so both are refused here with the reason.
 */
export function gridAreas(options: GridOptions): string[][] | null {
  const lines = options.areas.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  if (lines.length !== options.rows.length) throw new InvalidTextInput(`The area map has ${lines.length} line${lines.length === 1 ? "" : "s"} but the grid has ${options.rows.length} row${options.rows.length === 1 ? "" : "s"}. Write one line per row.`);
  const map = lines.map((line, row) => {
    const names = line.split(/\s+/).map((name) => (/^\.+$/.test(name) ? "." : cssIdent(name, "Area name")));
    if (names.length !== options.columns.length) throw new InvalidTextInput(`Line ${row + 1} of the area map names ${names.length} cell${names.length === 1 ? "" : "s"} but the grid has ${options.columns.length} column${options.columns.length === 1 ? "" : "s"}.`);
    return names;
  });
  const boxes = new Map<string, { top: number; left: number; bottom: number; right: number; cells: number }>();
  map.forEach((names, row) => names.forEach((name, column) => {
    if (name === ".") return;
    const box = boxes.get(name) ?? { top: row, left: column, bottom: row, right: column, cells: 0 };
    boxes.set(name, { top: Math.min(box.top, row), left: Math.min(box.left, column), bottom: Math.max(box.bottom, row), right: Math.max(box.right, column), cells: box.cells + 1 });
  }));
  for (const [name, box] of boxes) {
    if ((box.bottom - box.top + 1) * (box.right - box.left + 1) !== box.cells) throw new InvalidTextInput(`Area "${name}" is not one rectangle. Each area must cover a single block of cells.`);
  }
  return map;
}

export function gridAreaNames(options: GridOptions): string[] {
  return [...new Set((gridAreas(options) ?? []).flat().filter((name) => name !== "."))];
}

/** `oneLine` writes the area map on one line, which is what an inline style needs. */
export function gridContainer(options: GridOptions, oneLine = false): CssDecl[] {
  const columns = tracks(options.columns, "Column"), rows = tracks(options.rows, "Row");
  const areas = gridAreas(options);
  const rowGap = px(numberBetween(options.rowGap, "Row gap", 0, 200)), columnGap = px(numberBetween(options.columnGap, "Column gap", 0, 200));
  const out: CssDecl[] = [["display", "grid"], ["grid-template-columns", columns.join(" ")], ["grid-template-rows", rows.join(" ")]];
  if (areas) out.push(["grid-template-areas", areas.map((names) => `"${names.join(" ")}"`).join(oneLine ? " " : "\n    ")]);
  out.push(["gap", rowGap === columnGap ? rowGap : `${rowGap} ${columnGap}`]);
  out.push(["justify-items", pick(options.justifyItems, GRID_PLACE, "justify-items")], ["align-items", pick(options.alignItems, GRID_PLACE, "align-items")]);
  return out;
}

export function gridCss(options: GridOptions): string {
  const rules = [printRule(".grid", gridContainer(options)).replace("grid-template-areas: ", "grid-template-areas:\n    ")];
  for (const name of gridAreaNames(options)) rules.push(printRule(`.${name}`, [["grid-area", name]]));
  return rules.join("\n\n");
}

export const run = (_input: string, options: GridOptions, ctx: EngineContext) => runGenerator(gridCss, DEFAULT_GRID_OPTIONS, options, ctx, "grid rules");
