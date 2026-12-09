import { InvalidTextInput } from "./textTransform";

type MinifyOptions = import("terser").MinifyOptions;

/**
 * Runs Terser, a real JavaScript parser and printer, loaded only when a JavaScript tool is used.
 * Hand-rolled text replaces cannot tell code from strings, regular expressions and template text.
 */
export async function printJs(input: string, options: MinifyOptions): Promise<string> {
  if (!input.trim()) throw new InvalidTextInput("Enter some JavaScript first.");
  const { minify } = await import("terser");
  try {
    const result = await minify(input, options);
    return result.code ?? "";
  } catch (error) {
    const detail = error as { message?: string; line?: number; col?: number };
    const where = typeof detail.line === "number" ? ` (line ${detail.line}, column ${(detail.col ?? 0) + 1})` : "";
    throw new InvalidTextInput(`This is not valid JavaScript: ${detail.message ?? "it could not be read"}${where}. TypeScript and JSX are not supported.`);
  }
}

type AstNode = { type?: string; start?: number; end?: number; [key: string]: unknown };

function escapeUnits(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i += 1) {
    const unit = value.charCodeAt(i);
    out += unit <= 0xff ? `\\x${unit.toString(16).padStart(2, "0")}` : `\\u${unit.toString(16).padStart(4, "0")}`;
  }
  return out;
}

/**
 * Rewrites ordinary string literals as escape sequences with the same value. Directives ("use strict"),
 * import/export paths and template text are left alone because escaping them changes what the code does.
 */
export async function escapeJsStrings(code: string): Promise<string> {
  const acorn = await import("acorn");
  let ast: AstNode;
  try {
    ast = acorn.parse(code, { ecmaVersion: "latest", sourceType: "module" }) as unknown as AstNode;
  } catch {
    ast = acorn.parse(code, { ecmaVersion: "latest", sourceType: "script" }) as unknown as AstNode;
  }
  const edits: Array<{ start: number; end: number; text: string }> = [];
  const visit = (node: unknown, skip: boolean) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach((item) => visit(item, skip)); return; }
    const current = node as AstNode;
    if (typeof current.type !== "string") return;
    if (current.type === "Literal" && typeof current.value === "string") {
      if (!skip && typeof current.start === "number" && typeof current.end === "number") {
        const quote = code[current.start];
        edits.push({ start: current.start, end: current.end, text: `${quote}${escapeUnits(current.value)}${quote}` });
      }
      return;
    }
    const isDirective = current.type === "ExpressionStatement" && typeof current.directive === "string";
    for (const key of Object.keys(current)) {
      if (key === "type" || key === "start" || key === "end") continue;
      const modulePath = key === "source" || key === "attributes";
      visit(current[key], skip || isDirective || modulePath);
    }
  };
  visit(ast, false);
  edits.sort((a, b) => b.start - a.start);
  let out = code;
  for (const edit of edits) out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  return out;
}

export interface JsNode { type: string; [key: string]: unknown }

/** Parses JavaScript with acorn (as a module, then as a classic script) and returns the syntax tree. */
export async function parseJsAst(code: string): Promise<JsNode> {
  if (!code.trim()) throw new InvalidTextInput("Enter some JavaScript first.");
  const acorn = await import("acorn");
  try {
    return acorn.parse(code, { ecmaVersion: "latest", sourceType: "module", allowHashBang: true }) as unknown as JsNode;
  } catch (moduleError) {
    try {
      return acorn.parse(code, { ecmaVersion: "latest", sourceType: "script", allowHashBang: true }) as unknown as JsNode;
    } catch {
      const detail = moduleError as { message?: string; loc?: { line: number; column: number } };
      const message = (detail.message ?? "it could not be read").replace(/\s*\(\d+:\d+\)$/, "");
      const where = detail.loc ? ` (line ${detail.loc.line}, column ${detail.loc.column + 1})` : "";
      throw new InvalidTextInput(`This is not valid JavaScript: ${message}${where}. TypeScript and JSX are not supported.`);
    }
  }
}
