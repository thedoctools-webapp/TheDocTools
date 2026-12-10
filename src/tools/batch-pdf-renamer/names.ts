// Pure naming rules for Batch PDF Renamer. Kept apart from the engine so the options panel can preview names.

export interface RenameOptions {
  /** Name pattern. {n} = number, {name} = original name, {date} = today (YYYY-MM-DD). */
  pattern: string;
  start: number;
  /** Minimum digits for {n}, e.g. 3 gives 001. */
  digits: number;
}

const BAD = /[\\/:*?"<>|\u0000-\u001f\u007f]/g;

/** Pure: a safe file name with .pdf, no folders, no characters Windows or macOS reject. */
export function safeName(raw: string): string {
  let s = raw.replace(BAD, "-").replace(/\s+/g, " ").trim().replace(/^[.\s]+/, "").replace(/[.\s]+$/, "");
  s = s.replace(/\.pdf$/i, "").replace(/[.\s]+$/, "");
  if (!s) s = "document";
  return `${s.slice(0, 180)}.pdf`;
}

/** Pure: builds the new names in order. Repeated names get " (2)", " (3)" so no file overwrites another. */
export function buildNames(originals: string[], o: RenameOptions, today = new Date()): string[] {
  const date = today.toISOString().slice(0, 10);
  const start = Number.isFinite(o.start) ? Math.max(0, Math.floor(o.start)) : 1;
  const digits = Math.min(6, Math.max(1, Math.floor(o.digits) || 1));
  const pattern = o.pattern.trim() || "{name}";
  const used = new Map<string, number>();
  return originals.map((orig, i) => {
    const base = orig.replace(/\.pdf$/i, "");
    // One pass with a function: a file name holding "$&" or "{date}" is inserted as it is, never read as a pattern.
    const values: Record<string, string> = { n: String(start + i).padStart(digits, "0"), name: base, date };
    const raw = pattern.replace(/\{(n|name|date)\}/gi, (_whole, key: string) => values[key.toLowerCase()]);
    let name = safeName(raw);
    const key = name.toLowerCase();
    const seen = used.get(key) ?? 0;
    used.set(key, seen + 1);
    if (seen > 0) {
      name = name.replace(/\.pdf$/, ` (${seen + 1}).pdf`);
      used.set(name.toLowerCase(), 1);
    }
    return name;
  });
}
