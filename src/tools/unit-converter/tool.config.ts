import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Unit Converter",
  slug: "unit-converter",
  category: "Converters",
  description: "Convert length, weight, temperature, area, speed, time and data storage units with exact definitions, on your device.",
  tier: "free",
  keywords: ["unit","convert","measurement","metric","imperial"],
  faq: [
    { q: "Is anything uploaded?", a: "No. The conversion runs in your browser and nothing leaves this device." },
    { q: "How exact are the results?", a: "Units use their exact legal definitions, for example 1 inch = 25.4 mm and 1 pound = 453.59237 g. Results show up to 12 significant digits." },
    { q: "Can I type 1,000?", a: "Yes. Commas are read as thousands separators. Use a point for decimals, for example 1.5." },
  ],
  howToSteps: ["Choose what to convert", "Type the value", "Choose the units to convert from and to", "Convert, then copy or download the result"],
  related: ["length-converter","weight-converter","temperature-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "unit-conversion.txt" },
};

export default config;
