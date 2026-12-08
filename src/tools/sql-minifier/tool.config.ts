import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SQL Minifier",
  slug: "sql-minifier",
  category: "Advanced Developer",
  description: "Remove comments and spare whitespace from SQL on your device.",
  tier: "free",
  keywords: ["sql", "minify", "compress", "query"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change my query?", a: "Text inside quotes, quoted names and PostgreSQL dollar-quoted blocks is copied exactly, and optimizer hints and MySQL version comments are kept. Choose MySQL if your strings use backslash escapes or # comments. Square-bracket names that contain repeated spaces are not protected. Always test a minified query before relying on it." },
  ],
  howToSteps: ["Paste SQL", "Choose the database style", "Minify and copy or download the result"],
  related: ["css-minifier", "json-minifier", "xml-minifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "minified.sql" },
};

export default config;
