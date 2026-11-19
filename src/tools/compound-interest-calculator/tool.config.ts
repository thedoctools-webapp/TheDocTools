import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Compound Interest Calculator", slug: "compound-interest-calculator", category: "Calculators", description: "Calculate compound interest over time",
  tier: "free", keywords: ["compound interest", "savings", "investment growth", "interest"],
  faq: [{ q: "Does this include deposits, taxes or fees?", a: "No. It grows a single starting amount at a fixed rate and excludes extra deposits, taxes and fees." }, { q: "Are my amounts uploaded?", a: "No. Calculations run locally in your browser." }],
  howToSteps: ["Enter the starting amount", "Enter annual rate and years", "Choose compounding frequency and calculate"],
  related: ["roi-calculator", "loan-calculator", "emi-calculator"], privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "compound-interest-results.txt" },
};
export default config;
