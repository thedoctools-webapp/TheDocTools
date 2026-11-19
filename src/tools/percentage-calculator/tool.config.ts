import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Percentage Calculator",
  slug: "percentage-calculator",
  category: "Calculators",
  description: "Calculate a percentage of a number, compare values, and see percentage increases or decreases.",
  tier: "free",
  keywords: ["percentage", "percent", "increase", "decrease", "math", "calculator"],
  faq: [{ q: "Are my values uploaded?", a: "No. The calculation runs locally in your browser." }],
  howToSteps: ["Enter a number and a percentage", "Calculate the percentage results", "Copy or download the report"],
  related: ["discount-calculator", "average-calculator", "bmi-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "percentage-results.txt" },
};

export default config;