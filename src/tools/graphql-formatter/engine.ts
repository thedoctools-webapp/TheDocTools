import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

interface Token { type: "string" | "comment" | "word" | "spread" | "punct" | "comma"; raw: string; newlineBefore: boolean }

const PUNCT = "{}()[]:=!|&@$";
const DEFINITIONS = new Set(["query", "mutation", "subscription", "fragment", "type", "input", "enum", "interface", "union", "scalar", "directive", "schema", "extend"]);
const NO_BREAK_AFTER = new Set([":", "@", "...", "=", "|", "&", "$"]);

function lineOf(input: string, index: number): number {
  return input.slice(0, index).split("\n").length;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  const n = input.length;
  let i = 0;
  let newlineBefore = false;
  const push = (type: Token["type"], raw: string) => { tokens.push({ type, raw, newlineBefore }); newlineBefore = false; };
  while (i < n) {
    const char = input[i];
    if (char === "\n") { newlineBefore = true; i += 1; continue; }
    if (/\s/.test(char) || char === "\uFEFF") { i += 1; continue; }
    if (char === ",") { push("comma", ","); i += 1; continue; }
    if (char === "#") {
      let end = input.indexOf("\n", i);
      if (end < 0) end = n;
      push("comment", input.slice(i, end).trimEnd());
      i = end;
      continue;
    }
    if (input.startsWith('"""', i)) {
      let j = i + 3;
      while (j < n && !input.startsWith('"""', j)) j += input.startsWith('\\"""', j) ? 4 : 1;
      if (j >= n) throw new InvalidTextInput(`The """ text block that starts on line ${lineOf(input, i)} is never closed.`);
      push("string", input.slice(i, j + 3));
      i = j + 3;
      continue;
    }
    if (char === '"') {
      let j = i + 1;
      while (j < n && input[j] !== '"' && input[j] !== "\n") j += input[j] === "\\" ? 2 : 1;
      if (j >= n || input[j] !== '"') throw new InvalidTextInput(`The quoted text that starts on line ${lineOf(input, i)} is never closed.`);
      push("string", input.slice(i, j + 1));
      i = j + 1;
      continue;
    }
    if (input.startsWith("...", i)) { push("spread", "..."); i += 3; continue; }
    if (PUNCT.includes(char)) { push("punct", char); i += 1; continue; }
    let j = i + 1;
    while (j < n && !/[\s,#"]/.test(input[j]) && !PUNCT.includes(input[j]) && !input.startsWith("...", j)) j += 1;
    push("word", input.slice(i, j));
    i = j;
  }
  return tokens;
}

/**
 * Indents GraphQL queries and schemas. Spacing and commas outside quotes carry no meaning in GraphQL,
 * so only they are rearranged: quoted text, text blocks and comments are copied exactly.
 */
export function formatGraphql(input: string): string {
  if (!input.trim()) throw new InvalidTextInput("Enter a GraphQL query or schema first.");
  const tokens = tokenize(input);
  const lines: string[] = [];
  let current = "";
  let depth = 0;
  // Brackets, argument lists and object values are written on one line.
  const inlineStack: string[] = [];
  let last: Token | undefined;
  let beforeLast: Token | undefined;
  const pad = () => "  ".repeat(Math.max(0, depth));
  const flush = () => { if (current.trim()) lines.push(pad() + current.trim()); current = ""; };
  const append = (token: Token) => {
    const raw = token.raw;
    const previous = last?.raw ?? "";
    let glue = " ";
    if (!current) glue = "";
    else if (token.type === "punct" && ":)]!(".includes(raw)) glue = "";
    else if (token.type === "comma") glue = "";
    else if (inlineStack.length && raw === "}") glue = "";
    else if (last?.type === "punct" && "([$@".includes(previous)) glue = "";
    else if (last?.type === "punct" && previous === "{" && inlineStack.length) glue = "";
    else if (last?.type === "spread" && !(token.type === "word" && raw === "on")) glue = "";
    current += glue + raw;
  };
  for (const token of tokens) {
    const previous = last?.raw ?? "";
    const remember = () => { beforeLast = last; last = token; };
    if (token.type === "comment") {
      if (!token.newlineBefore && current.trim()) { current += ` ${token.raw}`; flush(); }
      else { flush(); lines.push(pad() + token.raw); }
      continue; // comments are invisible to the spacing rules
    }
    if (inlineStack.length) {
      if (token.type === "punct" && "([{".includes(token.raw)) inlineStack.push(token.raw);
      append(token);
      if (token.type === "punct" && ")]}".includes(token.raw)) inlineStack.pop();
      remember();
      continue;
    }
    if (token.type === "comma") { remember(); continue; }
    if (token.type === "punct" && (token.raw === "(" || token.raw === "[")) { inlineStack.push(token.raw); append(token); remember(); continue; }
    if (token.type === "punct" && token.raw === "{") {
      if (last?.type === "punct" && (previous === "=" || previous === ":")) { inlineStack.push("{"); append(token); remember(); continue; }
      current += current.trim() ? " {" : "{";
      flush();
      depth += 1;
      remember();
      continue;
    }
    if (token.type === "punct" && token.raw === "}") {
      flush();
      depth -= 1;
      lines.push(`${pad()}}`);
      if (depth <= 0) lines.push("");
      remember();
      continue;
    }
    const continuesLine = (last?.type === "punct" || last?.type === "spread") && NO_BREAK_AFTER.has(previous);
    if (token.type === "string" && current.trim() && !continuesLine) flush();
    if (token.type === "word" || token.type === "spread") {
      const afterDescription = last?.type === "string" && !current.trim();
      const typeCondition = (token.raw === "on" && last?.type === "spread") || (previous === "on" && last?.type === "word" && beforeLast?.type === "spread");
      if (depth > 0 && current.trim() && !continuesLine && !typeCondition && !afterDescription) flush();
      else if (depth <= 0 && current.trim() && token.type === "word" && DEFINITIONS.has(token.raw) && !continuesLine && previous !== "extend" && previous !== "on") flush();
    }
    append(token);
    // A description sits on its own line above the thing it describes.
    if (token.type === "string" && current.trim() === token.raw) flush();
    remember();
  }
  flush();
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n");
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, formatGraphql, ctx, { working: "Formatting GraphQL", done: "GraphQL formatted", failed: "Formatting" });
}
