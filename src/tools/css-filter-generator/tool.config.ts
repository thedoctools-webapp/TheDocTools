import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Filter Generator",
  slug: "css-filter-generator",
  category: "CSS Playground",
  description: "Combine blur, brightness, contrast, grayscale, hue, invert, opacity, saturation and sepia, see the effect on a sample or your own picture, and copy the CSS filter.",
  tier: "free",
  keywords: ["css","filter","blur","grayscale","sepia"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Can I try it on my own picture?", a: "Yes. Choose a picture and it is shown from your device only; it is not sent anywhere and not saved." },
    { q: "Which settings end up in the code?", a: "Only the ones you changed. A setting left at its neutral value is left out, and with nothing changed the code says filter: none." },
    { q: "Does this change my picture file?", a: "No. It writes CSS for a web page. To save a changed picture, use the Image Filters tool." },
  ],
  howToSteps: ["Set the filter values or pick a starting point","Check the sample or your own picture","Generate and copy the CSS"],
  related: ["image-filters","glassmorphism-generator","css-shadow-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "filter.css" },
};

export default config;
