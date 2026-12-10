import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Loader Generator",
  slug: "css-loader-generator",
  category: "CSS Generators",
  description: "Generate a CSS loading spinner or bouncing dots in your colour and size, with the HTML to go with it.",
  tier: "free",
  keywords: ["css", "loader", "spinner", "animation", "loading"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write the colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "Which loaders can it make?", a: "A spinning ring or three bouncing dots. Choose one and the CSS and HTML for that loader are written." },
    { q: "Does it respect reduced motion?", a: "The CSS slows the animation for visitors who ask their device for less motion." },
  ],
  howToSteps: ["Enter the colour and size", "Choose Spinner or Dots", "Generate, then copy or download"],
  related: ["css-button-generator", "shadow-layer-generator", "color-code-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "loader.css.txt" },
};

export default config;
