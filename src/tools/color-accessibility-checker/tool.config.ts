import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Color Accessibility Checker",
  slug: "color-accessibility-checker",
  category: "CSS Playground",
  description: "Compare every pair of colours in a palette against the WCAG contrast levels and see which pairs can be used for text.",
  tier: "free",
  keywords: ["accessibility", "wcag", "palette", "contrast", "color"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "How do I name a colour?", a: "Write the name, a colon and the colour, for example Text: #ffffff. A line with only a colour is listed under the colour itself." },
    { q: "Why is each pair listed once?", a: "Contrast is the same whichever of the two colours is the text, so listing both directions would only repeat the numbers." },
  ],
  howToSteps: ["Type one colour per line, for example Text: #ffffff", "Compare colours", "Copy or download the table"],
  related: ["wcag-color-pair", "color-code-converter", "color-harmony-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "palette-contrast.txt" },
};

export default config;
