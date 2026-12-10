import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "WCAG Color Pair Checker",
  slug: "wcag-color-pair",
  category: "CSS Playground",
  description: "Check the WCAG contrast ratio of a text colour on a background and get the nearest colours that pass AA and AAA.",
  tier: "free",
  keywords: ["wcag", "contrast", "accessibility", "color", "aa", "aaa"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "How is the ratio worked out?", a: "With the WCAG 2 relative luminance formula. The ratio is cut to two decimals and never rounded up, so a pair shown as 4.50:1 really reaches 4.5." },
    { q: "What about see-through colours?", a: "A see-through text colour is laid over the background first. A see-through background is refused, because its contrast depends on what lies behind it." },
    { q: "Does a pass make my page accessible?", a: "No. It covers colour contrast only, which is one of many accessibility requirements." },
  ],
  howToSteps: ["Enter the text colour and the background colour", "Check contrast", "Read the result and the suggested colours"],
  related: ["color-accessibility-checker", "color-code-converter", "tint-shade-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "contrast.txt" },
};

export default config;
