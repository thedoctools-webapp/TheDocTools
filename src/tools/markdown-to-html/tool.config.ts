import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Markdown to HTML",
  slug: "markdown-to-html",
  category: "Misc Utilities",
  description: "Convert Markdown to HTML code, including tables, code blocks, task lists and strike-through.",
  tier: "free",
  keywords: ["markdown", "html", "convert", "md", "gfm"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Which Markdown is understood?", a: "CommonMark with the GitHub additions: tables, task lists, strike-through and web addresses that become links on their own." },
    { q: "Is the result a whole web page?", a: "No. It is the HTML for the content only, ready to paste into a page. Markdown Live Preview saves a complete page." },
    { q: "What happens to HTML written inside my Markdown?", a: "By default it passes through unchanged, as Markdown defines, scripts included. Choose Show as text to turn it into visible text instead; links that are not web, mail, phone or same-site links then also stay as typed." },
    { q: "Why are my lines joined into one paragraph?", a: "In Markdown a single line break is a space and an empty line starts a new paragraph. Tick the line break setting to turn every line break into <br>." },
  ],
  howToSteps: ["Paste your Markdown", "Choose what to do with HTML written inside it", "Convert, then copy or download the HTML"],
  related: ["html-to-markdown", "markdown-preview", "html-minifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/html;charset=utf-8", fileName: "markdown.html" },
};

export default config;
