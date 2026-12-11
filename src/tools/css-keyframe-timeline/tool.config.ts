import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Keyframe Timeline",
  slug: "css-keyframe-timeline",
  category: "CSS Playground",
  description: "Build an animation from 2 to 10 keyframes with position, turn, scale, opacity and colour at each point, play it, and copy the @keyframes rule.",
  tier: "free",
  keywords: ["keyframes","css","animation","timeline","transform"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "What is the reduced-motion rule for?", a: "Some people ask their device to cut down movement. The extra rule switches the animation off for them. You can leave it out with the tick box." },
    { q: "What names are allowed?", a: "Letters, digits, hyphens and underscores, starting with a letter. Words CSS reserves, such as none, are refused." },
    { q: "Can two keyframes share a position?", a: "No. CSS would quietly merge them, so the tool asks you to give each keyframe its own percentage." },
  ],
  howToSteps: ["Name the animation and set its timing","Set each keyframe's position, movement and colour","Play it, then generate and copy the CSS"],
  related: ["css-animation-generator","bezier-easing-visualizer","css-gradient-animator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "keyframes.css" },
};

export default config;
