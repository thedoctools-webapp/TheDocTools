import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SVG Blob Generator",
  slug: "svg-blob-generator",
  category: "CSS Generators",
  description: "Generate a random rounded blob shape as SVG in your colour, with 3 to 20 points.",
  tier: "free",
  keywords: ["svg", "blob", "shape", "random", "organic"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write the colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "Will I get the same shape twice?", a: "No. Each run draws a new random shape. Download the one you like before generating again." },
  ],
  howToSteps: ["Enter the colour and the number of points", "Generate a shape", "Copy the SVG code or download the file"],
  related: ["svg-pattern-generator", "color-code-converter", "random-color-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "image/svg+xml", fileName: "blob.svg" },
};

export default config;
