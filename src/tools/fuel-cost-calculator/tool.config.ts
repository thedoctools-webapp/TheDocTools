import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Fuel Cost Calculator", slug: "fuel-cost-calculator", category: "Calculators", description: "Estimate fuel needed and cost for a trip",
  tier: "free", keywords: ["fuel", "gas", "trip cost", "miles per gallon", "mpg"],
  faq: [{ q: "Does this include return trips?", a: "Enter the total trip distance, including the return journey if needed." }, { q: "Are my trip details uploaded?", a: "No. Calculations run locally in your browser." }],
  howToSteps: ["Enter trip distance in miles", "Enter vehicle efficiency in miles per gallon", "Enter fuel price per gallon and review the estimate"],
  related: ["sales-tax-calculator", "time-duration-calculator", "average-calculator"], privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "fuel-cost-results.txt" },
};
export default config;