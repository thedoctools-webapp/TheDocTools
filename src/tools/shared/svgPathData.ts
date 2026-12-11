import { InvalidTextInput } from "./textTransform";

const PATH_CHARS = /^[MmZzLlHhVvCcSsQqTtAa0-9eE\s,.+-]+$/;

/** SVG path data that is safe to write into a `d="..."` attribute: commands, numbers and separators only. */
export function checkPathData(text: string): string {
  const path = text.trim().replace(/\s+/g, " ");
  if (path === "") throw new InvalidTextInput("Enter path data, for example M 10 80 L 100 20.");
  if (path.length > 20000) throw new InvalidTextInput("Path data must be at most 20,000 characters.");
  const bad = [...path].find((character) => !PATH_CHARS.test(character));
  if (bad) throw new InvalidTextInput(`Path data cannot contain "${bad}". Use path commands (M, L, H, V, C, S, Q, T, A, Z), numbers, spaces and commas.`);
  if (!/^[Mm]/.test(path)) throw new InvalidTextInput("Path data must start with a move command (M or m).");
  return path;
}
