/** Parse a JSON string once and return the parsed value or a readable syntax error. */
export function parseJsonText(input: string): { ok: true; value: unknown } | { ok: false; message: string } {
  try {
    return { ok: true, value: JSON.parse(input) as unknown };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "The input is not valid JSON.",
    };
  }
}

/**
 * Re-spaces JSON that has already been checked as valid, copying every string, number and literal exactly
 * as written. Going through JSON.parse and JSON.stringify would round large numbers, rewrite 1.0 as 1 and
 * drop repeated keys. indent 0 gives the minified form.
 */
export function reprintJson(validJson: string, indent: number | "\t"): string {
  const unit = indent === "\t" ? "\t" : " ".repeat(indent);
  const pretty = unit.length > 0;
  const n = validJson.length;
  let out = "";
  let depth = 0;
  let i = 0;
  const newline = () => { if (pretty) out += `\n${unit.repeat(depth)}`; };
  const nextSignificant = (from: number) => { let j = from; while (j < n && /\s/.test(validJson[j])) j += 1; return validJson[j]; };
  while (i < n) {
    const char = validJson[i];
    if (/\s/.test(char)) { i += 1; continue; }
    if (char === '"') {
      let j = i + 1;
      while (j < n && validJson[j] !== '"') j += validJson[j] === "\\" ? 2 : 1;
      out += validJson.slice(i, j + 1);
      i = j + 1;
    } else if (char === "{" || char === "[") {
      const closer = char === "{" ? "}" : "]";
      if (nextSignificant(i + 1) === closer) { out += char + closer; i = validJson.indexOf(closer, i) + 1; continue; }
      out += char;
      depth += 1;
      newline();
      i += 1;
    } else if (char === "}" || char === "]") {
      depth -= 1;
      newline();
      out += char;
      i += 1;
    } else if (char === ",") { out += ","; newline(); i += 1; }
    else if (char === ":") { out += pretty ? ": " : ":"; i += 1; }
    else {
      let j = i + 1;
      while (j < n && !/[\s,:\]}]/.test(validJson[j])) j += 1;
      out += validJson.slice(i, j);
      i = j;
    }
  }
  return out;
}
