import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Mortgage Calculator", slug: "mortgage-calculator", category: "Calculators", description: "Estimate monthly mortgage principal and interest",
  tier: "free", keywords: ["mortgage", "home loan", "down payment", "monthly payment", "interest"],
  faq: [{ q: "Does this estimate include property taxes or insurance?", a: "No. The estimate covers principal and interest only; taxes, insurance, fees, and lender terms are excluded." }, { q: "Are my figures uploaded?", a: "No. Calculations run locally in your browser." }],
  howToSteps: ["Enter home price and down payment percentage", "Enter annual interest and loan term", "Review estimated monthly payment and total interest"],
  related: ["emi-calculator", "loan-calculator", "roi-calculator"], privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "mortgage-results.txt" },
};
export default config;