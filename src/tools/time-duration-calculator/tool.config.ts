import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Time Duration Calculator",
  slug: "time-duration-calculator",
  category: "Calculators",
  description: "Add two hour and minute durations",
  tier: "free",
  keywords: ["time", "duration", "hours", "minutes", "seconds", "add", "calculate"],
  faq: [
    { q: "Can I enter 60 minutes?", a: "Enter whole minutes from 0 to 59; any additional hours go in the hours fields." },
    { q: "Are my durations uploaded?", a: "No. The calculation runs locally in your browser." },
  ],
  howToSteps: ["Enter the first duration in hours and minutes", "Enter the additional duration", "Review the combined time in several units"],
  related: ["date-difference-calculator", "age-calculator", "average-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "time-duration-results.txt" },
};

export default config;