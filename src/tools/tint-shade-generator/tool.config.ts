import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Tint and Shade Generator",
  slug: "tint-shade-generator",
  category: "CSS Playground",
  description: "Build an 11-step colour scale from 50 to 950 around your colour, as a list, CSS variables or a Tailwind colour entry.",
  tier: "free",
  keywords: ["tint", "shade", "color", "palette", "scale", "tailwind"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "How are the steps made?", a: "Step 500 is your colour. Lighter steps mix it with white and darker steps with black, in equal parts. It is a simple mix, not a copy of any design system's palette." },
  ],
  howToSteps: ["Enter a base colour", "Choose the output form and a name", "Create the scale, then copy or download it"],
  related: ["color-harmony-generator", "wcag-color-pair", "color-code-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "color-scale.txt" },
};

export default config;
