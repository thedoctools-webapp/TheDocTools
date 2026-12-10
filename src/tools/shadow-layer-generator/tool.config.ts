import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Shadow Layer Generator",
  slug: "shadow-layer-generator",
  category: "CSS Generators",
  description: "Generate a layered CSS box-shadow of 1 to 10 layers in your colour, each layer further out, softer and fainter.",
  tier: "free",
  keywords: ["css", "shadow", "box-shadow", "layers"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write the colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "How are the layers built?", a: "Each layer sits 2 px further out and blurs 4 px more than the one before, and is 3 points fainter, starting at 27% of your colour." },
  ],
  howToSteps: ["Enter the shadow colour", "Choose the number of layers", "Generate, then copy or download the CSS"],
  related: ["css-button-generator", "css-loader-generator", "color-code-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "shadow.css" },
};

export default config;
