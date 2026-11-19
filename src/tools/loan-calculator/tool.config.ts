import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Loan Calculator",
  slug: "loan-calculator",
  category: "Calculators",
  description: "Calculate monthly loan payments",
  tier: "free",
  keywords: ["loan", "mortgage", "payment", "interest", "principal", "amortization"],
  faq: [
    { q: "Does the estimate include taxes or fees?", a: "No. It estimates principal and interest only; taxes, fees, insurance, and lender terms can change actual payments." },
    { q: "Are my loan figures uploaded?", a: "No. This estimate runs locally in your browser." },
  ],
  howToSteps: ["Enter the loan amount", "Enter the annual interest rate", "Enter the loan term in years"],
  related: ["percentage-calculator", "discount-calculator", "average-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "loan-results.txt" },
};

export default config;