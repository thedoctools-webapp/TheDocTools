import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Button Generator",
  slug: "css-button-generator",
  category: "CSS Generators",
  description: "Generate CSS and HTML for a button from a colour, label and corner radius, with a label colour chosen for contrast.",
  tier: "free",
  keywords: ["css", "button", "generator", "style"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write the colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "How is the label colour chosen?", a: "White or black, whichever has the higher WCAG contrast on your button colour. The contrast ratio is written at the top of the CSS, with a warning when neither reaches 4.5:1." },
  ],
  howToSteps: ["Enter the button colour, text and corner radius", "Generate the button", "Copy or download the CSS and HTML"],
  related: ["css-loader-generator", "shadow-layer-generator", "wcag-color-pair"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "button.css.txt" },
};

export default config;
