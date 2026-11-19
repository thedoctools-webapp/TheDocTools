import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Profit Margin Calculator", slug: "profit-margin-calculator", category: "Calculators", description: "Calculate profit margin percentages",
  tier: "free", keywords: ["profit margin", "markup", "gross margin", "pricing"],
  faq: [{ q: "What is the difference between margin and markup?", a: "Margin divides profit by revenue; markup divides profit by cost." }, { q: "Are my amounts uploaded?", a: "No. Calculations run locally in your browser." }],
  howToSteps: ["Enter cost", "Enter revenue", "Review profit, margin and markup"],
  related: ["break-even-calculator", "roi-calculator", "discount-calculator"], privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "profit-margin-results.txt" },
};
export default config;
