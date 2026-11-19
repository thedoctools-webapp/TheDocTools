import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Sales Tax Calculator", slug: "sales-tax-calculator", category: "Calculators", description: "Calculate tax amount and total price",
  tier: "free", keywords: ["sales tax", "tax rate", "subtotal", "total", "price"],
  faq: [{ q: "Does this look up local tax rates?", a: "No. Enter the tax rate you want to use; rates vary by location and transaction." }, { q: "Are my amounts uploaded?", a: "No. Calculations run locally in your browser." }],
  howToSteps: ["Enter the subtotal", "Enter the tax rate", "Review tax amount and total"],
  related: ["discount-calculator", "tip-calculator", "roi-calculator"], privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "sales-tax-results.txt" },
};
export default config;