import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Card Generator",
  slug: "css-card-generator",
  category: "CSS Generators",
  description: "Set a card's background, text colour, corners, padding, shadow, border and hover lift, see it, and copy the CSS with the measured text contrast.",
  tier: "free",
  keywords: ["css","card","component","shadow","hover"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "What is the contrast line at the top of the result?", a: "The measured contrast between the text and background colours you chose, with its WCAG level. With a see-through background it cannot be measured, and the result says so." },
    { q: "What does hover lift add?", a: "The card rises slightly with a larger shadow when pointed at, plus a rule that switches the movement off for people who asked for reduced motion." },
  ],
  howToSteps: ["Choose the colours","Set corners, padding, shadow, border and hover lift","Generate and copy the CSS"],
  related: ["css-button-generator","css-shadow-generator","border-radius-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "card.css" },
};

export default config;
