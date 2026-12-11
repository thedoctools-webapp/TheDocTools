import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Neumorphism Generator",
  slug: "neumorphism-generator",
  category: "CSS Playground",
  description: "Build a soft raised or pressed-in shape from one background colour with size, corners, distance, blur and strength, and copy the CSS.",
  tier: "free",
  keywords: ["neumorphism","soft ui","shadow","css","box-shadow"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "Why must the background be a solid colour?", a: "The two shadows are lighter and darker copies of the background. A see-through colour has no fixed shade to copy." },
    { q: "Why does the shape vanish on my page?", a: "The effect only works when the shape sits on the same colour. The result names the colour to use behind it." },
    { q: "Is this easy to read for everyone?", a: "Soft shadows give low contrast. For buttons and fields, add a clear label or border so the control can still be found." },
  ],
  howToSteps: ["Choose the background colour","Set size, corners, distance, blur, strength and shape","Generate and copy the CSS"],
  related: ["glassmorphism-generator","css-shadow-generator","shadow-layer-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "neumorphism.css" },
};

export default config;
