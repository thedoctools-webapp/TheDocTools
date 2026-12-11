import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Scrollbar Styler",
  slug: "css-scrollbar-styler",
  category: "CSS Playground",
  description: "Set a scrollbar's width, colours, corners and spacing, try it in a sample box, and copy CSS for Chrome, Edge, Safari and Firefox.",
  tier: "free",
  keywords: ["scrollbar","css","webkit-scrollbar","scrollbar-color","style"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "Will it look the same in every browser?", a: "No. Chrome, Edge and Safari use the detailed rules. Firefox only supports a colour pair and a thin or normal width, so corners, spacing and exact width do not apply there." },
    { q: "Why is part of the code inside @supports?", a: "Current Chrome ignores the detailed rules once the simpler standard properties are set. The @supports block gives those properties only to browsers that lack the detailed rules." },
    { q: "The sample scrollbar looks unchanged. Why?", a: "Some systems, such as macOS and phones, show thin overlay scrollbars that hide until you scroll and ignore part of the styling." },
  ],
  howToSteps: ["Set the width, colours and corners","Scroll the sample box","Generate and copy the CSS"],
  related: ["css-reset-generator","border-radius-generator","css-card-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "scrollbar.css" },
};

export default config;
