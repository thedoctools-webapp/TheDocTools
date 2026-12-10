import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Random Color Generator",
  slug: "random-color-generator",
  category: "Generators",
  description: "Generate random colours as HEX, RGB or HSL. Every screen colour has the same chance.",
  tier: "free",
  keywords: ["random", "color", "colour", "hex", "generate"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Is every colour equally likely?", a: "Yes. Each of the 16,777,216 screen colours has the same chance, drawn from your browser's secure random source." },
    { q: "Can a colour appear twice?", a: "Yes, though with so many colours it is very unlikely in a short list." },
  ],
  howToSteps: ["Choose how many colours and the form", "Generate", "Copy or download the list"],
  related: ["color-code-converter", "color-harmony-generator", "tint-shade-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "random-colors.txt" },
};

export default config;
