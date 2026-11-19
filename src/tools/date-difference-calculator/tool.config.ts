import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Date Difference Calculator",
  slug: "date-difference-calculator",
  category: "Calculators",
  description: "Days between two dates",
  tier: "free",
  keywords: ["date", "difference", "days", "weeks", "months", "years", "calculate"],
  faq: [
    { q: "Can I reverse the date order?", a: "Yes. The calculator returns a non-negative difference whichever date comes first." },
    { q: "Are my dates uploaded?", a: "No. The calculation runs locally in your browser." },
  ],
  howToSteps: ["Choose a start date", "Choose an end date", "Review the difference in days, weeks, months, and years"],
  related: ["age-calculator", "time-duration-calculator", "average-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "date-difference-results.txt" },
};

export default config;