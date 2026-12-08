import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "XML Minifier",
  slug: "xml-minifier",
  category: "Advanced Data",
  description: "Remove whitespace between XML tags, and optionally comments, on your device.",
  tier: "free",
  keywords: ["xml", "minify", "compress", "whitespace", "data"],
  faq: [
    { q: "Is my data uploaded?", a: "No. The conversion runs in your browser and your data stays on this device." },
    { q: "Does it change my content?", a: "Only whitespace that sits between tags is removed. Text content, CDATA sections and attribute values are kept exactly as written. The XML is not validated." },
  ],
  howToSteps: ["Paste XML", "Choose whether to remove comments", "Minify and copy or download the result"],
  related: ["json-minifier", "json-to-xml", "html-encoder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/xml;charset=utf-8", fileName: "minified.xml" },
};

export default config;
