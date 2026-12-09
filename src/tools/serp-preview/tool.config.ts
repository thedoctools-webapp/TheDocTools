import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SERP Preview",
  slug: "serp-preview",
  category: "SEO Tools",
  description: "See roughly how a page title, address and description look as a search result, with their lengths.",
  tier: "free",
  keywords: ["serp", "google", "preview", "title", "description"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Is this exactly what Google will show?", a: "No. Google cuts text by its width on screen and often rewrites titles and descriptions, so treat the preview as a guide." },
    { q: "Can my title contain a | character?", a: "Yes. Title, address and description each have their own box, so any character is kept." },
  ],
  howToSteps: ["Type the page title", "Type the page address and description", "Build the preview, then copy or download"],
  related: ["meta-tag-analyzer", "robots-txt-tester", "url-parser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "serp-preview.txt" },
};

export default config;
