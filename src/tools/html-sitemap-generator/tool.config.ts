import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTML Sitemap Generator",
  slug: "html-sitemap-generator",
  category: "SEO Tools",
  description: "Turn a list of web addresses into a clean HTML sitemap page with safely escaped links.",
  tier: "free",
  keywords: ["sitemap", "html", "links", "seo"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "What if a line is not a web address?", a: "The tool stops and names the line, so a broken link never ends up in your page." },
    { q: "Is this the XML sitemap search engines read?", a: "No. This is a page of links for visitors. Search engines use a separate XML sitemap." },
  ],
  howToSteps: ["Paste one web address per line", "Type the page heading", "Generate, then copy or download the HTML"],
  related: ["meta-tag-analyzer", "robots-txt-tester", "html-beautifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/html;charset=utf-8", fileName: "sitemap.html" },
};

export default config;
