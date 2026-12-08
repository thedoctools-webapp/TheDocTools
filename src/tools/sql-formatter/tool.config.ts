import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SQL Formatter",
  slug: "sql-formatter",
  category: "Advanced Developer",
  description: "Lay a SQL query out one clause per line, on your device.",
  tier: "free",
  keywords: ["sql", "format", "beautify", "query"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change my query?", a: "Only spacing, line breaks and, if you choose, the letter case of keywords. Text in quotes, quoted names and comments are copied exactly. Choose MySQL if your strings use backslash escapes or # comments." },
  ],
  howToSteps: ["Paste SQL", "Choose the database style and keyword case", "Format and copy or download the result"],
  related: ["sql-minifier", "json-validator", "css-beautifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "formatted.sql" },
};

export default config;
