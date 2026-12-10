import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SVG Pattern Generator",
  slug: "svg-pattern-generator",
  category: "CSS Generators",
  description: "Generate a repeating SVG pattern of dots, diagonal lines or a grid in your colour and tile size.",
  tier: "free",
  keywords: ["svg", "pattern", "background", "dots", "grid"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write the colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "How do I use the pattern?", a: "Save the SVG file and use it as a background image, or paste the code into your page. It fills whatever space it is given." },
  ],
  howToSteps: ["Enter the colour and tile size", "Choose dots, lines or grid", "Generate, then copy the code or download the file"],
  related: ["svg-blob-generator", "color-code-converter", "css-button-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "image/svg+xml", fileName: "pattern.svg" },
};

export default config;
