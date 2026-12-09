import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Random Number Generator",
  slug: "random-number-generator",
  category: "Hash & Security",
  description: "Generate random whole numbers between any two values, with or without repeats, using browser cryptography.",
  tier: "free",
  keywords: ["random", "number", "range", "dice", "draw", "lottery", "generate"],
  faq: [
    { q: "Are both ends of the range included?", a: "Yes. From 1 to 6 can give 1, 6 and everything between." },
    { q: "Is every number equally likely?", a: "Yes. Numbers come from your browser's secure random source and each value in the range has the same chance." },
    { q: "Can I avoid repeats?", a: "Yes. Turn on No repeats to draw each number at most once, like drawing tickets." },
    { q: "Can I use zero or negative numbers?", a: "Yes. The lowest and highest numbers are used exactly as you type them." },
  ],
  howToSteps: ["Enter the lowest and highest number", "Choose how many numbers and whether repeats are allowed", "Generate, then copy or download the list"],
  related: ["random-string-generator", "uuid-generator", "password-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "random-numbers.txt" },
};

export default config;
