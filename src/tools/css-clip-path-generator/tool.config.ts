import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Clip Path Generator",
  slug: "css-clip-path-generator",
  category: "UI / Design Tools",
  description: "Cut an element to a polygon, circle, ellipse or inset box: start from a ready shape or type your own points, see it, and copy the CSS clip-path.",
  tier: "free",
  keywords: ["clip-path","css","shape","polygon","mask"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How do I write my own polygon?", a: "One point per line or separated by commas, each as two percentages: across, then down. 0% 0% is the top left corner and 100% 100% the bottom right." },
    { q: "Can a point be outside the box?", a: "Yes, a value below 0% or above 100% is allowed; the part outside the element is simply not drawn." },
    { q: "Why was my inset refused?", a: "When the insets from opposite sides add up to 100% or more, nothing is left to show." },
  ],
  howToSteps: ["Choose a shape type or a ready shape","Adjust the points or sizes","Generate and copy the CSS"],
  related: ["svg-pattern-generator","border-radius-generator","svg-blob-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "clip-path.css" },
};

export default config;
