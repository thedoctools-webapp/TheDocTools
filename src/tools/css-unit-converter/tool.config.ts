import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Unit Converter",
  slug: "css-unit-converter",
  category: "Advanced Developer",
  description: "Convert CSS lengths between px, rem, em, pt, pc, in, cm, mm, vw and vh using the font size and viewport you set.",
  tier: "free",
  keywords: ["css", "unit", "px", "rem", "em", "pt", "vw"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "What do rem, em, vw and vh depend on?", a: "rem and em depend on a font size and vw and vh on a viewport size. The tool uses the values you type, and prints them with the result." },
    { q: "Can I convert several values?", a: "Yes. Put one value on each line." },
  ],
  howToSteps: ["Type one value per line, for example 24px", "Set the font size and viewport", "Convert, then copy or download"],
  related: ["css-minifier", "css-beautifier", "percentage-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "css-units.txt" },
};

export default config;
