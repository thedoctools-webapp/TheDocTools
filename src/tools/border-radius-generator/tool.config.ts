import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Border Radius Generator",
  slug: "border-radius-generator",
  category: "CSS Generators",
  description: "Set each corner's rounding in px, % or rem, see the shape, and copy the shortest CSS border-radius that gives it.",
  tier: "free",
  keywords: ["css", "border-radius", "rounded corners", "radius", "generate"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Why does the code sometimes show fewer than four values?", a: "CSS lets equal corners share a value. The tool writes the shortest form that means exactly the same: one value when all corners match, two or three when opposite corners match, four otherwise." },
    { q: "What do the units mean?", a: "px is a fixed size, % is a share of the box's own width and height (50% on every corner of a square makes a circle), and rem follows the page's base text size." },
    { q: "Why is % limited to 50?", a: "At 50% a corner's curve already reaches the middle of the side, so larger values look the same." },
  ],
  howToSteps: ["Choose the unit", "Set the four corners and watch the preview", "Generate and copy the CSS"],
  related: ["css-shadow-generator", "gradient-generator", "css-button-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "border-radius.css" },
};

export default config;
