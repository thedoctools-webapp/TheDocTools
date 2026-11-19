import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Average Calculator",
  slug: "average-calculator",
  category: "Calculators",
  description: "Calculate count, sum, mean, median, mode, minimum, maximum, and range for a list of numbers.",
  tier: "free",
  keywords: ["average", "mean", "median", "mode", "sum", "range", "statistics"],
  faq: [
    { q: "What format should I use?", a: "Enter finite numbers separated by commas. Invalid or empty values are reported instead of silently skipped." },
    { q: "Are my numbers uploaded?", a: "No. Analysis runs locally in your browser." },
  ],
  howToSteps: ["Enter comma-separated numbers", "Calculate the summary statistics", "Copy or download the report"],
  related: ["percentage-calculator", "bmi-calculator", "text-statistics"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "average-results.txt" },
};

export default config;