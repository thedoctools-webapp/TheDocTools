import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Timestamp Converter",
  slug: "timestamp-converter",
  category: "Web Utilities",
  description: "Convert a Unix timestamp to a date or a date to a Unix timestamp, with the unit you choose.",
  tier: "free",
  keywords: ["timestamp", "unix", "epoch", "date", "convert"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Seconds or milliseconds?", a: "You choose. The tool does not guess, because a number can be read both ways. It warns when the result looks far from today." },
    { q: "Which date formats are read?", a: "ISO 8601, for example 2026-12-09, 2026-12-09 14:30 or 2026-12-09T14:30:00Z. A time with no zone is read as the local time of this device, and the result says so." },
  ],
  howToSteps: ["Choose the direction", "Type the timestamp or date", "Convert, then copy or download"],
  related: ["date-difference-calculator", "time-duration-calculator", "cron-expression-parser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "timestamp.txt" },
};

export default config;
