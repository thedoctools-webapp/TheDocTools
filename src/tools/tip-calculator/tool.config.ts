import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Tip Calculator",
  slug: "tip-calculator",
  category: "Calculators",
  description: "Calculate tip and split bill",
  tier: "free",
  keywords: ["tip", "bill", "split", "calculate", "restaurant"],
  faq: [
    { q: "Can I split the total between several people?", a: "Yes. Enter a whole number of people to calculate each person's share." },
    { q: "Are my figures uploaded?", a: "No. This calculation runs locally in your browser." },
  ],
  howToSteps: ["Enter the bill amount", "Choose a tip percentage", "Enter the number of people sharing the total"],
  related: ["discount-calculator", "percentage-calculator", "average-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "tip-results.txt" },
};

export default config;