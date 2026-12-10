import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Temperature Converter",
  slug: "temperature-converter",
  category: "Converters",
  description: "Convert between Celsius, Fahrenheit and Kelvin. Values below absolute zero are refused.",
  tier: "free",
  keywords: ["temperature","celsius","fahrenheit","kelvin"],
  faq: [
    { q: "Is anything uploaded?", a: "No. The conversion runs in your browser and nothing leaves this device." },
    { q: "How exact are the results?", a: "Units use their exact legal definitions, for example 1 inch = 25.4 mm and 1 pound = 453.59237 g. Results show up to 12 significant digits." },
    { q: "Why was my value refused?", a: "Nothing can be colder than absolute zero, which is -273.15 °C, -459.67 °F or 0 K." },
  ],
  howToSteps: ["Type the value", "Choose the units to convert from and to", "Convert, then copy or download the result"],
  related: ["unit-converter","length-converter","weight-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "temperature-conversion.txt" },
};

export default config;
