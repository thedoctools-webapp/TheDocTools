import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Discount Calculator",
  slug: "discount-calculator",
  category: "Calculators",
  description: "Calculate discounted price",
  tier: "free",
  keywords: ["discount", "sale", "price", "calculate", "savings"],
  faq: [
    { q: "Can the discount be more than 100%?", a: "No. Enter a discount from 0% to 100%." },
    { q: "Are my figures uploaded?", a: "No. This calculation runs locally in your browser." },
  ],
  howToSteps: ["Enter the original price", "Enter a discount from 0% to 100%", "Review the savings and final price"],
  related: ["percentage-calculator", "tip-calculator", "average-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "discount-results.txt" },
};

export default config;