import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Scientific Calculator",
  slug: "scientific-calculator",
  category: "Calculators",
  description: "Work out a typed expression with brackets, powers, roots, logarithms, trigonometry and factorials.",
  tier: "free",
  keywords: ["calculator", "scientific", "math", "expression", "sin", "sqrt", "log"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "What can I type?", a: "Numbers, + - * / ^, brackets, mod for the remainder, ! for a factorial, the constants pi, e and tau, and the functions sqrt, cbrt, abs, sin, cos, tan, asin, acos, atan, ln, log (base 10), log2, exp, floor, ceil, round, pow, min and max." },
    { q: "In which order is it worked out?", a: "Brackets first, then powers, then multiplying and dividing, then adding and subtracting. Powers group from the right, so 2^3^2 is 2^9, and -2^2 is -4 as in written maths." },
    { q: "Why is % not accepted?", a: "It can mean percent or remainder, and the calculator does not guess. Write /100 for percent, or mod for the remainder." },
    { q: "Radians or degrees?", a: "You choose, and the result says which was used. The setting only affects sin, cos, tan and their inverses." },
    { q: "How exact is the answer?", a: "Answers are shown to 12 significant digits. Computer arithmetic keeps about 15 to 16, so very long or very close numbers can differ in the last digits." },
    { q: "Is my text run as a program?", a: "No. The expression is read character by character as maths. Anything that is not a number, sign, constant or listed function is refused with its position." },
  ],
  howToSteps: ["Type an expression, for example sqrt(144) + 2^10", "Choose radians or degrees if you use sin, cos or tan", "Press Calculate, then copy or download the answer"],
  related: ["percentage-calculator", "unit-converter", "loan-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "calculation.txt" },
};

export default config;
