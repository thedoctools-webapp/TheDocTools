import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Markdown Live Preview",
  slug: "markdown-preview",
  category: "Advanced Text & Content",
  description: "Write Markdown and see it rendered below your text, then save it as a complete web page.",
  tier: "free",
  keywords: ["markdown", "preview", "render", "live", "md"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Does the preview update while I type?", a: "Yes. The preview follows your text. The web page is built when you press the button." },
    { q: "Why is a picture shown as its description?", a: "Pictures stored on other sites are not loaded in the preview, because loading one would tell that site you opened it. The saved page keeps them as written. Pictures written into the text as data: addresses are shown." },
    { q: "Can Markdown I paste run a script here?", a: "No. Scripts, event handlers, script links, styles and form fields are removed from the preview and from the saved page." },
    { q: "Which Markdown is understood?", a: "CommonMark with the GitHub additions: tables, task lists, strike-through and web addresses that become links on their own." },
  ],
  howToSteps: ["Type or paste Markdown", "Read the preview below your text", "Press Build web page to copy or download it as an HTML file"],
  related: ["markdown-to-html", "html-to-markdown", "markdown-table-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/html;charset=utf-8", fileName: "markdown-page.html" },
};

export default config;
