import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Time Zone Converter",
  slug: "time-zone-converter",
  category: "Misc Utilities",
  description: "Convert a date and time between any two time zones, with daylight saving time applied for that date.",
  tier: "free",
  keywords: ["time zone", "timezone", "convert", "utc", "daylight saving"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Is daylight saving time handled?", a: "Yes. The offset is looked up for the date you enter, so New York is 4 hours behind UTC in July and 5 in January." },
    { q: "What about times that do not exist or happen twice?", a: "When clocks move forward an hour is skipped, and the tool says the time does not exist. When clocks go back an hour repeats, and the tool shows both results." },
  ],
  howToSteps: ["Type the date and time", "Choose the two time zones", "Convert, then copy or download"],
  related: ["timestamp-converter", "date-difference-calculator", "time-duration-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "time-zone-conversion.txt" },
};

export default config;
