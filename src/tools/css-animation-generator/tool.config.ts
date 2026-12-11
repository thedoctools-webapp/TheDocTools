import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Animation Generator",
  slug: "css-animation-generator",
  category: "CSS Playground",
  description: "Pick one of 20 ready animations, set duration, delay, easing, repeats, direction and fill mode, play it, and copy the keyframes and animation rule.",
  tier: "free",
  keywords: ["css","animation","keyframes","fade","bounce"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "What is the reduced-motion rule for?", a: "Some people ask their device to cut down movement. The extra rule switches the animation off for them. You can leave it out with the tick box." },
    { q: "What can I type for repeats?", a: "A number above 0, such as 1, 3 or 2.5, or the word infinite." },
    { q: "What does fill mode do?", a: "It decides what the element looks like outside the animation: forwards keeps the last step afterwards, backwards applies the first step during the delay, both does both." },
  ],
  howToSteps: ["Choose an animation","Set timing, repeats, direction and fill mode","Play it, then generate and copy the CSS"],
  related: ["css-keyframe-timeline","bezier-easing-visualizer","css-loader-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "animation.css" },
};

export default config;
