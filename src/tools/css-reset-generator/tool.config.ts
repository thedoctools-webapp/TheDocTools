import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Reset Generator",
  slug: "css-reset-generator",
  category: "CSS Playground",
  description: "Tick the sections you want, such as box model, lists, forms and reduced motion, and get a CSS reset in readable or short form.",
  tier: "free",
  keywords: ["css","reset","normalize","base","stylesheet"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "What is a CSS reset?", a: "A short stylesheet placed first that removes differences between browsers' built-in styles, so your own styles start from the same base everywhere." },
    { q: "What does the short form change?", a: "Only spaces, line breaks and the section comments are left out. The rules are the same." },
    { q: "What does the reduced-motion section do?", a: "Smooth scrolling is only switched on for people who have not asked for less movement, and animations are cut short for people who have." },
  ],
  howToSteps: ["Tick the sections to include","Choose readable or short form","Generate and copy or download the CSS"],
  related: ["css-minifier","css-beautifier","css-scrollbar-styler"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "reset.css" },
};

export default config;
