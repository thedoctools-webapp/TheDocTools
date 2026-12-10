// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculate, calculatorReport, formatResult } from "./engine";
import { InvalidTextInput } from "../shared/textTransform";

const deg = { angle: "degrees" as const };

describe("scientific calculator", () => {
  it("follows the usual order of operations", () => {
    expect(calculate("2 + 3 * 4")).toBe(14);
    expect(calculate("(2 + 3) * 4")).toBe(20);
    expect(calculate("10 - 4 - 3")).toBe(3);
    expect(calculate("100 / 10 / 5")).toBe(2);
    expect(calculate("2^3^2")).toBe(512);
    expect(calculate("-2^2")).toBe(-4);
    expect(calculate("(-2)^2")).toBe(4);
    expect(calculate("2^-1")).toBe(0.5);
    expect(calculate("--3")).toBe(3);
    expect(calculate("2 × 3 ÷ 4 − 1")).toBe(0.5);
  });
  it("knows functions and constants", () => {
    expect(calculate("sqrt(144) + 2^10")).toBe(1036);
    expect(calculate("pow(2, 10)")).toBe(1024);
    expect(calculate("abs(-5) + floor(2.9) + ceil(2.1) + round(2.5) + round(-2.5)")).toBe(5 + 2 + 3 + 3 - 3);
    expect(calculate("max(1, 7, 3) - min(4, 2)")).toBe(5);
    expect(calculate("log(1000)")).toBeCloseTo(3, 12);
    expect(calculate("ln(e)")).toBe(1);
    expect(calculate("log2(8)")).toBe(3);
    expect(calculate("cbrt(27)")).toBe(3);
    expect(calculate("5!")).toBe(120);
    expect(calculate("0!")).toBe(1);
    expect(calculate("3!!")).toBe(720);
    expect(calculate("17 mod 5")).toBe(2);
    expect(calculate("-7 mod 3")).toBe(2);
    expect(calculate("2 * pi")).toBeCloseTo(6.283185307179586, 12);
    expect(calculate("π")).toBe(Math.PI);
    expect(calculate("1.5e3 + .5")).toBe(1500.5);
    expect(calculate("SQRT(16)")).toBe(4);
  });
  it("uses the chosen angle unit", () => {
    expect(calculate("sin(pi / 2)")).toBe(1);
    expect(calculate("sin(90)", deg)).toBe(1);
    expect(calculate("cos(180)", deg)).toBe(-1);
    expect(calculate("asin(1)", deg)).toBeCloseTo(90, 10);
    expect(calculate("atan(1)")).toBeCloseTo(Math.PI / 4, 12);
    expect(calculatorReport("sin(30)", deg)).toBe("sin(30) = 0.5\n\nAngles are in degrees.");
    expect(calculatorReport("2+2")).toBe("2+2 = 4");
  });
  it("hides binary rounding noise without inventing digits", () => {
    expect(formatResult(0.1 + 0.2)).toBe("0.3");
    expect(formatResult(1 / 3)).toBe("0.333333333333");
    expect(formatResult(1e21)).toBe("1e21");
    expect(formatResult(1.5e-12)).toBe("1.5e-12");
    expect(formatResult(-0)).toBe("0");
    expect(formatResult(123456789012)).toBe("123456789012");
  });
  it("explains what has no answer", () => {
    expect(() => calculate("1 / 0")).toThrow(/divides by zero/);
    expect(() => calculate("5 mod 0")).toThrow(/zero/);
    expect(() => calculate("sqrt(-1)")).toThrow(/not a real number/);
    expect(() => calculate("ln(0)")).toThrow(/above 0/);
    expect(() => calculate("(-8)^(1/3)")).toThrow(/fractional power/);
    expect(() => calculate("0^-1")).toThrow(/divides by zero/);
    expect(() => calculate("2.5!")).toThrow(/whole number/);
    expect(() => calculate("171!")).toThrow(/too large/);
    expect(() => calculate("asin(2)")).toThrow(/-1 to 1/);
    expect(() => calculate("10^400")).toThrow(/too large/);
  });
  it("points at what is wrong in the expression", () => {
    expect(() => calculate("")).toThrow(InvalidTextInput);
    expect(() => calculate("2 +")).toThrow(/missing at the end/);
    expect(() => calculate("(2 + 3")).toThrow(/closing "\)"/);
    expect(() => calculate("2 3")).toThrow(/sign such as \* or \+ is missing at position 3/);
    expect(() => calculate("2(3)")).toThrow(/sign such as/);
    expect(() => calculate("50%")).toThrow(/percent or remainder/);
    expect(() => calculate("sqrt 4")).toThrow(/in brackets/);
    expect(() => calculate("pow(2)")).toThrow(/needs 2 values, and 1 was given/);
    expect(() => calculate("foo(2)")).toThrow(/not a function/);
    expect(() => calculate("x + 1")).toThrow(/not a number, constant or function/);
    expect(() => calculate("2 $ 3")).toThrow(/position 3/);
    expect(() => calculate("(".repeat(200) + "1" + ")".repeat(200))).toThrow(/nested/);
  });
  it("never runs typed text as code", () => {
    const marker = "__calculatorRan";
    for (const attack of [
      `globalThis.${marker} = 1`, `(function(){ globalThis.${marker} = 1 })()`, "constructor.constructor('return 1')()", "alert(1)", "Math.sqrt(4)",
      "toString()", "__proto__", "hasOwnProperty(1)", "valueOf", "process.exit(1)", "document.cookie", "[1,2].length", "`1`", "1; 2", "a = 5", "new Date()", "import('x')",
    ]) expect(() => calculate(attack), attack).toThrow(InvalidTextInput);
    expect((globalThis as Record<string, unknown>)[marker]).toBeUndefined();
  });
});
