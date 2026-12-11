import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Glassmorphism Generator",
  slug: "glassmorphism-generator",
  category: "CSS Playground",
  description: "Set tint, blur, saturation, border and corner radius for a frosted glass panel, see it over a backdrop, and copy the CSS.",
  tier: "free",
  keywords: ["glass","glassmorphism","backdrop-filter","blur","css"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "Why are there two backdrop-filter lines?", a: "Older Safari versions only read the -webkit- line. It is written first so browsers that know both use the standard one." },
    { q: "Why does my panel look flat on my page?", a: "The blur only shows when something sits behind the panel, such as a picture or gradient. Over a plain colour there is nothing to blur." },
  ],
  howToSteps: ["Choose the tint and its opacity","Set blur, saturation, border and corners","Generate and copy the CSS"],
  related: ["neumorphism-generator","css-shadow-generator","css-filter-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "glass.css" },
};

export default config;
