import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Time Converter",
  slug: "time-converter",
  category: "Converters",
  description: "Convert between milliseconds, seconds, minutes, hours, days, weeks, 30-day months and 365-day years.",
  tier: "free",
  keywords: ["time","duration","seconds","minutes","hours","days"],
  faq: [
    { q: "Is anything uploaded?", a: "No. The conversion runs in your browser and nothing leaves this device." },
    { q: "How exact are the results?", a: "Units use their exact legal definitions, for example 1 inch = 25.4 mm and 1 pound = 453.59237 g. Results show up to 12 significant digits." },
    { q: "How long is a month or a year here?", a: "A month is 30 days and a year is 365 days. The result says so whenever you use them." },
  ],
  howToSteps: ["Type the value", "Choose the units to convert from and to", "Convert, then copy or download the result"],
  related: ["unit-converter","length-converter","weight-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "time-conversion.txt" },
};

export default config;
