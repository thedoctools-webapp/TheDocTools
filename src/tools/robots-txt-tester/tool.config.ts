import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Robots.txt Tester",
  slug: "robots-txt-tester",
  category: "SEO Tools",
  description: "Check whether a robots.txt file lets a crawler fetch a path, and see which rule decided it.",
  tier: "free",
  keywords: ["robots", "robots.txt", "crawler", "seo", "test"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Which rule wins when several match?", a: "The longest matching rule wins, and Allow wins a tie. The * wildcard and the $ end marker are supported." },
    { q: "Does a blocked path stay out of search results?", a: "Not necessarily. robots.txt controls crawling only. A blocked address can still be listed if other pages link to it." },
  ],
  howToSteps: ["Paste the robots.txt file", "Type the path and the crawler name", "Test, then read the verdict and the deciding rule"],
  related: ["meta-tag-analyzer", "html-sitemap-generator", "url-parser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "robots-test.txt" },
};

export default config;
