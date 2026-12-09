import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Meta Tag Analyzer",
  slug: "meta-tag-analyzer",
  category: "SEO Tools",
  description: "List the title, description, canonical address, robots, Open Graph and Twitter tags found in a page's HTML, with their lengths.",
  tier: "free",
  keywords: ["meta", "seo", "title", "description", "open graph"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it fetch a page from a web address?", a: "No. Paste the page's HTML source. Nothing is requested from the web." },
    { q: "Why is there no pass or fail for length?", a: "Search engines cut titles and descriptions by their width on screen, not by a fixed number of characters, so the tool shows the length and leaves the judgement to you." },
  ],
  howToSteps: ["Paste the page's HTML source", "Analyze the tags", "Read the list and the things to check"],
  related: ["serp-preview", "page-speed-estimator", "robots-txt-tester"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "meta-tags.txt" },
};

export default config;
