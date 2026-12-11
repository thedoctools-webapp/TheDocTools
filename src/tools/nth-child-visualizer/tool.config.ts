import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "nth-child Visualizer",
  slug: "nth-child-visualizer",
  category: "CSS Playground",
  description: "Type an :nth-child formula such as 2n+1 or -n+3, see which items it matches, read it in plain words, and copy the selector.",
  tier: "free",
  keywords: ["nth-child","css","selector","nth-of-type","formula"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Which formulas can I type?", a: "odd, even, a single position such as 5, or the an+b form such as 2n+1, 3n, n+4 or -n+3. Spaces are allowed only around the plus or minus between the two parts, as in CSS." },
    { q: "How is the formula worked out?", a: "n counts 0, 1, 2 and so on. Every result of 1 or more is a matching position; positions start at 1." },
    { q: "What do the \"last\" selectors do?", a: "They count positions from the end instead of the start, so :nth-last-child(2) is the second item from the end." },
    { q: "What about :nth-of-type?", a: "It uses the same formula but counts only items with the same tag name. The preview shows a list where every item has the same tag." },
  ],
  howToSteps: ["Type a formula or pick an example","Choose the selector and the number of sample items","Generate and copy the selector"],
  related: ["css-analyzer","css-grid-generator","flexbox-playground"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "nth-child.css" },
};

export default config;
