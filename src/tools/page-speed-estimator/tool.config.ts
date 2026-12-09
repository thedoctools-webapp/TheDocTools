import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Page Weight Checker",
  slug: "page-speed-estimator",
  category: "SEO Tools",
  description: "Count what a page of HTML asks the browser to load: scripts, stylesheets, images and inline code.",
  tier: "free",
  keywords: ["page weight", "page speed", "performance", "html", "scripts"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Does it measure loading time?", a: "No. Loading time depends on the server, the network and the size of files that are not in the HTML, so it cannot be worked out from pasted HTML. Earlier versions showed load-time figures calculated from the HTML size alone; those were not measurements and have been removed." },
    { q: "What does it flag?", a: "Scripts that hold up the page because they load without async, defer or type=module, images without a set width and height, and large amounts of inline code." },
  ],
  howToSteps: ["Paste the page HTML", "Check", "Read, copy or download the report"],
  related: ["html-minifier", "meta-tag-analyzer", "css-minifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "page-weight.txt" },
};

export default config;
