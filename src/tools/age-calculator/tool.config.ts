import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Age Calculator",
  slug: "age-calculator",
  category: "Calculators",
  description: "Calculate exact age from date of birth",
  tier: "free",
  keywords: ["age", "birthday", "date of birth", "days lived", "calculate"],
  faq: [
    { q: "Can I enter a future birthday?", a: "No. Enter a valid date of birth that is today or earlier." },
    { q: "Are my birth date details uploaded?", a: "No. The age calculation runs locally in your browser." },
  ],
  howToSteps: ["Enter a date of birth", "Calculate your age", "Review age, days lived, weeks, and next birthday"],
  related: ["date-difference-calculator", "time-duration-calculator", "average-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "age-results.txt" },
};

export default config;