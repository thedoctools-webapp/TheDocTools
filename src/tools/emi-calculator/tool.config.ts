import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "EMI Calculator", slug: "emi-calculator", category: "Calculators", description: "Calculate fixed monthly loan installments",
  tier: "free", keywords: ["emi", "loan", "installment", "monthly payment", "interest"],
  faq: [{ q: "Does this include lender fees?", a: "No. This estimate includes principal and interest only." }, { q: "Are my numbers uploaded?", a: "No. Calculations run locally in your browser." }],
  howToSteps: ["Enter the loan amount", "Enter annual interest and tenure in months", "Review monthly EMI, total paid, and interest"],
  related: ["loan-calculator", "mortgage-calculator", "sales-tax-calculator"], privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "emi-results.txt" },
};
export default config;