import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Grid Generator",
  slug: "css-grid-generator",
  category: "CSS Playground",
  description: "Set grid columns, rows, gaps and named areas, see the layout, and copy the CSS. An area map that CSS would reject is refused with the reason.",
  tier: "free",
  keywords: ["css","grid","layout","template","areas"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "What can I type as a column or row size?", a: "A size such as 200px or 20%, a share such as 1fr, auto, min-content, max-content, minmax(100px, 1fr) or fit-content(300px)." },
    { q: "How do I write the area map?", a: "One line per row, with one name per column separated by spaces. Repeat a name to stretch that area over several cells, and use a dot for an empty cell." },
    { q: "Why was my area map refused?", a: "Browsers drop the whole map when a line has the wrong number of names or an area is not a single rectangle, so the tool tells you which rule was broken instead of giving code that does nothing." },
  ],
  howToSteps: ["Set the columns and rows","Add gaps, alignment and an area map if needed","Generate and copy the CSS"],
  related: ["flexbox-playground","css-card-generator","css-reset-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "grid.css" },
};

export default config;
