import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Shadow Generator",
  slug: "css-shadow-generator",
  category: "CSS Generators",
  description: "Set a box shadow's position, blur, spread, colour and opacity, choose outer or inner, see it, and copy the CSS box-shadow.",
  tier: "free",
  keywords: ["css", "shadow", "box-shadow", "inset", "generate"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write the colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "How does opacity work with a see-through colour?", a: "Opacity multiplies what the colour already has: a half see-through colour at 50% opacity comes out a quarter visible." },
    { q: "What is an inner shadow?", a: "It is drawn inside the box edge instead of outside, which makes the box look pressed in. The code starts with the word inset." },
    { q: "Can I stack several shadows?", a: "This tool writes one shadow. The Shadow Layer Generator writes a stack of up to 10." },
  ],
  howToSteps: ["Set the shift, blur and spread", "Choose the colour, opacity and outer or inner", "Generate and copy the CSS"],
  related: ["shadow-layer-generator", "border-radius-generator", "gradient-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "box-shadow.css" },
};

export default config;
