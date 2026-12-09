import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Cron Expression Parser",
  slug: "cron-expression-parser",
  category: "Advanced Developer",
  description: "Check a five-field cron expression, read each field in plain words and see its next run times.",
  tier: "free",
  keywords: ["cron", "schedule", "crontab", "parse", "next run"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Which format is supported?", a: "Standard five-field cron: minute, hour, day of month, month, day of week, with lists, ranges, steps, month and weekday names, and shortcuts such as @daily. Seconds, years and the special letters L, W, # and ? are not supported." },
    { q: "What if both day fields are set?", a: "Standard cron runs when either the day of month or the day of week matches, and the next run times follow that rule." },
  ],
  howToSteps: ["Type a cron expression", "Choose UTC or your local time and how many runs to list", "Parse, then copy or download"],
  related: ["timestamp-converter", "date-difference-calculator", "time-duration-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "cron-schedule.txt" },
};

export default config;
