import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Break-even Calculator", slug: "break-even-calculator", category: "Calculators", description: "Estimate unit sales and revenue needed to cover fixed costs",
  tier: "free", keywords: ["break-even", "breakeven", "fixed costs", "contribution margin", "units"],
  faq: [{ q: "How are break-even units rounded?", a: "Units are rounded up so the result reaches or exceeds fixed costs." }, { q: "Are my business figures uploaded?", a: "No. Calculations run locally in your browser." }],
  howToSteps: ["Enter fixed costs", "Enter selling price and variable cost per unit", "Review break-even units and revenue"],
  related: ["roi-calculator", "sales-tax-calculator", "fuel-cost-calculator"], privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "break-even-results.txt" },
};
export default config;