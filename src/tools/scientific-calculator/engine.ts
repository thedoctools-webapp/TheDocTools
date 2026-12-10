import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

// The expression is read by this small parser and worked out with plain arithmetic. Typed text is never run as code.
export type AngleUnit = "radians" | "degrees";
export interface CalculatorOptions { angle: AngleUnit }
export const DEFAULT_OPTIONS: CalculatorOptions = { angle: "radians" };

const MAX_LENGTH = 1000;
const MAX_DEPTH = 100;

type Token = { kind: "num" | "id" | "op"; text: string; value?: number; at: number };

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) { i += 1; continue; }
    const number = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(i));
    if (number) { tokens.push({ kind: "num", text: number[0], value: Number(number[0]), at: i }); i += number[0].length; continue; }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(i));
    if (id) { tokens.push({ kind: "id", text: id[0], at: i }); i += id[0].length; continue; }
    const symbol = ch === "×" ? "*" : ch === "÷" ? "/" : ch === "−" ? "-" : ch === "π" ? "pi" : ch;
    if (symbol === "pi") { tokens.push({ kind: "id", text: "pi", at: i }); i += 1; continue; }
    if (ch === "." && /math$/i.test(source.slice(0, i))) throw new InvalidTextInput("Write the function name on its own, for example sqrt(2) instead of Math.sqrt(2).");
    if (ch === "%") throw new InvalidTextInput(`"%" at position ${i + 1} can mean percent or remainder. Write /100 for percent or use mod for the remainder, for example 17 mod 5.`);
    if (!"+-*/^(),!".includes(symbol)) throw new InvalidTextInput(`"${ch}" at position ${i + 1} is not something this calculator understands.`);
    tokens.push({ kind: "op", text: symbol, at: i }); i += 1;
  }
  return tokens;
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0) throw new InvalidTextInput("A factorial needs a whole number that is 0 or more.");
  if (n > 170) throw new InvalidTextInput("The factorial of a number above 170 is too large to show.");
  let result = 1;
  for (let k = 2; k <= n; k += 1) result *= k;
  return result;
}

const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };

export function calculate(expression: string, options: CalculatorOptions = DEFAULT_OPTIONS): number {
  const source = expression.trim();
  if (source === "") throw new InvalidTextInput("Type something to work out, for example sqrt(144) + 2^10.");
  if (source.length > MAX_LENGTH) throw new InvalidTextInput(`An expression can be at most ${MAX_LENGTH} characters.`);
  if (options.angle !== "radians" && options.angle !== "degrees") throw new InvalidTextInput("Choose radians or degrees.");
  const toRadians = (x: number) => (options.angle === "degrees" ? (x * Math.PI) / 180 : x);
  const fromRadians = (x: number) => (options.angle === "degrees" ? (x * 180) / Math.PI : x);
  const inRange = (x: number, name: string) => { if (x < -1 || x > 1) throw new InvalidTextInput(`${name} needs a value from -1 to 1.`); return x; };
  const FUNCTIONS: Record<string, { args: number | "many"; run: (...x: number[]) => number }> = {
    sin: { args: 1, run: (x) => Math.sin(toRadians(x)) },
    cos: { args: 1, run: (x) => Math.cos(toRadians(x)) },
    tan: { args: 1, run: (x) => Math.tan(toRadians(x)) },
    asin: { args: 1, run: (x) => fromRadians(Math.asin(inRange(x, "asin"))) },
    acos: { args: 1, run: (x) => fromRadians(Math.acos(inRange(x, "acos"))) },
    atan: { args: 1, run: (x) => fromRadians(Math.atan(x)) },
    sqrt: { args: 1, run: (x) => { if (x < 0) throw new InvalidTextInput("The square root of a negative number is not a real number."); return Math.sqrt(x); } },
    cbrt: { args: 1, run: Math.cbrt },
    abs: { args: 1, run: Math.abs },
    ln: { args: 1, run: (x) => { if (x <= 0) throw new InvalidTextInput("ln needs a number above 0."); return Math.log(x); } },
    log: { args: 1, run: (x) => { if (x <= 0) throw new InvalidTextInput("log needs a number above 0."); return Math.log10(x); } },
    log10: { args: 1, run: (x) => { if (x <= 0) throw new InvalidTextInput("log10 needs a number above 0."); return Math.log10(x); } },
    log2: { args: 1, run: (x) => { if (x <= 0) throw new InvalidTextInput("log2 needs a number above 0."); return Math.log2(x); } },
    exp: { args: 1, run: Math.exp },
    floor: { args: 1, run: Math.floor },
    ceil: { args: 1, run: Math.ceil },
    round: { args: 1, run: (x) => (x < 0 ? -Math.round(-x) : Math.round(x)) },
    pow: { args: 2, run: (x, y) => power(x, y) },
    min: { args: "many", run: (...x) => Math.min(...x) },
    max: { args: "many", run: (...x) => Math.max(...x) },
  };
  const power = (base: number, exponent: number) => {
    if (base === 0 && exponent < 0) throw new InvalidTextInput("0 cannot be raised to a negative power: that divides by zero.");
    if (base < 0 && !Number.isInteger(exponent)) throw new InvalidTextInput("A negative number raised to a fractional power is not a real number.");
    return Math.pow(base, exponent);
  };

  const tokens = tokenize(source);
  let pos = 0, depth = 0;
  const peek = () => tokens[pos];
  const isOp = (text: string) => peek()?.kind === "op" && peek().text === text;
  const isWord = (text: string) => peek()?.kind === "id" && peek().text.toLowerCase() === text;
  const fail = (what: string): never => { throw new InvalidTextInput(peek() ? `${what} at position ${peek().at + 1}.` : `${what} at the end of the expression.`); };
  const deeper = <T,>(read: () => T): T => { depth += 1; if (depth > MAX_DEPTH) fail("Too many nested brackets"); const value = read(); depth -= 1; return value; };

  const primary = (): number => {
    const token = peek();
    if (!token) return fail("Something is missing");
    if (token.kind === "num") { pos += 1; return token.value as number; }
    if (isOp("(")) { pos += 1; const value = deeper(sum); if (!isOp(")")) fail('A closing ")" is missing'); pos += 1; return value; }
    if (token.kind === "id") {
      let name = token.text.toLowerCase();
      pos += 1;
      if (isOp("(")) {
        const fn = Object.prototype.hasOwnProperty.call(FUNCTIONS, name) ? FUNCTIONS[name] : undefined;
        if (!fn) { pos -= 1; return fail(`"${token.text}" is not a function this calculator knows`); }
        pos += 1;
        const args: number[] = [];
        if (!isOp(")")) { args.push(deeper(sum)); while (isOp(",")) { pos += 1; args.push(deeper(sum)); } }
        if (!isOp(")")) fail('A closing ")" is missing');
        pos += 1;
        if (fn.args === "many" ? args.length === 0 : args.length !== fn.args) throw new InvalidTextInput(`${name} needs ${fn.args === "many" ? "at least 1 value" : fn.args === 1 ? "1 value" : `${fn.args} values`}, and ${args.length} ${args.length === 1 ? "was" : "were"} given.`);
        return fn.run(...args);
      }
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, name)) return CONSTANTS[name];
      if (Object.prototype.hasOwnProperty.call(FUNCTIONS, name)) return fail(`${name} needs its value in brackets, for example ${name}(2)`);
      pos -= 1;
      name = token.text;
      return fail(`"${name}" is not a number, constant or function this calculator knows`);
    }
    return fail(`"${token.text}" is not expected`);
  };
  const postfix = (): number => { let value = primary(); while (isOp("!")) { pos += 1; value = factorial(value); } return value; };
  // -2^2 is -(2^2), and 2^3^2 is 2^(3^2), as in written maths.
  const exponent = (): number => { const base = postfix(); if (isOp("^")) { pos += 1; return power(base, deeper(unary)); } return base; };
  const unary = (): number => { if (isOp("-")) { pos += 1; return -deeper(unary); } if (isOp("+")) { pos += 1; return deeper(unary); } return exponent(); };
  const product = (): number => {
    let value = unary();
    for (;;) {
      if (isOp("*")) { pos += 1; value *= unary(); }
      else if (isOp("/")) { pos += 1; const by = unary(); if (by === 0) throw new InvalidTextInput("This divides by zero, which has no answer."); value /= by; }
      else if (isWord("mod")) { pos += 1; const by = unary(); if (by === 0) throw new InvalidTextInput("The remainder after dividing by zero has no answer."); value = value - by * Math.floor(value / by); }
      else return value;
    }
  };
  function sum(): number {
    let value = product();
    for (;;) {
      if (isOp("+")) { pos += 1; value += product(); }
      else if (isOp("-")) { pos += 1; value -= product(); }
      else return value;
    }
  }

  const result = sum();
  if (pos < tokens.length) fail(peek().kind === "num" || peek().kind === "id" || isOp("(") ? "A sign such as * or + is missing" : `"${peek().text}" is not expected`);
  if (Number.isNaN(result)) throw new InvalidTextInput("This has no answer as a real number.");
  if (!Number.isFinite(result)) throw new InvalidTextInput("The answer is too large to show.");
  return result;
}

/** The answer to 12 significant digits, which hides the last-digit noise of binary arithmetic (0.1 + 0.2 shows 0.3). */
export function formatResult(value: number): string {
  if (value === 0) return "0";
  const rounded = Number(value.toPrecision(12));
  const magnitude = Math.abs(rounded);
  if (magnitude >= 1e15 || magnitude < 1e-9) return rounded.toExponential().replace("e+", "e");
  return String(rounded);
}

export function calculatorReport(expression: string, options: CalculatorOptions = DEFAULT_OPTIONS): string {
  const value = calculate(expression, options);
  const usesAngles = /\b(?:a?sin|a?cos|a?tan)\s*\(/i.test(expression);
  return [`${expression.trim()} = ${formatResult(value)}`, ...(usesAngles ? ["", `Angles are in ${options.angle}.`] : [])].join("\n");
}

export function run(input: string, options: CalculatorOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => calculatorReport(text, { ...DEFAULT_OPTIONS, ...options }), ctx, { working: "Working it out", done: "Answer ready", failed: "Calculation" });
}
