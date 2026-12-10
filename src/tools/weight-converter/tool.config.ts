import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Weight Converter",
  slug: "weight-converter",
  category: "Converters",
  description: "Convert between grams, kilograms, tonnes, ounces, pounds, stone and tons using exact definitions.",
  tier: "free",
  keywords: ["weight","mass","kg","lb","ounce","stone"],
  faq: [
    { q: "Is anything uploaded?", a: "No. The conversion runs in your browser and nothing leaves this device." },
    { q: "How exact are the results?", a: "Units use their exact legal definitions, for example 1 inch = 25.4 mm and 1 pound = 453.59237 g. Results show up to 12 significant digits." },
    { q: "Which ton is used?", a: "ton is the US short ton of 2,000 lb. tonne is 1,000 kg and long ton is the UK ton of 2,240 lb." },
  ],
  howToSteps: ["Type the value", "Choose the units to convert from and to", "Convert, then copy or download the result"],
  related: ["unit-converter","length-converter","temperature-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "weight-conversion.txt" },
};

export default config;
