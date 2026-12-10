import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Unix Time Converter",
  slug: "unix-time-converter",
  category: "Web Utilities",
  description: "See the current Unix time and convert any Unix timestamp to a date or a date to a timestamp.",
  tier: "free",
  keywords: ["unix", "time", "epoch", "timestamp", "clock", "convert"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "What is Unix time?", a: "The number of seconds since 1 January 1970 00:00:00 UTC, not counting leap seconds. It is the same everywhere in the world at the same moment." },
    { q: "Where does the current time come from?", a: "From this device's clock. If the device clock is wrong, the number shown is wrong by the same amount." },
    { q: "Seconds or milliseconds?", a: "You choose. The tool does not guess, because a number can be read both ways. It warns when the result looks far from today." },
    { q: "Which date formats are read?", a: "ISO 8601, for example 2026-12-09, 2026-12-09 14:30 or 2026-12-09T14:30:00Z. A time with no zone is read as the local time of this device, and the result says so." },
  ],
  howToSteps: ["Read the current Unix time at the top", "Choose the direction and type a timestamp or date", "Convert, then copy or download"],
  related: ["timestamp-converter", "time-zone-converter", "date-difference-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "unix-time.txt" },
};

export default config;
