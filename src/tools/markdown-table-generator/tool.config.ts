import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Markdown Table Generator",
  slug: "markdown-table-generator",
  category: "Advanced Developer",
  description: "Turn CSV or other separated data into a Markdown table, with the column alignment you choose.",
  tier: "free",
  keywords: ["markdown", "table", "csv", "generate", "gfm"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Which row becomes the heading?", a: "The first row. Markdown tables always need a heading row." },
    { q: "What if a cell contains a comma or a line break?", a: "Put the cell in double quotes, as spreadsheets do when they save CSV. The comma stays in the cell and a line break becomes <br>." },
    { q: "How is the separator chosen?", a: "You choose it: comma, tab, semicolon or the | character. The tool does not guess, because data can contain several of these." },
    { q: "What does padding do?", a: "It adds spaces so the columns line up in the Markdown source. The rendered table looks the same with or without it." },
  ],
  howToSteps: ["Paste your data with the heading row first", "Choose the separator and the alignment", "Build the table, then copy or download it"],
  related: ["csv-formatter", "markdown-preview", "markdown-to-html"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/markdown;charset=utf-8", fileName: "table.md" },
};

export default config;
