import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Gradient Generator",
  slug: "gradient-generator",
  category: "CSS Generators",
  description: "Build a linear, radial or conic CSS gradient from 2 to 6 colours with their positions, see it, and copy the code.",
  tier: "free",
  keywords: ["css", "gradient", "linear-gradient", "radial-gradient", "conic-gradient", "background", "generate"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "Which way does the angle point?", a: "As in CSS: 0 degrees runs bottom to top, 90 runs left to right, 180 top to bottom. For a conic gradient it is where the sweep starts." },
    { q: "What are the positions?", a: "Where each colour sits along the gradient, from 0% to 100%. They must go from low to high; a colour placed before the one above it is refused instead of being reordered." },
  ],
  howToSteps: ["Choose linear, radial or conic", "Set the colours, their positions and the angle", "Generate and copy the CSS"],
  related: ["css-shadow-generator", "border-radius-generator", "color-palette-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "gradient.css" },
};

export default config;
