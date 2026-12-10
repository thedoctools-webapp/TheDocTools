// Breaks text into lines that fit a width, so generated PDFs and pictures never cut a line short.
// `measure` returns the drawn width of a string in the same unit as maxWidth.
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const raw of text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")) {
    if (raw === "" || measure(raw) <= maxWidth) { out.push(raw); continue; }
    let line = "";
    // Words keep together where they fit; a single word wider than the line is broken by character.
    for (const word of raw.split(/(?<= )/)) {
      if (measure(line + word.trimEnd()) <= maxWidth) { line += word; continue; }
      if (line.trim() !== "") { out.push(line.trimEnd()); line = ""; }
      let rest = word;
      while (measure(rest.trimEnd()) > maxWidth) {
        const chars = Array.from(rest);
        let n = 1;
        while (n < chars.length && measure(chars.slice(0, n + 1).join("")) <= maxWidth) n++;
        out.push(chars.slice(0, n).join(""));
        rest = chars.slice(n).join("");
      }
      line = rest;
    }
    if (line.trim() !== "" || out.length === 0) out.push(line.trimEnd());
  }
  return out;
}
