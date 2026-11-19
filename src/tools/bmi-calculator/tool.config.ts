import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "BMI Calculator",
  slug: "bmi-calculator",
  category: "Calculators",
  description: "Calculate body mass index from weight in kilograms and height in centimeters.",
  tier: "free",
  keywords: ["bmi", "body mass index", "weight", "height", "health calculator"],
  faq: [
    { q: "Are my measurements uploaded?", a: "No. The calculation runs locally in your browser." },
    { q: "Is BMI a medical diagnosis?", a: "No. BMI is a screening measure and does not replace advice from a qualified health professional." },
  ],
  howToSteps: ["Enter weight in kilograms", "Enter height in centimeters", "Calculate and review the estimate"],
  related: ["percentage-calculator", "average-calculator", "age-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "bmi-results.txt" },
};

export default config;