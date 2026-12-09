import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Analyzer",
  slug: "css-analyzer",
  category: "SEO Tools",
  description: "Count the rules, selectors, declarations, at-rules, colours and most used properties in a stylesheet.",
  tier: "free",
  keywords: ["css", "analyze", "stylesheet", "selectors", "colours"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Are comments and quoted text counted as code?", a: "No. Comments, quoted text and url() values are read as whole pieces, so nothing inside them is counted as a rule or a colour." },
    { q: "Which colours are listed?", a: "Colours written as hex codes or colour functions such as rgb() and hsl(). Named colours such as red are not listed." },
  ],
  howToSteps: ["Paste your CSS", "Choose how many properties to list", "Analyze, then copy or download the report"],
  related: ["css-beautifier", "css-minifier", "css-unit-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "css-analysis.txt" },
};

export default config;
