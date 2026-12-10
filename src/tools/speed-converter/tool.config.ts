import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Speed Converter",
  slug: "speed-converter",
  category: "Converters",
  description: "Convert between meters per second, km/h, mph, knots and feet per second using exact definitions.",
  tier: "free",
  keywords: ["speed","velocity","mph","km/h","knot"],
  faq: [
    { q: "Is anything uploaded?", a: "No. The conversion runs in your browser and nothing leaves this device." },
    { q: "How exact are the results?", a: "Units use their exact legal definitions, for example 1 inch = 25.4 mm and 1 pound = 453.59237 g. Results show up to 12 significant digits." },
    { q: "Can I type 1,000?", a: "Yes. Commas are read as thousands separators. Use a point for decimals, for example 1.5." },
  ],
  howToSteps: ["Type the value", "Choose the units to convert from and to", "Convert, then copy or download the result"],
  related: ["unit-converter","length-converter","weight-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "speed-conversion.txt" },
};

export default config;
