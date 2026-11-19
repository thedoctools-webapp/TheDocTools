import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "ROI Calculator", slug: "roi-calculator", category: "Calculators", description: "Calculate investment profit or loss and return percentage",
  tier: "free", keywords: ["roi", "return on investment", "profit", "loss", "investment"],
  faq: [{ q: "Does ROI include time or fees?", a: "No. This simple calculation compares the initial investment with final value and does not account for time, taxes, or fees." }, { q: "Are my amounts uploaded?", a: "No. Calculations run locally in your browser." }],
  howToSteps: ["Enter initial investment", "Enter final value", "Review profit or loss and ROI percentage"],
  related: ["break-even-calculator", "mortgage-calculator", "sales-tax-calculator"], privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "roi-results.txt" },
};
export default config;