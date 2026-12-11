import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Flexbox Playground",
  slug: "flexbox-playground",
  category: "CSS Playground",
  description: "Set a flex container's direction, wrapping, alignment and gap, adjust single items, see the layout, and copy the CSS.",
  tier: "free",
  keywords: ["flexbox","css","layout","flex","playground"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Why does align-content only appear with wrapping?", a: "It spaces out the lines of a wrapped container. With wrapping off there is one line, so the property does nothing and is left out of the code." },
    { q: "How do I change one item?", a: "Pick it in the preview or in the item list, then set its grow, shrink, basis, align-self or order. Only items you changed get a rule in the code." },
    { q: "What can I type as the basis?", a: "auto, or a size with px, rem, em, %, vw, vh or ch, such as 200px. Anything else is refused." },
  ],
  howToSteps: ["Choose direction, wrapping and alignment","Adjust single items if needed","Generate and copy the CSS"],
  related: ["css-grid-generator","border-radius-generator","css-card-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "flexbox.css" },
};

export default config;
