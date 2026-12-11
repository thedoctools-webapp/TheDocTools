import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Bezier Easing Visualizer",
  slug: "bezier-easing-visualizer",
  category: "CSS Playground",
  description: "Shape a cubic-bezier easing curve by dragging two handles or typing numbers, play it, and copy the CSS timing function.",
  tier: "free",
  keywords: ["bezier","easing","cubic-bezier","animation","transition"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Why must x stay between 0 and 1?", a: "The x direction is time, and time cannot run backwards. Browsers reject a curve with x outside 0 to 1, so the tool does too." },
    { q: "What happens when y goes below 0 or above 1?", a: "The movement goes past its start or end and comes back, which gives a bounce or overshoot. The result notes how far it goes." },
    { q: "What does the progress list in the result mean?", a: "It shows how much of the change is done after a quarter, half and three quarters of the time." },
  ],
  howToSteps: ["Drag the handles or type the four numbers","Play the sample to see the movement","Generate and copy the CSS"],
  related: ["css-animation-generator","css-keyframe-timeline","css-gradient-animator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "easing.css" },
};

export default config;
