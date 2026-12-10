// Branch conditions in workflow graphs are read by this small reader and never run as code.
// Allowed: input / runInput paths (own data properties, array index, length), numbers, strings,
// true, false, null, ! - && || == != === !== < <= > >= and parentheses. Anything else is refused.

export class BranchExpressionError extends Error {}

export interface BranchContext { input?: unknown; runInput?: unknown }

const MAX_LENGTH = 500;
const MAX_DEPTH = 40;

type Token = { kind: "num" | "str" | "id" | "op"; text: string; value?: number | string; at: number };

const OPERATORS = ["===", "!==", "==", "!=", "<=", ">=", "&&", "||", "<", ">", "!", "-", "(", ")", "[", "]", "."];

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) { i += 1; continue; }
    const number = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(i));
    if (number) { tokens.push({ kind: "num", text: number[0], value: Number(number[0]), at: i }); i += number[0].length; continue; }
    if (ch === '"' || ch === "'") {
      let j = i + 1, value = "";
      while (j < source.length && source[j] !== ch) {
        if (source[j] === "\\") {
          const next = source[j + 1];
          if (next !== ch && next !== "\\") throw new BranchExpressionError(`Unsupported escape at position ${j + 1}.`);
          value += next; j += 2;
        } else { value += source[j]; j += 1; }
      }
      if (j >= source.length) throw new BranchExpressionError(`The text starting at position ${i + 1} is never closed.`);
      tokens.push({ kind: "str", text: source.slice(i, j + 1), value, at: i }); i = j + 1; continue;
    }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(i));
    if (id) { tokens.push({ kind: "id", text: id[0], at: i }); i += id[0].length; continue; }
    const op = OPERATORS.find((candidate) => source.startsWith(candidate, i));
    if (!op) throw new BranchExpressionError(`"${ch}" at position ${i + 1} is not allowed in a branch condition.`);
    tokens.push({ kind: "op", text: op, at: i }); i += op.length;
  }
  return tokens;
}

/** Reads one step of a path: only the data's own properties, an array index, or the length of a list or text. */
function step(value: unknown, key: string | number): unknown {
  if (value === null || value === undefined) return undefined;
  if (key === "length" && (Array.isArray(value) || typeof value === "string")) return value.length;
  if (typeof value !== "object") return undefined;
  if (Array.isArray(value)) return typeof key === "number" && Number.isInteger(key) && key >= 0 ? value[key] : undefined;
  const name = String(key);
  return Object.prototype.hasOwnProperty.call(value, name) ? (value as Record<string, unknown>)[name] : undefined;
}

export function evaluateBranchExpression(source: string, context: BranchContext): boolean {
  if (typeof source !== "string" || source.trim() === "") throw new BranchExpressionError("The branch condition is empty.");
  if (source.length > MAX_LENGTH) throw new BranchExpressionError(`A branch condition can be at most ${MAX_LENGTH} characters.`);
  const tokens = tokenize(source);
  let pos = 0, depth = 0;
  const peek = () => tokens[pos];
  const isOp = (text: string) => peek()?.kind === "op" && peek().text === text;
  const fail = (what: string): never => { throw new BranchExpressionError(peek() ? `${what} at position ${peek().at + 1}.` : `${what} at the end.`); };
  const expect = (text: string) => { if (!isOp(text)) fail(`Expected "${text}"`); pos += 1; };

  const primary = (): unknown => {
    const token = peek();
    if (!token) return fail("The condition is incomplete");
    if (token.kind === "num" || token.kind === "str") { pos += 1; return token.value; }
    if (isOp("(")) {
      pos += 1; depth += 1;
      if (depth > MAX_DEPTH) fail("Too many nested brackets");
      const value = or();
      expect(")"); depth -= 1;
      return value;
    }
    if (token.kind === "id") {
      pos += 1;
      if (token.text === "true") return true;
      if (token.text === "false") return false;
      if (token.text === "null") return null;
      if (token.text !== "input" && token.text !== "runInput") { pos -= 1; return fail(`"${token.text}" is not allowed; a condition can read only input and runInput`); }
      let value: unknown = token.text === "input" ? context.input : context.runInput;
      for (;;) {
        if (isOp(".")) {
          pos += 1;
          const name = peek();
          if (!name || name.kind !== "id") return fail("Expected a property name");
          pos += 1; value = step(value, name.text);
        } else if (isOp("[")) {
          pos += 1;
          const key = peek();
          if (!key || (key.kind !== "num" && key.kind !== "str")) return fail("Expected a number or quoted name inside [ ]");
          pos += 1; expect("]"); value = step(value, key.value as string | number);
        } else break;
      }
      return value;
    }
    return fail(`"${token.text}" is not expected`);
  };
  const unary = (): unknown => {
    if (isOp("!")) { pos += 1; depth += 1; if (depth > MAX_DEPTH) fail("Too many nested operators"); const value = !unary(); depth -= 1; return value; }
    if (isOp("-")) { pos += 1; depth += 1; if (depth > MAX_DEPTH) fail("Too many nested operators"); const value = unary(); depth -= 1; return typeof value === "number" ? -value : Number.NaN; }
    return primary();
  };
  // Values are JSON data and literals only, so comparing them cannot call anything.
  const primitive = (value: unknown) => (value !== null && typeof value === "object" ? Number.NaN : (value as string | number | boolean | null | undefined));
  const comparison = (): unknown => {
    let left = unary();
    while (isOp("<") || isOp("<=") || isOp(">") || isOp(">=")) {
      const op = peek().text; pos += 1;
      const a = primitive(left) as number, b = primitive(unary()) as number;
      left = op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : a >= b;
    }
    return left;
  };
  const equality = (): unknown => {
    let left = comparison();
    while (isOp("===") || isOp("!==") || isOp("==") || isOp("!=")) {
      const op = peek().text; pos += 1;
      const right = comparison();
      const loose = () => { const a = primitive(left), b = primitive(right); return left === right || (a == b && !Number.isNaN(a) && !Number.isNaN(b)); };
      left = op === "===" ? left === right : op === "!==" ? left !== right : op === "==" ? loose() : !loose();
    }
    return left;
  };
  const and = (): unknown => { let left = equality(); while (isOp("&&")) { pos += 1; const right = equality(); left = left && right; } return left; };
  const or = (): unknown => { let left = and(); while (isOp("||")) { pos += 1; const right = and(); left = left || right; } return left; };

  const result = or();
  if (pos < tokens.length) fail(`"${peek().text}" is not expected`);
  return Boolean(result);
}
