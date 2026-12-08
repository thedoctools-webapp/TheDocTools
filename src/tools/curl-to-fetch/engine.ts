import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

const ANSI: Record<string, string> = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', a: "\x07", b: "\b", f: "\f", v: "\v", "0": "\0" };

/** Splits a command line the way a POSIX shell does, so quoted text keeps its exact spacing and line breaks. */
export function splitShellWords(command: string): string[] {
  const src = command.replace(/\r\n/g, "\n");
  const words: string[] = [];
  let word: string | null = null;
  const n = src.length;
  let i = 0;
  const unclosed = () => new InvalidTextInput("A quote in this command is never closed.");
  while (i < n) {
    const char = src[i];
    if (/\s/.test(char)) { if (word !== null) { words.push(word); word = null; } i += 1; continue; }
    if (char === "\\" && src[i + 1] === "\n") { i += 2; continue; } // line continuation
    word ??= "";
    if (char === "\\") {
      if (src[i + 1] !== "\n" && i + 1 < n) word += src[i + 1];
      i += 2;
    } else if (char === "'") {
      const end = src.indexOf("'", i + 1);
      if (end < 0) throw unclosed();
      word += src.slice(i + 1, end);
      i = end + 1;
    } else if (char === '"') {
      let j = i + 1;
      for (;;) {
        if (j >= n) throw unclosed();
        if (src[j] === '"') break;
        if (src[j] === "\\" && j + 1 < n) {
          const next = src[j + 1];
          if (next === "\n") { /* line continuation */ } else if ('"\\$`'.includes(next)) word += next; else word += `\\${next}`;
          j += 2;
        } else { word += src[j]; j += 1; }
      }
      i = j + 1;
    } else if (char === "$" && src[i + 1] === "'") {
      let j = i + 2;
      for (;;) {
        if (j >= n) throw unclosed();
        if (src[j] === "'") break;
        if (src[j] === "\\" && j + 1 < n) {
          const next = src[j + 1];
          const hex = next === "x" ? /^[0-9a-fA-F]{1,2}/.exec(src.slice(j + 2, j + 4)) : next === "u" ? /^[0-9a-fA-F]{1,4}/.exec(src.slice(j + 2, j + 6)) : null;
          if (hex) { word += String.fromCharCode(parseInt(hex[0], 16)); j += 2 + hex[0].length; }
          else { word += ANSI[next] ?? `\\${next}`; j += 2; }
        } else { word += src[j]; j += 1; }
      }
      i = j + 1;
    } else { word += char; i += 1; }
  }
  if (word !== null) words.push(word);
  return words;
}

const DATA_FLAGS = new Set(["-d", "--data", "--data-raw", "--data-binary", "--data-ascii"]);
/** Options that take a value this tool does not need; the value is skipped so it is not mistaken for the URL. */
const SKIP_WITH_VALUE = new Set(["-o", "--output", "-m", "--max-time", "--connect-timeout", "-x", "--proxy", "--retry", "-w", "--write-out", "-c", "--cookie-jar", "--cacert", "--cert", "--key", "-E", "--resolve", "--retry-delay", "--limit-rate", "-K", "--config"]);

/** Converts a curl command to a fetch() call. Header values and the request body are carried over exactly. */
export function curlToFetch(command: string): string {
  if (!command.trim()) throw new InvalidTextInput("Paste a curl command first.");
  const words = splitShellWords(command.trim());
  if (words[0]?.toLowerCase() !== "curl") throw new InvalidTextInput("The command must start with curl.");
  let url = "";
  let method = "";
  const headers: Array<[string, string]> = [];
  const data: string[] = [];
  let user = "";
  const setHeader = (name: string, value: string) => {
    const at = headers.findIndex(([existing]) => existing.toLowerCase() === name.toLowerCase());
    if (at >= 0) headers[at] = [name, value]; else headers.push([name, value]);
  };
  const hasHeader = (name: string) => headers.some(([existing]) => existing.toLowerCase() === name.toLowerCase());
  for (let i = 1; i < words.length; i += 1) {
    let flag = words[i];
    let attached: string | undefined;
    if (flag.startsWith("--") && flag.includes("=")) { attached = flag.slice(flag.indexOf("=") + 1); flag = flag.slice(0, flag.indexOf("=")); }
    else if (/^-[XHdAebu]./.test(flag)) { attached = flag.slice(2); flag = flag.slice(0, 2); }
    const value = () => {
      if (attached !== undefined) return attached;
      i += 1;
      if (i >= words.length) throw new InvalidTextInput(`The option ${flag} needs a value after it.`);
      return words[i];
    };
    if (flag === "-X" || flag === "--request") method = value().toUpperCase();
    else if (flag === "-H" || flag === "--header") {
      const header = value();
      const colon = header.indexOf(":");
      if (colon > 0) setHeader(header.slice(0, colon).trim(), header.slice(colon + 1).trim());
    } else if (DATA_FLAGS.has(flag) || flag === "--json") {
      const body = value();
      if (body.startsWith("@") && flag !== "--data-raw") throw new InvalidTextInput("This command reads its body from a file (@file), which a fetch() call cannot do. Paste the body text instead.");
      data.push(body);
      if (flag === "--json") { if (!hasHeader("Content-Type")) setHeader("Content-Type", "application/json"); if (!hasHeader("Accept")) setHeader("Accept", "application/json"); }
    } else if (flag === "-F" || flag === "--form" || flag === "--data-urlencode") {
      throw new InvalidTextInput(`The option ${flag} is not supported yet. Build the body by hand for this request.`);
    } else if (flag === "-u" || flag === "--user") user = value();
    else if (flag === "-A" || flag === "--user-agent") setHeader("User-Agent", value());
    else if (flag === "-e" || flag === "--referer") setHeader("Referer", value());
    else if (flag === "-b" || flag === "--cookie") setHeader("Cookie", value());
    else if (flag === "--url") url = value();
    else if (flag === "-I" || flag === "--head") method = "HEAD";
    else if (SKIP_WITH_VALUE.has(flag)) value();
    else if (!flag.startsWith("-")) url = flag;
  }
  if (!url) throw new InvalidTextInput("No URL was found in this curl command.");
  const body = data.length ? data.join("&") : null;
  // curl sends form encoding for -d unless a header says otherwise; fetch would send text/plain.
  if (body !== null && !hasHeader("Content-Type")) setHeader("Content-Type", "application/x-www-form-urlencoded");
  const lines = [`  method: ${JSON.stringify(method || (body !== null ? "POST" : "GET"))},`];
  if (headers.length || user) {
    lines.push("  headers: {");
    for (const [name, value] of headers) lines.push(`    ${JSON.stringify(name)}: ${JSON.stringify(value)},`);
    if (user) lines.push(`    "Authorization": "Basic " + btoa(${JSON.stringify(user)}),`);
    lines.push("  },");
  }
  if (body !== null) lines.push(`  body: ${JSON.stringify(body)},`);
  return `fetch(${JSON.stringify(url)}, {\n${lines.join("\n")}\n})\n  .then(res => res.json())\n  .then(data => console.log(data))\n  .catch(err => console.error(err));`;
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, curlToFetch, ctx, { working: "Reading command", done: "Converted to fetch", failed: "Converting" });
}
