import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Gradient Animator",
  slug: "css-gradient-animator",
  category: "CSS Generators",
  description: "Choose 2 to 6 colours, an angle and a duration for a slowly shifting gradient background, play it, and copy the CSS.",
  tier: "free",
  keywords: ["css","gradient","animation","background","animated"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "What is the reduced-motion rule for?", a: "Some people ask their device to cut down movement. The extra rule switches the animation off for them. You can leave it out with the tick box." },
    { q: "How does the movement work?", a: "The gradient is drawn four times larger than the box and slid from one side to the other and back, so the colours appear to flow." },
  ],
  howToSteps: ["Choose the colours","Set the angle and duration","Play it, then generate and copy the CSS"],
  related: ["gradient-generator","css-animation-generator","css-keyframe-timeline"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "animated-gradient.css" },
};

export default config;
